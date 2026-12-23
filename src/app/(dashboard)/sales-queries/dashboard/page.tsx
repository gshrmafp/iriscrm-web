"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CalendarClock, Flag, History, Hourglass, Layers, MessageCircleQuestion, Percent, Wallet } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge, queryPriorityTone, salesQueryStatusTone } from "@/components/status-badge";
import { DateRangeFilter, type DateRangeValue } from "@/components/dashboard/date-range-filter";
import { SectionCard, StatCard } from "@/components/dashboard/stat-primitives";
import { useDashboardStats } from "@/features/sales-queries/hooks";
import { STATUS_LABELS, STATUS_ORDER } from "@/features/sales-queries/constants";
import type { DashboardStats } from "@/features/sales-queries/api";
import { formatINR, formatINRCompact } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { QueryPriority, SalesQueryStatus } from "@/types/entities";

const CLOSED_STATUSES: SalesQueryStatus[] = ["WON", "LOST", "CANCELLED", "CLOSED"];
const OPEN_STATUSES = STATUS_ORDER.filter((s) => !CLOSED_STATUSES.includes(s));
const PRIORITY_ORDER: QueryPriority[] = ["URGENT", "HIGH", "MEDIUM", "LOW"];
const PRIORITY_LABELS: Record<QueryPriority, string> = { URGENT: "Urgent", HIGH: "High", MEDIUM: "Medium", LOW: "Low" };

// Status tone → the small dot / bar colour used in the breakdowns.
const TONE_DOT: Record<string, string> = {
  success: "bg-success-solid",
  danger: "bg-danger-solid",
  warning: "bg-warning-solid",
  info: "bg-info-solid",
  neutral: "bg-muted-foreground/50",
};

const nf = (n: number) => n.toLocaleString("en-IN");
const pct = (part: number, whole: number) => (whole > 0 ? Math.round((part / whole) * 100) : 0);

export default function SalesQueryDashboardPage() {
  const [dateRange, setDateRange] = useState<DateRangeValue>({});
  const { data, isLoading } = useDashboardStats({
    fromDate: dateRange.dateFrom,
    toDate: dateRange.dateTo,
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Sales query dashboard"
        description="Pipeline and follow-up health for sales queries you can see."
        actions={<DateRangeFilter value={dateRange} onChange={setDateRange} />}
      />
      {isLoading || !data ? <DashboardSkeleton /> : <DashboardBody data={data} />}
    </div>
  );
}

function DashboardBody({ data }: { data: DashboardStats }) {
  const { summary, byStatus, byPriority, recentlyUpdated } = data;
  const closedCount = summary.wonQueries + summary.lostQueries;

  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Total queries"
          value={summary.totalQueries}
          icon={MessageCircleQuestion}
          tone="neutral"
          footer={`${nf(summary.todayVisits)} customer visit${summary.todayVisits === 1 ? "" : "s"} today`}
        />
        <StatCard
          label="Open queries"
          value={summary.openQueries}
          icon={Hourglass}
          tone="neutral"
          footer={`${pct(summary.openQueries, summary.totalQueries)}% of all queries`}
        />
        <StatCard
          label="Win rate"
          value={`${summary.conversionRate}%`}
          icon={Percent}
          tone="neutral"
          footer={closedCount ? `${nf(summary.wonQueries)} won · ${nf(summary.lostQueries)} lost` : "No won or lost queries yet"}
        />
        <StatCard
          label="Pipeline value"
          value={formatINRCompact(summary.totalEstimatedValue)}
          valueTitle={formatINR(summary.totalEstimatedValue)}
          icon={Wallet}
          tone="neutral"
          footer={`Customer budget ${formatINRCompact(summary.totalBudget)}`}
        />
      </div>

      <div className="grid grid-cols-1 items-start gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <StatusBreakdown byStatus={byStatus} total={summary.totalQueries} />
        <div className="space-y-4">
          <PriorityBreakdown byPriority={byPriority} />
          <FollowUpHealth pending={summary.pendingFollowUps} overdue={summary.overdueFollowUps} visits={summary.todayVisits} />
        </div>
      </div>

      <RecentlyUpdated items={recentlyUpdated} />
    </>
  );
}

function StatusBreakdown({ byStatus, total }: { byStatus: DashboardStats["byStatus"]; total: number }) {
  const counts = new Map(byStatus.map((s) => [s.status, s.count]));
  const max = Math.max(1, ...byStatus.map((s) => s.count));
  const groups = [
    { title: "Open pipeline", statuses: OPEN_STATUSES },
    { title: "Closed", statuses: CLOSED_STATUSES },
  ];
  return (
    <SectionCard title="Queries by status" icon={Layers} action={<span className="text-[13px] text-muted-foreground">{nf(total)} total</span>}>
      <div className="space-y-5">
        {groups.map((group) => {
          const groupTotal = group.statuses.reduce((sum, s) => sum + (counts.get(s) ?? 0), 0);
          return (
            <div key={group.title}>
              <div className="mb-1.5 flex items-center justify-between text-2xs font-semibold uppercase tracking-wide text-muted-foreground">
                <span>{group.title}</span>
                <span className="tabular-nums">{nf(groupTotal)}</span>
              </div>
              <ul className="divide-y divide-divider">
                {group.statuses.map((status) => {
                  const count = counts.get(status) ?? 0;
                  const tone = salesQueryStatusTone(status);
                  return (
                    <li key={status}>
                      <Link
                        href={`/sales-queries?status=${status}`}
                        className="group grid grid-cols-[minmax(0,11rem)_minmax(0,1fr)_3.5rem_2.75rem] items-center gap-3 rounded-sm py-2 text-[13px] outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring sm:px-1"
                      >
                        <span className="flex min-w-0 items-center gap-2">
                          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", TONE_DOT[tone])} />
                          <span className="truncate group-hover:text-primary">{STATUS_LABELS[status]}</span>
                        </span>
                        <span className="h-1.5 overflow-hidden rounded-full bg-muted">
                          <span
                            className={cn("block h-full rounded-full", CLOSED_STATUSES.includes(status) ? TONE_DOT[tone] : "bg-primary")}
                            style={{ width: `${count ? Math.max(2, (count / max) * 100) : 0}%` }}
                          />
                        </span>
                        <span className="text-right font-semibold tabular-nums">{nf(count)}</span>
                        <span className="text-right text-xs text-muted-foreground tabular-nums">{pct(count, total)}%</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>
    </SectionCard>
  );
}

function PriorityBreakdown({ byPriority }: { byPriority: DashboardStats["byPriority"] }) {
  const counts = new Map(byPriority.map((p) => [p.priority, p.count]));
  const total = byPriority.reduce((sum, p) => sum + p.count, 0);
  return (
    <SectionCard title="By priority" icon={Flag}>
      {/* One stacked bar, then the rows. */}
      <div className="mb-3 flex h-2 overflow-hidden rounded-full bg-muted">
        {PRIORITY_ORDER.map((p) => (
          <span key={p} className={cn("h-full", TONE_DOT[queryPriorityTone(p)])} style={{ width: `${pct(counts.get(p) ?? 0, total)}%` }} />
        ))}
      </div>
      <ul className="divide-y divide-divider">
        {PRIORITY_ORDER.map((p) => {
          const count = counts.get(p) ?? 0;
          return (
            <li key={p}>
              <Link
                href={`/sales-queries?priority=${p}`}
                className="group flex items-center gap-2 rounded-sm py-2 text-[13px] outline-none hover:bg-muted/50 focus-visible:ring-2 focus-visible:ring-ring sm:px-1"
              >
                <span aria-hidden className={cn("size-2 shrink-0 rounded-full", TONE_DOT[queryPriorityTone(p)])} />
                <span className="flex-1 group-hover:text-primary">{PRIORITY_LABELS[p]}</span>
                <span className="font-semibold tabular-nums">{nf(count)}</span>
                <span className="w-10 text-right text-xs text-muted-foreground tabular-nums">{pct(count, total)}%</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </SectionCard>
  );
}

function FollowUpHealth({ pending, overdue, visits }: { pending: number; overdue: number; visits: number }) {
  const overduePct = pct(overdue, pending);
  return (
    <SectionCard title="Follow-ups" icon={CalendarClock}>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-md border bg-border">
        <div className="bg-card px-3.5 py-3">
          <p className="text-xs text-muted-foreground">Pending</p>
          <p className="mt-1 text-xl font-semibold tabular-nums">{nf(pending)}</p>
        </div>
        <div className="bg-card px-3.5 py-3">
          <p className="text-xs text-muted-foreground">Overdue</p>
          <p className={cn("mt-1 text-xl font-semibold tabular-nums", overdue > 0 && "text-danger")}>{nf(overdue)}</p>
        </div>
      </div>
      <div className="mt-3 space-y-1.5">
        <div className="flex justify-between text-xs text-muted-foreground">
          <span>Overdue share of pending</span>
          <span className="tabular-nums">{overduePct}%</span>
        </div>
        <div className="h-1.5 overflow-hidden rounded-full bg-muted">
          <span className="block h-full rounded-full bg-danger-solid" style={{ width: `${overduePct}%` }} />
        </div>
        <p className="pt-1 text-xs text-muted-foreground">
          <span className="font-medium text-foreground tabular-nums">{nf(visits)}</span> customer visit{visits === 1 ? "" : "s"} scheduled today
        </p>
      </div>
    </SectionCard>
  );
}

function RecentlyUpdated({ items }: { items: DashboardStats["recentlyUpdated"] }) {
  const router = useRouter();
  return (
    <Card className="gap-0 py-0">
      <CardHeader className="items-center border-b py-4">
        <CardTitle className="flex items-center gap-2 text-[15px] font-semibold">
          <History className="size-4 text-muted-foreground" />
          Recently updated
        </CardTitle>
        <CardAction className="self-center">
          <Link href="/sales-queries" className="text-[13px] font-medium text-primary hover:underline">
            View all
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent className="px-0">
        {items.length === 0 ? (
          <p className="px-6 py-10 text-center text-sm text-muted-foreground">Nothing updated in this period.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-[13px]">
              <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-6 py-2 font-medium">Customer</th>
                  <th className="px-3 py-2 font-medium">Owner</th>
                  <th className="px-3 py-2 font-medium">Priority</th>
                  <th className="px-3 py-2 font-medium">Status</th>
                  <th className="px-6 py-2 text-right font-medium">Updated</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-divider">
                {items.map((q) => (
                  <tr
                    key={q.id}
                    tabIndex={0}
                    onClick={() => router.push(`/sales-queries/${q.id}`)}
                    onKeyDown={(e) => e.key === "Enter" && router.push(`/sales-queries/${q.id}`)}
                    className="cursor-pointer outline-none hover:bg-muted/40 focus-visible:bg-muted/40"
                  >
                    <td className="px-6 py-2.5">
                      <p className="font-medium">{q.customerName}</p>
                      <p className="text-xs text-muted-foreground">{q.refNo}</p>
                    </td>
                    <td className="px-3 py-2.5 text-muted-foreground">{q.owner?.name ?? "—"}</td>
                    <td className="px-3 py-2.5">
                      <span className="inline-flex items-center gap-1.5">
                        <span aria-hidden className={cn("size-1.5 rounded-full", TONE_DOT[queryPriorityTone(q.priority)])} />
                        {PRIORITY_LABELS[q.priority]}
                      </span>
                    </td>
                    <td className="px-3 py-2.5">
                      <StatusBadge label={STATUS_LABELS[q.status]} tone={salesQueryStatusTone(q.status)} />
                    </td>
                    <td className="px-6 py-2.5 text-right text-muted-foreground tabular-nums" title={new Date(q.updatedAt).toLocaleString("en-IN")}>
                      {new Date(q.updatedAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <>
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-[124px] rounded-lg" />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
        <Skeleton className="h-[520px] rounded-lg" />
        <div className="space-y-4">
          <Skeleton className="h-[240px] rounded-lg" />
          <Skeleton className="h-[200px] rounded-lg" />
        </div>
      </div>
      <Skeleton className="h-[320px] rounded-lg" />
    </>
  );
}

