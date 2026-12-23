"use client";

import { useState } from "react";
import Link from "next/link";
import { Users, Target, Wallet, TrendingUp, Layers, Trophy, ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { DateRangeFilter, type DateRangeValue } from "@/components/dashboard/date-range-filter";
import {
  SectionCard,
  StatCard,
  computeTrend,
  joinFooter,
  relativeTime,
} from "@/components/dashboard/stat-primitives";
import { useAuth } from "@/features/auth/AuthProvider";
import { useLeadJourneySummary, useLeads } from "@/features/leads/hooks";
import {
  TeamPerformanceTable,
  useTeamPerformanceRoster,
  type TeamPerformanceRosterRow,
} from "@/features/leads/components/team-performance-table";
import { useOpportunities, useOpportunityPipelineSummary } from "@/features/opportunities/hooks";
import type { JourneyRecentLead, JourneyStageSummary } from "@/features/leads/api";
import { isManagerOrAbove } from "@/lib/permissions";
import { cn } from "@/lib/utils";
import { formatINR, formatINRCompact } from "@/lib/format";
import type { LeadStageFilter } from "@/types/entities";

// Per-stage presentation for the 7-stage Lead Journey — same labels as the
// Leads list (leads/page.tsx). Colours come from chart/status tokens so the
// pipeline follows the admin-chosen brand theme.
const STAGE_META: Record<LeadStageFilter, { label: string; dot: string }> = {
  NEW_LEAD: { label: "New Visit / Lead", dot: "bg-chart-1" },
  CONTACTED: { label: "Contacted", dot: "bg-chart-6" },
  QUALIFIED: { label: "Qualified", dot: "bg-chart-2" },
  QUOTATION: { label: "Quotation", dot: "bg-chart-3" },
  MEETING: { label: "Meeting", dot: "bg-chart-4" },
  PURCHASE_ORDER: { label: "PO (Won)", dot: "bg-success" },
  LOST: { label: "Lost", dot: "bg-danger" },
};

// Journey stages overlap (a lead counts in every stage it reached), so bars are
// scaled to the busiest stage rather than shown as a share of the total.
function StageColumn({ stage, max }: { stage: JourneyStageSummary; max: number }) {
  const meta = STAGE_META[stage.stage];
  const width = max > 0 ? Math.max(stage.count > 0 ? 3 : 0, Math.round((stage.count / max) * 100)) : 0;
  return (
    <Link
      href={`/leads?stage=${stage.stage}`}
      className="group/stage flex min-w-0 flex-col gap-1.5 rounded-md px-3 py-2 transition-colors hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
    >
      <span className="flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground">
        <span className={cn("size-2 shrink-0 rounded-full", meta.dot)} aria-hidden />
        <span className="truncate">{meta.label}</span>
      </span>
      <span className="text-[22px] leading-7 font-semibold tracking-tight tabular-nums">{stage.count.toLocaleString("en-IN")}</span>
      <span className="text-xs text-muted-foreground tabular-nums" title={stage.value ? formatINR(stage.value) : undefined}>
        {stage.value ? formatINRCompact(stage.value) : "No value yet"}
      </span>
      <span className="h-1 overflow-hidden rounded-xs bg-muted" aria-hidden>
        <span className={cn("block h-full rounded-xs", meta.dot)} style={{ width: `${width}%` }} />
      </span>
    </Link>
  );
}

const OUTCOME_STAGES: LeadStageFilter[] = ["PURCHASE_ORDER", "LOST"];

function PipelineStrip({ stages }: { stages: JourneyStageSummary[] }) {
  const max = Math.max(0, ...stages.map((s) => s.count));
  const open = stages.filter((s) => !OUTCOME_STAGES.includes(s.stage));
  const outcomes = stages.filter((s) => OUTCOME_STAGES.includes(s.stage));
  const group = (title: string, items: JourneyStageSummary[], cols: string) => (
    <div className="min-w-0">
      <p className="mb-1 px-3 text-2xs font-semibold tracking-wider text-muted-foreground uppercase">{title}</p>
      <div className={cn("grid divide-x divide-divider", cols)}>
        {items.map((stage) => (
          <StageColumn key={stage.stage} stage={stage} max={max} />
        ))}
      </div>
    </div>
  );
  return (
    <div className="-mx-3 overflow-x-auto">
      <div className="grid min-w-[860px] grid-cols-[5fr_2fr] gap-3">
        {group("Open pipeline", open, "grid-cols-5")}
        <div className="border-l-2 border-border pl-3">{group("Outcomes", outcomes, "grid-cols-2")}</div>
      </div>
    </div>
  );
}

function recentLeadLabel(lead: JourneyRecentLead) {
  return lead.contactName || lead.companyName || lead.refNo;
}

function StageRecentLeadsCard({ stage }: { stage: JourneyStageSummary }) {
  const meta = STAGE_META[stage.stage];

  return (
    <Card size="sm" className="h-full">
      <CardHeader className="items-center border-b border-divider">
        <CardTitle className="flex min-w-0 items-center gap-2 text-[13px] font-semibold">
          <span className={cn("size-2 shrink-0 rounded-full", meta.dot)} aria-hidden />
          <span className="truncate">{meta.label}</span>
          <span className="rounded-sm bg-muted px-1.5 text-xs font-medium text-muted-foreground tabular-nums">
            {stage.count.toLocaleString("en-IN")}
          </span>
        </CardTitle>
        <CardAction className="self-center">
          <Link
            href={`/leads?stage=${stage.stage}`}
            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
          >
            View all <ArrowRight className="size-3" />
          </Link>
        </CardAction>
      </CardHeader>
      <CardContent>
        {stage.recentLeads.length === 0 ? (
          <p className="py-6 text-center text-xs text-muted-foreground">No leads in this stage yet.</p>
        ) : (
          <ul className="-mx-1">
            {stage.recentLeads.map((lead) => (
              <li key={lead.id}>
                <Link
                  href={`/leads/${lead.id}`}
                  className="flex h-8 items-center justify-between gap-2 rounded-sm px-1 text-[13px] transition-colors hover:bg-surface-hover"
                >
                  <span className="truncate">{recentLeadLabel(lead)}</span>
                  <span className="shrink-0 text-xs text-muted-foreground">{relativeTime(new Date(lead.updatedAt).getTime())}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

const TEAM_PREVIEW_ROWS = 10;

// First 10 people on the Dashboard; "View all" / "View more" open the full,
// paginated page with the same date range.
function TeamPerformanceSection({ rows, dateRange }: { rows: TeamPerformanceRosterRow[]; dateRange: DateRangeValue }) {
  const query = new URLSearchParams(
    Object.entries(dateRange).filter((entry): entry is [string, string] => Boolean(entry[1])),
  ).toString();
  const href = `/dashboard/team-performance${query ? `?${query}` : ""}`;
  const hidden = rows.length - TEAM_PREVIEW_ROWS;

  return (
    <SectionCard
      title="Team performance"
      icon={Trophy}
      action={
        <Link href={href} className={buttonVariants({ variant: "ghost", size: "sm" })}>
          View all →
        </Link>
      }
    >
      <TeamPerformanceTable rows={rows.slice(0, TEAM_PREVIEW_ROWS)} />
      {hidden > 0 ? (
        <div className="mt-3 flex justify-center border-t border-divider pt-3">
          <Link href={href} className={buttonVariants({ variant: "outline", size: "sm" })}>
            View more · {hidden} more {hidden === 1 ? "person" : "people"}
          </Link>
        </div>
      ) : null}
    </SectionCard>
  );
}

export default function DashboardPage() {
  const { user } = useAuth();
  const isManager = isManagerOrAbove(user?.role);
  const [dateRange, setDateRange] = useState<DateRangeValue>({});

  // Real week-over-week windows (no fabricated numbers) — used to compute
  // genuine trend chips for the count-based KPIs below. Deliberately
  // independent of the selected date-range filter, which narrows the KPI
  // totals themselves rather than this trend comparison. useState's lazy
  // initializer (not useMemo, which must stay pure) is the sanctioned place
  // for this one-time impure `Date.now()` read.
  const [sevenDaysAgoIso] = useState(() => new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString());
  const [fourteenDaysAgoIso] = useState(() => new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString());

  const { data: newLeadsPage, dataUpdatedAt: leadsUpdatedAt } = useLeads({
    status: "NEW",
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
    pageSize: 1,
  });
  const { data: newLeadsThisWeek } = useLeads({ status: "NEW", dateFrom: sevenDaysAgoIso, pageSize: 1 });
  const { data: newLeadsPrevWeek } = useLeads({
    status: "NEW",
    dateFrom: fourteenDaysAgoIso,
    dateTo: sevenDaysAgoIso,
    pageSize: 1,
  });

  const { data: pipelineSummary, dataUpdatedAt: pipelineUpdatedAt } = useOpportunityPipelineSummary({
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
  });
  const { data: oppsThisWeek } = useOpportunities({ dateFrom: sevenDaysAgoIso, pageSize: 1 });
  const { data: oppsPrevWeek } = useOpportunities({
    dateFrom: fourteenDaysAgoIso,
    dateTo: sevenDaysAgoIso,
    pageSize: 1,
  });

  const { data: journeySummary, dataUpdatedAt: journeyUpdatedAt } = useLeadJourneySummary({
    dateFrom: dateRange.dateFrom,
    dateTo: dateRange.dateTo,
  });

  const { rows: teamPerformanceRows } = useTeamPerformanceRoster(
    { dateFrom: dateRange.dateFrom, dateTo: dateRange.dateTo },
    { enabled: isManager },
  );

  const openLeads = newLeadsPage?.total ?? 0;
  const openOpportunitiesCount = pipelineSummary?.openCount ?? 0;
  const pipelineValue = pipelineSummary?.pipelineValue ?? 0;
  const weightedForecast = pipelineSummary?.weightedForecast ?? 0;
  const stages = journeySummary?.stages ?? [];
  const totalStageCount = journeySummary?.total ?? 0;
  const leadsTrend = computeTrend(newLeadsThisWeek?.total ?? 0, newLeadsPrevWeek?.total ?? 0);
  const oppsTrend = computeTrend(oppsThisWeek?.total ?? 0, oppsPrevWeek?.total ?? 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description="Pipeline and forecast snapshot across leads and opportunities."
        actions={<DateRangeFilter value={dateRange} onChange={setDateRange} />}
      />

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Open leads"
          value={openLeads}
          icon={Users}
          tone="primary"
          trend={leadsTrend}
          footer={joinFooter(`${newLeadsThisWeek?.total ?? 0} new this week`, `Updated ${relativeTime(leadsUpdatedAt)}`)}
        />
        <StatCard
          label="Open opportunities"
          value={openOpportunitiesCount}
          icon={Target}
          tone="info"
          trend={oppsTrend}
          footer={joinFooter(`${oppsThisWeek?.total ?? 0} created this week`, `Updated ${relativeTime(pipelineUpdatedAt)}`)}
        />
        <StatCard
          label="Pipeline value"
          value={formatINRCompact(pipelineValue)}
          valueTitle={formatINR(pipelineValue)}
          icon={Wallet}
          tone="success"
          footer={`Updated ${relativeTime(pipelineUpdatedAt)}`}
        />
        <StatCard
          label="Weighted forecast"
          value={formatINRCompact(weightedForecast)}
          valueTitle={formatINR(weightedForecast)}
          icon={TrendingUp}
          tone="warning"
          footer={`Updated ${relativeTime(pipelineUpdatedAt)}`}
        />
      </div>

      <SectionCard
        title="Pipeline by stage"
        icon={Layers}
        action={
          <span className="text-[13px] text-muted-foreground tabular-nums">
            {totalStageCount.toLocaleString("en-IN")} leads · updated {relativeTime(journeyUpdatedAt)}
          </span>
        }
      >
        <PipelineStrip stages={stages} />
      </SectionCard>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {stages.map((stage) => (
          <StageRecentLeadsCard key={stage.stage} stage={stage} />
        ))}
      </div>

      {isManager && teamPerformanceRows.length > 0 ? (
        <TeamPerformanceSection rows={teamPerformanceRows} dateRange={dateRange} />
      ) : null}
    </div>
  );
}
