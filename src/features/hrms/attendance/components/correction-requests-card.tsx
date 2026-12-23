"use client";

import Link from "next/link";
import { FilePen, Plus } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { REG_STATUS_TONE } from "@/features/hrms/attendance/components/regularization-list";
import { useMyRegularizations } from "@/features/hrms/attendance/hooks";

const dateLabel = (iso: string, utc = false) =>
  new Date(iso).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: utc ? "UTC" : "Asia/Kolkata" });

export function CorrectionRequestsCard({ onRequest }: { onRequest: () => void }) {
  const { data: items = [], isLoading } = useMyRegularizations();
  const rows = items.slice(0, 5);
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={FilePen}
        title="My correction requests"
        right={
          <div className="flex items-center gap-3">
            <Link href="/hr/attendance/regularizations" className="text-[13px] font-medium text-primary hover:underline">
              View all
            </Link>
            <Button size="sm" variant="outline" onClick={onRequest}>
              <Plus className="size-3.5" /> New request
            </Button>
          </div>
        }
      />
      <div className="p-5">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">No correction requests yet. Use <span className="font-medium text-foreground">New request</span> to fix a missed or wrong punch.</p>
        ) : (
          <div className="overflow-hidden rounded-md border">
            <table className="w-full text-sm">
              <thead className="border-b bg-muted/50 text-left text-xs text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 font-medium">Request Date</th>
                  <th className="px-3 py-2 font-medium">Type</th>
                  <th className="px-3 py-2 font-medium">Date</th>
                  <th className="px-3 py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((r) => (
                  <tr key={r.id} title={r.reason}>
                    <td className="px-3 py-2.5 tabular-nums">{dateLabel(r.createdAt)}</td>
                    <td className="px-3 py-2.5">Attendance Correction</td>
                    <td className="px-3 py-2.5 tabular-nums">{dateLabel(r.workDate, true)}</td>
                    <td className="px-3 py-2.5 text-right">
                      <StatusBadge label={r.status.charAt(0) + r.status.slice(1).toLowerCase()} tone={REG_STATUS_TONE[r.status]} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </Card>
  );
}
