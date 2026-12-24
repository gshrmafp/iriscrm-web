"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Briefcase } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/status-badge";
import { useCancelCompOff, useClaimCompOff, useCompOff } from "@/features/hrms/leave/hooks";
import { STATUS_LABEL, STATUS_TONE, daysWord, isPending, longDate } from "@/features/hrms/leave/utils";
import { formatDuration } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { MESSAGES } from "@/lib/validation/patterns";
import type { CompOffEligibleDay } from "@/types/entities";

function ClaimDialog({ day, onClose }: { day: CompOffEligibleDay; onClose: () => void }) {
  const claim = useClaimCompOff();
  const [reason, setReason] = useState("");
  async function submit() {
    try {
      await claim.mutateAsync({ workDate: day.date, reason: reason.trim() });
      toast.success("Comp-off claim sent for approval");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Claim comp-off</DialogTitle>
          <DialogDescription>
            {longDate(day.date)} · {day.reason === "HOLIDAY" ? day.holidayName ?? "Holiday" : "Weekly off"} · worked {formatDuration(day.workedMinutes)} → earns {daysWord(day.days)}
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="coReason">What did you work on?</Label>
          <Textarea id="coReason" rows={3} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Site installation at client office" maxLength={500} />
              <div className="flex items-start justify-between gap-2">
                {reason.length > 0 && reason.trim().length < 3 ? (
                  <p className="text-xs text-destructive">{MESSAGES.minChars(3)}</p>
                ) : (
                  <span />
                )}
                <span className="text-xs tabular-nums text-muted-foreground">
                  {reason.length}/500
                </span>
              </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={claim.isPending || reason.trim().length < 3}>
            {claim.isPending ? "Sending…" : "Send claim"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Off days you worked (claimable for 30 days) and your past claims.
export function CompOffPanel() {
  const { data, isLoading } = useCompOff();
  const cancel = useCancelCompOff();
  const [claiming, setClaiming] = useState<CompOffEligibleDay | null>(null);
  if (isLoading || !data) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;
  return (
    <div className="space-y-5">
      <div>
        <p className="mb-2 text-sm font-medium">Off days you worked</p>
        {data.eligible.length === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-5 text-center text-sm text-muted-foreground">
            Nothing to claim. Worked on a weekly off or holiday in the last 30 days? It shows up here once your punches are recorded.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {data.eligible.map((d) => (
              <li key={d.date} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <Briefcase className="size-4 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{longDate(d.date)}</p>
                  <p className="text-xs text-muted-foreground">
                    {d.reason === "HOLIDAY" ? d.holidayName ?? "Holiday" : "Weekly off"} · worked {formatDuration(d.workedMinutes)}
                  </p>
                </div>
                <Button size="sm" variant="outline" onClick={() => setClaiming(d)}>
                  Claim {daysWord(d.days)}
                </Button>
              </li>
            ))}
          </ul>
        )}
      </div>
      <div>
        <p className="mb-2 text-sm font-medium">Your claims</p>
        {data.claims.length === 0 ? (
          <p className="text-sm text-muted-foreground">No claims yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {data.claims.map((c) => (
              <li key={c.id} className="flex flex-wrap items-center gap-3 px-4 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {longDate(c.workDate)} <span className="font-normal text-muted-foreground">· {daysWord(c.days)}</span>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">{c.reason}</p>
                  {c.managerRemark || c.hrRemark ? <p className="text-xs">“{c.hrRemark ?? c.managerRemark}”</p> : null}
                </div>
                <StatusBadge label={STATUS_LABEL[c.status]} tone={STATUS_TONE[c.status]} />
                {isPending(c.status) ? (
                  <Button
                    size="xs"
                    variant="ghost"
                    disabled={cancel.isPending}
                    onClick={() => cancel.mutateAsync(c.id).then(() => toast.success("Claim withdrawn")).catch((e) => toast.error(getApiErrorMessage(e)))}
                  >
                    Withdraw
                  </Button>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </div>
      {claiming ? <ClaimDialog day={claiming} onClose={() => setClaiming(null)} /> : null}
    </div>
  );
}
