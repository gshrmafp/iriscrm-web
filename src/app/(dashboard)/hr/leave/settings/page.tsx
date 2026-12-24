"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Coins, Pencil, Plus, Trash2, Upload } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { useDeleteLeaveType, useLeaveTypes, useRunAccrual, useSaveLeaveType } from "@/features/hrms/leave/hooks";
import { KIND_LABEL, formatDays } from "@/features/hrms/leave/utils";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";
import { LeaveTypeSheet } from "@/features/hrms/leave/components/leave-type-sheet";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { getApiErrorMessage } from "@/lib/api-client";
import type { LeaveType } from "@/types/entities";

function rulesSummary(t: LeaveType) {
  const parts: string[] = [];
  if (t.accrualPerMonth) parts.push(`${formatDays(t.accrualPerMonth)}/month`);
  if (t.perRequestDays) parts.push(`${formatDays(t.perRequestDays)} days/request`);
  if (t.kind === "PAID") parts.push(t.maxCarryForward == null ? "carries all" : t.maxCarryForward === 0 ? "no carry forward" : `carry ≤ ${formatDays(t.maxCarryForward)}`);
  if (t.compOffExpiryDays) parts.push(`expires in ${t.compOffExpiryDays}d`);
  if (t.noticeDays) parts.push(`${t.noticeDays}d notice`);
  if (t.maxConsecutiveDays) parts.push(`max ${t.maxConsecutiveDays} in a row`);
  if (t.attachmentAfterDays != null) parts.push(`document > ${formatDays(t.attachmentAfterDays)}d`);
  if (t.gender) parts.push(t.gender === "FEMALE" ? "women" : "men");
  if (!t.allowedInProbation) parts.push("after probation");
  if (t.countNonWorkingDays) parts.push("sandwich");
  return parts.join(" · ");
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * Unused types can be deleted outright. Once anyone has applied for a type or
 * holds a balance in it, deleting would orphan that history, so the dialog
 * offers "Mark inactive" instead (no new applications, past records kept).
 */
function DeleteTypeDialog({ type, allTypes, onClose }: { type: LeaveType; allTypes: LeaveType[]; onClose: () => void }) {
  const remove = useDeleteLeaveType();
  const save = useSaveLeaveType();
  const requests = type.usage?.requests ?? 0;
  const entries = type.usage?.ledgerEntries ?? 0;
  const inUse = requests + entries > 0;
  // Comp-off claims and the "apply as Loss of Pay" fallback look for a type of this kind.
  const lastOfKind = (type.kind === "COMP_OFF" || type.kind === "UNPAID") && !allTypes.some((t) => t.id !== type.id && t.kind === type.kind && t.active);
  const history = [requests ? plural(requests, "leave request", "leave requests") : "", entries ? plural(entries, "balance entry", "balance entries") : ""].filter(Boolean).join(" and ");

  async function deleteIt() {
    try {
      await remove.mutateAsync(type.id);
      toast.success(`${type.name} deleted`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  async function deactivate() {
    try {
      await save.mutateAsync({ id: type.id, payload: { active: false } });
      toast.success(`${type.name} is now inactive`);
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{inUse ? `${type.name} can’t be deleted` : `Delete ${type.name}?`}</DialogTitle>
          <DialogDescription>
            {inUse
              ? `It already has ${history}, and deleting it would break those records. ${type.active ? "Mark it inactive instead — nobody can apply for it any more, and past leave and balances stay as they are." : "It’s already inactive, so nobody can apply for it."}`
              : "Nobody has used this leave type yet, so it will be removed permanently. This can’t be undone."}
          </DialogDescription>
          {!inUse && lastOfKind ? (
            <p className="rounded-md bg-warning-subtle px-3 py-2 text-xs text-warning-foreground dark:text-warning">
              {type.kind === "COMP_OFF"
                ? "This is the only comp-off type — without it, approved comp-off claims can’t be credited."
                : "This is the only unpaid type — people with no balance left won’t be offered “Apply as Loss of Pay”."}
            </p>
          ) : null}
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            {inUse && !type.active ? "Close" : "Cancel"}
          </Button>
          {!inUse ? (
            <Button className="bg-danger text-white hover:bg-danger/90" onClick={deleteIt} disabled={remove.isPending}>
              <Trash2 className="size-4" /> {remove.isPending ? "Deleting…" : "Delete"}
            </Button>
          ) : type.active ? (
            <Button onClick={deactivate} disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Mark inactive"}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function LeaveSettingsPage() {
  const { data: types = [], isLoading } = useLeaveTypes(true);
  const accrual = useRunAccrual();
  const [editing, setEditing] = useState<{ type?: LeaveType } | null>(null);
  const [deleting, setDeleting] = useState<LeaveType | null>(null);

  return (
    <div className="space-y-4">
      <PageHeader
        title="Leave settings"
        description="Leave types and their rules, plus balance setup."
        actions={
          <Button size="sm" onClick={() => setEditing({})}>
            <Plus className="size-4" /> New leave type
          </Button>
        }
      />
      <Card className="gap-0 py-0">
        <CardContent className="p-0">
          {isLoading ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Loading…</p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="pl-5">Leave type</TableHead>
                  <TableHead>Kind</TableHead>
                  <TableHead className="hidden lg:table-cell">Rules</TableHead>
                  <TableHead>Approval</TableHead>
                  <TableHead className="w-20" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {types.map((t) => (
                  <TableRow key={t.id} className={t.active ? "" : "opacity-60"}>
                    <TableCell className="pl-5">
                      <div className="flex items-center gap-2">
                        <LeaveTypeChip type={t} />
                        <span className="font-medium">{t.name}</span>
                        {!t.active ? <StatusBadge label="Inactive" /> : null}
                      </div>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">{KIND_LABEL[t.kind]}</TableCell>
                    <TableCell className="hidden max-w-md text-xs text-muted-foreground lg:table-cell">{rulesSummary(t) || "—"}</TableCell>
                    <TableCell className="text-xs">{t.requiresHrApproval ? "Manager → HR" : "Manager"}</TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-0.5 pr-2">
                        <Button size="icon-sm" variant="ghost" aria-label={`Edit ${t.name}`} title="Edit" onClick={() => setEditing({ type: t })}>
                          <Pencil className="size-3.5" />
                        </Button>
                        <Button
                          size="icon-sm"
                          variant="ghost"
                          aria-label={`Delete ${t.name}`}
                          title="Delete"
                          className="text-muted-foreground hover:bg-danger/10 hover:text-danger"
                          onClick={() => setDeleting(t)}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      <Card className="gap-0 overflow-hidden py-0">
        <CardTitleRow icon={Coins} title="Balance setup" subtitle="Credits run automatically on the 1st of each month; year-end carry forward runs on 1 January." />
        <div className="flex flex-wrap gap-3 p-5">
          <Link href="/hr/leave/settings/opening-balances" className={buttonVariants({ variant: "outline" })}>
            <Upload className="size-4" /> Opening balances
          </Link>
          <Button
            variant="outline"
            disabled={accrual.isPending}
            onClick={() =>
              accrual
                .mutateAsync()
                .then((r) => toast.success(r.credited ? `Credited ${r.credited} balance${r.credited === 1 ? "" : "s"} for ${r.period}` : `Everyone already has the ${r.period} credit`))
                .catch((e) => toast.error(getApiErrorMessage(e)))
            }
          >
            <Coins className="size-4" /> {accrual.isPending ? "Crediting…" : "Credit this month now"}
          </Button>
          <p className="w-full text-xs text-muted-foreground">“Credit this month now” is safe to press more than once — nobody is credited twice for the same month.</p>
        </div>
      </Card>

      {editing ? <LeaveTypeSheet key={editing.type?.id ?? "new"} type={editing.type} onClose={() => setEditing(null)} /> : null}
      {deleting ? <DeleteTypeDialog key={deleting.id} type={deleting} allTypes={types} onClose={() => setDeleting(null)} /> : null}
    </div>
  );
}
