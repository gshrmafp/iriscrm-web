"use client";

import { useState } from "react";
import Link from "next/link";
import { History } from "lucide-react";
import { Card } from "@/components/ui/card";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { useMyToday } from "@/features/hrms/attendance/hooks";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { SelfieLightbox } from "@/features/hrms/attendance/components/punch-list";
import { formatDistance, formatTime } from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendancePunch } from "@/types/entities";

const SOURCE_LABEL = { WEB: "Web", MOBILE: "Mobile", SYSTEM: "Auto" } as const;

export function TodayPunchesCard() {
  const { data } = useMyToday();
  const { has } = useMyPermissions();
  const [open, setOpen] = useState<AttendancePunch | null>(null);
  const punches = data?.punches ?? [];

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={History}
        title="Today's punches"
        subtitle={punches.length ? `${punches.length} recorded` : undefined}
        right={
          has(HR_PERMISSIONS.ATTENDANCE_TEAM) ? (
            <Link href="/hr/attendance/log" className="text-[13px] font-medium text-primary hover:underline">
              View all
            </Link>
          ) : null
        }
      />
      {punches.length === 0 ? (
        <p className="px-5 py-10 text-center text-sm text-muted-foreground">No punches yet today.</p>
      ) : (
        <div className="max-h-80 overflow-auto">
          <table className="w-full text-sm">
            <thead className="sticky top-0 border-b bg-muted/50 text-left text-xs font-medium text-muted-foreground">
              <tr>
                <th className="w-10 px-5 py-2 font-medium">#</th>
                <th className="px-2 py-2 font-medium">Type</th>
                <th className="px-2 py-2 font-medium">Time</th>
                <th className="px-2 py-2 font-medium">Location</th>
                <th className="px-2 py-2 font-medium">Distance</th>
                <th className="px-5 py-2 text-right font-medium">Source</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {punches.map((p, i) => (
                <tr
                  key={p.id}
                  onClick={() => p.hasSelfie && setOpen(p)}
                  className={cn("transition-colors", p.hasSelfie && "cursor-pointer hover:bg-muted/40")}
                  title={p.hasSelfie ? "View selfie" : undefined}
                >
                  <td className="px-5 py-2.5 text-muted-foreground tabular-nums">{i + 1}</td>
                  <td className="px-2 py-2.5">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <span aria-hidden className={cn("size-1.5 rounded-full", p.type === "IN" ? "bg-success-solid" : "bg-danger-solid")} />
                      {p.type === "IN" ? "In" : "Out"}
                    </span>
                  </td>
                  <td className="px-2 py-2.5 font-medium tabular-nums">{formatTime(p.punchedAt)}</td>
                  <td className="px-2 py-2.5">
                    <span title={p.address ?? undefined}>
                      {p.source === "SYSTEM" ? "Auto punch-out" : p.nearestGeofence?.name ?? "—"}
                    </span>
                  </td>
                  <td className={cn("px-2 py-2.5 tabular-nums", !p.withinGeofence && p.source !== "SYSTEM" && "text-danger")}>
                    {p.distanceM != null ? formatDistance(p.distanceM) : "—"}
                  </td>
                  <td className="px-5 py-2.5 text-right">
                    <span className="text-xs text-muted-foreground">{SOURCE_LABEL[p.source]}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <SelfieLightbox punch={open} onClose={() => setOpen(null)} />
    </Card>
  );
}
