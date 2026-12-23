"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ATTENDANCE_STATUS_LABELS, WEEKDAYS_SHORT, formatDuration, monthLabel, todayIso } from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendanceDay, AttendanceStatus } from "@/types/entities";

const LEGEND: AttendanceStatus[] = ["PRESENT", "LATE", "HALF_DAY", "ABSENT", "MISSED_PUNCH", "REGULARIZED", "ON_LEAVE", "WEEKLY_OFF"];

/**
 * One status palette for the whole attendance module — design tokens only.
 * `cell` tints a calendar day, `dot` marks it (and is reused in legends and summaries).
 */
export const STATUS_STYLE: Record<AttendanceStatus, { cell: string; dot: string }> = {
  PRESENT: { cell: "bg-success-subtle", dot: "bg-success-solid" },
  WFH: { cell: "bg-success-subtle", dot: "bg-success-solid" },
  ON_DUTY: { cell: "bg-success-subtle", dot: "bg-success-solid" },
  REGULARIZED: { cell: "bg-teal/10", dot: "bg-teal" },
  LATE: { cell: "bg-warning-subtle", dot: "bg-warning-solid" },
  HALF_DAY: { cell: "bg-purple/10", dot: "bg-purple" },
  ABSENT: { cell: "bg-danger-subtle", dot: "bg-danger-solid" },
  // Same hue as Absent but hollow, so the two stay distinguishable.
  MISSED_PUNCH: { cell: "bg-danger-subtle/60", dot: "bg-transparent ring-[1.5px] ring-inset ring-danger-solid" },
  ON_LEAVE: { cell: "bg-info-subtle", dot: "bg-info-solid" },
  HOLIDAY: { cell: "bg-muted", dot: "bg-primary" },
  WEEKLY_OFF: { cell: "", dot: "bg-muted-foreground/40" },
};
export const STATUS_DOT_CLASSES = Object.fromEntries(Object.entries(STATUS_STYLE).map(([k, v]) => [k, v.dot])) as Record<AttendanceStatus, string>;

export function StatusDot({ status, className }: { status: AttendanceStatus; className?: string }) {
  return <span aria-hidden className={cn("inline-block size-2 shrink-0 rounded-full", STATUS_STYLE[status].dot, className)} />;
}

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
      <div className="flex items-center justify-between">
        <p className="text-sm font-semibold">{monthLabel(month)}</p>
        <div className="flex items-center gap-1">
          <Button variant="outline" size="icon-sm" onClick={() => onMonthChange(-1)} aria-label="Previous month">
            <ChevronLeft className="size-4" />
          </Button>
          <Button variant="outline" size="icon-sm" onClick={() => onMonthChange(1)} aria-label="Next month" disabled={month >= today.slice(0, 7)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center">
        {WEEKDAYS_SHORT.map((d) => (
          <span key={d} className="pb-1 text-2xs font-semibold uppercase tracking-wide text-muted-foreground">
            {d}
          </span>
        ))}
        {cells.map((date, i) => {
          if (!date) return <span key={`blank-${i}`} />;
          const day = byDate.get(date);
          const future = date > today;
          const style = day ? STATUS_STYLE[day.status] : null;
          const isToday = date === today;
          const isSelected = selectedDate === date;
          return (
            <button
              key={date}
              type="button"
              disabled={future || !onDayClick}
              onClick={() => onDayClick?.(date, day)}
              title={day ? `${ATTENDANCE_STATUS_LABELS[day.status]} · ${formatDuration(day.workedMinutes)}` : undefined}
              aria-pressed={onDayClick ? isSelected : undefined}
              className={cn(
                "relative flex h-10 flex-col items-center justify-center rounded-md text-[13px] tabular-nums transition-colors outline-none disabled:cursor-default",
                "focus-visible:ring-2 focus-visible:ring-ring",
                style?.cell,
                future ? "text-muted-foreground/50" : "text-foreground",
                !future && onDayClick && !isSelected && "hover:bg-muted",
                isToday && "font-semibold ring-1 ring-inset ring-primary",
                isSelected && "ring-2 ring-inset ring-primary",
              )}
            >
              {Number(date.slice(8))}
              {day && day.status !== "WEEKLY_OFF" ? <StatusDot status={day.status} className="absolute bottom-1 size-1.5" /> : null}
            </button>
          );
        })}
      </div>

      <div className="flex flex-wrap gap-x-4 gap-y-1.5 border-t border-divider pt-3">
        {LEGEND.map((s) => (
          <span key={s} className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <StatusDot status={s} />
            {ATTENDANCE_STATUS_LABELS[s]}
          </span>
        ))}
      </div>
    </div>
  );
}

const SUMMARY_STATUSES: AttendanceStatus[] = ["PRESENT", "LATE", "HALF_DAY", "ABSENT", "MISSED_PUNCH", "REGULARIZED"];

/** Month counts as one bordered strip: dot · label over a number. */
export function MonthSummaryStrip({ summary }: { summary?: Partial<Record<AttendanceStatus, number>> }) {
  return (
    <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border bg-border">
      {SUMMARY_STATUSES.map((status) => (
        <div key={status} className="min-w-0 bg-card px-3 py-2.5">
          <p className="flex items-center gap-1.5 truncate text-xs text-muted-foreground">
            <StatusDot status={status} />
            {ATTENDANCE_STATUS_LABELS[status]}
          </p>
          <p className="mt-1 text-lg font-semibold tabular-nums leading-none">{summary?.[status] ?? 0}</p>
        </div>
      ))}
    </div>
  );
}
