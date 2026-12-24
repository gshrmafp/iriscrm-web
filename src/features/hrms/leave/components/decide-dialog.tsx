"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDecideCompOff, useDecideLeave } from "@/features/hrms/leave/hooks";
import { getApiErrorMessage } from "@/lib/api-client";
import { LIMITS, MESSAGES } from "@/lib/validation/patterns";

export interface DecideTarget {
  kind: "leave" | "compoff";
  id: string;
  action: "approve" | "reject";
  title: string;
  description: string;
  finalStep?: boolean; // false when approval only moves it on to HR
}

export function DecideDialog({ target, onClose }: { target: DecideTarget | null; onClose: (decided?: boolean) => void }) {
  const leave = useDecideLeave();
  const compOff = useDecideCompOff();
  const [remark, setRemark] = useState("");
  const [error, setError] = useState<string | null>(null);
  const busy = leave.isPending || compOff.isPending;
  if (!target) return null;
  const reject = target.action === "reject";

  async function submit() {
    if (!target) return;
    const t = remark.trim();
    if (reject && t.length < LIMITS.reason.min) {
      setError(t ? MESSAGES.minChars(LIMITS.reason.min) : "Tell the employee why it's rejected");
      return;
    }
    setError(null);
    try {
      const vars = { id: target.id, action: target.action, remark: remark.trim() || undefined };
      const result = target.kind === "leave" ? await leave.mutateAsync(vars) : await compOff.mutateAsync(vars);
      toast.success(reject ? "Rejected" : result.status === "PENDING_HR" ? "Approved — sent on to HR" : "Approved");
      onClose(true);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(open) => !open && onClose(false)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{target.title}</DialogTitle>
          <DialogDescription>{target.description}</DialogDescription>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="decideRemark">{reject ? "Reason (shared with the employee)" : "Note to the employee (optional)"}</Label>
          <Textarea
            id="decideRemark"
            rows={3}
            value={remark}
            aria-invalid={!!error || undefined}
            onChange={(e) => {
              setRemark(e.target.value);
              if (error) setError(null);
            }}
            maxLength={LIMITS.reason.max}
          />
          <div className="flex items-start justify-between gap-2">
            {error ? <p className="text-xs text-destructive">{error}</p> : <span />}
            <span className="text-xs tabular-nums text-muted-foreground">
              {remark.length}/{LIMITS.reason.max}
            </span>
          </div>
          {!reject && target.finalStep === false ? <p className="text-xs text-muted-foreground">After your approval it goes to HR for final approval.</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)}>
            Back
          </Button>
          <Button variant={reject ? "destructive" : "default"} onClick={submit} disabled={busy}>
            {busy ? "Saving…" : reject ? "Reject" : "Approve"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
