import axios from "axios";
import { apiClient } from "@/lib/api-client";
import type {
  AttendanceBoard,
  AttendanceDay,
  AttendanceMonth,
  AttendancePunch,
  AttendanceStatus,
  Geofence,
  MyAttendanceToday,
  PunchType,
  RegularizationRequest,
  Shift,
} from "@/types/entities";

export interface Paged<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

// The API error code (e.g. OUTSIDE_GEOFENCE) plus its details, if any.
export function getApiErrorCode(error: unknown): { code?: string; details?: Record<string, unknown> } {
  if (axios.isAxiosError(error)) {
    const body = error.response?.data as { error?: { code?: string; details?: Record<string, unknown> } } | undefined;
    return { code: body?.error?.code, details: body?.error?.details };
  }
  return {};
}

// ── Me ──
export async function getMyToday() {
  return (await apiClient.get<MyAttendanceToday>("/hrms/attendance/me/today")).data;
}

export async function getMyMonth(month: string) {
  return (await apiClient.get<AttendanceMonth>("/hrms/attendance/me/days", { params: { month } })).data;
}

export interface PunchPayload {
  type: PunchType;
  latitude: number;
  longitude: number;
  accuracyM: number;
  idempotencyKey: string;
  selfie: Blob;
}

export async function punch(payload: PunchPayload) {
  const form = new FormData();
  form.append("type", payload.type);
  form.append("source", "WEB");
  form.append("latitude", String(payload.latitude));
  form.append("longitude", String(payload.longitude));
  form.append("accuracyM", String(Math.round(payload.accuracyM * 10) / 10));
  form.append("isMocked", "false");
  form.append("idempotencyKey", payload.idempotencyKey);
  form.append("clientTime", new Date().toISOString());
  form.append("platform", "web");
  if (typeof navigator !== "undefined") form.append("deviceModel", navigator.userAgent.slice(0, 190));
  form.append("selfie", payload.selfie, "selfie.jpg");
  return (await apiClient.post<{ punch: AttendancePunch; day: AttendanceDay; replayed: boolean }>("/hrms/attendance/punch", form, { timeout: 60_000 })).data;
}

// Selfies need the bearer token, so they are fetched as blobs (an <img src>
// can't send it) and shown through an object URL.
export async function getSelfieUrl(punchId: string) {
  const { data } = await apiClient.get<Blob>(`/hrms/attendance/punches/${punchId}/selfie`, { responseType: "blob" });
  return URL.createObjectURL(data);
}

// ── Team / HR ──
export async function getBoard(date?: string) {
  return (await apiClient.get<AttendanceBoard>("/hrms/attendance/board", { params: date ? { date } : undefined })).data;
}

export interface DaysFilter {
  from: string;
  to: string;
  employeeId?: string;
  status?: AttendanceStatus;
  page?: number;
  pageSize?: number;
}
export async function listDays(params: DaysFilter) {
  return (await apiClient.get<Paged<AttendanceDay>>("/hrms/attendance/days", { params })).data;
}

export interface PunchFilter {
  from: string;
  to: string;
  employeeId?: string;
  outsideOnly?: boolean;
  page?: number;
  pageSize?: number;
}
export async function listPunches(params: PunchFilter) {
  return (await apiClient.get<Paged<AttendancePunch>>("/hrms/attendance/punches", { params })).data;
}

export async function getEmployeeMonth(employeeId: string, month: string) {
  return (await apiClient.get<AttendanceMonth>(`/hrms/attendance/employees/${employeeId}/days`, { params: { month } })).data;
}

export async function downloadAttendanceCsv(from: string, to: string) {
  const { data } = await apiClient.get<Blob>("/hrms/attendance/export.csv", { params: { from, to }, responseType: "blob" });
  const url = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = url;
  link.download = `attendance_${from}_${to}.csv`;
  link.click();
  URL.revokeObjectURL(url);
}

export interface EmployeeAttendanceSettings {
  employeeId: string;
  userId: string;
  punchAnywhere: boolean;
  tracked: boolean;
  geofenceIds: string[];
  effectiveGeofences: { id: string; name: string; radiusM: number }[];
}
export async function getEmployeeSettings(employeeId: string) {
  return (await apiClient.get<EmployeeAttendanceSettings>(`/hrms/attendance/employees/${employeeId}/settings`)).data;
}
export async function updateEmployeeSettings(employeeId: string, payload: { punchAnywhere?: boolean; tracked?: boolean; geofenceIds?: string[] }) {
  return (await apiClient.patch<EmployeeAttendanceSettings>(`/hrms/attendance/employees/${employeeId}/settings`, payload)).data;
}

// ── Geofences & shifts ──
export interface GeofencePayload {
  regionId: string;
  name: string;
  address?: string | null;
  latitude: number;
  longitude: number;
  radiusM: number;
  active?: boolean;
}
export async function listGeofences(includeInactive = true) {
  return (await apiClient.get<Geofence[]>("/hrms/geofences", { params: includeInactive ? { includeInactive: "true" } : undefined })).data;
}
export async function saveGeofence(id: string | undefined, payload: Partial<GeofencePayload>) {
  return id
    ? (await apiClient.patch<Geofence>(`/hrms/geofences/${id}`, payload)).data
    : (await apiClient.post<Geofence>("/hrms/geofences", payload)).data;
}

export type ShiftPayload = Omit<Shift, "id" | "assignmentCount" | "branchDefaultCount">;
export async function listShifts() {
  return (await apiClient.get<Shift[]>("/hrms/shifts")).data;
}
export async function saveShift(id: string | undefined, payload: Partial<ShiftPayload>) {
  return id ? (await apiClient.patch<Shift>(`/hrms/shifts/${id}`, payload)).data : (await apiClient.post<Shift>("/hrms/shifts", payload)).data;
}
export async function assignShift(payload: { employeeIds: string[]; shiftId: string; effectiveFrom: string }) {
  return (await apiClient.post<{ assigned: number }>("/hrms/shifts/assignments", payload)).data;
}
export interface RegionDefault {
  id: string;
  code: string;
  name: string;
  defaultShift: { id: string; name: string } | null;
}
export async function listRegionDefaults() {
  return (await apiClient.get<RegionDefault[]>("/hrms/shifts/region-defaults")).data;
}
export async function setRegionDefault(regionId: string, shiftId: string | null) {
  return (await apiClient.put(`/hrms/shifts/region-default/${regionId}`, { shiftId })).data;
}

// ── Regularization ──
export async function createRegularization(payload: { workDate: string; requestedInAt: string; requestedOutAt: string; reason: string }) {
  return (await apiClient.post<RegularizationRequest>("/hrms/regularizations", payload)).data;
}
export async function listMyRegularizations() {
  return (await apiClient.get<RegularizationRequest[]>("/hrms/regularizations/mine")).data;
}
export async function listRegularizationInbox(status: "PENDING" | "ALL") {
  return (await apiClient.get<RegularizationRequest[]>("/hrms/regularizations/inbox", { params: { status } })).data;
}
export async function decideRegularization(id: string, action: "approve" | "reject" | "cancel", remark?: string) {
  return (await apiClient.post<RegularizationRequest>(`/hrms/regularizations/${id}/${action}`, action === "cancel" ? {} : { remark })).data;
}
