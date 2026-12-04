"use client";

import { useState } from "react";
import { ImageOff, LogIn, LogOut, ShieldAlert, Bot } from "lucide-react";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { useSelfieUrl } from "@/features/hrms/attendance/hooks";
import { formatDistance, formatTime } from "@/features/hrms/attendance/utils";
import { cn } from "@/lib/utils";
import type { AttendancePunch } from "@/types/entities";

export function SelfieThumb({ punch, size = 40, onOpen }: { punch: AttendancePunch; size?: number; onOpen?: () => void }) {
  const { url, failed } = useSelfieUrl(punch.hasSelfie ? punch.id : null);
  const style = { width: size, height: size };
  if (!punch.hasSelfie || failed) {
    return (
      <span style={style} className="flex shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground" title={punch.selfiePurgedAt ? "Selfie removed after the retention period" : "No selfie"}>
        {punch.source === "SYSTEM" ? <Bot className="size-4" /> : <ImageOff className="size-4" />}
      </span>
    );
  }
  return (
    <button type="button" onClick={onOpen} style={style} className="shrink-0 overflow-hidden rounded-lg bg-muted ring-offset-2 hover:ring-2 hover:ring-primary/40" aria-label="View selfie">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {url ? <img src={url} alt="" className="size-full object-cover" /> : null}
    </button>
  );
}

export function SelfieLightbox({ punch, onClose }: { punch: AttendancePunch | null; onClose: () => void }) {
  const { url } = useSelfieUrl(punch?.id ?? null);
  return (
    <Dialog open={!!punch} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {punch?.employee?.user.name ? `${punch.employee.user.name} · ` : ""}
            {punch?.type === "IN" ? "Punch in" : "Punch out"} {punch ? formatTime(punch.punchedAt) : ""}
          </DialogTitle>
        </DialogHeader>
        <div className="aspect-[4/3] overflow-hidden rounded-xl bg-muted">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {url ? <img src={url} alt="Punch selfie" className="size-full object-cover" /> : null}
        </div>
        {punch ? <PunchMeta punch={punch} /> : null}
      </DialogContent>
    </Dialog>
  );
}

export function PunchMeta({ punch }: { punch: AttendancePunch }) {
  if (punch.source === "SYSTEM") return <span className="text-xs text-muted-foreground">Closed automatically — the punch-out was missed</span>;
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
      {punch.nearestGeofence?.name ? (
        <span>
          {punch.distanceM != null ? `${formatDistance(punch.distanceM)} from ` : ""}
          {punch.nearestGeofence.name}
        </span>
      ) : null}
      {punch.accuracyM != null ? <span>±{formatDistance(punch.accuracyM)}</span> : null}
      {punch.address ? (
        <span className="max-w-[18rem] truncate" title={punch.address}>
          · {punch.address.split(",").slice(0, 2).join(",")}
        </span>
      ) : null}
      <span>{punch.source === "WEB" ? "Web" : "Mobile"}</span>
      {punch.bypassAnywhere ? <StatusBadge label="Outside · allowed anywhere" tone="warning" /> : null}
      {!punch.withinGeofence && !punch.bypassAnywhere ? (
        <span className="inline-flex items-center gap-1 text-danger">
          <ShieldAlert className="size-3" /> Outside geofence
        </span>
      ) : null}
    </span>
  );
}

export function PunchList({ punches, compact = false }: { punches: AttendancePunch[]; compact?: boolean }) {
  const [open, setOpen] = useState<AttendancePunch | null>(null);
  return (
    <>
      <ul className="divide-y rounded-md border">
        {punches.map((punch) => (
          <li key={punch.id} className={cn("flex items-center gap-3 px-3", compact ? "py-1.5" : "py-2")}>
            <SelfieThumb punch={punch} size={compact ? 32 : 44} onOpen={() => setOpen(punch)} />
            <span
              className={cn(
                "inline-flex w-12 shrink-0 items-center justify-center gap-1 rounded px-1.5 py-0.5 text-[11px] font-semibold uppercase",
                punch.type === "IN" ? "bg-success/10 text-success" : "bg-danger/10 text-danger",
              )}
            >
              {punch.type === "IN" ? <LogIn className="size-3" /> : <LogOut className="size-3" />}
              {punch.type}
            </span>
            <span className="w-20 shrink-0 text-sm font-medium tabular-nums">{formatTime(punch.punchedAt)}</span>
            <div className="min-w-0 flex-1 truncate">
              <PunchMeta punch={punch} />
            </div>
          </li>
        ))}
      </ul>
      <SelfieLightbox punch={open} onClose={() => setOpen(null)} />
    </>
  );
}
