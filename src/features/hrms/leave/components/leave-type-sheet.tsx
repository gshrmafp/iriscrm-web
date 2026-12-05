"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { useSaveLeaveType } from "@/features/hrms/leave/hooks";
import { KIND_LABEL } from "@/features/hrms/leave/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import type { Gender, LeaveKind, LeaveType } from "@/types/entities";

const numOrNull = (v: string) => (v.trim() === "" ? null : Number(v));
const str = (v: number | null | undefined) => (v == null ? "" : String(v));

function Row({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="grid items-center gap-1.5 sm:grid-cols-[1fr_9rem] sm:gap-3">
      <div>
        <p className="text-sm font-medium">{label}</p>
        {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      </div>
      {children}
    </div>
  );
}

function Toggle({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-start justify-between gap-3 py-1">
      <span>
        <span className="block text-sm font-medium">{label}</span>
        {hint ? <span className="block text-xs text-muted-foreground">{hint}</span> : null}
      </span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  );
}

// Every rule of one leave type. Code and kind are fixed after creation.
export function LeaveTypeSheet({ type, onClose }: { type?: LeaveType; onClose: () => void }) {
  const save = useSaveLeaveType();
  const [f, setF] = useState({
    code: type?.code ?? "",
    name: type?.name ?? "",
    description: type?.description ?? "",
    color: type?.color ?? "#6366F1",
    kind: (type?.kind ?? "PAID") as LeaveKind,
    accrualPerMonth: str(type?.accrualPerMonth),
    perRequestDays: str(type?.perRequestDays),
    maxCarryForward: str(type?.maxCarryForward),
    maxBalance: str(type?.maxBalance),
    monthlyCap: str(type?.monthlyCap),
    noticeDays: str(type?.noticeDays ?? 0),
    maxBackdatedDays: str(type?.maxBackdatedDays ?? 7),
    maxConsecutiveDays: str(type?.maxConsecutiveDays),
    attachmentAfterDays: str(type?.attachmentAfterDays),
    minServiceDays: str(type?.minServiceDays),
    gender: (type?.gender ?? "") as Gender | "",
    allowHalfDay: type?.allowHalfDay ?? true,
    allowNegative: type?.allowNegative ?? false,
    allowedInProbation: type?.allowedInProbation ?? true,
    countNonWorkingDays: type?.countNonWorkingDays ?? false,
    requiresHrApproval: type?.requiresHrApproval ?? true,
    compOffExpiryDays: str(type?.compOffExpiryDays),
    active: type?.active ?? true,
    sortOrder: str(type?.sortOrder ?? 0),
  });
  const set = <K extends keyof typeof f>(key: K, value: (typeof f)[K]) => setF((prev) => ({ ...prev, [key]: value }));
  const balanceKind = f.kind === "PAID" || f.kind === "COMP_OFF";

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({
        id: type?.id,
        payload: {
          code: f.code.trim().toUpperCase(),
          kind: f.kind,
          name: f.name.trim(),
          description: f.description.trim() || null,
          color: f.color,
          accrualPerMonth: f.kind === "PAID" ? numOrNull(f.accrualPerMonth) : null,
          perRequestDays: numOrNull(f.perRequestDays),
          maxCarryForward: f.kind === "PAID" ? numOrNull(f.maxCarryForward) : null,
          maxBalance: f.kind === "PAID" ? numOrNull(f.maxBalance) : null,
          monthlyCap: numOrNull(f.monthlyCap),
          noticeDays: Number(f.noticeDays || 0),
          maxBackdatedDays: Number(f.maxBackdatedDays || 0),
          maxConsecutiveDays: numOrNull(f.maxConsecutiveDays),
          attachmentAfterDays: numOrNull(f.attachmentAfterDays),
          minServiceDays: numOrNull(f.minServiceDays),
          gender: f.gender || null,
          allowHalfDay: f.allowHalfDay,
          allowNegative: f.allowNegative,
          allowedInProbation: f.allowedInProbation,
          countNonWorkingDays: f.countNonWorkingDays,
          requiresHrApproval: f.requiresHrApproval,
          compOffExpiryDays: f.kind === "COMP_OFF" ? numOrNull(f.compOffExpiryDays) : null,
          active: f.active,
          sortOrder: Number(f.sortOrder || 0),
        },
      });
      toast.success(type ? "Leave type updated" : "Leave type created");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="flex flex-col gap-0 p-0 sm:max-w-xl">
        <SheetHeader className="border-b px-5 py-4">
          <SheetTitle>{type ? `Edit ${type.name}` : "New leave type"}</SheetTitle>
          <SheetDescription>Rules apply to new requests. Changes don&apos;t touch requests already approved.</SheetDescription>
        </SheetHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ltName">Name</Label>
                <Input id="ltName" value={f.name} onChange={(e) => set("name", e.target.value)} required />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ltCode">Code</Label>
                <Input id="ltCode" value={f.code} onChange={(e) => set("code", e.target.value.toUpperCase())} disabled={!!type} required maxLength={10} />
              </div>
            </div>
            <div className="grid grid-cols-[1fr_6rem] gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="ltKind">Kind</Label>
                <NativeSelect id="ltKind" value={f.kind} onChange={(v) => set("kind", v as LeaveKind)} options={Object.entries(KIND_LABEL).map(([value, label]) => ({ value, label }))} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ltColor">Colour</Label>
                <Input id="ltColor" type="color" value={f.color} onChange={(e) => set("color", e.target.value)} className="h-8 p-1" />
              </div>
            </div>
            {type ? <p className="-mt-3 text-xs text-muted-foreground">Code and kind can&apos;t change after creation.</p> : null}
            <div className="space-y-1.5">
              <Label htmlFor="ltDesc">Description (shown to employees)</Label>
              <Textarea id="ltDesc" rows={2} value={f.description} onChange={(e) => set("description", e.target.value)} />
            </div>

            <section className="space-y-3 rounded-xl border p-4">
              <p className="text-sm font-semibold">Entitlement</p>
              {f.kind === "PAID" ? (
                <>
                  <Row label="Credit per month" hint="Added on the 1st of every month">
                    <Input type="number" step="0.25" min="0" value={f.accrualPerMonth} onChange={(e) => set("accrualPerMonth", e.target.value)} />
                  </Row>
                  <Row label="Carry forward up to" hint="At year end. Empty = carry everything, 0 = lapse all">
                    <Input type="number" step="0.5" min="0" value={f.maxCarryForward} onChange={(e) => set("maxCarryForward", e.target.value)} />
                  </Row>
                  <Row label="Maximum balance" hint="Monthly credits stop at this">
                    <Input type="number" step="0.5" min="0" value={f.maxBalance} onChange={(e) => set("maxBalance", e.target.value)} />
                  </Row>
                </>
              ) : null}
              {f.kind === "COMP_OFF" ? (
                <Row label="Credits expire after (days)">
                  <Input type="number" min="1" value={f.compOffExpiryDays} onChange={(e) => set("compOffExpiryDays", e.target.value)} />
                </Row>
              ) : null}
              <Row label="Days per request" hint={f.kind === "PER_EVENT" ? "Entitlement for each request" : "Optional limit"}>
                <Input type="number" step="0.5" min="0" value={f.perRequestDays} onChange={(e) => set("perRequestDays", e.target.value)} />
              </Row>
              <Row label="Monthly cap" hint="Optional — e.g. WFH 4 a month">
                <Input type="number" step="0.5" min="0" value={f.monthlyCap} onChange={(e) => set("monthlyCap", e.target.value)} />
              </Row>
            </section>

            <section className="space-y-3 rounded-xl border p-4">
              <p className="text-sm font-semibold">When and how</p>
              <Row label="Apply at least (days ahead)">
                <Input type="number" min="0" value={f.noticeDays} onChange={(e) => set("noticeDays", e.target.value)} />
              </Row>
              <Row label="Apply up to (days after)" hint="0 = future dates only">
                <Input type="number" min="0" value={f.maxBackdatedDays} onChange={(e) => set("maxBackdatedDays", e.target.value)} />
              </Row>
              <Row label="Most days in a row">
                <Input type="number" min="1" value={f.maxConsecutiveDays} onChange={(e) => set("maxConsecutiveDays", e.target.value)} />
              </Row>
              <Row label="Document needed above (days)" hint="e.g. medical certificate">
                <Input type="number" step="0.5" min="0" value={f.attachmentAfterDays} onChange={(e) => set("attachmentAfterDays", e.target.value)} />
              </Row>
              <Toggle label="Half days allowed" checked={f.allowHalfDay} onChange={(v) => set("allowHalfDay", v)} />
              <Toggle label="Count weekends and holidays inside the leave" hint="Sandwich rule" checked={f.countNonWorkingDays} onChange={(v) => set("countNonWorkingDays", v)} />
              {balanceKind ? <Toggle label="Allow going below zero" checked={f.allowNegative} onChange={(v) => set("allowNegative", v)} /> : null}
            </section>

            <section className="space-y-3 rounded-xl border p-4">
              <p className="text-sm font-semibold">Who and approval</p>
              <Row label="Only for">
                <NativeSelect
                  value={f.gender}
                  onChange={(v) => set("gender", v as Gender | "")}
                  options={[
                    { value: "", label: "Everyone" },
                    { value: "FEMALE", label: "Women" },
                    { value: "MALE", label: "Men" },
                  ]}
                />
              </Row>
              <Row label="Minimum service (days)">
                <Input type="number" min="0" value={f.minServiceDays} onChange={(e) => set("minServiceDays", e.target.value)} />
              </Row>
              <Toggle label="Available during probation" checked={f.allowedInProbation} onChange={(v) => set("allowedInProbation", v)} />
              <Toggle label="Needs HR approval after the manager" hint="Off = the manager's approval is final" checked={f.requiresHrApproval} onChange={(v) => set("requiresHrApproval", v)} />
              {type ? <Toggle label="Active" hint="Inactive types can't be applied for" checked={f.active} onChange={(v) => set("active", v)} /> : null}
            </section>
          </div>
          <div className="flex justify-end gap-2 border-t px-5 py-3">
            <Button type="button" variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" disabled={save.isPending || f.name.trim().length < 2 || !/^[A-Z0-9_]{2,10}$/.test(f.code)}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </div>
        </form>
      </SheetContent>
    </Sheet>
  );
}
