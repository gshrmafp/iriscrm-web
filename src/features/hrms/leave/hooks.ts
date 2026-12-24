import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/features/hrms/leave/api";
import { attendanceKeys } from "@/features/hrms/attendance/hooks";

const root = ["hrms", "leave"] as const;
export const leaveKeys = {
  root,
  types: (all: boolean) => [...root, "types", all] as const,
  myBalances: (year: number) => [...root, "me", "balances", year] as const,
  myLedger: (year: number) => [...root, "me", "ledger", year] as const,
  myRequests: (year: number) => [...root, "me", "requests", year] as const,
  employeeBalances: (userId: string, year: number) => [...root, "employee", userId, "balances", year] as const,
  employeeLedger: (userId: string, year: number) => [...root, "employee", userId, "ledger", year] as const,
  inbox: (p: api.InboxParams) => [...root, "inbox", p] as const,
  calendar: (p: api.CalendarParams) => [...root, "calendar", p] as const,
  requests: (f: api.RequestFilter) => [...root, "requests", f] as const,
  report: (p: api.BalanceReportParams) => [...root, "report", p] as const,
  opening: (p: api.BalanceReportParams) => [...root, "opening", p] as const,
  compOff: [...root, "comp-off"] as const,
  holidays: (year: number, regionId?: string) => [...root, "holidays", year, regionId ?? ""] as const,
  upcoming: [...root, "holidays", "upcoming"] as const,
};

// Leave changes also change attendance days (On leave / Holiday).
function useInvalidateLeave() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: root });
    void queryClient.invalidateQueries({ queryKey: attendanceKeys.root });
  };
}

export const useLeaveTypes = (includeInactive = false) =>
  useQuery({ queryKey: leaveKeys.types(includeInactive), queryFn: () => api.listLeaveTypes(includeInactive), staleTime: 5 * 60_000 });
export const useMyBalances = (year: number) => useQuery({ queryKey: leaveKeys.myBalances(year), queryFn: () => api.getMyBalances(year) });
export const useMyLedger = (year: number, enabled = true) => useQuery({ queryKey: leaveKeys.myLedger(year), queryFn: () => api.getMyLedger(year), enabled });
export const useMyRequests = (year: number) => useQuery({ queryKey: leaveKeys.myRequests(year), queryFn: () => api.getMyRequests(year) });
export const useEmployeeBalances = (userId: string, year: number, enabled = true) =>
  useQuery({ queryKey: leaveKeys.employeeBalances(userId, year), queryFn: () => api.getEmployeeBalances(userId, year), enabled: !!userId && enabled, retry: false });
export const useEmployeeLedger = (userId: string, year: number, enabled = true) =>
  useQuery({ queryKey: leaveKeys.employeeLedger(userId, year), queryFn: () => api.getEmployeeLedger(userId, year), enabled: !!userId && enabled, retry: false });
// Previous page stays on screen while the next one loads.
export const useLeaveInbox = (params: api.InboxParams) =>
  useQuery({ queryKey: leaveKeys.inbox(params), queryFn: () => api.getInbox(params), refetchInterval: 120_000, placeholderData: keepPreviousData });
export const useTeamCalendar = (params: api.CalendarParams) =>
  useQuery({ queryKey: leaveKeys.calendar(params), queryFn: () => api.getTeamCalendar(params), placeholderData: keepPreviousData });
export const useLeaveRequests = (f: api.RequestFilter, enabled = true) =>
  useQuery({ queryKey: leaveKeys.requests(f), queryFn: () => api.listRequests(f), enabled, placeholderData: keepPreviousData });
export const useBalanceReport = (params: api.BalanceReportParams) =>
  useQuery({ queryKey: leaveKeys.report(params), queryFn: () => api.getBalanceReport(params), placeholderData: keepPreviousData });
export const useOpeningBalances = (params: api.BalanceReportParams) =>
  useQuery({ queryKey: leaveKeys.opening(params), queryFn: () => api.getOpeningBalances(params), placeholderData: keepPreviousData });
export const useCompOff = () => useQuery({ queryKey: leaveKeys.compOff, queryFn: api.getCompOff });
export const useHolidays = (year: number, regionId?: string) =>
  useQuery({ queryKey: leaveKeys.holidays(year, regionId), queryFn: () => api.listHolidays(year, regionId) });
export const useUpcomingHolidays = () => useQuery({ queryKey: leaveKeys.upcoming, queryFn: api.upcomingHolidays, staleTime: 10 * 60_000 });

export function useApplyLeave() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.applyLeave, onSuccess: invalidate });
}
export function useDecideLeave() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ id, action, remark }: { id: string; action: "approve" | "reject"; remark?: string }) => api.decideLeave(id, action, remark), onSuccess: invalidate });
}
export function useCancelLeave() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ id, reason }: { id: string; reason?: string }) => api.cancelLeave(id, reason), onSuccess: invalidate });
}
export function useClaimCompOff() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.claimCompOff, onSuccess: invalidate });
}
export function useDecideCompOff() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ id, action, remark }: { id: string; action: "approve" | "reject"; remark?: string }) => api.decideCompOff(id, action, remark), onSuccess: invalidate });
}
export function useCancelCompOff() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.cancelCompOff, onSuccess: invalidate });
}
export function useSaveLeaveType() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ id, payload }: { id?: string; payload: Partial<api.LeaveTypePayload> }) => api.saveLeaveType(id, payload), onSuccess: invalidate });
}
export function useDeleteLeaveType() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.deleteLeaveType, onSuccess: invalidate });
}
export function useAdjustBalance() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ userId, ...payload }: { userId: string; leaveTypeId: string; year: number; days: number; note: string }) => api.adjustBalance(userId, payload), onSuccess: invalidate });
}
export function useImportOpeningBalances() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.importOpeningBalances, onSuccess: invalidate });
}
export function useRunAccrual() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.runAccrualNow, onSuccess: invalidate });
}
export function useSaveHoliday() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: ({ id, payload }: { id?: string; payload: { name: string; date: string; regionId: string | null } }) => api.saveHoliday(id, payload), onSuccess: invalidate });
}
export function useDeleteHoliday() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.deleteHoliday, onSuccess: invalidate });
}
export function useImportHolidays() {
  const invalidate = useInvalidateLeave();
  return useMutation({ mutationFn: api.importHolidays, onSuccess: invalidate });
}
export const useWhoIsOff = (date?: string) => useQuery({ queryKey: [...root, "who-is-off", date ?? "today"], queryFn: () => api.getWhoIsOff(date), staleTime: 5 * 60_000 });
