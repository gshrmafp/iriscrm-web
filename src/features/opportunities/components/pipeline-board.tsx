"use client";

import type { CSSProperties, ReactNode } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Package, ShieldCheck, Trophy, Wrench, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useChangeStage } from "@/features/opportunities/hooks";
import { WinDialog } from "@/features/opportunities/components/win-dialog";
import { MarkOpportunityLostDialog } from "@/features/opportunities/components/mark-lost-dialog";
import { cn } from "@/lib/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { formatINR, formatINRCompact } from "@/lib/format";
import type { Lead, LeadStageFilter, Opportunity, OpportunityStage } from "@/types/entities";
import type { OpportunityPipelineSummary } from "@/features/opportunities/api";

// Mirrors the old QUOTED -> NEGOTIATION -> MEETING chain under the renamed
// stages. Note the backend now also auto-advances QUOTATION -> FOLLOWUP and
// QUOTATION/FOLLOWUP -> MEETING as a side-effect of logging a follow-up/meeting
// (POST /leads/:id/follow-ups, /meetings). There's no QUOTATION entry here
// any more: Follow-up now renders inside the same "Quotation" column as
// QUOTATION (see opportunityBelongsToStage below), so that transition would
// move a card nowhere visible. FOLLOWUP -> MEETING is still a real, visible
// move out of that merged column.
const NEXT_STAGE: Partial<Record<OpportunityStage, OpportunityStage>> = {
  FOLLOWUP: "MEETING",
};

const CAN_WIN: OpportunityStage[] = ["QUOTATION", "FOLLOWUP", "MEETING"];
const CAN_LOSE: OpportunityStage[] = ["QUOTATION", "FOLLOWUP", "MEETING"];

// The 3 lead-only stages have no Opportunity yet — Quotation/Meeting/Purchase
// Order/Lost are keyed by OpportunityStage as before, with FOLLOWUP folded
// into the QUOTATION column (see membership check in the column loop).
const LEAD_BACKED_STAGES: LeadStageFilter[] = ["NEW_LEAD", "CONTACTED", "QUALIFIED"];

// Column identity is a small dot + plain label (no coloured bars / pills) so
// the board reads as one neutral surface; colour only marks the stage.
const STAGE_META: Record<LeadStageFilter, { label: string; dot: string }> = {
  NEW_LEAD: { label: "New Visit / Lead", dot: "bg-info-solid" },
  CONTACTED: { label: "Contacted", dot: "bg-info-solid" },
  QUALIFIED: { label: "Qualified", dot: "bg-success-solid" },
  QUOTATION: { label: "Quotation", dot: "bg-warning-solid" },
  MEETING: { label: "Meeting", dot: "bg-purple" },
  PURCHASE_ORDER: { label: "PO (Purchase Order)", dot: "bg-success-solid" },
  LOST: { label: "Lost", dot: "bg-danger-solid" },
};

const STAGES: LeadStageFilter[] = [
  "NEW_LEAD",
  "CONTACTED",
  "QUALIFIED",
  "QUOTATION",
  "MEETING",
  "PURCHASE_ORDER",
  "LOST",
];

const DEAL_TYPE_META: Record<Opportunity["dealType"], { label: string; icon: typeof Wrench }> = {
  INSTALLATION: { label: "Installation", icon: Wrench },
  AMC: { label: "AMC", icon: ShieldCheck },
  PRODUCT: { label: "Product", icon: Package },
  MAINTENANCE: { label: "Maintenance", icon: Wrench },
};

const shortDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });

function opportunityBelongsToStage(opportunity: Opportunity, stage: LeadStageFilter): boolean {
  if (stage === "QUOTATION") return opportunity.stage === "QUOTATION" || opportunity.stage === "FOLLOWUP";
  return opportunity.stage === stage;
}

// FOLLOWUP isn't a LeadStageFilter key (it's folded into "Quotation" for
// columns), but NEXT_STAGE can still point at it as an OpportunityStage —
// this covers that one case so STAGE_META's lookup stays fully typed.
function opportunityStageLabel(stage: OpportunityStage): string {
  if (stage === "FOLLOWUP") return STAGE_META.QUOTATION.label;
  return STAGE_META[stage].label;
}

// Lost reasons are stored as codes ("no_budget") — show them as words.
function humanizeReason(reason: string) {
  const text = reason.replace(/_/g, " ").trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const CARD =
  "group/card @container relative block w-full cursor-pointer rounded-md bg-card px-2 py-1.5 text-left shadow-xs dark:bg-muted transition-shadow hover:ring-1 hover:ring-primary/40 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none";

function LeadCard({ lead }: { lead: Lead }) {
  const router = useRouter();
  const title = lead.contactName || lead.companyName || lead.refNo;
  return (
    <button
      type="button"
      className={CARD}
      title={[title, lead.companyName, lead.refNo].filter(Boolean).join(" · ")}
      onClick={() => router.push(`/leads/${lead.id}`)}
    >
      <p className="truncate text-[13px] font-medium text-foreground">{title}</p>
      <div className="mt-0.5 flex items-baseline justify-between gap-2 text-xs text-muted-foreground">
        <span className="truncate">
          {lead.contactName && lead.companyName ? `${lead.companyName} · ${lead.refNo}` : lead.refNo}
        </span>
        <span className="shrink-0 text-2xs tabular-nums">{shortDate(lead.createdAt)}</span>
      </div>
    </button>
  );
}

function OpportunityCard({ opportunity }: { opportunity: Opportunity }) {
  const router = useRouter();
  const changeStage = useChangeStage(opportunity.id);
  const nextStage = NEXT_STAGE[opportunity.stage];
  const canWin = CAN_WIN.includes(opportunity.stage);
  const canLose = CAN_LOSE.includes(opportunity.stage);
  const deal = DEAL_TYPE_META[opportunity.dealType];
  const DealIcon = deal.icon;
  const value = Number(opportunity.value);
  const lead = opportunity.lead;
  const customer = lead?.contactName || lead?.companyName || lead?.refNo || "Opportunity";
  const company = lead?.contactName && lead.companyName ? lead.companyName : null;

  const isOverdue =
    !!opportunity.expectedClose &&
    new Date(opportunity.expectedClose) < new Date() &&
    opportunity.stage !== "PURCHASE_ORDER" &&
    opportunity.stage !== "LOST";

  let dateLine: { text: string; danger?: boolean } | null = null;
  if (opportunity.stage === "PURCHASE_ORDER" && opportunity.wonAt) {
    dateLine = { text: shortDate(opportunity.wonAt) };
  } else if (opportunity.expectedClose) {
    dateLine = isOverdue
      ? { text: shortDate(opportunity.expectedClose), danger: true }
      : { text: shortDate(opportunity.expectedClose) };
  }

  async function advance() {
    if (!nextStage) return;
    try {
      await changeStage.mutateAsync({ toStage: nextStage });
      toast.success(`Moved to ${opportunityStageLabel(nextStage)}`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  const hasActions = !!nextStage || canWin || canLose;

  return (
    <div
      role="link"
      tabIndex={0}
      className={CARD}
      title={[customer, company, deal.label, formatINR(value)].filter(Boolean).join(" · ")}
      onClick={() => router.push(`/opportunities/${opportunity.id}`)}
      onKeyDown={(e) => {
        if (e.key === "Enter") router.push(`/opportunities/${opportunity.id}`);
      }}
    >
      {/* Wide column: "Name ......... ₹5.78 L" / "icon Deal · Company .. date".
          Narrow column: the name gets the full first line and the amount
          moves down next to the deal icon, so names aren't cut to "Tho…". */}
      <div className="flex items-baseline justify-between gap-2">
        <p className="truncate text-[13px] font-medium text-foreground">{customer}</p>
        <span className="hidden shrink-0 text-[13px] font-semibold text-foreground tabular-nums @[13rem]:inline">
          {formatINRCompact(value)}
        </span>
      </div>
      <div className="mt-0.5 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex min-w-0 items-center gap-1">
          <DealIcon className="size-3 shrink-0" aria-label={deal.label} />
          <span className="font-semibold text-foreground tabular-nums @[13rem]:hidden">
            {formatINRCompact(value)}
          </span>
          <span className="hidden truncate @[13rem]:inline">
            {deal.label}
            {company ? ` · ${company}` : ""}
          </span>
        </span>
        {dateLine ? (
          <span className={cn("shrink-0 tabular-nums", dateLine.danger && "font-medium text-danger")}>
            {dateLine.text}
          </span>
        ) : null}
      </div>
      {opportunity.stage === "LOST" && opportunity.lostReason ? (
        <p className="mt-1 truncate text-xs text-muted-foreground/80 italic" title={opportunity.lostReason}>
          {humanizeReason(opportunity.lostReason)}
        </p>
      ) : null}

      {hasActions ? (
        // Quick actions float over the card's bottom-right corner on hover/focus,
        // so they don't reserve empty space on every card.
        <div
          className="absolute right-1.5 bottom-1 flex items-center gap-0.5 rounded-md bg-card p-0.5 opacity-0 shadow-popover transition-opacity group-hover/card:opacity-100 focus-within:opacity-100"
          onClick={(e) => e.stopPropagation()}
          onKeyDown={(e) => e.stopPropagation()}
        >
          {nextStage ? (
            <Button
              size="icon-xs"
              variant="ghost"
              disabled={changeStage.isPending}
              onClick={advance}
              title={`Move to ${opportunityStageLabel(nextStage)}`}
              aria-label={`Move to ${opportunityStageLabel(nextStage)}`}
            >
              <ArrowRight className="size-3.5" />
            </Button>
          ) : null}
          {canWin ? (
            <WinDialog
              opportunityId={opportunity.id}
              dealType={opportunity.dealType}
              triggerRender={
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="text-success hover:text-success"
                  title="Mark PO received"
                  aria-label="Mark PO received"
                />
              }
              triggerContent={<Trophy className="size-3.5" />}
            />
          ) : null}
          {canLose ? (
            <MarkOpportunityLostDialog
              opportunityId={opportunity.id}
              triggerRender={
                <Button
                  size="icon-xs"
                  variant="ghost"
                  className="text-muted-foreground hover:text-danger"
                  title="Mark lost"
                  aria-label="Mark lost"
                />
              }
              triggerContent={<XCircle className="size-3.5" />}
            />
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function BoardColumn({
  stage,
  count,
  value,
  children,
  hasMore,
  isEmpty,
  style,
}: {
  stage: LeadStageFilter;
  count: number;
  value?: number;
  children: ReactNode;
  hasMore: boolean;
  isEmpty: boolean;
  style?: CSSProperties;
}) {
  const meta = STAGE_META[stage];
  const label = stage === "PURCHASE_ORDER" ? "PO" : meta.label;

  // An empty stage collapses to a slim rail so it doesn't eat a full column.
  if (count === 0 && isEmpty) {
    return (
      <section
        aria-label={`${meta.label}: empty`}
        title={`${meta.label} — nothing here`}
        style={style}
        className="flex min-h-0 flex-col items-center gap-2 rounded-lg bg-muted/40 py-2.5 dark:bg-card/50"
      >
        <span aria-hidden className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
        <span className="rotate-180 text-xs font-medium whitespace-nowrap text-muted-foreground [writing-mode:vertical-rl]">
          {meta.label} · 0
        </span>
      </section>
    );
  }

  return (
    <section
      aria-label={meta.label}
      style={style}
      className="flex min-h-0 min-w-0 flex-col rounded-lg bg-muted/60 dark:bg-card/50"
    >
      <header className="@container shrink-0 px-2 pt-2 pb-1">
        <div className="flex items-center gap-1.5">
          <span aria-hidden className={cn("size-2 shrink-0 rounded-full", meta.dot)} />
          <h3 className="min-w-0 flex-1 truncate text-[13px] font-semibold text-foreground" title={meta.label}>
            <span className="@[11rem]:hidden">{stage === "NEW_LEAD" ? "New" : label}</span>
            <span className="hidden @[11rem]:inline">{label}</span>
          </h3>
          <span className="shrink-0 text-xs font-medium text-muted-foreground tabular-nums">
            {count.toLocaleString("en-IN")}
          </span>
        </div>
        <p className="truncate pl-3.5 text-2xs leading-4 text-muted-foreground tabular-nums">
          {value !== undefined ? <span title={formatINR(value)}>{formatINRCompact(value)}</span> : "Leads"}
        </p>
      </header>
      <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-1 [scrollbar-width:thin]">
        {children}
        {isEmpty ? (
          <p className="py-6 text-center text-xs text-muted-foreground">
            Nothing here
          </p>
        ) : null}
        {hasMore ? (
          <p className="py-1.5 text-center text-2xs text-muted-foreground">Showing the latest {Math.min(count, 200)}</p>
        ) : null}
      </div>
    </section>
  );
}

const GROUPS: { label: string; stages: LeadStageFilter[] }[] = [
  { label: "Leads", stages: ["NEW_LEAD", "CONTACTED", "QUALIFIED"] },
  { label: "Open deals", stages: ["QUOTATION", "MEETING"] },
  { label: "Closed", stages: ["PURCHASE_ORDER", "LOST"] },
];

export function PipelineBoard({
  opportunities,
  summary,
  leadColumns,
}: {
  opportunities: Opportunity[];
  summary?: OpportunityPipelineSummary;
  leadColumns: Partial<Record<"NEW_LEAD" | "CONTACTED" | "QUALIFIED", { items: Lead[]; total: number }>>;
}) {
  const summaryByStage = new Map(summary?.byStage.map((s) => [s.stage, s]));

  const columnData = (stage: LeadStageFilter) => {
    if (LEAD_BACKED_STAGES.includes(stage)) {
      const column = leadColumns[stage as "NEW_LEAD" | "CONTACTED" | "QUALIFIED"];
      const items = column?.items ?? [];
      return { kind: "lead" as const, items, count: column?.total ?? items.length, value: undefined };
    }
    const items = opportunities.filter((o) => opportunityBelongsToStage(o, stage));
    const stageSummary =
      stage === "QUOTATION"
        ? {
            count: (summaryByStage.get("QUOTATION")?.count ?? 0) + (summaryByStage.get("FOLLOWUP")?.count ?? 0),
            value: (summaryByStage.get("QUOTATION")?.value ?? 0) + (summaryByStage.get("FOLLOWUP")?.value ?? 0),
          }
        : summaryByStage.get(stage as OpportunityStage);
    return {
      kind: "opportunity" as const,
      items,
      count: stageSummary?.count ?? items.length,
      value: stageSummary?.value ?? items.reduce((sum, o) => sum + Number(o.value), 0),
    };
  };

  const columns = new Map(STAGES.map((stage) => [stage, columnData(stage)]));
  const isCollapsed = (stage: LeadStageFilter) => {
    const c = columns.get(stage)!;
    return c.count === 0 && c.items.length === 0;
  };

  // One CSS grid for the whole board: every stage shares the width equally
  // (collapsed stages get a 2rem rail), with a small spacer track between
  // groups — so all columns fit on screen without horizontal scrolling.
  const tracks: string[] = [];
  const placement = new Map<LeadStageFilter, number>();
  const groupSpans: { label: string; start: number; span: number; stages: LeadStageFilter[] }[] = [];
  GROUPS.forEach((group, gi) => {
    if (gi > 0) tracks.push("0.5rem");
    const start = tracks.length + 1;
    for (const stage of group.stages) {
      tracks.push(isCollapsed(stage) ? "2rem" : "minmax(9rem, 1fr)");
      placement.set(stage, tracks.length);
    }
    groupSpans.push({ label: group.label, start, span: group.stages.length, stages: group.stages });
  });

  const groupSummary = (stages: LeadStageFilter[]) => {
    const cols = stages.map((st) => columns.get(st)!);
    const count = cols.reduce((sum, c) => sum + c.count, 0);
    const value = cols.reduce((sum, c) => sum + (c.value ?? 0), 0);
    return cols.some((c) => c.kind === "opportunity")
      ? `${count.toLocaleString("en-IN")} · ${formatINRCompact(value)}`
      : `${count.toLocaleString("en-IN")}`;
  };

  return (
    <div className="overflow-x-auto pb-1 [scrollbar-width:thin]">
      <div
        className="grid h-[calc(100vh-200px)] min-h-96 grid-rows-[auto_minmax(0,1fr)] gap-x-1.5 gap-y-1.5"
        style={{ gridTemplateColumns: tracks.join(" ") }}
      >
        {groupSpans.map((g) => (
          <div
            key={g.label}
            style={{ gridColumn: `${g.start} / span ${g.span}`, gridRow: 1 }}
            className="flex min-w-0 items-center gap-2 px-0.5 text-2xs font-semibold tracking-wide text-muted-foreground uppercase"
          >
            <span className="shrink-0">{g.label}</span>
            <span className="ml-auto shrink-0 font-medium tracking-normal normal-case tabular-nums">
              {groupSummary(g.stages)}
            </span>
          </div>
        ))}
        {STAGES.map((stage) => {
          const col = columns.get(stage)!;
          return (
            <BoardColumn
              key={stage}
              stage={stage}
              count={col.count}
              value={col.value}
              isEmpty={col.items.length === 0}
              hasMore={col.count > col.items.length}
              style={{ gridColumn: placement.get(stage), gridRow: 2 }}
            >
              {col.kind === "lead"
                ? col.items.map((lead) => <LeadCard key={lead.id} lead={lead} />)
                : col.items.map((o) => <OpportunityCard key={o.id} opportunity={o} />)}
            </BoardColumn>
          );
        })}
      </div>
    </div>
  );
}
