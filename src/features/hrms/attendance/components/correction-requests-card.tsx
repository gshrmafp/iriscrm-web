"use client";

import Link from "next/link";
import { FileText, Plus } from "lucide-react";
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
        icon={FileText}
        title="My Correction Requests"
        right={
          <Link href="/hr/attendance/regularizations" className="text-sm font-medium text-primary hover:underline">
            View All
          </Link>
        }
      />
      <div className="space-y-4 p-5">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : rows.length === 0 ? (
          <p className="rounded-lg border border-dashed py-6 text-center text-sm text-muted-foreground">No correction requests yet.</p>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <table className="w-full text-sm">
              <thead className="bg-muted/60 text-left text-xs text-muted-foreground">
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
        <Button variant="outline" className="h-10 w-full border-primary/40 text-primary hover:bg-primary/5" onClick={onRequest}>
          <Plus className="size-4" /> Request Correction
        </Button>
      </div>
    </Card>
  );
}
