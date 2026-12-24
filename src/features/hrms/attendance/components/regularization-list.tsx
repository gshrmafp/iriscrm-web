"use client";

import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { useDecideRegularization } from "@/features/hrms/attendance/hooks";
import { formatDayLabel, formatTime } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import type { RegularizationRequest, RegularizationStatus } from "@/types/entities";
import { ExpandableText } from "@/components/ui/expandable-text";

export const REG_STATUS_TONE: Record<RegularizationStatus, "warning" | "success" | "danger" | "neutral"> = {
  PENDING: "warning",
  APPROVED: "success",
  REJECTED: "danger",
  CANCELLED: "neutral",
};

export function MyRegularizationList({ items, limit }: { items: RegularizationRequest[]; limit?: number }) {
  const decide = useDecideRegularization();
  const rows = limit ? items.slice(0, limit) : items;
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">No correction requests yet.</p>;
  return (
    <ul className="divide-y rounded-xl border">
      {rows.map((r) => (
        <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-2.5">
          <div className="min-w-0 flex-1">
            <p className="text-sm font-medium">
              {formatDayLabel(r.workDate)} · {formatTime(r.requestedInAt)}–{formatTime(r.requestedOutAt)}
            </p>
            <ExpandableText text={r.reason} lines={1} size="xs" />
            {r.status !== "PENDING" && r.decidedByName ? (
              <p className="text-xs text-muted-foreground">
                {r.status === "APPROVED" ? "Approved" : r.status === "REJECTED" ? "Rejected" : "Closed"} by {r.decidedByName}
                {r.decisionRemark ? ` — “${r.decisionRemark}”` : ""}
              </p>
            ) : r.status === "PENDING" ? (
              <p className="text-xs text-muted-foreground">Waiting for {r.approverName ?? "HR"}</p>
            ) : null}
          </div>
          <StatusBadge label={r.status.charAt(0) + r.status.slice(1).toLowerCase()} tone={REG_STATUS_TONE[r.status]} />
          {r.status === "PENDING" ? (
            <Button
              size="xs"
              variant="ghost"
              disabled={decide.isPending}
              onClick={async () => {
                try {
                  await decide.mutateAsync({ id: r.id, action: "cancel" });
                  toast.success("Request cancelled");
                } catch (error) {
                  toast.error(getApiErrorMessage(error));
                }
              }}
            >
              Cancel
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}
