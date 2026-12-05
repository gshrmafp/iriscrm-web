import { useState } from "react";
import type { LeaveKind, LeaveLedgerKind, LeaveRequest, LeaveRequestStatus, LeaveSession } from "@/types/entities";

export const currentYear = () => new Date().getFullYear();

// Calendar dates are plain YYYY-MM-DD strings; never shift them through local time.
export const toIsoDate = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const fromIsoDate = (iso: string) => {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return new Date(y, m - 1, d);
};
export const todayIso = () => toIsoDate(new Date());

export function shortDate(iso: string, withYear = false) {
  return fromIsoDate(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}) });
}
export function longDate(iso: string) {
  return fromIsoDate(iso).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export function formatDays(n: number | null | undefined) {
  if (n == null) return "—";
  const v = Math.round(n * 100) / 100;
  return `${Number.isInteger(v) ? v : v.toFixed(v * 10 === Math.round(v * 10) ? 1 : 2)}`;
}
export const daysWord = (n: number) => `${formatDays(n)} day${n === 1 ? "" : "s"}`;

export const SESSION_LABEL: Record<LeaveSession, string> = { FULL: "Full day", FIRST_HALF: "First half", SECOND_HALF: "Second half" };

export const STATUS_LABEL: Record<LeaveRequestStatus, string> = {
  PENDING_MANAGER: "Pending · Manager",
  PENDING_HR: "Pending · HR",
  APPROVED: "Approved",
  REJECTED: "Rejected",
  CANCELLED: "Cancelled",
};
export const STATUS_TONE: Record<LeaveRequestStatus, "warning" | "info" | "success" | "danger" | "neutral"> = {
  PENDING_MANAGER: "warning",
  PENDING_HR: "info",
  APPROVED: "success",
  REJECTED: "danger",
  CANCELLED: "neutral",
};
export const isPending = (s: LeaveRequestStatus) => s === "PENDING_MANAGER" || s === "PENDING_HR";

export const KIND_LABEL: Record<LeaveKind, string> = {
  PAID: "Paid · accrued",
  UNPAID: "Unpaid",
  COMP_OFF: "Comp-off",
  PER_EVENT: "Per event",
  ATTENDANCE: "Counts as present",
};

export const LEDGER_LABEL: Record<LeaveLedgerKind, string> = {
  ACCRUAL: "Monthly credit",
  CARRY_FORWARD: "Carry forward",
  LAPSE: "Lapsed",
  LEAVE_DEBIT: "Leave taken",
  LEAVE_REVERSAL: "Leave cancelled",
  ADJUSTMENT: "HR adjustment",
  COMP_OFF_CREDIT: "Comp-off earned",
  COMP_OFF_EXPIRY: "Comp-off expired",
};

// Can the employee still cancel it themselves? (HR can revoke any time.)
export function canSelfCancel(r: LeaveRequest) {
  if (isPending(r.status)) return true;
  return r.status === "APPROVED" && r.fromDate.slice(0, 10) > todayIso();
}

// "Meera" / "Meera, Anil" / "Meera, Anil +2" for the HR step.
export function namesLabel(people?: { name: string }[] | null) {
  if (!people?.length) return null;
  const shown = people.slice(0, 2).map((p) => p.name).join(", ");
  return people.length > 2 ? `${shown} +${people.length - 2}` : shown;
}

// Applied → Manager → HR → final, for the status timeline. `who` is the person
// who acted, or — for a step not reached yet — the person who will act.
export function timelineSteps(r: LeaveRequest) {
  type Step = { label: string; state: "done" | "current" | "rejected" | "skipped" | "todo"; who?: string | null; at?: string | null; note?: string | null };
  const steps: Step[] = [{ label: "Applied", state: "done", at: r.createdAt }];
  const rejectedAtManager = r.status === "REJECTED" && !!r.managerDecidedAt && !r.hrDecidedAt;
  if (r.managerApproverId) {
    steps.push({
      label: "Manager",
      who: r.managerDecidedByName ?? r.managerApproverName,
      at: r.managerDecidedAt,
      note: r.managerRemark,
      state: rejectedAtManager ? "rejected" : r.managerDecidedAt ? "done" : r.status === "PENDING_MANAGER" ? "current" : r.hrDecidedAt ? "skipped" : "todo",
    });
  }
  const needsHr = r.leaveType.requiresHrApproval || !r.managerApproverId || !!r.hrDecidedAt;
  if (needsHr) {
    steps.push({
      label: "HR",
      who: r.hrDecidedByName ?? namesLabel(r.hrApprovers),
      at: r.hrDecidedAt,
      note: r.hrRemark,
      state: r.status === "REJECTED" && r.hrDecidedAt ? "rejected" : r.hrDecidedAt ? "done" : r.status === "PENDING_HR" ? "current" : r.status === "REJECTED" || r.status === "CANCELLED" ? "skipped" : "todo",
    });
  }
  if (r.status === "CANCELLED") steps.push({ label: "Cancelled", state: "rejected", who: r.cancelledByName, at: r.cancelledAt, note: r.cancelReason });
  return steps;
}

// "With Priya (manager), then HR: Meera" — who has a pending request now and next.
export function pendingWithLabel(r: LeaveRequest) {
  const hr = namesLabel(r.hrApprovers) ?? "HR";
  if (r.status === "PENDING_MANAGER") {
    const manager = r.managerApproverName ?? "your manager";
    return r.leaveType.requiresHrApproval ? `With ${manager} (manager), then HR: ${hr}` : `With ${manager} (manager)`;
  }
  if (r.status === "PENDING_HR") return `With HR: ${hr}`;
  return null;
}

// Client-side paging for short lists (one person's requests for a year).
export function useClientPaging<T>(items: T[], initialPageSize = 10) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(initialPageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const current = Math.min(page, totalPages);
  return {
    rows: items.slice((current - 1) * pageSize, current * pageSize),
    bar: {
      page: current,
      pageSize,
      total: items.length,
      totalPages,
      onPageChange: setPage,
      onPageSizeChange: (size: number) => {
        setPageSize(size);
        setPage(1);
      },
    },
  };
}
