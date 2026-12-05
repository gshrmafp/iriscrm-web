"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, ClipboardPaste, Pencil, Plus, Trash2 } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { useAuth } from "@/features/auth/AuthProvider";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { useRegions } from "@/features/identity/hooks";
import { useDeleteHoliday, useHolidays, useImportHolidays, useSaveHoliday } from "@/features/hrms/leave/hooks";
import { currentYear, fromIsoDate, todayIso } from "@/features/hrms/leave/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import type { Holiday } from "@/types/entities";

const ALL = "__all__";

function useBranchOptions() {
  const { user } = useAuth();
  const { data: regions = [] } = useRegions();
  const superAdmin = user?.role === "SUPER_ADMIN";
  const options = [
    ...(superAdmin ? [{ value: ALL, label: "Every branch" }] : []),
    ...regions.filter((r) => superAdmin || r.id === user?.regionId).map((r) => ({ value: r.id, label: r.name })),
  ];
  return { options, defaultValue: user?.regionId ?? ALL };
}

function HolidayDialog({ holiday, onClose }: { holiday?: Holiday; onClose: () => void }) {
  const save = useSaveHoliday();
  const branches = useBranchOptions();
  const [name, setName] = useState(holiday?.name ?? "");
  const [date, setDate] = useState(holiday?.date.slice(0, 10) ?? "");
  const [branch, setBranch] = useState(holiday ? holiday.regionId ?? ALL : branches.defaultValue);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({ id: holiday?.id, payload: { name: name.trim(), date, regionId: branch === ALL ? null : branch } });
      toast.success(holiday ? "Holiday updated" : "Holiday added");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <form onSubmit={submit} className="space-y-4">
          <DialogHeader>
            <DialogTitle>{holiday ? "Edit holiday" : "Add holiday"}</DialogTitle>
            <DialogDescription>Holidays aren&apos;t counted as leave days and show as “Holiday” in attendance.</DialogDescription>
          </DialogHeader>
          <div className="space-y-1.5">
            <Label htmlFor="hName">Name</Label>
            <Input id="hName" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Diwali" required />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="hDate">Date</Label>
              <Input id="hDate" type="date" value={date} onChange={(e) => setDate(e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hBranch">Branch</Label>
              <NativeSelect id="hBranch" value={branch} onChange={setBranch} options={branches.options} />
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={save.isPending || name.trim().length < 2 || !date}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Paste "2027-03-22, Holi" lines — one holiday per line.
function ImportDialog({ onClose }: { onClose: () => void }) {
  const importer = useImportHolidays();
  const branches = useBranchOptions();
  const [branch, setBranch] = useState(branches.defaultValue);
  const [text, setText] = useState("");
  const rows = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [date, ...rest] = line.split(/[,\t]/);
      return { date: date?.trim() ?? "", name: rest.join(",").trim() };
    });
  const valid = rows.filter((r) => /^\d{4}-\d{2}-\d{2}$/.test(r.date) && r.name.length >= 2);
  async function submit() {
    try {
      const result = await importer.mutateAsync({ regionId: branch === ALL ? null : branch, rows: valid });
      toast.success(`Added ${result.created} holiday${result.created === 1 ? "" : "s"}${result.skipped.length ? ` · ${result.skipped.length} already existed` : ""}`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add holidays in bulk</DialogTitle>
          <DialogDescription>One per line: date (YYYY-MM-DD), then the name — e.g. “2027-03-22, Holi”. You can paste from a spreadsheet.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="iBranch">Branch</Label>
            <NativeSelect id="iBranch" value={branch} onChange={setBranch} options={branches.options} />
          </div>
          <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} placeholder={"2027-03-22, Holi\n2027-10-29, Diwali"} className="font-mono text-xs" />
          <p className="text-xs text-muted-foreground">
            {valid.length} valid line{valid.length === 1 ? "" : "s"}
            {rows.length > valid.length ? ` · ${rows.length - valid.length} will be skipped (bad date or name)` : ""}
          </p>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={!valid.length || importer.isPending}>
            {importer.isPending ? "Adding…" : `Add ${valid.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function HolidaysPage() {
  const [year, setYear] = useState(currentYear);
  const { data = [], isLoading } = useHolidays(year);
  const { has } = useMyPermissions();
  const { user } = useAuth();
  const canManage = has(HR_PERMISSIONS.HOLIDAY_MANAGE);
  const remove = useDeleteHoliday();
  const [editing, setEditing] = useState<{ holiday?: Holiday } | null>(null);
  const [importing, setImporting] = useState(false);
  const today = todayIso();
  const canEdit = (h: Holiday) => canManage && (user?.role === "SUPER_ADMIN" || h.regionId === user?.regionId);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Holidays"
        description="Company holidays for your branch. Leave requests skip these days automatically."
        actions={
          canManage ? (
            <div className="flex gap-2">
              <Button size="sm" variant="outline" onClick={() => setImporting(true)}>
                <ClipboardPaste className="size-4" /> Bulk add
              </Button>
              <Button size="sm" onClick={() => setEditing({})}>
                <Plus className="size-4" /> Add holiday
              </Button>
            </div>
          ) : null
        }
      />
      <div className="flex items-center gap-2">
        <div className="flex items-center rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="w-12 text-center text-sm font-medium tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => setYear((y) => y + 1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <span className="text-sm text-muted-foreground">{data.length} holiday{data.length === 1 ? "" : "s"}</span>
      </div>
      <Card>
        <CardContent>
          {isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : data.length === 0 ? (
            <p className="py-10 text-center text-sm text-muted-foreground">No holidays added for {year} yet.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Date</TableHead>
                  <TableHead>Day</TableHead>
                  <TableHead>Holiday</TableHead>
                  <TableHead>Branch</TableHead>
                  {canManage ? <TableHead className="w-24" /> : null}
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.map((h) => {
                  const d = fromIsoDate(h.date);
                  const past = h.date.slice(0, 10) < today;
                  return (
                    <TableRow key={h.id} className={cn(past && "text-muted-foreground")}>
                      <TableCell className="whitespace-nowrap font-medium tabular-nums">{d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</TableCell>
                      <TableCell>{d.toLocaleDateString("en-IN", { weekday: "long" })}</TableCell>
                      <TableCell className="font-medium">{h.name}</TableCell>
                      <TableCell className="text-sm text-muted-foreground">{h.region?.name ?? "Every branch"}</TableCell>
                      {canManage ? (
                        <TableCell>
                          {canEdit(h) ? (
                            <div className="flex justify-end gap-1">
                              <Button size="icon-sm" variant="ghost" aria-label={`Edit ${h.name}`} onClick={() => setEditing({ holiday: h })}>
                                <Pencil className="size-3.5" />
                              </Button>
                              <Button
                                size="icon-sm"
                                variant="ghost"
                                aria-label={`Delete ${h.name}`}
                                onClick={() => {
                                  if (!window.confirm(`Delete ${h.name}?`)) return;
                                  remove.mutateAsync(h.id).then(() => toast.success("Holiday deleted")).catch((e) => toast.error(getApiErrorMessage(e)));
                                }}
                              >
                                <Trash2 className="size-3.5" />
                              </Button>
                            </div>
                          ) : null}
                        </TableCell>
                      ) : null}
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
      {editing ? <HolidayDialog key={editing.holiday?.id ?? "new"} holiday={editing.holiday} onClose={() => setEditing(null)} /> : null}
      {importing ? <ImportDialog onClose={() => setImporting(false)} /> : null}
    </div>
  );
}
