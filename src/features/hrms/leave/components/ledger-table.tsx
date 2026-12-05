"use client";


import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { LEDGER_LABEL, formatDays, useClientPaging } from "@/features/hrms/leave/utils";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { cn } from "@/lib/utils";
import type { LeaveLedgerEntry } from "@/types/entities";

// Every credit and debit, newest first.
export function LedgerTable({ entries, isLoading }: { entries?: LeaveLedgerEntry[]; isLoading?: boolean }) {
  const all = (entries ?? []).filter((e) => e.days !== 0);
  const { rows, bar } = useClientPaging(all, 10);
  if (isLoading) return <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>;
  if (!all.length) return <p className="py-8 text-center text-sm text-muted-foreground">No balance changes yet this year. Credits are added on the 1st of every month.</p>;
  return (
    <div className="overflow-x-auto">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Date</TableHead>
            <TableHead>Type</TableHead>
            <TableHead>Change</TableHead>
            <TableHead className="text-right">Days</TableHead>
            <TableHead className="hidden md:table-cell">Note</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((e) => (
            <TableRow key={e.id}>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">{new Date(e.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })}</TableCell>
              <TableCell>
                <LeaveTypeChip type={e.leaveType} />
              </TableCell>
              <TableCell className="text-sm">{LEDGER_LABEL[e.kind]}</TableCell>
              <TableCell className={cn("text-right font-medium tabular-nums", e.days > 0 ? "text-success" : "text-danger")}>
                {e.days > 0 ? "+" : ""}
                {formatDays(e.days)}
              </TableCell>
              <TableCell className="hidden max-w-72 truncate text-xs text-muted-foreground md:table-cell">
                {[e.note, e.createdByName].filter(Boolean).join(" · ")}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      {all.length > 10 ? <PaginationBar {...bar} /> : null}
    </div>
  );
}
