"use client";

import { CalendarPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { formatDays } from "@/features/hrms/leave/utils";
import type { LeaveBalance } from "@/types/entities";

function nextCreditLabel(b: LeaveBalance) {
  const perMonth = b.leaveType.accrualPerMonth;
  if (!perMonth) return null;
  const now = new Date();
  const next = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  return `+${formatDays(perMonth)} on ${next.toLocaleDateString("en-IN", { day: "numeric", month: "short" })}`;
}

// One card per leave type with a balance (CL, SL, EL, comp-off), then a
// compact row for the rest (LOP, WFH, maternity…) showing what was used.
export function BalanceCards({ balances, isLoading, onApply }: { balances?: LeaveBalance[]; isLoading?: boolean; onApply?: (leaveTypeId: string) => void }) {
  if (isLoading || !balances) {
    return (
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-32 rounded-xl" />
        ))}
      </div>
    );
  }
  const tracked = balances.filter((b) => b.tracksBalance);
  const others = balances.filter((b) => !b.tracksBalance);
  return (
    <div className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {tracked.map((b) => {
          const credited = b.balance + b.used;
          const pct = credited > 0 ? Math.max(0, Math.min(100, (b.available / credited) * 100)) : 0;
          const next = nextCreditLabel(b);
          return (
            <Card key={b.leaveType.id} className="relative gap-0 overflow-hidden p-4">
              <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: b.leaveType.color }} />
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{b.leaveType.name}</p>
                  <p className="text-[11px] text-muted-foreground">{b.leaveType.code}{next ? ` · ${next}` : ""}</p>
                </div>
                {onApply ? (
                  <Button size="icon-sm" variant="ghost" aria-label={`Apply ${b.leaveType.name}`} onClick={() => onApply(b.leaveType.id)}>
                    <CalendarPlus className="size-4" />
                  </Button>
                ) : null}
              </div>
              <p className="mt-2 text-3xl font-semibold tabular-nums" style={{ color: b.available < 0 ? "var(--danger)" : undefined }}>
                {formatDays(b.available)}
                <span className="ml-1 text-sm font-normal text-muted-foreground">available</span>
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full" style={{ width: `${pct}%`, backgroundColor: b.leaveType.color }} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground tabular-nums">
                <span>Used {formatDays(b.used)}</span>
                {b.pending ? <span className="text-warning-foreground dark:text-warning">Pending {formatDays(b.pending)}</span> : null}
                {b.opening ? <span>Carried {formatDays(b.opening)}</span> : null}
                {b.lapsed && b.leaveType.kind === "COMP_OFF" ? <span>Expired {formatDays(b.lapsed)}</span> : null}
              </div>
            </Card>
          );
        })}
      </div>
      {others.length ? (
        <div className="flex flex-wrap gap-2">
          {others.map((b) => (
            <button
              key={b.leaveType.id}
              type="button"
              onClick={() => onApply?.(b.leaveType.id)}
              className="inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 text-xs transition-colors hover:bg-muted"
            >
              <span className="size-2 rounded-full" style={{ backgroundColor: b.leaveType.color }} />
              <span className="font-medium">{b.leaveType.name}</span>
              <span className="text-muted-foreground tabular-nums">
                {formatDays(b.used)} used{b.pending ? ` · ${formatDays(b.pending)} pending` : ""}
              </span>
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
