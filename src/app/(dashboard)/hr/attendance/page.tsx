"use client";

import { useState } from "react";
import { CalendarDays } from "lucide-react";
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
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <CalendarDays className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">My Attendance</h1>
            <p className="text-sm text-muted-foreground">Track your daily attendance, punches, work hours and office location.</p>
          </div>
        </div>
        <span className="inline-flex items-center gap-2 rounded-lg border bg-card px-3 py-2 text-sm font-medium shadow-xs">
          <CalendarDays className="size-4 text-muted-foreground" /> {formatShortDate(new Date())}
        </span>
      </div>

      <AttendanceKpis />

      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
        <div className="space-y-4">
          <PunchWidget />
          <TodayPunchesCard />
        </div>
        <div className="space-y-4">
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
