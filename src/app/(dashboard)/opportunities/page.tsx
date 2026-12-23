"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table/data-table";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  StatusBadge,
  opportunityStageTone,
} from "@/components/status-badge";
import { Combobox, type ComboboxOption } from "@/components/ui/combobox";
import { KanbanSquare, List } from "lucide-react";
import { formatINR } from "@/lib/format";
import { PipelineBoard } from "@/features/opportunities/components/pipeline-board";
import { useOpportunities, useOpportunityPipelineSummary } from "@/features/opportunities/hooks";
import { useLeads } from "@/features/leads/hooks";
import { useUserDirectory } from "@/features/identity/hooks";
import { useAuth } from "@/features/auth/AuthProvider";
import type { ListOpportunitiesFilters } from "@/features/opportunities/api";
import type { Opportunity } from "@/types/entities";

// Same scoping as the Leads page: admins/managers already see the whole
// region's opportunities server-side — this only controls whether the
// "view on behalf of a user" filter is shown.
const CAN_FILTER_BY_OWNER: string[] = ["SUPER_ADMIN", "REGIONAL_ADMIN", "SALES_MANAGER"];

const STAGE_LABELS: Record<Opportunity["stage"], string> = {
  QUOTATION: "Quotation",
  FOLLOWUP: "Quotation · Follow-up",
  MEETING: "Meeting",
  PURCHASE_ORDER: "PO (Purchase Order)",
  LOST: "Lost",
};

const DEAL_TYPE_LABELS: Record<Opportunity["dealType"], string> = {
  INSTALLATION: "Installation",
  AMC: "AMC",
  PRODUCT: "Product",
  MAINTENANCE: "Maintenance",
};

const dateFmt = new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const columns: ColumnDef<Opportunity>[] = [
  {
    id: "customer",
    header: "Customer",
    cell: ({ row }) => {
      const lead = row.original.lead;
      return (
        <div className="min-w-0 max-w-72">
          <div className="truncate font-medium text-foreground">
            {lead?.contactName || lead?.companyName || "—"}
          </div>
          <div className="truncate text-xs text-muted-foreground">
            {[lead?.contactName ? lead.companyName : null, lead?.refNo].filter(Boolean).join(" · ")}
          </div>
        </div>
      );
    },
  },
  {
    accessorKey: "dealType",
    header: "Deal type",
    cell: ({ row }) => DEAL_TYPE_LABELS[row.original.dealType] ?? row.original.dealType,
  },
  {
    accessorKey: "value",
    header: () => <span className="block text-right">Value</span>,
    cell: ({ row }) => (
      <span className="block text-right font-medium tabular-nums">{formatINR(Number(row.original.value))}</span>
    ),
  },
  {
    accessorKey: "stage",
    header: "Stage",
    cell: ({ row }) => (
      <StatusBadge
        label={STAGE_LABELS[row.original.stage] ?? row.original.stage}
        tone={opportunityStageTone(row.original.stage)}
      />
    ),
  },
  {
    accessorKey: "expectedClose",
    header: "Expected close",
    cell: ({ row }) => (
      <span className="whitespace-nowrap text-muted-foreground tabular-nums">
        {row.original.expectedClose ? dateFmt.format(new Date(row.original.expectedClose)) : "—"}
      </span>
    ),
  },
];

const DEFAULT_FILTERS: ListOpportunitiesFilters = { page: 1, pageSize: 25 };

// The board isn't paginated in the UI — it needs (up to) the whole scope's
// open pipeline to show accurate columns, not just one page of the list view.
const BOARD_PAGE_SIZE = 200;

export default function OpportunitiesPage() {
  const [filters, setFilters] = useState<ListOpportunitiesFilters>(DEFAULT_FILTERS);
  const { data, isLoading } = useOpportunities(filters);
  const { data: boardData } = useOpportunities({ ownerId: filters.ownerId, pageSize: BOARD_PAGE_SIZE });
  const { data: summary } = useOpportunityPipelineSummary({ ownerId: filters.ownerId });
  const { data: newLeadsBoard } = useLeads({
    stage: "NEW_LEAD",
    ownerId: filters.ownerId,
    pageSize: BOARD_PAGE_SIZE,
  });
  const { data: contactedLeadsBoard } = useLeads({
    stage: "CONTACTED",
    ownerId: filters.ownerId,
    pageSize: BOARD_PAGE_SIZE,
  });
  const { data: qualifiedLeadsBoard } = useLeads({
    stage: "QUALIFIED",
    ownerId: filters.ownerId,
    pageSize: BOARD_PAGE_SIZE,
  });
  const leadColumns = {
    NEW_LEAD: newLeadsBoard ? { items: newLeadsBoard.items, total: newLeadsBoard.total } : undefined,
    CONTACTED: contactedLeadsBoard
      ? { items: contactedLeadsBoard.items, total: contactedLeadsBoard.total }
      : undefined,
    QUALIFIED: qualifiedLeadsBoard
      ? { items: qualifiedLeadsBoard.items, total: qualifiedLeadsBoard.total }
      : undefined,
  };
  const router = useRouter();
  const { user } = useAuth();
  const { data: users = [] } = useUserDirectory();
  const canFilterByOwner = !!user && CAN_FILTER_BY_OWNER.includes(user.role);
  const userOptions: ComboboxOption[] = useMemo(
    () => users.map((u) => ({ value: u.id, label: u.name, description: u.email })),
    [users],
  );

  return (
    <div>
      <Tabs defaultValue="board">
        <PageHeader
          title="Opportunities"
          description="Pipeline of qualified deals moving toward Won or Lost."
          actions={
            <>
              {canFilterByOwner ? (
                <div className="w-full sm:w-56">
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
              <TabsList>
                <TabsTrigger value="board">
                  <KanbanSquare className="size-4" />
                  Board
                </TabsTrigger>
                <TabsTrigger value="list">
                  <List className="size-4" />
                  List
                </TabsTrigger>
              </TabsList>
            </>
          }
        />
        <TabsContent value="board">
          <PipelineBoard
            opportunities={boardData?.items ?? []}
            summary={summary}
            leadColumns={leadColumns}
          />
        </TabsContent>
        <TabsContent value="list">
          <DataTable
            columns={columns}
            data={data?.items ?? []}
            isLoading={isLoading}
            emptyMessage="No opportunities yet."
            onRowClick={(opportunity) =>
              router.push(`/opportunities/${opportunity.id}`)
            }
          />
          <PaginationBar
            page={data?.page ?? filters.page ?? 1}
            pageSize={data?.pageSize ?? filters.pageSize ?? 25}
            total={data?.total ?? 0}
            totalPages={data?.totalPages ?? 0}
            onPageChange={(page) => setFilters((prev) => ({ ...prev, page }))}
            onPageSizeChange={(pageSize) => setFilters((prev) => ({ ...prev, pageSize, page: 1 }))}
          />
        </TabsContent>
      </Tabs>
    </div>
  );
}
