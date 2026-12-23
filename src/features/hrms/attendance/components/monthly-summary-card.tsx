"use client";

import { CalendarRange } from "lucide-react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { StatusBadge } from "@/components/status-badge";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { MonthGrid, MonthSummaryStrip } from "@/features/hrms/attendance/components/month-grid";
import {
  ATTENDANCE_STATUS_LABELS,
  attendanceStatusTone,
  formatDayLabel,
  formatDuration,
  formatLate,
  formatTime,
  monthLabel,
} from "@/features/hrms/attendance/utils";
import type { AttendanceDay, AttendanceMonth } from "@/types/entities";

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
        icon={CalendarRange}
        title="Monthly summary"
        subtitle={monthLabel(month)}
        right={
          <span className="text-[13px] text-muted-foreground">
            <span className="font-semibold tabular-nums text-foreground">{formatDuration(data?.workedMinutes ?? 0)}</span> worked
          </span>
        }
      />
      <div className="space-y-4 p-5">
        <MonthSummaryStrip summary={data?.summary} />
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
          <div className="flex flex-wrap items-center gap-3 rounded-md border bg-muted/40 px-3.5 py-2.5 text-sm">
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
