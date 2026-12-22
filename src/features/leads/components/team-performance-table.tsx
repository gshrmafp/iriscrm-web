"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useTeamPerformance } from "@/features/leads/hooks";
import { useUserDirectory } from "@/features/identity/hooks";
import { cn } from "@/lib/utils";
import type { LeadStageFilter } from "@/types/entities";

// The 7 lead stages, in journey order, with the same labels used across the app.
export const TEAM_STAGES: { stage: LeadStageFilter; label: string }[] = [
  { stage: "NEW_LEAD", label: "New Visit / Lead" },
  { stage: "CONTACTED", label: "Contacted" },
  { stage: "QUALIFIED", label: "Qualified" },
  { stage: "QUOTATION", label: "Quotation" },
  { stage: "MEETING", label: "Meeting" },
  { stage: "PURCHASE_ORDER", label: "PO (Purchase Order)" },
  { stage: "LOST", label: "Lost" },
];

export interface TeamPerformanceRosterRow {
  ownerId: string;
  name: string;
  counts: Record<LeadStageFilter, number>;
}

export type TeamSortKey = "name" | LeadStageFilter;
export interface TeamSort {
  key: TeamSortKey;
  dir: "asc" | "desc";
}

const ZERO_COUNTS = Object.fromEntries(TEAM_STAGES.map((s) => [s.stage, 0])) as Record<LeadStageFilter, number>;

function initials(name: string) {
  return name
    .split(" ")
    .map((p) => p[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

// Full roster, not just owners who already have a lead: every Sales Executive
// in scope plus anyone who owns a lead (e.g. a manager), missing counts as 0.
// Shared by the Dashboard card and the full Team performance page so both
// always show the same people and numbers.
export function useTeamPerformanceRoster(
  filters: { dateFrom?: string; dateTo?: string },
  options: { enabled?: boolean } = {},
) {
  const performance = useTeamPerformance(filters, options);
  const directory = useUserDirectory();
  const counts = performance.data;
  const users = directory.data;

  const rows = useMemo<TeamPerformanceRosterRow[]>(() => {
    const names = new Map((users ?? []).map((u) => [u.id, u.name] as const));
    const countsByOwner = new Map((counts ?? []).map((row) => [row.ownerId, row.counts] as const));
    const ids = new Set([
      ...(users ?? []).filter((u) => u.role === "SALES_EXECUTIVE").map((u) => u.id),
      ...(counts ?? []).map((row) => row.ownerId),
    ]);
    return Array.from(ids)
      .map((ownerId) => ({ ownerId, name: names.get(ownerId) ?? ownerId, counts: countsByOwner.get(ownerId) ?? ZERO_COUNTS }))
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [users, counts]);

  return {
    rows,
    isLoading: performance.isLoading || directory.isLoading,
    isFetching: performance.isFetching,
  };
}

export function sortRoster(rows: TeamPerformanceRosterRow[], sort: TeamSort) {
  const sign = sort.dir === "asc" ? 1 : -1;
  return [...rows].sort((a, b) => {
    if (sort.key === "name") return sign * a.name.localeCompare(b.name);
    const diff = (a.counts[sort.key] ?? 0) - (b.counts[sort.key] ?? 0);
    // Ties fall back to name so the order is stable across pages.
    return diff !== 0 ? sign * diff : a.name.localeCompare(b.name);
  });
}

function SortHead({
  label,
  sortKey,
  sort,
  onSort,
}: {
  label: string;
  sortKey: TeamSortKey;
  sort?: TeamSort;
  onSort?: (key: TeamSortKey) => void;
}) {
  if (!onSort) return <TableHead>{label}</TableHead>;
  const active = sort?.key === sortKey;
  const Arrow = sort?.dir === "asc" ? ArrowUp : ArrowDown;
  return (
    <TableHead aria-sort={active ? (sort?.dir === "asc" ? "ascending" : "descending") : "none"}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn("inline-flex items-center gap-1 hover:text-foreground", active && "text-foreground")}
      >
        {label}
        <Arrow className={cn("size-3.5", active ? "opacity-100" : "opacity-0")} />
      </button>
    </TableHead>
  );
}

// Sales Executive × 7 stages. Clicking a row opens that person's leads.
// Pass sort/onSort to make the headers sortable.
export function TeamPerformanceTable({
  rows,
  sort,
  onSort,
}: {
  rows: TeamPerformanceRosterRow[];
  sort?: TeamSort;
  onSort?: (key: TeamSortKey) => void;
}) {
  const router = useRouter();
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <SortHead label="Sales Executive" sortKey="name" sort={sort} onSort={onSort} />
          {TEAM_STAGES.map((s) => (
            <SortHead key={s.stage} label={s.label} sortKey={s.stage} sort={sort} onSort={onSort} />
          ))}
        </TableRow>
      </TableHeader>
      <TableBody>
        {rows.map((row) => (
          <TableRow
            key={row.ownerId}
            className="group/row cursor-pointer"
            onClick={() => router.push(`/leads?ownerId=${row.ownerId}`)}
          >
            <TableCell>
              <div className="flex items-center gap-2.5">
                <Avatar size="sm" className="transition-transform duration-200 group-hover/row:scale-105">
                  <AvatarFallback>{initials(row.name)}</AvatarFallback>
                </Avatar>
                <span className="font-medium">{row.name}</span>
              </div>
            </TableCell>
            {TEAM_STAGES.map((s) => (
              <TableCell key={s.stage}>{row.counts[s.stage] ?? 0}</TableCell>
            ))}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
