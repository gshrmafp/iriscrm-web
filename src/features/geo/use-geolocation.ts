"use client";

import { useCallback, useEffect, useRef, useState } from "react";

export interface GeoFix {
  latitude: number;
  longitude: number;
  accuracy: number;
  at: number; // ms timestamp
}

export type GeoErrorKind = "unsupported" | "insecure" | "denied" | "unavailable" | "timeout";

export interface GeoError {
  kind: GeoErrorKind;
  message: string;
}

export function positionUnavailableHint(): string {
  if (typeof navigator === "undefined") return "check that Location Services are enabled for this browser";
  const platform = `${navigator.platform ?? ""} ${navigator.userAgent ?? ""}`;
  if (/Mac/i.test(platform)) return "check System Settings → Privacy & Security → Location Services is on, and that your browser is allowed there";
  if (/Win/i.test(platform)) return "check Windows Settings → Privacy & security → Location is on, and that your browser is allowed there";
  return "check that Location Services are turned on for this browser in your system settings";
}

const STALE_MS = 20_000;

// Keeps watching the device location while mounted (or until stop()) and
// holds the best recent fix: a new reading replaces the current one when it
// is at least as accurate, or when the current one is older than 20 s.
// Same approach as the lead-capture flow — watchPosition rather than a single
// getCurrentPosition, which fails often on slow-to-warm providers (macOS
// kCLErrorLocationUnknown). PERMISSION_DENIED is final; other errors are
// transient unless no fix has arrived within `timeoutMs`.
export function useLiveLocation({ enabled = true, timeoutMs = 20_000 }: { enabled?: boolean; timeoutMs?: number } = {}) {
  const [fix, setFix] = useState<GeoFix | null>(null);
  const [error, setError] = useState<GeoError | null>(null);
  const [watching, setWatching] = useState(false);
  const watchId = useRef<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const best = useRef<GeoFix | null>(null);

  const stop = useCallback(() => {
    if (watchId.current !== null) navigator.geolocation.clearWatch(watchId.current);
    if (timer.current) clearTimeout(timer.current);
    watchId.current = null;
    timer.current = null;
    setWatching(false);
  }, []);

  const start = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setError({ kind: "unsupported", message: "This browser can't share its location" });
      return;
    }
    if (!window.isSecureContext) {
      setError({ kind: "insecure", message: "Location needs a secure (HTTPS) connection" });
      return;
    }
    stop();
    setError(null);
    setWatching(true);
    best.current = null;
    watchId.current = navigator.geolocation.watchPosition(
      (position) => {
        const next: GeoFix = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
          at: Date.now(),
        };
        const current = best.current;
        if (!current || next.accuracy <= current.accuracy || next.at - current.at > STALE_MS) {
          best.current = next;
          setFix(next);
          setError(null);
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setError({ kind: "denied", message: "Location permission is blocked for this site" });
          stop();
        }
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: timeoutMs },
    );
    timer.current = setTimeout(() => {
      if (!best.current) setError({ kind: "timeout", message: `Couldn't get your location — ${positionUnavailableHint()}` });
    }, timeoutMs);
  }, [stop, timeoutMs]);

  useEffect(() => {
    if (!enabled) return;
    // Start on the next tick so the state updates happen outside the effect body.
    const id = setTimeout(start, 0);
    return () => {
      clearTimeout(id);
      stop();
    };
  }, [enabled, start, stop]);

  return { fix, error, watching, restart: start, stop };
}
