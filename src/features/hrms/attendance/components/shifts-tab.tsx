"use client";

import { useMemo, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { CalendarOff, Clock, Gauge, Moon, Pencil, Plus, Search, Users } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetClose, SheetContent, SheetDescription, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/status-badge";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { useEmployees } from "@/features/hrms/employees/hooks";
import { useAssignShift, useRegionDefaults, useSaveShift, useSetRegionDefault, useShifts } from "@/features/hrms/attendance/hooks";
import { WEEKDAYS_SHORT, minuteLabel, shiftLabel, todayIso } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { Shift } from "@/types/entities";

const toMinute = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

// Number input with a unit shown inside the field ("min", "hrs").
function UnitInput({ id, value, onChange, unit, invalid }: { id: string; value: string; onChange: (v: string) => void; unit: string; invalid?: boolean }) {
  return (
    <div className="relative">
      <Input id={id} inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value)} className="pr-11 tabular-nums" aria-invalid={invalid} />
      <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted-foreground">{unit}</span>
    </div>
  );
}

function Section({ icon: Icon, title, description, children }: { icon: typeof Clock; title: string; description?: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3 rounded-xl border p-4">
      <div className="flex items-start gap-2.5">
        <span className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Icon className="size-3.5" />
        </span>
        <div>
          <p className="text-sm font-semibold">{title}</p>
          {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
        </div>
      </div>
      {children}
    </section>
  );
}

const OFF_PRESETS: { label: string; days: number[] }[] = [
  { label: "Sun", days: [0] },
  { label: "Sat–Sun", days: [0, 6] },
  { label: "None", days: [] },
];

function ShiftSheet({ shift, open, onOpenChange }: { shift?: Shift; open: boolean; onOpenChange: (open: boolean) => void }) {
  const save = useSaveShift();
  const [name, setName] = useState(shift?.name ?? "");
  const [start, setStart] = useState(minuteLabel(shift?.startMinute ?? 570));
  const [end, setEnd] = useState(minuteLabel(shift?.endMinute ?? 1110));
  const [grace, setGrace] = useState(String(shift?.graceMinutes ?? 15));
  const [halfHours, setHalfHours] = useState(String((shift?.halfDayMinutes ?? 240) / 60));
  const [fullHours, setFullHours] = useState(String((shift?.fullDayMinutes ?? 480) / 60));
  const [offs, setOffs] = useState<number[]>(shift?.weeklyOffs ?? [0]);
  const [autoOut, setAutoOut] = useState(String((shift?.autoCheckoutAfterMinutes ?? 240) / 60));
  const [isDefault, setIsDefault] = useState(shift?.isOrgDefault ?? false);
  const [active, setActive] = useState(shift?.active ?? true);

  const startMin = start ? toMinute(start) : NaN;
  const endMin = end ? toMinute(end) : NaN;
  const overnight = endMin <= startMin;
  const lengthMin = Number.isFinite(startMin) && Number.isFinite(endMin) ? (overnight ? endMin + 1440 - startMin : endMin - startMin) : 0;
  const half = Number(halfHours) * 60;
  const full = Number(fullHours) * 60;
  const graceNum = Number(grace);
  const autoNum = Number(autoOut);
  const graceOk = Number.isInteger(graceNum) && graceNum >= 0 && graceNum <= 240;
  const hoursOk = Number.isFinite(half) && Number.isFinite(full) && half >= 0 && full > 0 && half <= full && full <= 1440;
  const autoOk = Number.isFinite(autoNum) && autoNum >= 0.5 && autoNum <= 12;
  const valid = !!name.trim() && !!start && !!end && start !== end && graceOk && hoursOk && autoOk;
  const fmtH = (m: number) => `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync({
        id: shift?.id,
        payload: {
          name: name.trim(),
          startMinute: startMin,
          endMinute: endMin,
          graceMinutes: graceNum,
          halfDayMinutes: Math.round(half),
          fullDayMinutes: Math.round(full),
          weeklyOffs: offs,
          autoCheckoutAfterMinutes: Math.round(autoNum * 60),
          isOrgDefault: isDefault,
          ...(shift ? { active } : {}),
        },
      });
      toast.success(shift ? "Shift updated" : "Shift created");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{shift ? `Edit ${shift.name}` : "New shift"}</SheetTitle>
          <SheetDescription>Timings and rules used to mark people present, late, half day or absent.</SheetDescription>
        </SheetHeader>
        <form onSubmit={onSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-4 overflow-y-auto px-5 py-4">
            <div className="space-y-2">
              <Label htmlFor="shName">Shift name</Label>
              <Input id="shName" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. General, Night, Field" required />
            </div>

            <Section icon={Clock} title="Timing">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="shStart">Starts</Label>
                  <Input id="shStart" type="time" value={start} onChange={(e) => setStart(e.target.value)} required className="tabular-nums" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shEnd">Ends</Label>
                  <Input id="shEnd" type="time" value={end} onChange={(e) => setEnd(e.target.value)} required className="tabular-nums" />
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {start && end && start !== end ? (
                  <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium tabular-nums">{fmtH(lengthMin)} shift</span>
                ) : null}
                {overnight && start !== end ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-purple/10 px-2.5 py-1 text-xs font-medium text-purple">
                    <Moon className="size-3" /> Overnight — ends next day
                  </span>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="shGrace">Grace period</Label>
                  <UnitInput id="shGrace" value={grace} onChange={setGrace} unit="min" invalid={!graceOk} />
                  <p className="text-[11px] text-muted-foreground">Late only after this.</p>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shAuto">Auto punch-out</Label>
                  <UnitInput id="shAuto" value={autoOut} onChange={setAutoOut} unit="hrs" invalid={!autoOk} />
                  <p className="text-[11px] text-muted-foreground">After shift end, if someone forgets.</p>
                </div>
              </div>
            </Section>

            <Section icon={Gauge} title="Day rules" description="Based on hours actually worked.">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="shFull">Full day</Label>
                  <UnitInput id="shFull" value={fullHours} onChange={setFullHours} unit="hrs" invalid={!hoursOk} />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="shHalf">Half day from</Label>
                  <UnitInput id="shHalf" value={halfHours} onChange={setHalfHours} unit="hrs" invalid={!hoursOk} />
                </div>
              </div>
              {hoursOk ? (
                <div className="grid grid-cols-3 overflow-hidden rounded-lg border text-center text-xs">
                  <div className="bg-success/10 px-2 py-2 text-success">
                    <p className="font-semibold">Present</p>
                    <p className="tabular-nums">{fmtH(full)}+</p>
                  </div>
                  <div className="border-x bg-purple/10 px-2 py-2 text-purple">
                    <p className="font-semibold">Half day</p>
                    <p className="tabular-nums">
                      {fmtH(half)} – {fmtH(full)}
                    </p>
                  </div>
                  <div className="bg-danger/10 px-2 py-2 text-danger">
                    <p className="font-semibold">Absent</p>
                    <p className="tabular-nums">under {fmtH(half)}</p>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-danger">Half day hours must be less than full day hours.</p>
              )}
              {graceOk && start ? (
                <p className="text-xs text-muted-foreground">
                  First punch after <span className="font-medium text-foreground tabular-nums">{minuteLabel(startMin + graceNum)}</span> is marked Late.
                </p>
              ) : null}
            </Section>

            <Section icon={CalendarOff} title="Weekly off">
              <div className="grid grid-cols-7 gap-1.5">
                {WEEKDAYS_SHORT.map((d, i) => {
                  const on = offs.includes(i);
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setOffs((cur) => (on ? cur.filter((x) => x !== i) : [...cur, i].sort()))}
                      className={cn(
                        "rounded-lg border py-2 text-xs font-medium transition-colors",
                        on ? "border-primary bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-muted",
                      )}
                      aria-pressed={on}
                    >
                      {d}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                Quick:
                {OFF_PRESETS.map((p) => (
                  <button key={p.label} type="button" onClick={() => setOffs(p.days)} className="rounded-md px-1.5 py-0.5 font-medium text-primary hover:bg-primary/10">
                    {p.label}
                  </button>
                ))}
              </div>
            </Section>

            <div className="divide-y rounded-xl border">
              <label className="flex items-center justify-between gap-3 p-4">
                <span>
                  <span className="block text-sm font-medium">Organisation default</span>
                  <span className="block text-xs text-muted-foreground">For anyone without an assigned shift or branch default.</span>
                </span>
                <Switch checked={isDefault} onCheckedChange={setIsDefault} disabled={shift?.isOrgDefault} />
              </label>
              {shift ? (
                <label className="flex items-center justify-between gap-3 p-4">
                  <span>
                    <span className="block text-sm font-medium">Active</span>
                    <span className="block text-xs text-muted-foreground">
                      {shift.isOrgDefault ? "The organisation default can't be switched off." : "Inactive shifts can't be newly assigned."}
                    </span>
                  </span>
                  <Switch checked={active} onCheckedChange={setActive} disabled={shift.isOrgDefault} />
                </label>
              ) : null}
            </div>
          </div>
          <SheetFooter className="flex-row justify-end gap-2 border-t px-5 py-3">
            <SheetClose render={<Button type="button" variant="outline" />}>Cancel</SheetClose>
            <Button type="submit" disabled={!valid || save.isPending}>
              {save.isPending ? "Saving…" : shift ? "Save changes" : "Create shift"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

function AssignDialog({ shifts, open, onOpenChange }: { shifts: Shift[]; open: boolean; onOpenChange: (open: boolean) => void }) {
  const assign = useAssignShift();
  const { data } = useEmployees({ pageSize: 200, sortBy: "name" });
  const [shiftId, setShiftId] = useState(shifts.find((s) => s.active)?.id ?? "");
  const [from, setFrom] = useState(todayIso);
  const [query, setQuery] = useState("");
  const [picked, setPicked] = useState<Set<string>>(new Set());
  const people = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (data?.items ?? []).filter((e) => !q || e.user.name.toLowerCase().includes(q) || e.userId.toLowerCase().includes(q));
  }, [data, query]);

  async function submit() {
    try {
      const res = await assign.mutateAsync({ employeeIds: [...picked], shiftId, effectiveFrom: from });
      toast.success(`Shift assigned to ${res.assigned} ${res.assigned === 1 ? "person" : "people"}`);
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Assign a shift</DialogTitle>
          <DialogDescription>From the chosen date; their previous shift ends the day before.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-3">
          <div className="space-y-2">
            <Label htmlFor="asShift">Shift</Label>
            <NativeSelect id="asShift" value={shiftId} onChange={setShiftId} options={shifts.filter((s) => s.active).map((s) => ({ value: s.id, label: `${s.name} · ${shiftLabel(s)}` }))} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="asFrom">Effective from</Label>
            <Input id="asFrom" type="date" value={from} onChange={(e) => setFrom(e.target.value)} />
          </div>
        </div>
        <div className="space-y-2">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search people…" className="pl-8" aria-label="Search people" />
          </div>
          <ul className="max-h-64 divide-y overflow-y-auto rounded-lg border">
            {people.map((e) => (
              <li key={e.userId}>
                <label className="flex cursor-pointer items-center gap-2.5 px-3 py-2 text-sm hover:bg-muted/50">
                  <Checkbox
                    checked={picked.has(e.userId)}
                    onCheckedChange={(checked) =>
                      setPicked((cur) => {
                        const next = new Set(cur);
                        if (checked) next.add(e.userId);
                        else next.delete(e.userId);
                        return next;
                      })
                    }
                  />
                  <span className="flex-1 truncate">{e.user.name}</span>
                  <span className="text-xs text-muted-foreground">{e.designation?.name ?? e.userId}</span>
                </label>
              </li>
            ))}
            {people.length === 0 ? <li className="px-3 py-4 text-center text-sm text-muted-foreground">No people found</li> : null}
          </ul>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={!shiftId || !from || picked.size === 0 || assign.isPending}>
            {assign.isPending ? "Assigning…" : `Assign to ${picked.size}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function BranchDefaults({ shifts }: { shifts: Shift[] }) {
  const { data: regions = [] } = useRegionDefaults();
  const setDefault = useSetRegionDefault();
  const orgDefault = shifts.find((s) => s.isOrgDefault);
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Branch default shifts</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="divide-y rounded-lg border">
          {regions.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-3 py-2">
              <span className="flex-1 text-sm font-medium">{r.name}</span>
              <div className="w-64">
                <NativeSelect
                  value={r.defaultShift?.id ?? ""}
                  onChange={async (v) => {
                    try {
                      await setDefault.mutateAsync({ regionId: r.id, shiftId: v || null });
                      toast.success(`${r.name} default updated`);
                    } catch (error) {
                      toast.error(getApiErrorMessage(error));
                    }
                  }}
                  placeholder={orgDefault ? `Organisation default (${orgDefault.name})` : "None"}
                  options={shifts.filter((s) => s.active).map((s) => ({ value: s.id, label: `${s.name} · ${shiftLabel(s)}` }))}
                />
              </div>
            </li>
          ))}
        </ul>
        <p className="mt-2 text-xs text-muted-foreground">Order of precedence: a person&apos;s assigned shift → their branch default → the organisation default.</p>
      </CardContent>
    </Card>
  );
}

export function ShiftsTab() {
  const { data: shifts = [], isLoading } = useShifts();
  const [editing, setEditing] = useState<Shift | undefined>();
  const [sheetOpen, setSheetOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const openSheet = (s?: Shift) => {
    setEditing(s);
    setSheetOpen(true);
  };

  const columns: ColumnDef<Shift>[] = [
    {
      accessorKey: "name",
      header: "Shift",
      cell: ({ row }) => (
        <span className="flex items-center gap-2 font-medium">
          {row.original.name}
          {row.original.isOrgDefault ? <StatusBadge label="Default" tone="info" /> : null}
        </span>
      ),
    },
    { id: "time", header: "Timing", cell: ({ row }) => <span className="tabular-nums">{shiftLabel(row.original)}</span> },
    { id: "grace", header: "Grace", cell: ({ row }) => `${row.original.graceMinutes} min` },
    { id: "day", header: "Half / full day", cell: ({ row }) => `${row.original.halfDayMinutes / 60}h / ${row.original.fullDayMinutes / 60}h` },
    { id: "off", header: "Weekly off", cell: ({ row }) => row.original.weeklyOffs.map((d) => WEEKDAYS_SHORT[d]).join(", ") || "—" },
    {
      id: "use",
      header: "In use",
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.assignmentCount ?? 0} assigned · {row.original.branchDefaultCount ?? 0} branches
        </span>
      ),
    },
    { id: "status", header: "Status", cell: ({ row }) => <StatusBadge label={row.original.active ? "Active" : "Off"} tone={row.original.active ? "success" : "neutral"} /> },
    {
      id: "actions",
      header: () => <span className="sr-only">Edit</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${row.original.name}`} onClick={(e) => { e.stopPropagation(); openSheet(row.original); }}>
            <Pencil className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Shift timings decide late marks, half days and when a forgotten punch-out is closed.</p>
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setAssignOpen(true)} disabled={!shifts.some((s) => s.active)}>
                <Users className="size-3.5" /> Assign to people
              </Button>
              <Button size="sm" onClick={() => openSheet()}>
                <Plus className="size-3.5" /> New shift
              </Button>
            </div>
          </div>
          <DataTable columns={columns} data={shifts} isLoading={isLoading} emptyMessage="No shifts yet." onRowClick={(s) => openSheet(s)} />
        </CardContent>
      </Card>
      <BranchDefaults shifts={shifts} />
      {sheetOpen ? <ShiftSheet key={editing?.id ?? "new"} shift={editing} open={sheetOpen} onOpenChange={setSheetOpen} /> : null}
      {assignOpen ? <AssignDialog shifts={shifts} open={assignOpen} onOpenChange={setAssignOpen} /> : null}
    </div>
  );
}
