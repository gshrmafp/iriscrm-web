"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, Check, CheckCheck, Paperclip, Users, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StatusBadge } from "@/components/status-badge";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { openAttachment } from "@/features/hrms/leave/api";
import { useDecideLeave, useLeaveInbox } from "@/features/hrms/leave/hooks";
import { STATUS_LABEL, STATUS_TONE, daysWord, formatDays, longDate } from "@/features/hrms/leave/utils";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { RequestTimeline } from "@/features/hrms/leave/components/request-timeline";
import { DecideDialog, type DecideTarget } from "@/features/hrms/leave/components/decide-dialog";
import { getApiErrorMessage } from "@/lib/api-client";
import { PaginationBar } from "@/components/data-table/pagination-bar";
import type { CompOffClaim, LeaveInboxItem } from "@/types/entities";

function LeaveRow({ r, selected, onSelect, onDecide }: { r: LeaveInboxItem; selected: boolean; onSelect: (v: boolean) => void; onDecide: (t: DecideTarget) => void }) {
  // `available` already holds this request back, so it is the balance after approval.
  const finalStep = r.status === "PENDING_HR" || !r.leaveType.requiresHrApproval;
  const base = { kind: "leave" as const, id: r.id, description: `${r.employee.name} · ${r.leaveType.name} · ${r.dateLabel} · ${daysWord(r.days)}` };
  return (
    <li className="flex gap-3 px-4 py-3.5">
      {r.canAct ? <Checkbox checked={selected} onCheckedChange={(v) => onSelect(!!v)} aria-label={`Select ${r.employee.name}'s request`} className="mt-1" /> : <span className="w-4" />}
      <EmployeeAvatar name={r.employee.name} size="sm" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="text-sm font-semibold">{r.employee.name}</p>
          <span className="text-xs text-muted-foreground">{[r.employee.designation?.name, r.employee.department?.name].filter(Boolean).join(" · ")}</span>
          <LeaveTypeChip type={r.leaveType} full />
          {!r.canAct ? <StatusBadge label={STATUS_LABEL[r.status]} tone={STATUS_TONE[r.status]} /> : null}
        </div>
        <p className="text-sm">
          <span className="font-medium">{r.dateLabel}</span> <span className="text-muted-foreground">· {daysWord(r.days)}</span>
          {r.balance ? (
            <span className="text-muted-foreground tabular-nums">
              {" "}
              · balance {formatDays(r.balance.available + r.days)} → <span className={r.balance.available < 0 ? "font-medium text-danger" : "font-medium text-foreground"}>{formatDays(r.balance.available)}</span>
            </span>
          ) : null}
        </p>
        <p className="line-clamp-2 text-sm text-muted-foreground" title={r.reason}>“{r.reason}”</p>
        {r.teamOverlap.length ? (
          <p className="flex items-start gap-1.5 text-xs text-warning-foreground dark:text-warning">
            <Users className="mt-0.5 size-3.5 shrink-0" />
            Also away: {r.teamOverlap.map((o) => `${o.name} (${o.leaveType}, ${o.dateLabel})`).join("; ")}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-3">
          <RequestTimeline request={r} compact />
          {r.hasAttachment ? (
            <button type="button" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline" onClick={() => openAttachment(r.id).catch((e) => toast.error(getApiErrorMessage(e)))}>
              <Paperclip className="size-3" /> {r.attachmentName ?? "Attachment"}
            </button>
          ) : null}
          <span className="text-[11px] text-muted-foreground">Applied {new Date(r.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</span>
        </div>
      </div>
      {r.canAct ? (
        <div className="flex shrink-0 flex-col gap-1.5 sm:flex-row sm:items-start">
          <Button size="sm" variant="outline" onClick={() => onDecide({ ...base, action: "reject", title: "Reject leave" })}>
            <X className="size-3.5" /> Reject
          </Button>
          <Button size="sm" onClick={() => onDecide({ ...base, action: "approve", title: finalStep ? "Approve leave" : "Approve and send to HR", finalStep })}>
            <Check className="size-3.5" /> Approve
          </Button>
        </div>
      ) : null}
    </li>
  );
}

function CompOffRow({ c, onDecide }: { c: CompOffClaim; onDecide: (t: DecideTarget) => void }) {
  const base = { kind: "compoff" as const, id: c.id, description: `${c.employee.name} worked on ${longDate(c.workDate)} · earns ${daysWord(c.days)}` };
  return (
    <li className="flex flex-wrap items-center gap-3 px-4 py-3">
      <EmployeeAvatar name={c.employee.name} size="sm" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">
          {c.employee.name} <span className="font-normal text-muted-foreground">· {c.employee.department ?? ""}</span>
        </p>
        <p className="text-sm">
          Worked on <span className="font-medium">{longDate(c.workDate)}</span> <span className="text-muted-foreground">· {daysWord(c.days)} comp-off</span>
        </p>
        <p className="line-clamp-2 text-sm text-muted-foreground" title={c.reason}>“{c.reason}”</p>
      </div>
      {c.canAct ? (
        <div className="flex gap-1.5">
          <Button size="sm" variant="outline" onClick={() => onDecide({ ...base, action: "reject", title: "Reject comp-off" })}>
            <X className="size-3.5" /> Reject
          </Button>
          <Button size="sm" onClick={() => onDecide({ ...base, action: "approve", title: "Approve comp-off" })}>
            <Check className="size-3.5" /> Approve
          </Button>
        </div>
      ) : (
        <StatusBadge label={STATUS_LABEL[c.status]} tone={STATUS_TONE[c.status]} />
      )}
    </li>
  );
}

export default function LeaveApprovalsPage() {
  const [showAll, setShowAll] = useState(false);
  const [page, setPage] = useState(1);
  const [coPage, setCoPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const { data, isLoading, isFetching } = useLeaveInbox({ status: showAll ? "ALL" : "PENDING", page, pageSize, coPage });
  const decide = useDecideLeave();
  const [target, setTarget] = useState<DecideTarget | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const leaves = data?.leaves ?? [];
  const compOffs = data?.compOffs ?? [];
  const actionable = leaves.filter((l) => l.canAct);
  const chosen = actionable.filter((l) => selected.has(l.id));
  // When the last request on a page is decided, step back a page.
  const afterDecide = (kind: "leave" | "compoff", removed: number) => {
    if (showAll) return;
    if (kind === "leave" && removed >= leaves.length && page > 1) setPage((p) => p - 1);
    if (kind === "compoff" && removed >= compOffs.length && coPage > 1) setCoPage((p) => p - 1);
  };

  async function bulkApprove() {
    let done = 0;
    for (const r of chosen) {
      try {
        await decide.mutateAsync({ id: r.id, action: "approve" });
        done++;
      } catch (error) {
        toast.error(`${r.employee.name}: ${getApiErrorMessage(error)}`);
      }
    }
    if (done) toast.success(`Approved ${done} request${done === 1 ? "" : "s"}`);
    setSelected(new Set());
    afterDecide("leave", done);
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Leave approvals"
        description="Requests from your team — and, for HR, everyone in your branch waiting for final approval."
        actions={
          <label className="flex items-center gap-2 text-sm">
            <Switch
              checked={showAll}
              onCheckedChange={(v) => {
                setShowAll(v);
                setPage(1);
                setCoPage(1);
                setSelected(new Set());
              }}
            />{" "}
            Include decided
          </label>
        }
      />
      <Tabs defaultValue="leave">
        <TabsList>
          <TabsTrigger value="leave">Leave{data?.counts.leaves ? ` (${data.counts.leaves})` : ""}</TabsTrigger>
          <TabsTrigger value="compoff">Comp-off{data?.counts.compOffs ? ` (${data.counts.compOffs})` : ""}</TabsTrigger>
        </TabsList>
        <TabsContent value="leave" className="mt-3">
          <Card className="gap-0 py-0">
            {actionable.length > 1 ? (
              <div className="flex flex-wrap items-center gap-3 border-b px-4 py-2.5">
                <label className="flex items-center gap-2 text-sm">
                  <Checkbox
                    checked={chosen.length === actionable.length}
                    onCheckedChange={(v) => setSelected(v ? new Set(actionable.map((l) => l.id)) : new Set())}
                    aria-label="Select all"
                  />
                  Select all
                </label>
                {chosen.length ? (
                  <Button size="sm" onClick={bulkApprove} disabled={decide.isPending}>
                    <CheckCheck className="size-3.5" /> Approve {chosen.length}
                  </Button>
                ) : null}
              </div>
            ) : null}
            <CardContent className="p-0">
              {isLoading ? (
                <p className="py-8 text-center text-sm text-muted-foreground">Loading…</p>
              ) : leaves.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">Nothing waiting for you.</p>
              ) : (
                <ul className="divide-y">
                  {leaves.map((r) => (
                    <LeaveRow
                      key={r.id}
                      r={r}
                      selected={selected.has(r.id)}
                      onSelect={(v) => setSelected((s) => {
                        const next = new Set(s);
                        if (v) next.add(r.id);
                        else next.delete(r.id);
                        return next;
                      })}
                      onDecide={setTarget}
                    />
                  ))}
                </ul>
              )}
              {data && data.pagination.leaves.total > 0 ? (
                <div className={`border-t px-4 ${isFetching ? "opacity-60" : ""}`}>
                  <PaginationBar
                    {...data.pagination.leaves}
                    onPageChange={(p) => {
                      setPage(p);
                      setSelected(new Set());
                    }}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setPage(1);
                      setCoPage(1);
                    }}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>
          {actionable.some((r) => r.teamOverlap.length) ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <AlertTriangle className="size-3.5" /> &ldquo;Also away&rdquo; lists teammates with leave on the same dates.
            </p>
          ) : null}
        </TabsContent>
        <TabsContent value="compoff" className="mt-3">
          <Card className="gap-0 py-0">
            <CardContent className="p-0">
              {compOffs.length === 0 ? (
                <p className="py-10 text-center text-sm text-muted-foreground">No comp-off claims waiting.</p>
              ) : (
                <ul className="divide-y">
                  {compOffs.map((c) => (
                    <CompOffRow key={c.id} c={c} onDecide={setTarget} />
                  ))}
                </ul>
              )}
              {data && data.pagination.compOffs.total > 0 ? (
                <div className={`border-t px-4 ${isFetching ? "opacity-60" : ""}`}>
                  <PaginationBar
                    {...data.pagination.compOffs}
                    onPageChange={setCoPage}
                    onPageSizeChange={(size) => {
                      setPageSize(size);
                      setPage(1);
                      setCoPage(1);
                    }}
                  />
                </div>
              ) : null}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {target ? (
        <DecideDialog
          key={target.id + target.action}
          target={target}
          onClose={(decided) => {
            if (decided) afterDecide(target.kind, 1);
            setTarget(null);
          }}
        />
      ) : null}
    </div>
  );
}
