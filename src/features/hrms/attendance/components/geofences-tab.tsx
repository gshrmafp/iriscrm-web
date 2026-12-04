"use client";

import { useCallback, useState } from "react";
import type { ColumnDef } from "@tanstack/react-table";
import { toast } from "sonner";
import { LocateFixed, MapPin, Pencil, Plus, Search } from "lucide-react";
import { DataTable } from "@/components/data-table/data-table";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { StatusBadge } from "@/components/status-badge";
import { useAuth } from "@/features/auth/AuthProvider";
import { useRegions } from "@/features/identity/hooks";
import { useForwardGeocode, useReverseGeocode } from "@/features/geo/hooks";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { useGeofences, useSaveGeofence } from "@/features/hrms/attendance/hooks";
import { GeofenceEditorMap, GeofenceOverviewMap } from "@/features/hrms/attendance/components/geofence-map-lazy";
import { getApiErrorMessage } from "@/lib/api-client";
import type { Geofence } from "@/types/entities";

const DEFAULT_POINT = { latitude: 28.4595, longitude: 77.0266 }; // Gurugram, until a real point is chosen

function GeofenceSheet({ fence, open, onOpenChange, all }: { fence?: Geofence; open: boolean; onOpenChange: (open: boolean) => void; all: Geofence[] }) {
  const { user } = useAuth();
  const isSuperAdmin = user?.role === "SUPER_ADMIN";
  const { data: regions = [] } = useRegions();
  const save = useSaveGeofence();
  const forward = useForwardGeocode();
  const reverse = useReverseGeocode();
  const [name, setName] = useState(fence?.name ?? "");
  const [regionId, setRegionId] = useState(fence?.regionId ?? user?.regionId ?? "");
  const [address, setAddress] = useState(fence?.address ?? "");
  const [radiusM, setRadiusM] = useState(String(fence?.radiusM ?? 150));
  const [point, setPoint] = useState({ latitude: fence?.latitude ?? DEFAULT_POINT.latitude, longitude: fence?.longitude ?? DEFAULT_POINT.longitude });
  const [search, setSearch] = useState("");
  const [locating, setLocating] = useState(false);
  const radius = Number(radiusM);
  const radiusValid = Number.isInteger(radius) && radius >= 50 && radius <= 2000;

  const moveTo = useCallback(
    (lat: number, lng: number, fillAddress = true) => {
      setPoint({ latitude: lat, longitude: lng });
      if (fillAddress) {
        reverse.mutate({ lat, lng }, { onSuccess: (r) => r.address && setAddress(r.address) });
      }
    },
    [reverse],
  );

  async function onSearch() {
    if (!search.trim()) return;
    try {
      const result = await forward.mutateAsync(search.trim());
      if (!result) {
        toast.error("Couldn't find that address — try adding the city");
        return;
      }
      setPoint({ latitude: result.lat, longitude: result.lng });
      setAddress(result.address);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  function centerOnMyLocation() {
    if (!navigator.geolocation) return toast.error("This browser can't share its location");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (p) => {
        setLocating(false);
        moveTo(p.coords.latitude, p.coords.longitude);
        toast.success(`Pin moved to your location (±${Math.round(p.coords.accuracy)} m)`);
      },
      () => {
        setLocating(false);
        toast.error("Couldn't get your location");
      },
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 },
    );
  }

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    try {
      await save.mutateAsync({
        id: fence?.id,
        payload: { name: name.trim(), regionId, address: address.trim() || null, radiusM: radius, ...point },
      });
      toast.success(fence ? "Office updated" : "Office added");
      onOpenChange(false);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent className="overflow-y-auto sm:max-w-2xl">
        <SheetHeader>
          <SheetTitle>{fence ? `Edit ${fence.name}` : "Add office geofence"}</SheetTitle>
        </SheetHeader>
        <form onSubmit={onSubmit} className="flex flex-col gap-4 px-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="gfName">Office name</Label>
              <Input id="gfName" value={name} onChange={(e) => setName(e.target.value)} placeholder="Gurugram Office" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="gfRegion">Branch</Label>
              {isSuperAdmin ? (
                <NativeSelect id="gfRegion" value={regionId} onChange={setRegionId} placeholder="Choose a branch" options={regions.filter((r) => r.active).map((r) => ({ value: r.id, label: r.name }))} />
              ) : (
                <Input id="gfRegion" value={regions.find((r) => r.id === regionId)?.name ?? "Your branch"} disabled />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gfSearch">Find the office</Label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  id="gfSearch"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      void onSearch();
                    }
                  }}
                  placeholder="Search an address or place…"
                  className="pl-8"
                />
              </div>
              <Button type="button" variant="outline" onClick={onSearch} disabled={forward.isPending}>
                Search
              </Button>
              <Button type="button" variant="outline" onClick={centerOnMyLocation} disabled={locating} title="Use my current location">
                <LocateFixed className="size-4" />
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">Click the map or drag the pin to the office entrance. The blue circle is where punching is allowed.</p>
          </div>

          <GeofenceEditorMap
            latitude={point.latitude}
            longitude={point.longitude}
            radiusM={radiusValid ? radius : 50}
            others={all.filter((f) => f.id !== fence?.id && f.active)}
            onMove={moveTo}
          />

          <div className="grid gap-4 sm:grid-cols-[1fr_auto]">
            <div className="space-y-2">
              <Label htmlFor="gfRadius">Radius: {radiusValid ? `${radius} m` : "—"}</Label>
              <input
                id="gfRadius"
                type="range"
                min={50}
                max={1000}
                step={10}
                value={radiusValid ? Math.min(radius, 1000) : 150}
                onChange={(e) => setRadiusM(e.target.value)}
                className="w-full accent-[var(--primary)]"
              />
              <p className="text-xs text-muted-foreground">100–200 m suits most offices. Phone GPS indoors is often 20–50 m off.</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="gfRadiusNum">Metres</Label>
              <Input id="gfRadiusNum" inputMode="numeric" value={radiusM} onChange={(e) => setRadiusM(e.target.value)} className="w-24" aria-invalid={!radiusValid} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="gfAddress">Address</Label>
            <Input id="gfAddress" value={address} onChange={(e) => setAddress(e.target.value)} placeholder="Filled from the map pin" />
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <MapPin className="size-3" /> {point.latitude.toFixed(6)}, {point.longitude.toFixed(6)}
            </p>
          </div>

          <SheetFooter className="px-0">
            <Button type="submit" disabled={!name.trim() || !regionId || !radiusValid || save.isPending}>
              {save.isPending ? "Saving…" : fence ? "Save changes" : "Add office"}
            </Button>
          </SheetFooter>
        </form>
      </SheetContent>
    </Sheet>
  );
}

export function GeofencesTab() {
  const { data: fences = [], isLoading } = useGeofences();
  const save = useSaveGeofence();
  const [editing, setEditing] = useState<Geofence | undefined>();
  const [open, setOpen] = useState(false);
  const openSheet = (fence?: Geofence) => {
    setEditing(fence);
    setOpen(true);
  };

  async function toggleActive(fence: Geofence) {
    try {
      await save.mutateAsync({ id: fence.id, payload: { active: !fence.active } });
      toast.success(fence.active ? `${fence.name} switched off` : `${fence.name} switched on`);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  const columns: ColumnDef<Geofence>[] = [
    {
      accessorKey: "name",
      header: "Office",
      cell: ({ row }) => (
        <div className="min-w-0">
          <p className="font-medium">{row.original.name}</p>
          <p className="max-w-[22rem] truncate text-xs text-muted-foreground" title={row.original.address ?? undefined}>
            {row.original.address ?? `${row.original.latitude.toFixed(5)}, ${row.original.longitude.toFixed(5)}`}
          </p>
        </div>
      ),
    },
    { id: "branch", header: "Branch", cell: ({ row }) => row.original.region.name },
    { id: "radius", header: "Radius", cell: ({ row }) => <span className="tabular-nums">{row.original.radiusM} m</span> },
    {
      id: "people",
      header: "Assigned only",
      cell: ({ row }) => <span className="tabular-nums text-muted-foreground">{row.original.assignedEmployees || "—"}</span>,
    },
    {
      id: "status",
      header: "Status",
      cell: ({ row }) => (
        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          <Switch checked={row.original.active} onCheckedChange={() => toggleActive(row.original)} aria-label={`${row.original.name} active`} />
          <StatusBadge label={row.original.active ? "Active" : "Off"} tone={row.original.active ? "success" : "neutral"} />
        </div>
      ),
    },
    {
      id: "actions",
      header: () => <span className="sr-only">Edit</span>,
      cell: ({ row }) => (
        <div className="flex justify-end">
          <Button size="icon-sm" variant="ghost" aria-label={`Edit ${row.original.name}`} onClick={(e) => { e.stopPropagation(); openSheet(row.original); }}>
            <Pencil className="size-4" />
          </Button>
        </div>
      ),
    },
  ];

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-medium">{fences.filter((f) => f.active).length} active offices</p>
            <p className="text-xs text-muted-foreground">Employees can punch only inside an office of their branch (or the offices assigned to them).</p>
          </div>
          <Button size="sm" onClick={() => openSheet()}>
            <Plus className="size-3.5" /> Add office
          </Button>
        </div>
        {fences.length ? <GeofenceOverviewMap fences={fences} /> : null}
        <DataTable columns={columns} data={fences} isLoading={isLoading} emptyMessage="No offices yet — add one so people can punch in." onRowClick={(f) => openSheet(f)} />
      </CardContent>
      {open ? <GeofenceSheet key={editing?.id ?? "new"} fence={editing} open={open} onOpenChange={setOpen} all={fences} /> : null}
    </Card>
  );
}
