import { apiClient } from "@/lib/api-client";
import type {
  CompOffClaim,
  CompOffEligibleDay,
  Holiday,
  LeaveBalance,
  LeaveBalanceReport,
  LeaveInbox,
  LeaveLedgerEntry,
  LeavePreview,
  LeaveRequest,
  LeaveRequestStatus,
  LeaveSession,
  LeaveType,
  TeamCalendar,
} from "@/types/entities";

export interface LeaveRange {
  leaveTypeId: string;
  fromDate: string;
  toDate: string;
  fromSession: LeaveSession;
  toSession: LeaveSession;
}

// ── Types & balances ──
export async function listLeaveTypes(includeInactive = false) {
  return (await apiClient.get<LeaveType[]>("/hrms/leave/types", { params: includeInactive ? { includeInactive: true } : {} })).data;
}
export type LeaveTypePayload = Omit<LeaveType, "id" | "tracksBalance" | "usage">;
export async function saveLeaveType(id: string | undefined, payload: Partial<LeaveTypePayload>) {
  if (id) {
    // Code and kind are fixed once created.
    const { code: _code, kind: _kind, ...rest } = payload;
    void _code;
    void _kind;
    return (await apiClient.patch<LeaveType>(`/hrms/leave/types/${id}`, rest)).data;
  }
  return (await apiClient.post<LeaveType>("/hrms/leave/types", payload)).data;
}
/** Only types with no requests or balance history can be deleted (409 otherwise). */
export async function deleteLeaveType(id: string) {
  return (await apiClient.delete<{ id: string }>(`/hrms/leave/types/${id}`)).data;
}
export async function getMyBalances(year: number) {
  return (await apiClient.get<LeaveBalance[]>("/hrms/leave/me/balances", { params: { year } })).data;
}
export async function getMyLedger(year: number) {
  return (await apiClient.get<LeaveLedgerEntry[]>("/hrms/leave/me/ledger", { params: { year } })).data;
}
export async function getEmployeeBalances(userId: string, year: number) {
  return (await apiClient.get<LeaveBalance[]>(`/hrms/leave/employees/${userId}/balances`, { params: { year } })).data;
}
export async function getEmployeeLedger(userId: string, year: number) {
  return (await apiClient.get<LeaveLedgerEntry[]>(`/hrms/leave/employees/${userId}/ledger`, { params: { year } })).data;
}
export async function adjustBalance(userId: string, payload: { leaveTypeId: string; year: number; days: number; note: string }) {
  return (await apiClient.post(`/hrms/leave/employees/${userId}/adjust`, payload)).data;
}
/** One opening figure; `days: null` clears it. */
export interface OpeningRow {
  email: string;
  code: string;
  days: number | null;
}
export interface OpeningImportResult {
  applied: number;
  cleared: number;
  /** `row` is 1-based, matching the order of the rows sent. */
  errors: { row: number; email: string; code: string; message: string }[];
}
export async function importOpeningBalances(payload: { year: number; rows: OpeningRow[] }) {
  return (await apiClient.post<OpeningImportResult>("/hrms/leave/balances/import", payload)).data;
}
export interface OpeningBalanceGrid {
  year: number;
  types: { id: string; code: string; name: string; color: string }[];
  rows: {
    userId: string;
    name: string;
    email: string;
    department: string | null;
    region: string;
    /** leaveTypeId → opening days loaded for the year */
    opening: Record<string, number>;
    /** leaveTypeId → days carried forward from last year */
    carried: Record<string, number>;
  }[];
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}
export async function getOpeningBalances(params: BalanceReportParams) {
  return (await apiClient.get<OpeningBalanceGrid>("/hrms/leave/balances/opening", { params })).data;
}
export async function runAccrualNow() {
  return (await apiClient.post<{ credited: number; period: string }>("/hrms/leave/accrual/run")).data;
}

// ── Requests ──
export async function previewLeave(payload: LeaveRange & { hasAttachment?: boolean }) {
  return (await apiClient.post<LeavePreview>("/hrms/leave/preview", payload)).data;
}
export async function applyLeave(payload: LeaveRange & { reason: string; attachment?: File | null }) {
  const form = new FormData();
  form.append("leaveTypeId", payload.leaveTypeId);
  form.append("fromDate", payload.fromDate);
  form.append("toDate", payload.toDate);
  form.append("fromSession", payload.fromSession);
  form.append("toSession", payload.toSession);
  form.append("reason", payload.reason);
  if (payload.attachment) form.append("attachment", payload.attachment, payload.attachment.name);
  return (await apiClient.post<LeaveRequest>("/hrms/leave/requests", form, { timeout: 60_000 })).data;
}
export async function getMyRequests(year: number) {
  return (await apiClient.get<LeaveRequest[]>("/hrms/leave/me/requests", { params: { year } })).data;
}
export async function getLeaveRequest(id: string) {
  return (await apiClient.get<LeaveRequest>(`/hrms/leave/requests/${id}`)).data;
}
export async function decideLeave(id: string, action: "approve" | "reject", remark?: string) {
  return (await apiClient.post<LeaveRequest>(`/hrms/leave/requests/${id}/${action}`, { remark })).data;
}
export async function cancelLeave(id: string, reason?: string) {
  return (await apiClient.post<LeaveRequest>(`/hrms/leave/requests/${id}/cancel`, { reason })).data;
}
export async function openAttachment(id: string) {
  const { data } = await apiClient.get<Blob>(`/hrms/leave/requests/${id}/attachment`, { responseType: "blob" });
  const url = URL.createObjectURL(data);
  window.open(url, "_blank", "noopener");
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
export interface InboxParams {
  status: "PENDING" | "ALL";
  page?: number;
  pageSize?: number;
  coPage?: number;
}
export async function getInbox(params: InboxParams) {
  return (await apiClient.get<LeaveInbox>("/hrms/leave/inbox", { params })).data;
}
export interface CalendarParams {
  month: string;
  departmentId?: string;
  q?: string;
  onLeaveOnly?: boolean;
  page?: number;
  pageSize?: number;
}
export async function getTeamCalendar(params: CalendarParams) {
  return (await apiClient.get<TeamCalendar>("/hrms/leave/calendar", { params })).data;
}

export interface RequestFilter {
  status?: LeaveRequestStatus;
  leaveTypeId?: string;
  departmentId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
}
export async function listRequests(params: RequestFilter) {
  return (await apiClient.get<{ items: LeaveRequest[]; total: number; page: number; pageSize: number }>("/hrms/leave/requests", { params })).data;
}
export interface BalanceReportParams {
  year: number;
  departmentId?: string;
  q?: string;
  page?: number;
  pageSize?: number;
}
export async function getBalanceReport(params: BalanceReportParams) {
  return (await apiClient.get<LeaveBalanceReport>("/hrms/leave/balances", { params })).data;
}
async function download(url: string, params: Record<string, unknown>, fileName: string) {
  const { data } = await apiClient.get<Blob>(url, { params: { ...params, format: "csv" }, responseType: "blob" });
  const href = URL.createObjectURL(data);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  link.click();
  URL.revokeObjectURL(href);
}
export const downloadRequestsCsv = (params: RequestFilter) => download("/hrms/leave/requests", { ...params, pageSize: undefined, page: undefined }, "leave-requests.csv");
export const downloadBalancesCsv = (year: number, departmentId?: string) => download("/hrms/leave/balances", { year, departmentId }, `leave-balances-${year}.csv`);
/** Everyone in scope with their current opening figures — fill in and upload back. */
export const downloadOpeningTemplate = (year: number, departmentId?: string) => download("/hrms/leave/balances/opening", { year, departmentId }, `opening-balances-${year}.csv`);

// ── Comp-off ──
export async function getCompOff() {
  return (await apiClient.get<{ claims: CompOffClaim[]; eligible: CompOffEligibleDay[] }>("/hrms/leave/comp-off")).data;
}
export async function claimCompOff(payload: { workDate: string; reason: string }) {
  return (await apiClient.post<CompOffClaim>("/hrms/leave/comp-off", payload)).data;
}
export async function decideCompOff(id: string, action: "approve" | "reject", remark?: string) {
  return (await apiClient.post<CompOffClaim>(`/hrms/leave/comp-off/${id}/${action}`, { remark })).data;
}
export async function cancelCompOff(id: string) {
  return (await apiClient.post<CompOffClaim>(`/hrms/leave/comp-off/${id}/cancel`)).data;
}

// ── Holidays ──
export async function listHolidays(year: number, regionId?: string) {
  return (await apiClient.get<Holiday[]>("/hrms/leave/holidays", { params: { year, ...(regionId ? { regionId } : {}) } })).data;
}
export async function upcomingHolidays() {
  return (await apiClient.get<Holiday[]>("/hrms/leave/holidays/upcoming")).data;
}
export async function saveHoliday(id: string | undefined, payload: { name: string; date: string; regionId: string | null }) {
  if (id) return (await apiClient.patch<Holiday>(`/hrms/leave/holidays/${id}`, payload)).data;
  return (await apiClient.post<Holiday>("/hrms/leave/holidays", payload)).data;
}
export async function deleteHoliday(id: string) {
  return (await apiClient.delete(`/hrms/leave/holidays/${id}`)).data;
}
export async function importHolidays(payload: { regionId: string | null; rows: { date: string; name: string }[] }) {
  return (await apiClient.post<{ created: number; skipped: string[] }>("/hrms/leave/holidays/import", payload)).data;
}

export interface WhoIsOffRow {
  person: { employeeId: string; userId: string; name: string; designation: string | null; isSelf: boolean; limited: boolean };
  leaveType: { code: string; name: string; color: string };
  session: string;
  requestId: string;
}
export async function getWhoIsOff(date?: string) {
  return (await apiClient.get<WhoIsOffRow[]>("/hrms/leave/who-is-off", { params: date ? { date } : {} })).data;
}
