"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import type { DateRange } from "react-day-picker";
import { toast } from "sonner";
import { AlertTriangle, CalendarRange, CheckCircle2, Loader2, Paperclip, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Calendar } from "@/components/ui/calendar";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { previewLeave } from "@/features/hrms/leave/api";
import { leaveKeys, useApplyLeave, useLeaveTypes, useMyBalances } from "@/features/hrms/leave/hooks";
import { daysWord, formatDays, fromIsoDate, longDate, shortDate, toIsoDate } from "@/features/hrms/leave/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { MESSAGES } from "@/lib/validation/patterns";
import { cn } from "@/lib/utils";
import type { LeaveSession } from "@/types/entities";

const MAX_BYTES = 5 * 1024 * 1024;

export function ApplyLeaveDialog({
  open,
  onOpenChange,
  defaultTypeId,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultTypeId?: string;
  defaultDate?: string;
}) {
  const year = defaultDate ? Number(defaultDate.slice(0, 4)) : new Date().getFullYear();
  const { data: types = [] } = useLeaveTypes();
  const { data: balances = [] } = useMyBalances(year);
  const apply = useApplyLeave();
  const [typeId, setTypeId] = useState(defaultTypeId ?? "");
  const [range, setRange] = useState<DateRange | undefined>(defaultDate ? { from: fromIsoDate(defaultDate), to: fromIsoDate(defaultDate) } : undefined);
  const [fromSession, setFromSession] = useState<LeaveSession>("FULL");
  const [toSession, setToSession] = useState<LeaveSession>("FULL");
  const [reason, setReason] = useState("");
  const [file, setFile] = useState<File | null>(null);

  const type = types.find((t) => t.id === typeId);
  const from = range?.from ? toIsoDate(range.from) : "";
  const to = range?.to ? toIsoDate(range.to) : from;
  const single = !!from && from === to;
  const sessions = { fromSession, toSession: single ? fromSession : toSession };

  const preview = useQuery({
    queryKey: [...leaveKeys.root, "preview", typeId, from, to, sessions.fromSession, sessions.toSession, !!file],
    queryFn: () => previewLeave({ leaveTypeId: typeId, fromDate: from, toDate: to, ...sessions, hasAttachment: !!file }),
    enabled: open && !!typeId && !!from,
    staleTime: 15_000,
  });
  const p = preview.data;
  const issue = p?.issue ?? null;
  const lop = types.find((t) => t.kind === "UNPAID");

  const typeOptions = useMemo(
    () =>
      types.map((t) => {
        const b = balances.find((x) => x.leaveType.id === t.id);
        const suffix = b?.tracksBalance ? ` · ${formatDays(b.available)} available` : t.perRequestDays ? ` · up to ${formatDays(t.perRequestDays)} days` : "";
        return { value: t.id, label: `${t.name}${suffix}` };
      }),
    [types, balances],
  );

  const skipped = (p?.breakdown ?? []).filter((d) => d.nonWorking && d.weight === 0);
  const canSubmit = !!type && !!from && !!p && !issue && reason.trim().length >= 3 && !apply.isPending && !preview.isFetching;

  function pickFile(f: File | null) {
    if (f && f.size > MAX_BYTES) {
      toast.error("The attachment must be 5 MB or smaller");
      return;
    }
    setFile(f);
  }

  async function submit() {
    if (!type || !from) return;
    try {
      const created = await apply.mutateAsync({ leaveTypeId: type.id, fromDate: from, toDate: to, ...sessions, reason: reason.trim(), attachment: file });
      toast.success(created.status === "PENDING_MANAGER" ? `Sent to ${created.managerApproverName ?? "your manager"} for approval` : "Sent to HR for approval");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
        <DialogHeader>
          <DialogTitle>Apply for leave</DialogTitle>
          <DialogDescription>Pick the type and dates — you&apos;ll see exactly how many days it takes before sending.</DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 md:grid-cols-[auto_1fr]">
          <div className="rounded-xl border p-1">
            <Calendar
              mode="range"
              selected={range}
              onSelect={(r) => setRange(r)}
              numberOfMonths={1}
              defaultMonth={range?.from}
              weekStartsOn={1}
              className="mx-auto"
            />
          </div>

          <div className="min-w-0 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="leaveType">Leave type</Label>
              <NativeSelect id="leaveType" value={typeId} onChange={setTypeId} placeholder="Select a leave type" options={typeOptions} />
              {type?.description ? <p className="text-xs text-muted-foreground">{type.description}</p> : null}
            </div>

            <div className="rounded-lg border bg-muted/30 px-3 py-2.5 text-sm">
              <div className="flex items-center gap-2">
                <CalendarRange className="size-4 text-muted-foreground" />
                {from ? (
                  <span className="font-medium">{single ? longDate(from) : `${shortDate(from)} – ${shortDate(to, true)}`}</span>
                ) : (
                  <span className="text-muted-foreground">Select dates on the calendar</span>
                )}
              </div>
            </div>

            {from && type?.allowHalfDay ? (
              single ? (
                <div className="space-y-1.5">
                  <Label>Session</Label>
                  <div className="grid grid-cols-3 gap-1 rounded-lg border p-0.5">
                    {(["FULL", "FIRST_HALF", "SECOND_HALF"] as const).map((s) => (
                      <button
                        key={s}
                        type="button"
                        onClick={() => setFromSession(s)}
                        className={cn("rounded-md px-2 py-1 text-xs font-medium", fromSession === s ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}
                      >
                        {s === "FULL" ? "Full day" : s === "FIRST_HALF" ? "First half" : "Second half"}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="fromSession">First day</Label>
                    <NativeSelect
                      id="fromSession"
                      value={fromSession === "FIRST_HALF" ? "FULL" : fromSession}
                      onChange={(v) => setFromSession(v as LeaveSession)}
                      options={[
                        { value: "FULL", label: "Full day" },
                        { value: "SECOND_HALF", label: "From second half" },
                      ]}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="toSession">Last day</Label>
                    <NativeSelect
                      id="toSession"
                      value={toSession === "SECOND_HALF" ? "FULL" : toSession}
                      onChange={(v) => setToSession(v as LeaveSession)}
                      options={[
                        { value: "FULL", label: "Full day" },
                        { value: "FIRST_HALF", label: "Till first half" },
                      ]}
                    />
                  </div>
                </div>
              )
            ) : null}

            {type && from ? (
              <div
                className={cn(
                  "rounded-lg border px-3 py-2.5 text-sm",
                  issue ? "border-danger/30 bg-danger/5" : "border-success/30 bg-success/5",
                )}
                role="status"
              >
                {preview.isLoading ? (
                  <span className="inline-flex items-center gap-2 text-muted-foreground">
                    <Loader2 className="size-4 animate-spin" /> Checking…
                  </span>
                ) : p ? (
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <span className="inline-flex items-center gap-1.5 font-semibold">
                        {issue ? <AlertTriangle className="size-4 text-danger" /> : <CheckCircle2 className="size-4 text-success" />}
                        {daysWord(p.days)}
                      </span>
                      {p.available != null ? (
                        <span className="text-muted-foreground tabular-nums">
                          Balance {formatDays(p.available)} → <span className={cn("font-medium", (p.balanceAfter ?? 0) < 0 ? "text-danger" : "text-foreground")}>{formatDays(p.balanceAfter)}</span>
                        </span>
                      ) : null}
                    </div>
                    {skipped.length ? (
                      <p className="text-xs text-muted-foreground">
                        Not counted: {skipped.map((d) => `${shortDate(d.date)} (${d.nonWorking === "HOLIDAY" ? d.holidayName ?? "holiday" : "weekly off"})`).join(", ")}
                      </p>
                    ) : null}
                    {issue ? <p className="text-danger">{issue.message}</p> : null}
                    {issue?.code === "INSUFFICIENT_BALANCE" && lop && lop.id !== typeId ? (
                      <Button size="xs" variant="outline" className="mt-1" onClick={() => setTypeId(lop.id)}>
                        Apply as {lop.name} instead
                      </Button>
                    ) : null}
                  </div>
                ) : null}
              </div>
            ) : null}

            <div className="space-y-1.5">
              <Label htmlFor="leaveReason">Reason</Label>
              <Textarea id="leaveReason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Family function in Jaipur" maxLength={1000} />
              <div className="flex items-start justify-between gap-2">
                {reason.length > 0 && reason.trim().length < 3 ? (
                  <p className="text-xs text-destructive">{MESSAGES.minChars(3)}</p>
                ) : (
                  <span />
                )}
                <span className="text-xs tabular-nums text-muted-foreground">
                  {reason.length}/1000
                </span>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>
                Supporting document{" "}
                <span className="font-normal text-muted-foreground">
                  {type?.attachmentAfterDays != null ? `(needed above ${daysWord(type.attachmentAfterDays)})` : "(optional)"}
                </span>
              </Label>
              {file ? (
                <div className="flex items-center gap-2 rounded-lg border px-3 py-2 text-sm">
                  <Paperclip className="size-4 text-muted-foreground" />
                  <span className="min-w-0 flex-1 truncate">{file.name}</span>
                  <Button size="icon-xs" variant="ghost" aria-label="Remove attachment" onClick={() => setFile(null)}>
                    <X className="size-3.5" />
                  </Button>
                </div>
              ) : (
                <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-dashed px-3 py-2 text-sm text-muted-foreground hover:bg-muted/50">
                  <Paperclip className="size-4" /> Attach PDF or image (max 5 MB)
                  <input type="file" accept="application/pdf,image/*" className="sr-only" onChange={(e) => pickFile(e.target.files?.[0] ?? null)} />
                </label>
              )}
            </div>
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={!canSubmit}>
            {apply.isPending ? "Sending…" : p && !issue ? `Apply for ${daysWord(p.days)}` : "Apply"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
