"use client";

import { CalendarDays, Clock, Hourglass, LogIn, LogOut } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { useTodayLive } from "@/features/hrms/attendance/components/use-today-live";
import { ATTENDANCE_STATUS_LABELS, attendanceStatusTone, formatDuration, formatLate, formatTime, formatDurationLive } from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";

const TONES = {
  green: "bg-success/10 text-success",
  indigo: "bg-primary/10 text-primary",
  red: "bg-danger/10 text-danger",
  amber: "bg-warning/15 text-warning-foreground dark:text-warning",
  blue: "bg-info/10 text-info",
} as const;

function Kpi({ icon: Icon, tone, label, children }: { icon: typeof Clock; tone: keyof typeof TONES; label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 px-4 py-3.5">
      <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", TONES[tone])}>
        <Icon className="size-5" />
      </span>
      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">{label}</p>
        <div className="truncate text-lg font-semibold tabular-nums leading-tight">{children}</div>
      </div>
    </div>
  );
}

// Worked · First in · Last out · Late by · Today's status.
export function AttendanceKpis() {
  const { data, isLoading, isIn, workedToday } = useTodayLive();
  if (isLoading || !data) return <Skeleton className="h-[74px] w-full rounded-xl" />;
  const day = data.day;
  return (
    <div className="grid grid-cols-2 divide-y rounded-xl border bg-card shadow-xs sm:grid-cols-3 sm:divide-y-0 lg:grid-cols-5 lg:divide-x">
      <Kpi icon={Clock} tone="green" label="Worked">
        {isIn ? formatDurationLive(workedToday) : formatDuration(workedToday)}
      </Kpi>
      <Kpi icon={LogIn} tone="indigo" label="First In">
        {formatTime(day?.firstInAt ?? data.openSince)}
      </Kpi>
      <Kpi icon={LogOut} tone="red" label="Last Out">
        {isIn ? "—" : formatTime(day?.lastOutAt)}
      </Kpi>
      <Kpi icon={Hourglass} tone="amber" label="Late By">
        {day?.lateMinutes ? formatLate(day.lateMinutes) : "—"}
      </Kpi>
      <Kpi icon={CalendarDays} tone="blue" label="Today's Status">
        {day ? (
          <StatusBadge label={ATTENDANCE_STATUS_LABELS[day.status]} tone={attendanceStatusTone(day.status)} />
        ) : (
          <StatusBadge label={data.shift?.isWeeklyOff ? "Weekly off" : "Not punched"} tone="neutral" />
        )}
      </Kpi>
    </div>
  );
}
