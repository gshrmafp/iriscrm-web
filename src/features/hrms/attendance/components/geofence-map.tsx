"use client";

// Client-only (Leaflet touches `window`): import through next/dynamic with
// { ssr: false } — see geofence-map-lazy.tsx.
import "leaflet/dist/leaflet.css";
import { useEffect, useMemo, useRef } from "react";
import L from "leaflet";
import { Circle, CircleMarker, MapContainer, Marker, Polyline, TileLayer, Tooltip, useMap, useMapEvents } from "react-leaflet";

export interface MapFence {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  radiusM: number;
  active?: boolean;
}

// A CSS pin, so no image assets need wiring through the bundler.
const pinIcon = L.divIcon({
  className: "",
  html: '<div style="width:22px;height:22px;border-radius:50% 50% 50% 0;background:#2563eb;transform:rotate(-45deg);border:3px solid white;box-shadow:0 1px 4px rgba(0,0,0,.4)"></div>',
  iconSize: [22, 22],
  iconAnchor: [11, 22],
});

function ClickToMove({ onMove }: { onMove: (lat: number, lng: number) => void }) {
  useMapEvents({ click: (e) => onMove(e.latlng.lat, e.latlng.lng) });
  return null;
}

function FollowCenter({ lat, lng, zoom }: { lat: number; lng: number; zoom?: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([lat, lng], zoom ?? map.getZoom(), { animate: true });
  }, [lat, lng, zoom, map]);
  return null;
}

function FitAll({ fences }: { fences: MapFence[] }) {
  const map = useMap();
  useEffect(() => {
    if (fences.length === 0) return;
    const bounds = L.latLngBounds(fences.map((f) => [f.latitude, f.longitude] as [number, number]));
    map.fitBounds(bounds.pad(0.4), { maxZoom: 16 });
  }, [fences, map]);
  return null;
}

// No attribution control: the credit was removed at the product owner's request.
const tiles = <TileLayer url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png" />;

// Editor: one draggable pin with its radius; other offices shown faintly.
export function GeofenceEditorMap({
  latitude,
  longitude,
  radiusM,
  others = [],
  onMove,
  height = 320,
}: {
  latitude: number;
  longitude: number;
  radiusM: number;
  others?: MapFence[];
  onMove: (lat: number, lng: number) => void;
  height?: number;
}) {
  const eventHandlers = useMemo(
    () => ({
      dragend: (e: L.LeafletEvent) => {
        const p = (e.target as L.Marker).getLatLng();
        onMove(p.lat, p.lng);
      },
    }),
    [onMove],
  );
  return (
    <MapContainer attributionControl={false} center={[latitude, longitude]} zoom={16} style={{ height, width: "100%" }} className="z-0 rounded-xl" scrollWheelZoom>
      {tiles}
      <FollowCenter lat={latitude} lng={longitude} />
      <ClickToMove onMove={onMove} />
      {others.map((f) => (
        <Circle key={f.id} center={[f.latitude, f.longitude]} radius={f.radiusM} pathOptions={{ color: "#94a3b8", weight: 1, fillOpacity: 0.08 }}>
          <Tooltip>{f.name}</Tooltip>
        </Circle>
      ))}
      <Circle center={[latitude, longitude]} radius={radiusM} pathOptions={{ color: "#2563eb", weight: 2, fillOpacity: 0.15 }} />
      <Marker position={[latitude, longitude]} icon={pinIcon} draggable eventHandlers={eventHandlers} />
    </MapContainer>
  );
}

// Read-only overview of every office.
export function GeofenceOverviewMap({ fences, height = 260 }: { fences: MapFence[]; height?: number }) {
  const center: [number, number] = fences.length ? [fences[0].latitude, fences[0].longitude] : [28.4595, 77.0266];
  return (
    <MapContainer attributionControl={false} center={center} zoom={12} style={{ height, width: "100%" }} className="z-0 rounded-xl" scrollWheelZoom={false}>
      {tiles}
      <FitAll fences={fences} />
      {fences.map((f) => (
        <Circle
          key={f.id}
          center={[f.latitude, f.longitude]}
          radius={f.radiusM}
          pathOptions={f.active === false ? { color: "#94a3b8", weight: 1, dashArray: "4 4", fillOpacity: 0.05 } : { color: "#2563eb", weight: 2, fillOpacity: 0.15 }}
        >
          <Tooltip permanent direction="top">
            {f.name}
          </Tooltip>
        </Circle>
      ))}
    </MapContainer>
  );
}

export interface MyPosition {
  latitude: number;
  longitude: number;
  accuracy: number;
}

// Frames the offices and the person. Refits when the offices change, on the
// first fix, or when `recenterSignal` changes — not on every GPS update, so
// someone panning around isn't yanked back.
function FramePresence({ fences, me, recenterSignal }: { fences: MapFence[]; me: MyPosition | null; recenterSignal: number }) {
  const map = useMap();
  const hadFix = useRef(false);
  const fenceKey = fences.map((f) => `${f.id}:${f.latitude}:${f.longitude}:${f.radiusM}`).join("|");
  const hasFix = !!me;
  useEffect(() => {
    if (hasFix) hadFix.current = true;
    const points: L.LatLngExpression[] = fences.map((f) => [f.latitude, f.longitude] as [number, number]);
    let bounds = points.length ? L.latLngBounds(points) : null;
    for (const f of fences) {
      const b = L.latLng(f.latitude, f.longitude).toBounds(f.radiusM * 2);
      bounds = bounds ? bounds.extend(b) : b;
    }
    if (me) {
      const mine = L.latLng(me.latitude, me.longitude).toBounds(Math.max(me.accuracy * 2, 60));
      bounds = bounds ? bounds.extend(mine) : mine;
    }
    if (bounds) map.fitBounds(bounds.pad(0.15), { maxZoom: 18, animate: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fenceKey, hasFix, recenterSignal, map]);
  return null;
}

// Where you are vs. the offices you may punch at: each office is a circle
// (green when you're inside it), you're the blue dot with a faint accuracy
// ring, and a dashed line points to the nearest office when you're outside.
export function PresenceMap({
  fences,
  me,
  insideFenceId,
  nearestFenceId,
  recenterSignal = 0,
  height = 240,
}: {
  fences: MapFence[];
  me: MyPosition | null;
  insideFenceId?: string | null;
  nearestFenceId?: string | null;
  recenterSignal?: number;
  height?: number;
}) {
  const center: [number, number] = me ? [me.latitude, me.longitude] : fences.length ? [fences[0].latitude, fences[0].longitude] : [28.4595, 77.0266];
  const nearest = fences.find((f) => f.id === nearestFenceId);
  return (
    <MapContainer attributionControl={false} center={center} zoom={16} style={{ height, width: "100%" }} className="z-0 rounded-xl" scrollWheelZoom={false}>
      {tiles}
      <FramePresence fences={fences} me={me} recenterSignal={recenterSignal} />
      {fences.map((f) => {
        const inside = f.id === insideFenceId;
        const color = inside ? "#16a34a" : me ? "#dc2626" : "#2563eb";
        return (
          <Circle key={f.id} center={[f.latitude, f.longitude]} radius={f.radiusM} pathOptions={{ color, weight: 2, fillOpacity: inside ? 0.18 : 0.1 }}>
            <Tooltip direction="top" permanent={!me && fences.length <= 3}>
              {f.name} · {f.radiusM} m
            </Tooltip>
          </Circle>
        );
      })}
      {me && nearest && !insideFenceId ? (
        <Polyline positions={[[me.latitude, me.longitude], [nearest.latitude, nearest.longitude]]} pathOptions={{ color: "#dc2626", weight: 2, dashArray: "6 6", opacity: 0.8 }} />
      ) : null}
      {me ? (
        <>
          <Circle center={[me.latitude, me.longitude]} radius={me.accuracy} pathOptions={{ color: "#3b82f6", weight: 1, fillColor: "#3b82f6", fillOpacity: 0.12 }} />
          <CircleMarker center={[me.latitude, me.longitude]} radius={8} pathOptions={{ color: "#ffffff", weight: 3, fillColor: "#2563eb", fillOpacity: 1 }}>
            <Tooltip direction="bottom">You · ±{Math.round(me.accuracy)} m</Tooltip>
          </CircleMarker>
        </>
      ) : null}
    </MapContainer>
  );
}
