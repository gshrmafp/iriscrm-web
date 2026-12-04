"use client";

import { useEffect, useState } from "react";
import { useMyToday } from "@/features/hrms/attendance/hooks";

// Today's attendance plus a worked-time figure that ticks every second while
// punched in. Several widgets use it; react-query shares the one request.
export function useTodayLive() {
  const query = useMyToday();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const data = query.data;
  const isIn = data?.nextAction === "OUT";
  const openMinutes = isIn && data?.openSince ? (now - new Date(data.openSince).getTime()) / 60_000 : 0;
  const workedToday = (data?.day?.workedMinutes ?? 0) + openMinutes;
  return { ...query, isIn, workedToday };
}
