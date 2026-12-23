"use client";

import Link from "next/link";
import { Palmtree } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useMyBalances } from "@/features/hrms/leave/hooks";
import { currentYear, formatDays } from "@/features/hrms/leave/utils";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";

// Compact balance strip for the My Attendance page.
export function LeaveBalanceSummaryCard() {
  const { data = [], isLoading } = useMyBalances(currentYear());
  const tracked = data.filter((b) => b.tracksBalance);
  const pending = data.reduce((s, b) => s + b.pending, 0);
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={Palmtree}
        title="Leave balance"
        subtitle={pending ? `${formatDays(pending)} day${pending === 1 ? "" : "s"} waiting for approval` : undefined}
        right={
          <Link href="/hr/leave" className="text-[13px] font-medium text-primary hover:underline">
            Apply leave
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-px bg-border sm:grid-cols-4">
        {isLoading ? (
          <p className="col-span-full bg-card px-5 py-4 text-sm text-muted-foreground">Loading…</p>
        ) : (
          tracked.map((b) => (
            <div key={b.leaveType.id} className="bg-card px-4 py-3">
              <p className="flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                <span className="size-2 rounded-full" style={{ backgroundColor: b.leaveType.color }} />
                {b.leaveType.code}
              </p>
              <p className="mt-0.5 text-xl font-semibold tabular-nums">{formatDays(b.available)}</p>
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
