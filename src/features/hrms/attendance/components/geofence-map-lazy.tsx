"use client";

import dynamic from "next/dynamic";
import { Skeleton } from "@/components/ui/skeleton";

const loading = () => <Skeleton className="h-[260px] w-full rounded-xl" />;

export const GeofenceEditorMap = dynamic(() => import("./geofence-map").then((m) => m.GeofenceEditorMap), { ssr: false, loading });
export const GeofenceOverviewMap = dynamic(() => import("./geofence-map").then((m) => m.GeofenceOverviewMap), { ssr: false, loading });
export const PresenceMap = dynamic(() => import("./geofence-map").then((m) => m.PresenceMap), { ssr: false, loading });
