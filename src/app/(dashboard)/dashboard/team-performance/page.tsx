"use client";

import { Suspense, useDeferredValue, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, Search, Trophy } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { DateRangeFilter, type DateRangeValue } from "@/components/dashboard/date-range-filter";
import { useAuth } from "@/features/auth/AuthProvider";
import {
  TeamPerformanceTable,
  sortRoster,
  useTeamPerformanceRoster,
  type TeamSort,
  type TeamSortKey,
} from "@/features/leads/components/team-performance-table";
import { isManagerOrAbove } from "@/lib/permissions";

// Every Sales Executive's 7-stage lead breakdown, with search, sorting and
// pagination. Opened from the Dashboard's Team performance card, which passes
// its date range along in the URL.
function TeamPerformanceView() {
  const params = useSearchParams();
  const { user } = useAuth();
  const isManager = isManagerOrAbove(user?.role);

  const [dateRange, setDateRange] = useState<DateRangeValue>(() => ({
    dateFrom: params.get("dateFrom") ?? undefined,
    dateTo: params.get("dateTo") ?? undefined,
  }));
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim().toLowerCase());
  const [sort, setSort] = useState<TeamSort>({ key: "name", dir: "asc" });
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const { rows, isLoading, isFetching } = useTeamPerformanceRoster(dateRange, { enabled: isManager });

  const filtered = useMemo(() => {
    const matched = q ? rows.filter((r) => r.name.toLowerCase().includes(q)) : rows;
    return sortRoster(matched, sort);
  }, [rows, q, sort]);

  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  // Stay on a real page if a filter shrinks the list.
  const current = Math.min(page, totalPages);
  const pageRows = filtered.slice((current - 1) * pageSize, current * pageSize);

  const onSort = (key: TeamSortKey) => {
    // Names start A→Z; counts start highest first.
    setSort((s) => (s.key === key ? { key, dir: s.dir === "asc" ? "desc" : "asc" } : { key, dir: key === "name" ? "asc" : "desc" }));
    setPage(1);
  };

  if (!isManager) {
    return (
      <Card>
        <CardContent className="py-10 text-center text-sm text-muted-foreground">
          Team performance is available to managers and admins.
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-4 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder="Search sales executive"
              className="h-8 pl-8"
              aria-label="Search sales executive"
            />
          </div>
          <DateRangeFilter
            value={dateRange}
            onChange={(v) => {
              setDateRange(v);
              setPage(1);
            }}
          />
        </div>

        {isLoading ? (
          <div className="space-y-2">
            {Array.from({ length: 8 }).map((_, i) => (
              <Skeleton key={i} className="h-10 w-full" />
            ))}
          </div>
        ) : total === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">
            {q ? `No sales executive matches “${search.trim()}”.` : "No sales executives in your scope yet."}
          </p>
        ) : (
          <div className={isFetching ? "opacity-60 transition-opacity" : "transition-opacity"}>
            <TeamPerformanceTable rows={pageRows} sort={sort} onSort={onSort} />
          </div>
        )}
      </CardContent>
      {!isLoading && total > 0 ? (
        <div className="border-t px-5">
          <PaginationBar
            page={current}
            pageSize={pageSize}
            total={total}
            totalPages={totalPages}
            onPageChange={setPage}
            onPageSizeChange={(size) => {
              setPageSize(size);
              setPage(1);
            }}
          />
        </div>
      ) : null}
    </Card>
  );
}

export default function TeamPerformancePage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Team performance"
        description="Leads at each stage for every sales executive. Click a row to see their leads."
        actions={
          <Link href="/dashboard" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft className="size-4" />
            Dashboard
          </Link>
        }
      />
      {/* useSearchParams needs a Suspense boundary for production builds. */}
      <Suspense
        fallback={
          <Card>
            <CardContent className="flex items-center gap-2 py-10 text-sm text-muted-foreground">
              <Trophy className="size-4 text-primary" /> Loading team performance…
            </CardContent>
          </Card>
        }
      >
        <TeamPerformanceView />
      </Suspense>
    </div>
  );
}
