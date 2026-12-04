"use client";

import { useState } from "react";
import Link from "next/link";
import type { ColumnDef } from "@tanstack/react-table";
import { LogIn, LogOut } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { DataTable } from "@/components/data-table/data-table";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { usePunchLog } from "@/features/hrms/attendance/hooks";
import { PunchMeta, SelfieLightbox, SelfieThumb } from "@/features/hrms/attendance/components/punch-list";
import { formatDayLabel, formatTime, todayIso } from "@/features/hrms/attendance/utils";
import type { AttendancePunch } from "@/types/entities";

const daysAgo = (n: number) => new Date(new Date(`${todayIso()}T00:00:00Z`).getTime() - n * 86_400_000).toISOString().slice(0, 10);

export default function PunchLogPage() {
  const [from, setFrom] = useState(() => daysAgo(6));
  const [to, setTo] = useState(todayIso);
  const [outsideOnly, setOutsideOnly] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);
  const [open, setOpen] = useState<AttendancePunch | null>(null);
  const { data, isLoading } = usePunchLog({ from, to, outsideOnly: outsideOnly || undefined, page, pageSize });

  const columns: ColumnDef<AttendancePunch>[] = [
    { id: "selfie", header: "Selfie", cell: ({ row }) => <SelfieThumb punch={row.original} size={44} onOpen={() => setOpen(row.original)} /> },
    {
      id: "employee",
      header: "Employee",
      cell: ({ row }) =>
        row.original.employee ? (
          <Link href={`/hr/attendance/employees/${row.original.employee.userId}`} className="font-medium hover:underline">
            {row.original.employee.user.name}
            <span className="block text-xs font-normal text-muted-foreground">{row.original.employee.userId}</span>
          </Link>
        ) : null,
    },
    {
      id: "type",
      header: "Punch",
      cell: ({ row }) => (
        <span className={row.original.type === "IN" ? "inline-flex items-center gap-1 text-success" : "inline-flex items-center gap-1 text-danger"}>
          {row.original.type === "IN" ? <LogIn className="size-3.5" /> : <LogOut className="size-3.5" />}
          {row.original.type === "IN" ? "In" : "Out"}
        </span>
      ),
    },
    {
      id: "time",
      header: "Time",
      cell: ({ row }) => (
        <span className="tabular-nums">
          {formatTime(row.original.punchedAt)}
          <span className="block text-xs text-muted-foreground">{formatDayLabel(row.original.workDate)}</span>
        </span>
      ),
    },
    { id: "where", header: "Location", cell: ({ row }) => <PunchMeta punch={row.original} /> },
  ];

  return (
    <div className="space-y-6">
      <PageHeader title="Punch log" description="Every punch with its selfie, location and distance from the office." />
      <Card>
        <CardContent className="space-y-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="logFrom">From</Label>
              <Input id="logFrom" type="date" value={from} max={to} onChange={(e) => { setFrom(e.target.value); setPage(1); }} className="h-8 w-40" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="logTo">To</Label>
              <Input id="logTo" type="date" value={to} min={from} max={todayIso()} onChange={(e) => { setTo(e.target.value); setPage(1); }} className="h-8 w-40" />
            </div>
            <label className="flex h-8 items-center gap-2 text-sm">
              <Switch checked={outsideOnly} onCheckedChange={(v) => { setOutsideOnly(v); setPage(1); }} />
              Outside a geofence only
            </label>
            <span className="ml-auto text-sm text-muted-foreground">{data?.total ?? 0} punches</span>
          </div>
          <DataTable columns={columns} data={data?.items ?? []} isLoading={isLoading} emptyMessage="No punches in this range." />
          {data && data.totalPages > 1 ? <PaginationBar page={data.page} pageSize={data.pageSize} total={data.total} totalPages={data.totalPages} onPageChange={setPage} onPageSizeChange={(size) => { setPageSize(size); setPage(1); }} /> : null}
        </CardContent>
      </Card>
      <SelfieLightbox punch={open} onClose={() => setOpen(null)} />
    </div>
  );
}
