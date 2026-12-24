"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { useCreateRegularization } from "@/features/hrms/attendance/hooks";
import { hrDateTimeToIso, todayIso } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { LIMITS, MESSAGES } from "@/lib/validation/patterns";

const REASON_MIN = 5;

export function RegularizeDialog({
  open,
  onOpenChange,
  defaultDate,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultDate?: string;
}) {
  const create = useCreateRegularization();
  const [date, setDate] = useState(defaultDate ?? todayIso());
  const [inTime, setInTime] = useState("09:30");
  const [outTime, setOutTime] = useState("18:30");
  const [reason, setReason] = useState("");
  const [errors, setErrors] = useState<{ date?: string; reason?: string }>({});

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    const found: typeof errors = {};
    if (!date) found.date = "Choose the date";
    else if (date > todayIso()) found.date = MESSAGES.pastDate;
    const t = reason.trim();
    if (t.length < REASON_MIN) found.reason = t ? MESSAGES.minChars(REASON_MIN) : "Tell your manager what happened";
    setErrors(found);
    if (Object.keys(found).length) return;
    const requestedInAt = hrDateTimeToIso(date, inTime);
    let requestedOutAt = hrDateTimeToIso(date, outTime);
    // An out-time earlier than the in-time means the shift ran past midnight.
    if (requestedOutAt <= requestedInAt) {
      const next = new Date(new Date(`${date}T00:00:00Z`).getTime() + 86_400_000).toISOString().slice(0, 10);
      requestedOutAt = hrDateTimeToIso(next, outTime);
    }
    try {
      await create.mutateAsync({ workDate: date, requestedInAt, requestedOutAt, reason: reason.trim() });
      toast.success("Correction sent for approval");
      setReason("");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Request attendance correction</DialogTitle>
          <DialogDescription>For a missed or wrong punch. Your reporting manager (or HR) will review it.</DialogDescription>
        </DialogHeader>
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="regDate">Date</Label>
              <Input id="regDate" type="date" value={date} max={todayIso()} aria-invalid={!!errors.date || undefined} onChange={(e) => setDate(e.target.value)} required />
              {errors.date ? <p className="text-xs text-destructive">{errors.date}</p> : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="regIn">Punch in</Label>
              <Input id="regIn" type="time" value={inTime} onChange={(e) => setInTime(e.target.value)} required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="regOut">Punch out</Label>
              <Input id="regOut" type="time" value={outTime} onChange={(e) => setOutTime(e.target.value)} required />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="regReason">Reason</Label>
            <Textarea
              id="regReason"
              rows={3}
              value={reason}
              maxLength={LIMITS.reason.max}
              aria-invalid={!!errors.reason || undefined}
              onChange={(e) => {
                setReason(e.target.value);
                if (errors.reason) setErrors((p) => ({ ...p, reason: undefined }));
              }}
              placeholder="e.g. Was at a client site and the phone battery died"
            />
            <div className="flex items-start justify-between gap-2">
              {errors.reason ? <p className="text-xs text-destructive">{errors.reason}</p> : <span />}
              <span className="text-xs tabular-nums text-muted-foreground">
                {reason.length}/{LIMITS.reason.max}
              </span>
            </div>
          </div>
          <DialogFooter>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? "Sending…" : "Send for approval"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
