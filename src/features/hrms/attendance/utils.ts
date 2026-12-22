import type { AllowedFence, AttendanceStatus, BoardState } from "@/types/entities";

// Attendance times are shown in the company's HR timezone (matches the API's
// HR_TIMEZONE), whatever the viewer's own clock says.
export const HR_TIMEZONE = "Asia/Kolkata";
const HR_OFFSET = "+05:30";

export const ATTENDANCE_STATUS_LABELS: Record<AttendanceStatus, string> = {
  PRESENT: "Present",
  LATE: "Late",
  HALF_DAY: "Half day",
  ABSENT: "Absent",
  WEEKLY_OFF: "Weekly off",
  MISSED_PUNCH: "Missed punch",
  REGULARIZED: "Regularized",
  ON_LEAVE: "On leave",
  HOLIDAY: "Holiday",
  WFH: "Work from home",
  ON_DUTY: "On duty",
};

export function attendanceStatusTone(status: AttendanceStatus) {
  switch (status) {
    case "PRESENT":
      return "success" as const;
    case "LATE":
      return "warning" as const;
    case "HALF_DAY":
      return "purple" as const;
    case "ABSENT":
    case "MISSED_PUNCH":
      return "danger" as const;
    case "REGULARIZED":
      return "teal" as const;
    case "ON_LEAVE":
      return "info" as const;
    case "HOLIDAY":
      return "purple" as const;
    case "WFH":
    case "ON_DUTY":
      return "success" as const;
    default:
      return "neutral" as const;
  }
}

// Solid colours for the calendar cells (Tailwind classes).
export const STATUS_CELL_CLASSES: Record<AttendanceStatus, string> = {
  PRESENT: "bg-success/15 text-success",
  LATE: "bg-warning/20 text-warning-foreground dark:text-warning",
  HALF_DAY: "bg-purple/15 text-purple",
  ABSENT: "bg-danger/12 text-danger",
  WEEKLY_OFF: "bg-muted text-muted-foreground",
  MISSED_PUNCH: "bg-danger/12 text-danger",
  REGULARIZED: "bg-teal/15 text-teal",
  ON_LEAVE: "bg-info/12 text-info",
  HOLIDAY: "bg-purple/12 text-purple",
  WFH: "bg-success/12 text-success",
  ON_DUTY: "bg-success/12 text-success",
};

export const BOARD_STATE_LABELS: Record<BoardState, string> = {
  IN: "In office",
  OUT: "Punched out",
  NOT_IN: "Not in yet",
  ABSENT: "Absent",
  WEEKLY_OFF: "Weekly off",
  MISSED_PUNCH: "Missed punch",
};

export function boardStateTone(state: BoardState) {
  if (state === "IN") return "success" as const;
  if (state === "OUT") return "info" as const;
  if (state === "NOT_IN") return "warning" as const;
  if (state === "ABSENT" || state === "MISSED_PUNCH") return "danger" as const;
  return "neutral" as const;
}

export const WEEKDAYS_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export function formatTime(value?: string | number | Date | null) {
  if (value == null) return "—";
  return new Date(value).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true, timeZone: HR_TIMEZONE });
}

export function formatDayLabel(value: string | Date) {
  return new Date(value).toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", timeZone: "UTC" });
}

// 570 → "09:30"
export function minuteLabel(minute: number) {
  const m = ((minute % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

// 570 → "09:30 AM"
export function minute12Label(minute: number) {
  const m = ((minute % 1440) + 1440) % 1440;
  const h = Math.floor(m / 60);
  return `${String(h % 12 === 0 ? 12 : h % 12).padStart(2, "0")}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
}

// "Fri, 4 Dec 2026" in the HR timezone.
export function formatShortDate(value: string | number | Date) {
  const parts = new Intl.DateTimeFormat("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: HR_TIMEZONE }).formatToParts(new Date(value));
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return `${get("weekday")}, ${get("day")} ${get("month")} ${get("year")}`;
}

export function shiftLabel(shift: { startMinute: number; endMinute: number }) {
  return `${minuteLabel(shift.startMinute)}–${minuteLabel(shift.endMinute)}${shift.endMinute <= shift.startMinute ? " (overnight)" : ""}`;
}

// Late time: "12 min" under an hour, "7h 42m" from an hour up.
export function formatLate(minutes: number) {
  return minutes < 60 ? `${minutes} min` : formatDuration(minutes);
}

// 545 → "9h 05m"
export function formatDuration(minutes: number) {
  const m = Math.max(0, Math.round(minutes));
  return `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, "0")}m`;
}

// Live counter while punched in, to the second: "2h 05m 37s".
export function formatDurationLive(minutes: number) {
  const total = Math.max(0, Math.floor(minutes * 60));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${h}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

export function currentMonth() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: HR_TIMEZONE, year: "numeric", month: "2-digit" }).format(new Date());
}

export function todayIso() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: HR_TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(month: string) {
  const [y, m] = month.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleDateString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

// "2026-12-03" + "09:30" → ISO instant in the HR timezone.
export function hrDateTimeToIso(date: string, time: string) {
  return new Date(`${date}T${time}:00${HR_OFFSET}`).toISOString();
}

// "85 m" below a kilometre (rounded to 10 m when `coarse`), "1.2 km" / "32.8 km" above.
export function formatDistance(meters: number, coarse = false) {
  if (meters < 1000) return `${coarse ? Math.round(meters / 10) * 10 : Math.round(meters)} m`;
  const km = meters / 1000;
  return km < 100 ? `${km.toFixed(1)} km` : `${Math.round(km).toLocaleString("en-IN")} km`;
}

// ── Distance (mirrors the API's check, for the live readout) ──
const toRad = (d: number) => (d * Math.PI) / 180;
export function distanceMeters(a: { latitude: number; longitude: number }, b: { latitude: number; longitude: number }) {
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.latitude)) * Math.cos(toRad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6_371_008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function nearestFence(point: { latitude: number; longitude: number }, fences: AllowedFence[]) {
  let best: { fence: AllowedFence; distanceM: number; inside: boolean } | null = null;
  for (const fence of fences) {
    const distanceM = distanceMeters(point, fence);
    const match = { fence, distanceM, inside: distanceM <= fence.radiusM };
    if (!best || (match.inside && !best.inside)) {
      best = match;
      continue;
    }
    if (match.inside === best.inside) {
      const score = (x: typeof match) => (x.inside ? x.distanceM : x.distanceM - x.fence.radiusM);
      if (score(match) < score(best)) best = match;
    }
  }
  return best;
}

export function newIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
}
