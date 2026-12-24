"use client";

import { useDeferredValue, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, Download, Search } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { downloadBalancesCsv, downloadRequestsCsv, type RequestFilter } from "@/features/hrms/leave/api";
import { useBalanceReport, useLeaveRequests, useLeaveTypes } from "@/features/hrms/leave/hooks";
import { STATUS_LABEL, STATUS_TONE, currentYear, formatDays } from "@/features/hrms/leave/utils";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { DepartmentFilter } from "@/features/hrms/organization/components/department-filter";
import { RequestDetailDialog } from "@/features/hrms/leave/components/request-detail-dialog";
import { getApiErrorMessage } from "@/lib/api-client";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import type { LeaveRequest, LeaveRequestStatus } from "@/types/entities";

function BalancesTab() {
  const [year, setYear] = useState(currentYear);
  const [departmentId, setDepartmentId] = useState("");
  const [search, setSearch] = useState("");
  const q = useDeferredValue(search.trim());
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const { data: types = [] } = useLeaveTypes();
  const { data, isLoading, isFetching } = useBalanceReport({ year, departmentId: departmentId || undefined, q: q || undefined, page, pageSize });
  const tracked = types.filter((t) => t.tracksBalance);
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => { setYear((y) => y - 1); setPage(1); }}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="w-12 text-center text-sm font-medium tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => { setYear((y) => y + 1); setPage(1); }}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <DepartmentFilter value={departmentId} onChange={(v) => { setDepartmentId(v); setPage(1); }} />
        <div className="relative w-64">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} placeholder="Search name or email" className="h-8 pl-8" />
        </div>
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => downloadBalancesCsv(year, departmentId || undefined).catch((e) => toast.error(getApiErrorMessage(e)))}>
          <Download className="size-3.5" /> CSV
        </Button>
      </div>
      <Card className="gap-0 py-0">
        <CardContent className={`overflow-x-auto p-0 ${isFetching && !isLoading ? "opacity-60" : ""}`}>
          {isLoading || !data ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : data.rows.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No employees match.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Employee</TableHead>
                  {tracked.map((t) => (
                    <TableHead key={t.id} className="text-center">
                      <LeaveTypeChip type={t} />
                    </TableHead>
                  ))}
                  <TableHead className="text-right">Other leave used</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.rows.map((r) => {
                  const other = r.balances.filter((b) => !b.tracksBalance && b.code !== "WFH" && b.code !== "OD").reduce((s, b) => s + b.used, 0);
                  return (
                    <TableRow key={r.employeeId}>
                      <TableCell className="pl-5">
                        <Link href={`/hr/employees/${r.userId}`} className="font-medium hover:underline">
                          {r.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">{[r.department, r.region].filter(Boolean).join(" · ")}</p>
                      </TableCell>
                      {tracked.map((t) => {
                        const b = r.balances.find((x) => x.leaveTypeId === t.id);
                        return (
                          <TableCell key={t.id} className="text-center tabular-nums">
                            <span className={`font-semibold ${b && b.available < 0 ? "text-danger" : ""}`}>{formatDays(b?.available ?? 0)}</span>
                            <span className="block text-[10px] text-muted-foreground">
                              used {formatDays(b?.used ?? 0)}
                              {b?.pending ? ` · pend ${formatDays(b.pending)}` : ""}
                            </span>
                          </TableCell>
                        );
                      })}
                      <TableCell className="text-right tabular-nums">{formatDays(other)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {data && data.total > 0 ? (
          <div className="border-t px-5">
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
      </Card>
    </div>
  );
}

function RequestsTab() {
  const { data: types = [] } = useLeaveTypes(true);
  const [filter, setFilter] = useState<RequestFilter>({ page: 1, pageSize: 25 });
  const { data, isLoading } = useLeaveRequests(filter);
  const [open, setOpen] = useState<LeaveRequest | null>(null);
  const set = (patch: Partial<RequestFilter>) => setFilter((f) => ({ ...f, ...patch, page: 1 }));
  const pages = data ? Math.max(1, Math.ceil(data.total / (filter.pageSize ?? 25))) : 1;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-end gap-2">
        <div className="w-44">
          <NativeSelect
            value={filter.status ?? ""}
            onChange={(v) => set({ status: (v || undefined) as LeaveRequestStatus | undefined })}
            placeholder="Any status"
            options={Object.entries(STATUS_LABEL).map(([value, label]) => ({ value, label }))}
          />
        </div>
        <div className="w-44">
          <NativeSelect value={filter.leaveTypeId ?? ""} onChange={(v) => set({ leaveTypeId: v || undefined })} placeholder="Any type" options={types.map((t) => ({ value: t.id, label: t.name }))} />
        </div>
        <Input type="date" className="h-8 w-40" value={filter.from ?? ""} max={filter.to || undefined} onChange={(e) => set({ from: e.target.value || undefined })} aria-label="From" />
        <Input type="date" className="h-8 w-40" value={filter.to ?? ""} min={filter.from || undefined} onChange={(e) => set({ to: e.target.value || undefined })} aria-label="To" />
        <Button variant="outline" size="sm" className="ml-auto" onClick={() => downloadRequestsCsv(filter).catch((e) => toast.error(getApiErrorMessage(e)))}>
          <Download className="size-3.5" /> CSV
        </Button>
      </div>
      <Card className="gap-0 py-0">
        <CardContent className="overflow-x-auto p-0">
          {isLoading || !data ? (
            <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
          ) : data.items.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No requests match.</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Employee</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Dates</TableHead>
                  <TableHead className="text-right">Days</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((r) => (
                  <TableRow key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                    <TableCell className="pl-5">
                      <p className="font-medium">{r.employee.name}</p>
                      <p className="text-xs text-muted-foreground">{r.employee.department?.name ?? r.employee.region.name}</p>
                    </TableCell>
                    <TableCell>
                      <LeaveTypeChip type={r.leaveType} />
                    </TableCell>
                    <TableCell className="text-sm">{r.dateLabel}</TableCell>
                    <TableCell className="text-right tabular-nums">{formatDays(r.days)}</TableCell>
                    <TableCell>
                      <StatusBadge label={STATUS_LABEL[r.status]} tone={STATUS_TONE[r.status]} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
        {data && data.total > 0 ? (
          <div className="border-t px-5">
            <PaginationBar
              page={filter.page ?? 1}
              pageSize={filter.pageSize ?? 25}
              total={data.total}
              totalPages={pages}
              onPageChange={(page) => setFilter((f) => ({ ...f, page }))}
              onPageSizeChange={(pageSize) => setFilter((f) => ({ ...f, pageSize, page: 1 }))}
            />
          </div>
        ) : null}
      </Card>
      {open ? <RequestDetailDialog key={open.id} request={open} onClose={() => setOpen(null)} asHr /> : null}
    </div>
  );
}

export default function LeaveReportsPage() {
  return (
    <div className="space-y-4">
      <PageHeader title="Leave reports" description="Balances and requests across your branch. Download either as CSV for payroll." />
      <Tabs defaultValue="balances">
        <TabsList>
          <TabsTrigger value="balances">Balances</TabsTrigger>
          <TabsTrigger value="requests">Requests</TabsTrigger>
        </TabsList>
        <TabsContent value="balances" className="mt-3">
          <BalancesTab />
        </TabsContent>
        <TabsContent value="requests" className="mt-3">
          <RequestsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
