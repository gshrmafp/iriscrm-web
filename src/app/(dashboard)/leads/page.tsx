"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table/data-table";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { StatusBadge, leadStatusTone, opportunityStageTone } from "@/components/status-badge";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { MapPin, Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { useLeads, useLeadStatusSummary } from "@/features/leads/hooks";
import { useUserDirectory } from "@/features/identity/hooks";
import { useAuth } from "@/features/auth/AuthProvider";
import type { ListLeadsFilters } from "@/features/leads/api";
import type { Lead, LeadStageFilter, LeadStatus } from "@/types/entities";

// Folds Opportunity.stage's FOLLOWUP sub-step into "Quotation" (Meeting is
// now its own distinct stage), same as the Lead Journey accordion on the
// Lead Detail page (QUOTATION_STAGE_ALIASES).
const QUOTATION_STAGE_ALIASES = ["QUOTATION", "FOLLOWUP"];

function deriveLeadStage(lead: Lead): { label: string; tone: Parameters<typeof StatusBadge>[0]["tone"] } {
  const oppStage = lead.opportunity?.stage;
  if (lead.status === "LOST" || oppStage === "LOST") return { label: "Lost", tone: "danger" };
  if (oppStage === "PURCHASE_ORDER") return { label: "PO (Purchase Order)", tone: opportunityStageTone("PURCHASE_ORDER") };
  if (oppStage === "MEETING") return { label: "Meeting", tone: opportunityStageTone("MEETING") };
  if (oppStage && QUOTATION_STAGE_ALIASES.includes(oppStage)) {
    return { label: "Quotation", tone: opportunityStageTone("QUOTATION") };
  }
  if (lead.status === "QUALIFIED") return { label: "Qualified", tone: leadStatusTone("QUALIFIED") };
  if ((lead.currentStep ?? 1) >= 2) return { label: "Contacted", tone: leadStatusTone("NEW") };
  return { label: "New Visit / Lead", tone: leadStatusTone("NEW") };
}

// Admins/managers can see every lead in their region already (server-enforced
// in leadService.list's scopeWhere) — this just controls whether the "view
// on behalf of a user" filter UI is shown at all. A Sales Executive is
// hard-restricted server-side to their own leads regardless of this filter.
const CAN_FILTER_BY_OWNER: string[] = ["SUPER_ADMIN", "REGIONAL_ADMIN", "SALES_MANAGER"];

const STATUS_OPTIONS: { value: LeadStatus; label: string }[] = [
  { value: "NEW", label: "New" },
  { value: "QUALIFIED", label: "Qualified" },
  { value: "LOST", label: "Lost" },
];

const STAGE_OPTIONS: { value: LeadStageFilter; label: string }[] = [
  { value: "NEW_LEAD", label: "New Visit / Lead" },
  { value: "CONTACTED", label: "Contacted" },
  { value: "QUALIFIED", label: "Qualified" },
  { value: "QUOTATION", label: "Quotation" },
  { value: "MEETING", label: "Meeting" },
  { value: "PURCHASE_ORDER", label: "PO (Purchase Order)" },
  { value: "LOST", label: "Lost" },
];

const STAGE_FILTER_VALUES = new Set(STAGE_OPTIONS.map((o) => o.value));

function isLeadStageFilter(value: string | null): value is LeadStageFilter {
  return !!value && STAGE_FILTER_VALUES.has(value as LeadStageFilter);
}

const TONE_DOT: Record<string, string> = {
  success: "bg-success-solid",
  danger: "bg-danger-solid",
  warning: "bg-warning-solid",
  info: "bg-info-solid",
  purple: "bg-purple",
  teal: "bg-teal",
  neutral: "bg-muted-foreground/50",
};

const STAGE_TONE: Record<LeadStageFilter, string> = {
  NEW_LEAD: "info",
  CONTACTED: "info",
  QUALIFIED: "success",
  QUOTATION: "warning",
  MEETING: "purple",
  PURCHASE_ORDER: "success",
  LOST: "danger",
};

const ALL_STAGES = "ALL";
const STAGE_ITEMS: Record<string, string> = {
  [ALL_STAGES]: "All stages",
  ...Object.fromEntries(STAGE_OPTIONS.map((o) => [o.value, o.label])),
};

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? "") + (parts.length > 1 ? parts[parts.length - 1][0] : "")).toUpperCase() || "?";
}

function PersonCell({ name }: { name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span
        aria-hidden
        className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-2xs font-medium text-muted-foreground"
      >
        {initials(name)}
      </span>
      <span className="truncate">{name}</span>
    </span>
  );
}

// A lead is a "draft" only while it's still a NEW lead whose capture wizard
// wasn't finished. Imported/qualified leads can carry currentStep 1 too, so
// currentStep alone would flag almost every row.
function isDraft(lead: Lead) {
  return lead.status === "NEW" && !lead.opportunity && (lead.currentStep ?? 3) < 3;
}

function useColumns(nameFor: (id: string) => string): ColumnDef<Lead>[] {
  return [
    {
      accessorKey: "refNo",
      header: "Ref #",
      cell: ({ row }) => (
        <span className="font-mono text-xs text-muted-foreground tabular-nums">{row.original.refNo}</span>
      ),
    },
    {
      accessorKey: "contactName",
      header: "Contact",
      cell: ({ row }) => {
        const lead = row.original;
        return (
          <div className="min-w-0 max-w-64">
            <div className="flex items-center gap-2">
              <span className="truncate font-medium text-foreground">
                {lead.contactName || <span className="font-normal italic text-muted-foreground">Pending</span>}
              </span>
              {isDraft(lead) && (
                <span className="shrink-0 rounded-sm border border-border px-1.5 text-2xs leading-4 text-muted-foreground">
                  Draft
                </span>
              )}
            </div>
            {(lead.contactPhone || lead.contactEmail) && (
              <div className="truncate text-xs text-muted-foreground">
                {lead.contactPhone || lead.contactEmail}
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "companyName",
      header: "Company",
      cell: ({ row }) => {
        const { companyName, visitLocation } = row.original;
        if (!companyName && !visitLocation) return <span className="text-muted-foreground">—</span>;
        return (
          <div className="min-w-0 max-w-64">
            <div className="truncate">{companyName || <span className="text-muted-foreground">—</span>}</div>
            {visitLocation && (
              <div className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                <MapPin className="size-3 shrink-0" />
                <span className="truncate">{visitLocation}</span>
              </div>
            )}
          </div>
        );
      },
    },
    {
      accessorKey: "status",
      header: "Stage",
      cell: ({ row }) => {
        const stage = deriveLeadStage(row.original);
        return <StatusBadge label={stage.label} tone={stage.tone} />;
      },
    },
    {
      accessorKey: "createdBy",
      header: "Created by",
      cell: ({ row }) => <PersonCell name={nameFor(row.original.createdBy)} />,
    },
    {
      accessorKey: "createdAt",
      header: "Created",
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-muted-foreground tabular-nums">
          {dateFmt.format(new Date(row.original.createdAt))}
        </span>
      ),
    },
  ];
}

const DEFAULT_FILTERS: ListLeadsFilters = { page: 1, pageSize: 25 };

export default function LeadsPage() {
  const searchParams = useSearchParams();
  const [filters, setFilters] = useState<ListLeadsFilters>(() => {
    const stageParam = searchParams.get("stage");
    const ownerIdParam = searchParams.get("ownerId");
    return {
      ...DEFAULT_FILTERS,
      ...(isLeadStageFilter(stageParam) ? { stage: stageParam } : {}),
      ...(ownerIdParam ? { ownerId: ownerIdParam } : {}),
    };
  });
  const [searchText, setSearchText] = useState(filters.search ?? "");
  const { data, isLoading } = useLeads(filters);
  const router = useRouter();
  const { user } = useAuth();
  const { data: users = [] } = useUserDirectory();
  const canFilterByOwner = !!user && CAN_FILTER_BY_OWNER.includes(user.role);
  const { data: statusSummary = [] } = useLeadStatusSummary(filters.ownerId);

  // Debounce typing so every keystroke doesn't fire a request.
  useEffect(() => {
    const next = searchText.trim() || undefined;
    const t = setTimeout(() => {
      setFilters((prev) => (prev.search === next ? prev : { ...prev, search: next, page: 1 }));
    }, 300);
    return () => clearTimeout(t);
  }, [searchText]);

  const userOptions: ComboboxOption[] = useMemo(
    () => users.map((u) => ({ value: u.id, label: u.name, description: u.email })),
    [users],
  );
  const selectedOwnerName = users.find((u) => u.id === filters.ownerId)?.name;
  const nameFor = useMemo(() => {
    const map = new Map(users.map((u) => [u.id, u.name] as const));
    return (id: string) => map.get(id) ?? id;
  }, [users]);
  const columns = useColumns(nameFor);

  const hasFilters = !!(filters.search || filters.stage || filters.ownerId);
  const clearFilters = () => {
    setSearchText("");
    setFilters((prev) => ({ ...DEFAULT_FILTERS, pageSize: prev.pageSize }));
  };
  const total = data?.total ?? 0;

  return (
    <div>
      <PageHeader
        title="Leads"
        description="Capture and qualify inbound leads and enquiries."
        actions={
          <Button size="sm" onClick={() => router.push("/leads/new")}>
            <Plus className="size-4" />
            New lead
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchText}
            onChange={(event) => setSearchText(event.target.value)}
            placeholder="Search name, company or phone"
            aria-label="Search leads"
            className="pl-9"
          />
        </div>
        <Select
          items={STAGE_ITEMS}
          value={filters.stage ?? ALL_STAGES}
          onValueChange={(value) =>
            setFilters((prev) => ({
              ...prev,
              stage: value && value !== ALL_STAGES ? (value as LeadStageFilter) : undefined,
              page: 1,
            }))
          }
        >
          <SelectTrigger className="w-48" aria-label="Filter by stage">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_STAGES}>All stages</SelectItem>
            {STAGE_OPTIONS.map((option) => (
              <SelectItem key={option.value} value={option.value}>
                <span aria-hidden className={cn("size-2 rounded-full", TONE_DOT[STAGE_TONE[option.value]])} />
                {option.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {canFilterByOwner ? (
          <div className="w-full sm:w-64">
            <Combobox
              items={userOptions}
              value={filters.ownerId ?? null}
              onValueChange={(value) =>
                setFilters((prev) => ({ ...prev, ownerId: value ?? undefined, page: 1 }))
              }
              placeholder="All owners"
              emptyMessage="No users found."
            />
          </div>
        ) : null}
        {hasFilters ? (
          <Button variant="ghost" size="sm" onClick={clearFilters} className="text-muted-foreground">
            <X className="size-3.5" />
            Clear
          </Button>
        ) : null}
        <span className="ml-auto text-sm text-muted-foreground tabular-nums">
          {isLoading ? "Loading…" : `${total.toLocaleString("en-IN")} ${total === 1 ? "lead" : "leads"}`}
        </span>
      </div>

      {canFilterByOwner && filters.ownerId ? (
        <div className="mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-lg border bg-card px-4 py-3 text-sm">
          <PersonCell name={selectedOwnerName ?? "This user"} />
          <span className="hidden h-5 w-px bg-border sm:block" aria-hidden />
          {STATUS_OPTIONS.map((option) => {
            const count = statusSummary.find((s) => s.status === option.value)?.count ?? 0;
            return (
              <span key={option.value} className="flex items-center gap-2">
                <span
                  aria-hidden
                  className={cn("size-2 rounded-full", TONE_DOT[leadStatusTone(option.value)])}
                />
                <span className="text-muted-foreground">{option.label}</span>
                <span className="font-semibold text-foreground tabular-nums">{count.toLocaleString("en-IN")}</span>
              </span>
            );
          })}
        </div>
      ) : null}

      <DataTable
        columns={columns}
        data={data?.items ?? []}
        isLoading={isLoading}
        emptyMessage={
          hasFilters ? "No leads match these filters." : "No leads yet — capture your first lead to get started."
        }
        onRowClick={(lead) => router.push(`/leads/${lead.id}`)}
      />
      <PaginationBar
        page={data?.page ?? filters.page ?? 1}
        pageSize={data?.pageSize ?? filters.pageSize ?? 25}
        total={total}
        totalPages={data?.totalPages ?? 0}
        onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
        onPageSizeChange={(pageSize) => setFilters((prev) => ({ ...prev, pageSize, page: 1 }))}
      />
    </div>
  );
}
