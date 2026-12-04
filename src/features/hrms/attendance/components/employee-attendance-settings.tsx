"use client";

import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { useEmployeeAttendanceSettings, useGeofences, useUpdateEmployeeAttendanceSettings } from "@/features/hrms/attendance/hooks";
import { getApiErrorMessage } from "@/lib/api-client";

// HR-only: punch-from-anywhere, tracking, and which offices count for this person.
export function EmployeeAttendanceSettings({ employeeId, regionId }: { employeeId: string; regionId: string }) {
  const { data: settings, isLoading } = useEmployeeAttendanceSettings(employeeId);
  const { data: fences = [] } = useGeofences();
  const update = useUpdateEmployeeAttendanceSettings(employeeId);
  const branchFences = fences.filter((f) => f.active && f.regionId === regionId);

  async function save(payload: Parameters<typeof update.mutateAsync>[0], message: string) {
    try {
      await update.mutateAsync(payload);
      toast.success(message);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  if (isLoading || !settings) return null;
  const specific = new Set(settings.geofenceIds);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Attendance settings</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">Punch from anywhere</span>
            <span className="block text-xs text-muted-foreground">For field staff. Location and selfie are still recorded.</span>
          </span>
          <Switch checked={settings.punchAnywhere} disabled={update.isPending} onCheckedChange={(v) => save({ punchAnywhere: v }, v ? "Can now punch from anywhere" : "Must punch at an office")} />
        </label>
        <label className="flex items-start justify-between gap-4">
          <span>
            <span className="block text-sm font-medium">Track attendance</span>
            <span className="block text-xs text-muted-foreground">Off = never marked absent automatically (e.g. directors, consultants).</span>
          </span>
          <Switch checked={settings.tracked} disabled={update.isPending} onCheckedChange={(v) => save({ tracked: v }, v ? "Attendance tracked" : "Attendance not tracked")} />
        </label>
        <div className="space-y-2">
          <p className="text-sm font-medium">Allowed offices</p>
          <p className="text-xs text-muted-foreground">
            {specific.size === 0 ? "Using every office of their branch. Tick offices to limit them to specific ones." : "Limited to the ticked offices."}
          </p>
          {branchFences.length === 0 ? (
            <p className="text-xs text-muted-foreground">No offices set up for this branch yet.</p>
          ) : (
            <ul className="space-y-1.5">
              {branchFences.map((f) => (
                <li key={f.id} className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={specific.has(f.id)}
                    disabled={update.isPending}
                    onCheckedChange={(checked) => {
                      const next = new Set(specific);
                      if (checked) next.add(f.id);
                      else next.delete(f.id);
                      void save({ geofenceIds: [...next] }, "Allowed offices updated");
                    }}
                    aria-label={f.name}
                  />
                  <span className="flex-1">{f.name}</span>
                  <span className="text-xs text-muted-foreground">{f.radiusM} m</span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
