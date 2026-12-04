import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/features/hrms/attendance/api";

const root = ["hrms", "attendance"] as const;
export const attendanceKeys = {
  root,
  today: [...root, "me", "today"] as const,
  myMonth: (month: string) => [...root, "me", "month", month] as const,
  board: (date?: string) => [...root, "board", date ?? "today"] as const,
  days: (f: api.DaysFilter) => [...root, "days", f] as const,
  punches: (f: api.PunchFilter) => [...root, "punches", f] as const,
  employeeMonth: (id: string, month: string) => [...root, "employee", id, month] as const,
  settings: (id: string) => [...root, "settings", id] as const,
  geofences: [...root, "geofences"] as const,
  shifts: [...root, "shifts"] as const,
  regionDefaults: [...root, "region-defaults"] as const,
  myRegularizations: [...root, "regularizations", "mine"] as const,
  inbox: (status: string) => [...root, "regularizations", "inbox", status] as const,
};

function useInvalidateAttendance() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: root });
}

export const useMyToday = () =>
  useQuery({ queryKey: attendanceKeys.today, queryFn: api.getMyToday, refetchInterval: 60_000, refetchOnWindowFocus: true });
export const useMyMonth = (month: string) => useQuery({ queryKey: attendanceKeys.myMonth(month), queryFn: () => api.getMyMonth(month) });
export const useBoard = (date?: string) =>
  useQuery({ queryKey: attendanceKeys.board(date), queryFn: () => api.getBoard(date), refetchInterval: 60_000 });
export const useAttendanceDays = (f: api.DaysFilter) => useQuery({ queryKey: attendanceKeys.days(f), queryFn: () => api.listDays(f) });
export const usePunchLog = (f: api.PunchFilter) => useQuery({ queryKey: attendanceKeys.punches(f), queryFn: () => api.listPunches(f) });
export const useEmployeeMonth = (id: string, month: string) =>
  useQuery({ queryKey: attendanceKeys.employeeMonth(id, month), queryFn: () => api.getEmployeeMonth(id, month), enabled: !!id });
export const useEmployeeAttendanceSettings = (id: string, enabled = true) =>
  useQuery({ queryKey: attendanceKeys.settings(id), queryFn: () => api.getEmployeeSettings(id), enabled: !!id && enabled, retry: false });
export const useGeofences = (enabled = true) => useQuery({ queryKey: attendanceKeys.geofences, queryFn: () => api.listGeofences(true), enabled });
export const useShifts = () => useQuery({ queryKey: attendanceKeys.shifts, queryFn: api.listShifts });
export const useRegionDefaults = () => useQuery({ queryKey: attendanceKeys.regionDefaults, queryFn: api.listRegionDefaults });
export const useMyRegularizations = () => useQuery({ queryKey: attendanceKeys.myRegularizations, queryFn: api.listMyRegularizations });
export const useRegularizationInbox = (status: "PENDING" | "ALL") =>
  useQuery({ queryKey: attendanceKeys.inbox(status), queryFn: () => api.listRegularizationInbox(status) });

export function usePunch() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: api.punch, onSuccess: invalidate });
}
export function useSaveGeofence() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: ({ id, payload }: { id?: string; payload: Partial<api.GeofencePayload> }) => api.saveGeofence(id, payload), onSuccess: invalidate });
}
export function useSaveShift() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: ({ id, payload }: { id?: string; payload: Partial<api.ShiftPayload> }) => api.saveShift(id, payload), onSuccess: invalidate });
}
export function useAssignShift() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: api.assignShift, onSuccess: invalidate });
}
export function useSetRegionDefault() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: ({ regionId, shiftId }: { regionId: string; shiftId: string | null }) => api.setRegionDefault(regionId, shiftId), onSuccess: invalidate });
}
export function useUpdateEmployeeAttendanceSettings(id: string) {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: (payload: Parameters<typeof api.updateEmployeeSettings>[1]) => api.updateEmployeeSettings(id, payload), onSuccess: invalidate });
}
export function useCreateRegularization() {
  const invalidate = useInvalidateAttendance();
  return useMutation({ mutationFn: api.createRegularization, onSuccess: invalidate });
}
export function useDecideRegularization() {
  const invalidate = useInvalidateAttendance();
  return useMutation({
    mutationFn: ({ id, action, remark }: { id: string; action: "approve" | "reject" | "cancel"; remark?: string }) => api.decideRegularization(id, action, remark),
    onSuccess: invalidate,
  });
}

// Loads a punch selfie as an object URL and frees it when no longer shown.
export function useSelfieUrl(punchId: string | null) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!punchId) return;
    let objectUrl: string | null = null;
    let cancelled = false;
    api
      .getSelfieUrl(punchId)
      .then((u) => {
        objectUrl = u;
        if (cancelled) URL.revokeObjectURL(u);
        else setUrl(u);
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      setUrl(null);
      setFailed(false);
    };
  }, [punchId]);
  return { url, failed };
}
