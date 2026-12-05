"use client";

import Link from "next/link";
import { PartyPopper } from "lucide-react";
import { Card } from "@/components/ui/card";
import { useUpcomingHolidays } from "@/features/hrms/leave/hooks";
import { fromIsoDate } from "@/features/hrms/leave/utils";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";

export function UpcomingHolidaysCard() {
  const { data = [], isLoading } = useUpcomingHolidays();
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={PartyPopper}
        title="Upcoming holidays"
        right={
          <Link href="/hr/leave/holidays" className="text-xs font-medium text-primary hover:underline">
            View all
          </Link>
        }
      />
      <div className="divide-y">
        {isLoading ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Loading…</p>
        ) : data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">No holidays coming up.</p>
        ) : (
          data.map((h) => {
            const d = fromIsoDate(h.date);
            return (
              <div key={h.id} className="flex items-center gap-3 px-5 py-2.5">
                <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border bg-purple/5 py-1">
                  <span className="text-[10px] font-semibold uppercase text-purple">{d.toLocaleDateString("en-IN", { month: "short" })}</span>
                  <span className="text-base font-semibold leading-none tabular-nums">{d.getDate()}</span>
                </div>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{h.name}</p>
                  <p className="text-xs text-muted-foreground">{d.toLocaleDateString("en-IN", { weekday: "long" })}</p>
                </div>
              </div>
            );
          })
        )}
      </div>
    </Card>
  );
}
