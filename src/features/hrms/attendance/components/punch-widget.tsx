"use client";

import { useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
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
    <div className="flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3.5">
      <div className="flex items-center gap-3">
        <Icon className="size-5 text-primary" />
        <div>
          <p className="text-base font-semibold leading-tight">{title}</p>
          {subtitle ? <p className="text-xs text-muted-foreground">{subtitle}</p> : null}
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

  // "Punch location" box below the map.
  const officeName = match?.fence.name ?? data.fences[0]?.name ?? "No office assigned";
  const chip = !fix
    ? { label: location.error ? "Location unavailable" : "Locating…", cls: "bg-muted text-muted-foreground", Icon: LocateFixed }
    : inside
      ? { label: "Within allowed distance", cls: "bg-success/10 text-success", Icon: CircleCheck }
      : anywhere
        ? { label: "Remote punching allowed", cls: "bg-warning/15 text-warning-foreground dark:text-warning", Icon: CircleCheck }
        : { label: "Outside allowed distance", cls: "bg-danger/10 text-danger", Icon: CircleAlert };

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
        icon={CalendarDays}
        title="Today's Attendance"
        subtitle={new Date(data.serverTime).toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "Asia/Kolkata" })}
        right={
          shift ? (
            <span className="inline-flex items-center gap-2 rounded-full border bg-muted/40 px-3 py-1 text-xs">
              <span className="font-semibold">{shift.name}</span>
              <span className="text-muted-foreground">•</span>
              <span className="text-muted-foreground tabular-nums">
                {minute12Label(shift.startMinute)} – {minute12Label(shift.endMinute)}
              </span>
              {shift.weeklyOffs.length ? (
                <>
                  <span className="text-muted-foreground">•</span>
                  <span className="text-muted-foreground">Off {shift.weeklyOffs.map((d) => WEEKDAYS_SHORT[d]).join(", ")}</span>
                </>
              ) : null}
              <span title={`Grace ${shift.graceMinutes} min · Half day under ${shift.halfDayMinutes / 60}h · Full day ${shift.fullDayMinutes / 60}h`}>
                <Info className="size-3.5 text-muted-foreground" />
              </span>
            </span>
          ) : null
        }
      />

      <div className="space-y-4 p-5">
        {/* IN ── worked ── OUT */}
        <div className="flex items-center gap-3">
          <div className="flex flex-col items-start gap-1">
            <span className="inline-flex items-center gap-2">
              <span className="size-3 rounded-full border-[3px] border-success" />
              <span className="rounded-full bg-success/10 px-2.5 py-0.5 text-xs font-semibold text-success">IN</span>
            </span>
            <span className="text-base font-semibold tabular-nums">{formatTime(firstIn)}</span>
          </div>
          <div className="relative flex flex-1 items-center justify-center">
            <span className="absolute inset-x-0 top-1/2 border-t-2 border-dashed border-border" />
            <span className="relative flex items-center gap-2 rounded-lg border bg-card px-3 py-1.5 shadow-xs">
              <Clock className="size-4 text-muted-foreground" />
              <span className="leading-tight">
                <span className="block text-[11px] text-muted-foreground">Worked</span>
                <span className="block text-sm font-semibold tabular-nums">{isIn ? formatDurationLive(workedToday) : formatDuration(workedToday)}</span>
              </span>
            </span>
          </div>
          <div className="flex flex-col items-end gap-1">
            <span className="inline-flex items-center gap-2">
              <span className="rounded-full bg-danger/10 px-2.5 py-0.5 text-xs font-semibold text-danger">OUT</span>
              <span className="size-3 rounded-full border-[3px] border-danger" />
            </span>
            <span className="text-base font-semibold tabular-nums">{isIn ? "—" : formatTime(lastOut)}</span>
          </div>
        </div>

        {data.leaveToday || data.holidayToday ? (
          <div className="flex items-center gap-2.5 rounded-lg border border-info/30 bg-info/5 px-3.5 py-2.5 text-sm text-info">
            <Palmtree className="size-4 shrink-0" />
            <span className="flex-1">
              {data.leaveToday
                ? data.leaveToday.kind === "LEAVE"
                  ? `You're on approved ${data.leaveToday.name}${data.leaveToday.weight < 1 ? " for half the day" : " today"}.${data.leaveToday.weight < 1 ? "" : " A punch is still recorded if you work."}`
                  : `Approved ${data.leaveToday.name} today — you can punch from anywhere.`
                : `Today is a holiday: ${data.holidayToday!.name}.`}
            </span>
          </div>
        ) : null}

        <div
          className={cn(
            "flex items-center gap-2.5 rounded-lg border px-3.5 py-2.5 text-sm",
            tone === "ok" && "border-success/30 bg-success/5 text-success",
            tone === "warn" && "border-warning/40 bg-warning/5 text-warning-foreground dark:text-warning",
            tone === "bad" && "border-danger/30 bg-danger/5 text-danger",
          )}
          role="status"
        >
          <AlertIcon className={cn("size-4 shrink-0", tone === "warn" && "animate-pulse")} />
          <span className="flex-1">{alert}</span>
          {location.error ? (
            <Button size="xs" variant="outline" onClick={() => location.restart()}>
              <RefreshCcw className="size-3" /> Retry
            </Button>
          ) : null}
        </div>

        {data.fences.length || fix ? (
          <div className="relative overflow-hidden rounded-lg border">
            <PresenceMap
              fences={data.fences}
              me={fix ? { latitude: fix.latitude, longitude: fix.longitude, accuracy: fix.accuracy } : null}
              insideFenceId={inside ? match?.fence.id : null}
              nearestFenceId={match?.fence.id ?? null}
              recenterSignal={recenter}
              height={190}
            />
            <Button
              type="button"
              size="xs"
              variant="outline"
              className="absolute right-2 top-2 z-[1000] rounded-full bg-background/95 shadow-sm"
              onClick={() => setRecenter((n) => n + 1)}
            >
              <Crosshair className="size-3" /> Re-centre
            </Button>
          </div>
        ) : null}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-stretch">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1.5 rounded-lg bg-muted/50 px-4 py-2.5">
            <MapPin className="size-5 shrink-0 text-muted-foreground" />
            <div className="min-w-0 flex-1">
              <p className="text-[11px] text-muted-foreground">Punch Location</p>
              <p className="text-sm font-semibold leading-snug">{officeName}</p>
            </div>
            <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium", chip.cls)}>
              <chip.Icon className="size-3.5" /> {chip.label}
            </span>
          </div>
          <Button
            className={cn("h-auto min-h-11 min-w-36 text-base", isIn && "bg-danger text-white hover:bg-danger/90")}
            disabled={!canPunch || punch.isPending}
            onClick={openSelfie}
          >
            {isIn ? <LogOut className="size-4" /> : <LogIn className="size-4" />}
            {isIn ? "Punch Out" : "Punch In"}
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
