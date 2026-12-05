"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useDecideCompOff, useDecideLeave } from "@/features/hrms/leave/hooks";
import { getApiErrorMessage } from "@/lib/api-client";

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
  const busy = leave.isPending || compOff.isPending;
  if (!target) return null;
  const reject = target.action === "reject";

  async function submit() {
    if (!target) return;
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
          <Textarea id="decideRemark" rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} maxLength={500} />
          {!reject && target.finalStep === false ? <p className="text-xs text-muted-foreground">After your approval it goes to HR for final approval.</p> : null}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onClose(false)}>
            Back
          </Button>
          <Button variant={reject ? "destructive" : "default"} onClick={submit} disabled={busy || (reject && remark.trim().length < 3)}>
            {busy ? "Saving…" : reject ? "Reject" : "Approve"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
