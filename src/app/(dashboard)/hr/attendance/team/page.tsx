"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import type { ColumnDef } from "@tanstack/react-table";
import { AlarmClock, CalendarOff, LogIn, LogOut, TriangleAlert, UserX } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table/data-table";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { StatCard } from "@/components/dashboard/stat-primitives";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { StatusBadge } from "@/components/status-badge";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { ExportCsvButton } from "@/features/hrms/attendance/components/export-csv-button";
import { useBoard } from "@/features/hrms/attendance/hooks";
import {
  ATTENDANCE_STATUS_LABELS,
  BOARD_STATE_LABELS,
  attendanceStatusTone,
  boardStateTone,
  formatDuration,
  formatLate,
  formatTime,
  todayIso,
} from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendanceBoard, BoardState } from "@/types/entities";

type Row = AttendanceBoard["rows"][number];
const FILTERS: (BoardState | "ALL" | "LATE")[] = ["ALL", "IN", "OUT", "NOT_IN", "LATE", "MISSED_PUNCH", "ABSENT", "WEEKLY_OFF"];

export default function TeamAttendancePage() {
  const router = useRouter();
  const [date, setDate] = useState(todayIso);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>("ALL");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const isToday = date === todayIso();
  const { data, isLoading } = useBoard(isToday ? undefined : date);

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (data?.rows ?? []).filter((r) => {
      if (filter === "LATE" ? !(r.day && r.day.lateMinutes > 0) : filter !== "ALL" && r.state !== filter) return false;
      return !q || r.employee.user.name.toLowerCase().includes(q) || r.employee.userId.toLowerCase().includes(q);
    });
  }, [data, filter, search]);

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageRows = rows.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const counts = data?.counts;
  const columns: ColumnDef<Row>[] = [
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) => (
        <div className="flex items-center gap-2.5">
          <EmployeeAvatar name={row.original.employee.user.name} size="sm" />
          <div className="min-w-0">
            <p className="truncate font-medium">{row.original.employee.user.name}</p>
            <p className="truncate text-xs text-muted-foreground">
              {[row.original.employee.designation?.name, row.original.employee.department?.name].filter(Boolean).join(" · ") || row.original.employee.userId}
            </p>
          </div>
        </div>
      ),
    },
    {
      id: "state",
      header: "Now",
      cell: ({ row }) => <StatusBadge label={BOARD_STATE_LABELS[row.original.state]} tone={boardStateTone(row.original.state)} />,
    },
    {
      id: "status",
      header: "Day status",
      cell: ({ row }) =>
        row.original.day ? <StatusBadge label={ATTENDANCE_STATUS_LABELS[row.original.day.status]} tone={attendanceStatusTone(row.original.day.status)} /> : <span className="text-muted-foreground">—</span>,
    },
    { id: "in", header: "First in", cell: ({ row }) => <span className="tabular-nums">{formatTime(row.original.day?.firstInAt)}</span> },
    { id: "out", header: "Last out", cell: ({ row }) => <span className="tabular-nums">{formatTime(row.original.day?.lastOutAt)}</span> },
    {
      id: "worked",
      header: "Worked",
      cell: ({ row }) => <span className="tabular-nums">{row.original.day ? formatDuration(row.original.day.workedMinutes) : "—"}</span>,
    },
    {
      id: "late",
      header: "Late",
      cell: ({ row }) =>
        row.original.day?.lateMinutes ? <span className="tabular-nums text-warning-foreground dark:text-warning">{formatLate(row.original.day.lateMinutes)}</span> : <span className="text-muted-foreground">—</span>,
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Team attendance"
        description="Who is in, who is late and who hasn't punched yet — for everyone you can see."
        actions={
          <>
            <Input type="date" value={date} max={todayIso()} onChange={(e) => { setDate(e.target.value || todayIso()); setPage(1); }} className="h-8 w-40" aria-label="Date" />
            <ExportCsvButton />
          </>
        }
      />

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatCard label="In office" value={counts?.IN ?? 0} icon={LogIn} tone="neutral" />
        <StatCard label="Punched out" value={counts?.OUT ?? 0} icon={LogOut} tone="neutral" />
        <StatCard label={isToday ? "Not in yet" : "Absent"} value={(isToday ? counts?.NOT_IN : counts?.ABSENT) ?? 0} icon={UserX} tone="neutral" />
        <StatCard label="Late" value={counts?.LATE ?? 0} icon={AlarmClock} tone="neutral" />
        <StatCard label="Missed punch" value={counts?.MISSED_PUNCH ?? 0} icon={TriangleAlert} tone="neutral" />
        <StatCard label="Weekly off" value={counts?.WEEKLY_OFF ?? 0} icon={CalendarOff} tone="neutral" />
      </div>

      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => {
                  setFilter(f);
                  setPage(1);
                }}
                aria-pressed={filter === f}
                className={cn(
                  "h-7 rounded-md border px-2.5 text-xs font-medium transition-colors",
                  filter === f ? "border-primary-border bg-primary-subtle text-primary" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                )}
              >
                {f === "ALL" ? `All (${counts?.TOTAL ?? 0})` : f === "LATE" ? "Late" : BOARD_STATE_LABELS[f]}
              </button>
            ))}
            <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or code…" className="ml-auto h-8 w-56" aria-label="Search people" />
          </div>
          <DataTable
            columns={columns}
            data={pageRows}
            isLoading={isLoading}
            emptyMessage="Nobody matches this view."
            onRowClick={(r) => router.push(`/hr/attendance/employees/${r.employee.userId}`)}
          />
          {rows.length > pageSize ? (
            <PaginationBar
              page={currentPage}
              pageSize={pageSize}
              total={rows.length}
              totalPages={totalPages}
              onPageChange={setPage}
              onPageSizeChange={(size) => {
                setPageSize(size);
                setPage(1);
              }}
            />
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
