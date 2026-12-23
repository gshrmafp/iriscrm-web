"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Clock,
  Crosshair,
  Info,
  LocateFixed,
  LogIn,
  LogOut,
  MapPin,
  MapPinOff,
  Palmtree,
  RefreshCcw,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { StatusBadge } from "@/components/status-badge";
import { SelfieCaptureDialog } from "@/features/media/selfie-capture-dialog";
import { useLiveLocation } from "@/features/geo/use-geolocation";
import { usePunch } from "@/features/hrms/attendance/hooks";
import { getApiErrorCode } from "@/features/hrms/attendance/api";
import { useTodayLive } from "@/features/hrms/attendance/components/use-today-live";
import { PresenceMap } from "@/features/hrms/attendance/components/geofence-map-lazy";
import {
  WEEKDAYS_SHORT,
  formatDistance,
  formatDuration,
  formatDurationLive,
  formatTime,
  minute12Label,
  nearestFence,
  newIdempotencyKey,
} from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import { cn } from "@/lib/utils";

export function CardTitleRow({ icon: Icon, title, subtitle, right }: { icon: typeof Clock; title: string; subtitle?: string; right?: React.ReactNode }) {
  return (
    <div className="flex min-h-14 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-b px-5 py-3">
      <div className="flex min-w-0 items-center gap-2.5">
        <Icon className="size-4 shrink-0 text-muted-foreground" />
        <div className="min-w-0">
          <p className="text-[15px] font-semibold leading-tight">{title}</p>
          {subtitle ? <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p> : null}
        </div>
      </div>
      {right}
    </div>
  );
}

// Today's attendance: shift, IN ── worked ── OUT timeline, live location vs.
// the office geofence (map), and the punch button.
export function PunchWidget() {
  const { data, isLoading, isIn, workedToday } = useTodayLive();
  const location = useLiveLocation({ enabled: true });
  const punch = usePunch();
  const [selfieOpen, setSelfieOpen] = useState(false);
  // New dialog instance (and camera stream) for every punch attempt.
  const [selfieSession, setSelfieSession] = useState(0);
  const [recenter, setRecenter] = useState(0);
  // One key per punch attempt, reused for retries so a slow network can't
  // create a double punch.
  const attemptKey = useRef<string | null>(null);

  const match = useMemo(() => (data && location.fix ? nearestFence(location.fix, data.fences) : null), [data, location.fix]);

  if (isLoading || !data) {
    return (
      <Card className="gap-3 p-5">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-44 w-full" />
      </Card>
    );
  }

  const fix = location.fix;
  const accuracyOk = !!fix && fix.accuracy <= data.maxAccuracyM;
  const anywhere = data.employee.punchAnywhere;
  const noFences = data.fences.length === 0;
  const inside = !!match?.inside;
  const canPunch = accuracyOk && (anywhere || inside);
  const day = data.day;
  const shift = data.shift;

  // Alert line above the map.
  let tone: "ok" | "warn" | "bad" = "warn";
  let alert: string;
  if (location.error) {
    tone = "bad";
    alert = location.error.message;
  } else if (!fix) {
    alert = "Finding your location…";
  } else if (!accuracyOk) {
    alert = `Location accuracy is ±${formatDistance(fix.accuracy)} — waiting for ±${formatDistance(data.maxAccuracyM)} or better.`;
  } else if (noFences && !anywhere) {
    tone = "bad";
    alert = "No office location has been set up for you. Please contact HR.";
  } else if (inside) {
    tone = "ok";
    alert = `You are at ${match!.fence.name} — ${formatDistance(match!.distanceM)} from centre, accuracy ±${formatDistance(fix.accuracy)}.`;
  } else if (anywhere) {
    tone = "ok";
    alert = match ? `You are ${formatDistance(match.distanceM, true)} from ${match.fence.name}. Remote punching is allowed for you.` : "Remote punching is allowed for you.";
  } else {
    tone = "bad";
    alert = `You are ${formatDistance(match?.distanceM ?? 0, true)} from ${match?.fence.name}. Punching is allowed within ${formatDistance(match?.fence.radiusM ?? 0)}.`;
  }
  const AlertIcon = tone === "bad" ? MapPinOff : tone === "ok" ? MapPin : LocateFixed;

  // "Punch location" row above the punch button.
  const officeName = match?.fence.name ?? data.fences[0]?.name ?? "No office assigned";
  const chip: { label: string; tone: "neutral" | "success" | "warning" | "danger" } = !fix
    ? { label: location.error ? "Location unavailable" : "Locating…", tone: "neutral" }
    : inside
      ? { label: "Within allowed distance", tone: "success" }
      : anywhere
        ? { label: "Remote punching allowed", tone: "warning" }
        : { label: "Outside allowed distance", tone: "danger" };

  function openSelfie() {
    attemptKey.current = newIdempotencyKey();
    setSelfieSession((n) => n + 1);
    setSelfieOpen(true);
  }

  async function submit(photo: Blob) {
    if (!location.fix) return;
    try {
      const result = await punch.mutateAsync({
        type: data!.nextAction,
        latitude: location.fix.latitude,
        longitude: location.fix.longitude,
        accuracyM: location.fix.accuracy,
        idempotencyKey: attemptKey.current ?? newIdempotencyKey(),
        selfie: photo,
      });
      setSelfieOpen(false);
      attemptKey.current = null;
      toast.success(result.punch.type === "IN" ? `Punched in at ${formatTime(result.punch.punchedAt)}` : `Punched out at ${formatTime(result.punch.punchedAt)}`);
    } catch (error) {
      const { code } = getApiErrorCode(error);
      // A definite rejection gets a fresh key next time; network errors keep it for the retry.
      if (code) attemptKey.current = newIdempotencyKey();
      toast.error(getApiErrorMessage(error));
    }
  }

  const firstIn = day?.firstInAt ?? data.openSince;
  const lastOut = isIn ? null : day?.lastOutAt ?? null;

  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow
        icon={Clock}
        title="Today"
        subtitle={new Date(data.serverTime).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}
        right={
          shift ? (
            <span
              className="inline-flex items-center gap-1.5 rounded-md border bg-muted/40 px-2.5 py-1 text-xs text-muted-foreground"
              title={`Grace ${shift.graceMinutes} min · Half day under ${shift.halfDayMinutes / 60}h · Full day ${shift.fullDayMinutes / 60}h`}
            >
              <span className="font-medium text-foreground">{shift.name}</span>
              <span aria-hidden>·</span>
              <span className="tabular-nums">
                {minute12Label(shift.startMinute)} – {minute12Label(shift.endMinute)}
              </span>
              {shift.weeklyOffs.length ? (
                <>
                  <span aria-hidden>·</span>
                  <span>Off {shift.weeklyOffs.map((d) => WEEKDAYS_SHORT[d]).join(", ")}</span>
                </>
              ) : null}
              <Info className="size-3.5" />
            </span>
          ) : null
        }
      />

      <div className="space-y-4 p-5">
        {/* Check in · worked · check out */}
        <div className="grid grid-cols-3 gap-px overflow-hidden rounded-md border bg-border">
          <TimeCell label="Check in" value={formatTime(firstIn)} />
          <TimeCell
            label={
              <>
                Worked
                {isIn ? <span className="ml-1.5 inline-block size-1.5 animate-pulse rounded-full bg-success-solid align-middle" aria-label="Running" /> : null}
              </>
            }
            value={isIn ? formatDurationLive(workedToday) : formatDuration(workedToday)}
            center
          />
          <TimeCell label="Check out" value={isIn ? "—" : formatTime(lastOut)} end />
        </div>

        {data.leaveToday || data.holidayToday ? (
          <Notice tone="info" icon={Palmtree}>
            {data.leaveToday
              ? data.leaveToday.kind === "LEAVE"
                ? `You're on approved ${data.leaveToday.name}${data.leaveToday.weight < 1 ? " for half the day" : " today"}.${data.leaveToday.weight < 1 ? "" : " A punch is still recorded if you work."}`
                : `Approved ${data.leaveToday.name} today — you can punch from anywhere.`
              : `Today is a holiday: ${data.holidayToday!.name}.`}
          </Notice>
        ) : null}

        <Notice
          tone={tone === "ok" ? "success" : tone === "bad" ? "danger" : "warning"}
          icon={AlertIcon}
          pulse={tone === "warn"}
          action={
            location.error ? (
              <Button size="xs" variant="outline" onClick={() => location.restart()}>
                <RefreshCcw className="size-3" /> Retry
              </Button>
            ) : null
          }
        >
          {alert}
        </Notice>

        {data.fences.length || fix ? (
          <div className="relative overflow-hidden rounded-md border">
            <PresenceMap
              fences={data.fences}
              me={fix ? { latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy } : null}
              insideFenceId={inside ? match?.fence.id : null}
              nearestFenceId={match?.fence.id ?? null}
              recenterSignal={recenter}
              height={200}
            />
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="absolute right-2 top-2 z-[1000] bg-card shadow-popover hover:bg-muted dark:bg-card dark:hover:bg-muted"
              onClick={() => setRecenter((n) => n + 1)}
            >
              <Crosshair className="size-3" /> Re-centre
            </Button>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 border-t border-divider pt-4 sm:flex-row sm:items-center">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground">
              <MapPin className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-xs text-muted-foreground">Punch location</p>
              <p className="truncate text-sm font-semibold">{officeName}</p>
            </div>
            <StatusBadge label={chip.label} tone={chip.tone} />
          </div>
          <Button
            size="lg"
            variant={isIn ? "outline" : "default"}
            className={cn("min-w-40", isIn && "border-danger-border text-danger hover:bg-danger-subtle hover:text-danger")}
            disabled={!canPunch || punch.isPending}
            onClick={openSelfie}
          >
            {isIn ? <LogOut className="size-4" /> : <LogIn className="size-4" />}
            {isIn ? "Punch out" : "Punch in"}
          </Button>
        </div>
      </div>

      <SelfieCaptureDialog
        key={selfieSession}
        open={selfieOpen}
        onOpenChange={setSelfieOpen}
        title={isIn ? "Selfie to punch out" : "Selfie to punch in"}
        description="A photo is saved with every punch."
        confirmLabel={isIn ? "Punch out" : "Punch in"}
        busy={punch.isPending}
        onConfirm={submit}
      />
    </Card>
  );
}

function TimeCell({ label, value, center, end }: { label: React.ReactNode; value: string; center?: boolean; end?: boolean }) {
  return (
    <div className={cn("min-w-0 bg-card px-4 py-3", center && "text-center", end && "text-right")}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="mt-1 truncate text-lg font-semibold tabular-nums tracking-tight">{value}</p>
    </div>
  );
}

const NOTICE_TONES = {
  info: "border-info-border bg-info-subtle text-info",
  success: "border-success-border bg-success-subtle text-success",
  warning: "border-warning-border bg-warning-subtle text-warning-foreground dark:text-warning",
  danger: "border-danger-border bg-danger-subtle text-danger",
} as const;

function Notice({
  tone,
  icon: Icon,
  pulse,
  action,
  children,
}: {
  tone: keyof typeof NOTICE_TONES;
  icon: typeof Clock;
  pulse?: boolean;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className={cn("flex items-center gap-2.5 rounded-md border px-3.5 py-2.5 text-[13px]", NOTICE_TONES[tone])} role="status">
      <Icon className={cn("size-4 shrink-0", pulse && "animate-pulse")} />
      <span className="flex-1">{children}</span>
      {action}
    </div>
  );
}
