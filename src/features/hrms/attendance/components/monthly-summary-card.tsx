"use client";

import { CalendarCheck, CalendarX, CalendarX2, ChartColumn, Clock, Contrast, RefreshCw } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { MonthGrid } from "@/features/hrms/attendance/components/month-grid";
import {
  ATTENDANCE_STATUS_LABELS,
  attendanceStatusTone,
  formatDayLabel,
  formatDuration,
  formatLate,
  formatTime,
  monthLabel,
} from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendanceDay, AttendanceMonth, AttendanceStatus } from "@/types/entities";

const TILES: { status: AttendanceStatus; icon: typeof Clock; cls: string }[] = [
  { status: "PRESENT", icon: CalendarCheck, cls: "text-success" },
  { status: "LATE", icon: Clock, cls: "text-warning-foreground dark:text-warning" },
  { status: "HALF_DAY", icon: Contrast, cls: "text-purple" },
  { status: "ABSENT", icon: CalendarX, cls: "text-danger" },
  { status: "MISSED_PUNCH", icon: CalendarX2, cls: "text-pink-600 dark:text-pink-400" },
  { status: "REGULARIZED", icon: RefreshCw, cls: "text-teal" },
];

export function MonthlySummaryCard({
  month,
  data,
  onMonthChange,
  selected,
  onSelect,
  onCorrect,
}: {
  month: string;
  data?: AttendanceMonth;
  onMonthChange: (delta: number) => void;
  selected: { date: string; day?: AttendanceDay } | null;
  onSelect: (value: { date: string; day?: AttendanceDay } | null) => void;
  onCorrect: () => void;
}) {
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={ChartColumn}
        title="Monthly Summary"
        right={
          <span className="text-sm text-muted-foreground">
            {monthLabel(month)} · {formatDuration(data?.workedMinutes ?? 0)} worked
          </span>
        }
      />
      <div className="space-y-4 p-5">
        <div className="grid grid-cols-3 divide-x divide-y overflow-hidden rounded-lg border sm:grid-cols-6 sm:divide-y-0">
          {TILES.map(({ status, icon: Icon, cls }) => (
            <div key={status} className="flex flex-col items-center gap-0.5 px-2 py-2.5 text-center">
              <Icon className={cn("size-5", cls)} />
              <p className="text-lg font-semibold tabular-nums">{data?.summary[status] ?? 0}</p>
              <p className="truncate text-xs text-muted-foreground">{ATTENDANCE_STATUS_LABELS[status]}</p>
            </div>
          ))}
        </div>
        <MonthGrid
          month={month}
          days={data?.days ?? []}
          onMonthChange={(delta) => {
            onMonthChange(delta);
            onSelect(null);
          }}
          onDayClick={(date, day) => onSelect(selected?.date === date ? null : { date, day })}
          selectedDate={selected?.date}
        />
        {selected ? (
          <div className="flex flex-wrap items-center gap-3 rounded-lg border bg-muted/30 px-3.5 py-2.5 text-sm">
            <div className="min-w-0 flex-1">
              <p className="font-medium">{formatDayLabel(selected.date)}</p>
              <p className="text-xs text-muted-foreground">
                {selected.day
                  ? `${formatTime(selected.day.firstInAt)} – ${formatTime(selected.day.lastOutAt)} · ${formatDuration(selected.day.workedMinutes)}${selected.day.lateMinutes ? ` · ${formatLate(selected.day.lateMinutes)} late` : ""}`
                  : "No attendance recorded"}
              </p>
            </div>
            {selected.day ? <StatusBadge label={ATTENDANCE_STATUS_LABELS[selected.day.status]} tone={attendanceStatusTone(selected.day.status)} /> : null}
            <Button size="xs" variant="outline" onClick={onCorrect}>
              Correct this day
            </Button>
          </div>
        ) : null}
      </div>
    </Card>
  );
}
