"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ATTENDANCE_STATUS_LABELS, WEEKDAYS_SHORT, formatDuration, monthLabel, todayIso } from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendanceDay, AttendanceStatus } from "@/types/entities";

const LEGEND: AttendanceStatus[] = ["PRESENT", "LATE", "HALF_DAY", "ABSENT", "MISSED_PUNCH", "REGULARIZED", "WEEKLY_OFF"];

// Tinted cell + dot per status.
const CELL: Record<AttendanceStatus, { cell: string; dot: string }> = {
  PRESENT: { cell: "bg-success/10 text-success", dot: "bg-success" },
  LATE: { cell: "bg-warning/15 text-warning-foreground dark:text-warning", dot: "bg-warning" },
  HALF_DAY: { cell: "bg-purple/10 text-purple", dot: "bg-purple" },
  ABSENT: { cell: "bg-danger/10 text-danger", dot: "bg-danger" },
  MISSED_PUNCH: { cell: "bg-pink-500/10 text-pink-600 dark:text-pink-400", dot: "bg-pink-500" },
  REGULARIZED: { cell: "bg-teal/10 text-teal", dot: "bg-teal" },
  WEEKLY_OFF: { cell: "text-muted-foreground", dot: "bg-muted-foreground/40" },
  ON_LEAVE: { cell: "bg-info/10 text-info", dot: "bg-info" },
  HOLIDAY: { cell: "bg-purple/10 text-purple", dot: "bg-purple" },
  WFH: { cell: "bg-success/10 text-success", dot: "bg-success" },
  ON_DUTY: { cell: "bg-success/10 text-success", dot: "bg-success" },
};
export const STATUS_DOT_CLASSES = Object.fromEntries(Object.entries(CELL).map(([k, v]) => [k, v.dot])) as Record<AttendanceStatus, string>;

// Month calendar coloured by attendance status. Days are calendar dates
// (UTC-midnight on the wire), so everything here works in UTC.
export function MonthGrid({
  month,
  days,
  onMonthChange,
  onDayClick,
  selectedDate,
}: {
  month: string;
  days: AttendanceDay[];
  onMonthChange: (delta: number) => void;
  onDayClick?: (date: string, day: AttendanceDay | undefined) => void;
  selectedDate?: string;
}) {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1));
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const byDate = new Map(days.map((d) => [d.workDate.slice(0, 10), d]));
  const today = todayIso();
  const cells: (string | null)[] = [
    ...Array.from({ length: first.getUTCDay() }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => `${month}-${String(i + 1).padStart(2, "0")}`),
  ];

  return (
    <div className="space-y-3">
      <div className="rounded-lg border p-3">
        <div className="mb-2 flex items-center justify-between">
          <Button variant="ghost" size="icon-sm" onClick={() => onMonthChange(-1)} aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </Button>
          <p className="text-base font-semibold">{monthLabel(month)}</p>
          <Button variant="ghost" size="icon-sm" onClick={() => onMonthChange(1)} aria-label="Next month" disabled={month >= today.slice(0, 7)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        <div className="grid grid-cols-7 text-center text-xs font-medium text-muted-foreground">
          {WEEKDAYS_SHORT.map((d) => (
            <span key={d} className="py-1">
              {d}
            </span>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-y-1">
          {cells.map((date, i) => {
            if (!date) return <span key={`blank-${i}`} />;
            const day = byDate.get(date);
            const future = date > today;
            const style = day ? CELL[day.status] : null;
            return (
              <button
                key={date}
                type="button"
                disabled={future || !onDayClick}
                onClick={() => onDayClick?.(date, day)}
                title={day ? `${ATTENDANCE_STATUS_LABELS[day.status]} · ${formatDuration(day.workedMinutes)}` : undefined}
                className={cn(
                  "relative mx-auto flex h-9 w-full max-w-14 flex-col items-center justify-center rounded-md text-sm tabular-nums transition-colors disabled:cursor-default",
                  style?.cell,
                  !style && !future && "text-foreground",
                  future && "text-muted-foreground/60",
                  !future && onDayClick && "hover:ring-1 hover:ring-primary/40",
                  date === today && "font-semibold ring-1 ring-inset ring-danger/40",
                  selectedDate === date && "ring-2 ring-inset ring-primary",
                )}
              >
                {Number(date.slice(8))}
                {style && day?.status !== "WEEKLY_OFF" ? <span className={cn("absolute bottom-1 size-1 rounded-full", style.dot)} /> : null}
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1.5">
        {LEGEND.map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className={cn("size-2 rounded-full", CELL[s].dot)} />
            {ATTENDANCE_STATUS_LABELS[s]}
          </span>
        ))}
      </div>
    </div>
  );
}
