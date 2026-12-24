"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useMarkOpportunityLost } from "@/features/opportunities/hooks";
import { getApiErrorMessage } from "@/lib/api-client";
import { LIMITS, MESSAGES } from "@/lib/validation/patterns";

export function MarkOpportunityLostDialog({
  opportunityId,
  triggerRender,
  triggerContent,
}: {
  opportunityId: string;
  /** Custom trigger element (e.g. a compact icon button for use inside a card) — defaults to a plain destructive Button. */
  triggerRender?: React.ReactElement;
  triggerContent?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const markLost = useMarkOpportunityLost(opportunityId);

  async function onConfirm() {
    const t = reason.trim();
    if (t.length < LIMITS.reason.min) {
      setError(t ? MESSAGES.minChars(LIMITS.reason.min) : "Enter the reason");
      return;
    }
    setError(null);
    try {
      await markLost.mutateAsync({ reason: t });
      toast.success("Opportunity marked lost");
      setOpen(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger render={triggerRender ?? <Button variant="destructive" />}>
        {triggerContent ?? "Mark lost"}
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Mark opportunity as lost</DialogTitle>
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="reason">Reason</Label>
          <Textarea
            id="reason"
            rows={3}
            value={reason}
            maxLength={LIMITS.reason.max}
            aria-invalid={!!error || undefined}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError(null);
            }}
            placeholder="Lost to competitor"
          />
          <div className="flex items-start justify-between gap-2">
            {error ? <p className="text-xs text-destructive">{error}</p> : <span />}
            <span className="text-xs tabular-nums text-muted-foreground">
              {reason.length}/{LIMITS.reason.max}
            </span>
          </div>
        </div>
        <DialogFooter>
          <Button
            variant="destructive"
            onClick={onConfirm}
            disabled={markLost.isPending}
          >
            {markLost.isPending ? "Saving…" : "Confirm lost"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
