"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { PunchWidget } from "@/features/hrms/attendance/components/punch-widget";
import { AttendanceKpis } from "@/features/hrms/attendance/components/attendance-kpis";
import { TodayPunchesCard } from "@/features/hrms/attendance/components/today-punches-card";
import { MonthlySummaryCard } from "@/features/hrms/attendance/components/monthly-summary-card";
import { CorrectionRequestsCard } from "@/features/hrms/attendance/components/correction-requests-card";
import { RegularizeDialog } from "@/features/hrms/attendance/components/regularize-dialog";
import { LeaveBalanceSummaryCard } from "@/features/hrms/leave/components/leave-balance-summary-card";
import { useMyMonth } from "@/features/hrms/attendance/hooks";
import { currentMonth, formatShortDate, shiftMonth } from "@/features/hrms/attendance/utils";
import type { AttendanceDay } from "@/types/entities";

export default function MyAttendancePage() {
  const [month, setMonth] = useState(currentMonth);
  const { data: monthData } = useMyMonth(month);
  const [selected, setSelected] = useState<{ date: string; day?: AttendanceDay } | null>(null);
  const [regularizeOpen, setRegularizeOpen] = useState(false);

  return (
    <div className="space-y-5">
      <PageHeader
        title="My attendance"
        description="Punch in and out, and keep track of your hours, punches and monthly record."
        actions={
          <span className="inline-flex h-8 items-center gap-2 rounded-md border bg-card px-3 text-[13px] font-medium">
            <CalendarDays className="size-4 text-muted-foreground" /> {formatShortDate(new Date())}
          </span>
        }
      />

      <AttendanceKpis />

      <div className="grid grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-5">
          <PunchWidget />
          <TodayPunchesCard />
        </div>
        <div className="space-y-5">
          <MonthlySummaryCard
            month={month}
            data={monthData}
            onMonthChange={(delta) => setMonth((m) => shiftMonth(m, delta))}
            selected={selected}
            onSelect={setSelected}
            onCorrect={() => setRegularizeOpen(true)}
          />
          <LeaveBalanceSummaryCard />
          <CorrectionRequestsCard onRequest={() => setRegularizeOpen(true)} />
        </div>
      </div>

      {regularizeOpen ? (
        <RegularizeDialog key={selected?.date ?? "today"} open={regularizeOpen} onOpenChange={setRegularizeOpen} defaultDate={selected?.date} />
      ) : null}
    </div>
  );
}
