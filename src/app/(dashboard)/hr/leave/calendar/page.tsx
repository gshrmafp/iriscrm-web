"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { useTeamCalendar } from "@/features/hrms/leave/hooks";
import { TeamCalendarGrid } from "@/features/hrms/leave/components/team-calendar-grid";
import { DepartmentFilter } from "@/features/hrms/organization/components/department-filter";
import { formatDays } from "@/features/hrms/leave/utils";
import { currentMonth, monthLabel, shiftMonth } from "@/features/hrms/attendance/utils";

export default function TeamLeaveCalendarPage() {
  const [month, setMonth] = useState(currentMonth);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [onLeaveOnly, setOnLeaveOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data, isLoading, isFetching } = useTeamCalendar({ month, departmentId: departmentId || undefined, q: q || undefined, onLeaveOnly, page, pageSize });
  // Any filter change starts again from page 1.
  const reset = <T,>(set: (v: T) => void) => (v: T) => {
    set(v);
    setPage(1);
  };
  const legend = useMemo(() => {
    const seen = new Map<string, { code: string; name: string; color: string }>();
    for (const r of data?.requests ?? []) seen.set(r.leaveType.code, r.leaveType);
    return [...seen.values()];
  }, [data]);

  return (
    <div className="space-y-4">
      <PageHeader title="Team leave calendar" description="Who is away when. Teammates outside your team show only as “On leave”." />
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous month" onClick={() => reset(setMonth)(shiftMonth(month, -1))}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="min-w-32 text-center text-sm font-medium">{monthLabel(month)}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next month" onClick={() => reset(setMonth)(shiftMonth(month, 1))}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <Button variant="outline" size="sm" onClick={() => reset(setMonth)(currentMonth())}>
          This month
        </Button>
        <DepartmentFilter value={departmentId} onChange={reset(setDepartmentId)} />
        <div className="relative w-56">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => reset(setSearch)(e.target.value)} placeholder="Search people" className="h-8 pl-8" />
        </div>
        <label className="flex items-center gap-2 text-sm">
          <Switch checked={onLeaveOnly} onCheckedChange={reset(setOnLeaveOnly)} /> Only people on leave
        </label>
        {data ? (
          <span className="ml-auto text-xs text-muted-foreground">
            {data.stats.people} people · {data.stats.onLeave} with leave · {formatDays(data.stats.approvedDays)} approved day{data.stats.approvedDays === 1 ? "" : "s"} · {data.stats.holidays} holiday
            {data.stats.holidays === 1 ? "" : "s"}
          </span>
        ) : null}
      </div>
      <Card className="gap-0">
        <CardContent className={`space-y-3 ${isFetching && !isLoading ? "opacity-60 transition-opacity" : ""}`}>
          {isLoading || !data ? (
            <Skeleton className="h-72 w-full" />
          ) : data.people.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">{onLeaveOnly ? "No one has leave this month." : "No one to show."}</p>
          ) : (
            <TeamCalendarGrid data={data} />
          )}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-muted-foreground">
            {legend.map((t) => (
              <span key={t.code} className="inline-flex items-center gap-1.5">
                <span className="size-3 rounded-sm" style={{ backgroundColor: t.color }} /> {t.name}
              </span>
            ))}
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-sm" style={{ backgroundImage: "repeating-linear-gradient(135deg, #64748bcc 0 3px, #64748b55 3px 6px)" }} /> Pending
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-sm bg-purple/20" /> Holiday
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="size-3 rounded-sm bg-muted" /> Weekly off
            </span>
          </div>
          {data && data.total > 0 ? (
            <div className="border-t">
              <PaginationBar
                page={data.page}
                pageSize={data.pageSize}
                total={data.total}
                totalPages={data.totalPages}
                onPageChange={setPage}
                onPageSizeChange={(size) => {
                  setPageSize(size);
                  setPage(1);
                }}
              />
            </div>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
