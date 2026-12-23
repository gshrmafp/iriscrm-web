"use client";

import { CalendarCheck, Clock, Hourglass, LogIn, LogOut } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { useTodayLive } from "@/features/hrms/attendance/components/use-today-live";
import { cn } from "@/lib/utils";
import { ATTENDANCE_STATUS_LABELS, attendanceStatusTone, formatDuration, formatLate, formatTime, formatDurationLive } from "@/features/hrms/attendance/utils";

function Kpi({ icon: Icon, label, children, className }: { icon: typeof Clock; label: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={cn("min-w-0 bg-card px-5 py-4", className)}>
      <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
        <Icon className="size-3.5 shrink-0" />
        {label}
      </p>
      <div className="mt-1.5 flex h-7 items-center truncate text-xl font-semibold tabular-nums tracking-tight">{children}</div>
    </div>
  );
}

// Worked · First in · Last out · Late by · Today's status — one neutral strip;
// colour is reserved for the status badge.
export function AttendanceKpis() {
  const { data, isLoading, isIn, workedToday } = useTodayLive();
  if (isLoading || !data) return <Skeleton className="h-[84px] w-full rounded-lg" />;
  const day = data.day;
  return (
    <div className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border bg-border lg:grid-cols-5">
      <Kpi icon={Clock} label="Worked today">
        {isIn ? formatDurationLive(workedToday) : formatDuration(workedToday)}
      </Kpi>
      <Kpi icon={LogIn} label="First in">
        {formatTime(day?.firstInAt ?? data.openSince)}
      </Kpi>
      <Kpi icon={LogOut} label="Last out">
        {isIn ? <span className="text-muted-foreground">—</span> : formatTime(day?.lastOutAt)}
      </Kpi>
      <Kpi icon={Hourglass} label="Late by">
        {day?.lateMinutes ? formatLate(day.lateMinutes) : <span className="text-muted-foreground">—</span>}
      </Kpi>
      <Kpi icon={CalendarCheck} label="Today's status" className="col-span-2 lg:col-span-1">
        {day ? (
          <StatusBadge label={ATTENDANCE_STATUS_LABELS[day.status]} tone={attendanceStatusTone(day.status)} />
        ) : (
          <StatusBadge label={data.shift?.isWeeklyOff ? "Weekly off" : "Not punched"} tone="neutral" />
        )}
      </Kpi>
    </div>
  );
}
