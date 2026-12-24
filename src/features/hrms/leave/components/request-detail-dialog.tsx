"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Paperclip } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { StatusBadge } from "@/components/status-badge";
import { openAttachment } from "@/features/hrms/leave/api";
import { useCancelLeave } from "@/features/hrms/leave/hooks";
import { STATUS_LABEL, STATUS_TONE, canSelfCancel, daysWord, shortDate } from "@/features/hrms/leave/utils";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { RequestTimeline } from "@/features/hrms/leave/components/request-timeline";
import { getApiErrorMessage } from "@/lib/api-client";
import type { LeaveRequest } from "@/types/entities";

// Full view of one request: dates, day-by-day, reason, document, approvals,
// and Cancel (or Revoke for HR) when it's still allowed.
export function RequestDetailDialog({ request, onClose, asHr = false }: { request: LeaveRequest | null; onClose: () => void; asHr?: boolean }) {
  const cancel = useCancelLeave();
  const [confirming, setConfirming] = useState(false);
  const [reason, setReason] = useState("");
  if (!request) return null;
  const canCancel = asHr ? request.status !== "CANCELLED" && request.status !== "REJECTED" : canSelfCancel(request);
  const counted = request.dayBreakdown.filter((d) => d.weight > 0);

  async function doCancel() {
    try {
      await cancel.mutateAsync({ id: request!.id, reason: reason.trim() || undefined });
      toast.success(asHr ? "Leave revoked — balance restored" : "Leave cancelled");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex flex-wrap items-center gap-2">
            {request.leaveType.name}
            <StatusBadge label={STATUS_LABEL[request.status]} tone={STATUS_TONE[request.status]} />
          </DialogTitle>
          <DialogDescription>
            {request.employee.name} · {request.dateLabel} · {daysWord(request.days)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="flex flex-wrap gap-1.5">
            {request.dayBreakdown.map((d) => (
              <span
                key={d.date}
                className={`rounded-md border px-2 py-0.5 text-xs tabular-nums ${d.weight === 0 ? "text-muted-foreground line-through" : ""}`}
                title={d.nonWorking ? (d.nonWorking === "HOLIDAY" ? d.holidayName ?? "Holiday" : "Weekly off") : d.session}
              >
                {shortDate(d.date)}
                {d.weight === 0.5 ? " ½" : ""}
              </span>
            ))}
          </div>
          {counted.length !== request.dayBreakdown.length ? <p className="-mt-2 text-xs text-muted-foreground">Struck-out days are weekly offs or holidays and aren&apos;t counted.</p> : null}

          <div>
            <p className="text-xs font-medium text-muted-foreground">Reason</p>
            <p className="mt-0.5 whitespace-pre-wrap">{request.reason}</p>
          </div>

          {request.hasAttachment ? (
            <Button size="sm" variant="outline" onClick={() => openAttachment(request.id).catch((e) => toast.error(getApiErrorMessage(e)))}>
              <Paperclip className="size-3.5" /> {request.attachmentName ?? "Attachment"}
            </Button>
          ) : null}

          <div>
            <p className="mb-2 text-xs font-medium text-muted-foreground">Approvals</p>
            <RequestTimeline request={request} />
          </div>

          {confirming ? (
            <div className="space-y-2 rounded-lg border border-danger/30 bg-danger/5 p-3">
              <Label htmlFor="cancelReason">{asHr ? "Why is HR revoking this leave?" : "Reason for cancelling (optional)"}</Label>
              <Textarea id="cancelReason" rows={2} value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} />
              <p className="text-right text-xs tabular-nums text-muted-foreground">{reason.length}/500</p>
            </div>
          ) : null}
        </div>

        <DialogFooter>
          <LeaveTypeChip type={request.leaveType} className="mr-auto self-center" />
          {canCancel ? (
            confirming ? (
              <Button variant="destructive" onClick={doCancel} disabled={cancel.isPending}>
                {cancel.isPending ? "Cancelling…" : asHr ? "Revoke leave" : "Cancel leave"}
              </Button>
            ) : (
              <Button variant="outline" onClick={() => setConfirming(true)}>
                {asHr && request.status === "APPROVED" ? "Revoke" : "Cancel request"}
              </Button>
            )
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
