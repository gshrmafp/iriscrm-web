"use client";

import { useState } from "react";
import { Paperclip } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { STATUS_LABEL, STATUS_TONE, formatDays, pendingWithLabel, useClientPaging } from "@/features/hrms/leave/utils";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { RequestTimeline } from "@/features/hrms/leave/components/request-timeline";
import { RequestDetailDialog } from "@/features/hrms/leave/components/request-detail-dialog";
import type { LeaveRequest } from "@/types/entities";

export function MyRequestsTable({ items, isLoading }: { items: LeaveRequest[]; isLoading?: boolean }) {
  const [open, setOpen] = useState<LeaveRequest | null>(null);
  const { rows, bar } = useClientPaging(items, 10);
  if (isLoading) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;
  if (!items.length) return <p className="py-8 text-center text-sm text-muted-foreground">No leave requests this year.</p>;
  return (
    <>
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Type</TableHead>
              <TableHead>Dates</TableHead>
              <TableHead className="text-right">Days</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="hidden lg:table-cell">Progress</TableHead>
              <TableHead className="hidden xl:table-cell">Applied</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.id} className="cursor-pointer" onClick={() => setOpen(r)}>
                <TableCell>
                  <LeaveTypeChip type={r.leaveType} />
                </TableCell>
                <TableCell className="max-w-64">
                  <span className="block truncate font-medium">{r.dateLabel}</span>
                  <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                    {r.hasAttachment ? <Paperclip className="size-3" /> : null}
                    {r.reason}
                  </span>
                  {pendingWithLabel(r) ? <span className="block text-xs font-medium text-warning-foreground lg:hidden dark:text-warning">{pendingWithLabel(r)}</span> : null}
                </TableCell>
                <TableCell className="text-right tabular-nums">{formatDays(r.days)}</TableCell>
                <TableCell>
                  <StatusBadge label={STATUS_LABEL[r.status]} tone={STATUS_TONE[r.status]} />
                </TableCell>
                <TableCell className="hidden lg:table-cell">
                  <RequestTimeline request={r} compact />
                </TableCell>
                <TableCell className="hidden text-xs text-muted-foreground xl:table-cell">
                  {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {items.length > 10 ? <PaginationBar {...bar} /> : null}
      {open ? <RequestDetailDialog key={open.id} request={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
