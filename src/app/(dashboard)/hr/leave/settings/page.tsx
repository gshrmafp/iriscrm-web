"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Coins, Pencil, Plus, Upload } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { StatusBadge } from "@/components/status-badge";
import { useImportOpeningBalances, useLeaveTypes, useRunAccrual } from "@/features/hrms/leave/hooks";
import { KIND_LABEL, currentYear, formatDays } from "@/features/hrms/leave/utils";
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

function OpeningImportDialog({ onClose }: { onClose: () => void }) {
  const importer = useImportOpeningBalances();
  const [year, setYear] = useState(String(currentYear()));
  const [text, setText] = useState("");
  const rows = text
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => l.split(/[,\t]/).map((x) => x.trim()))
    .filter((p) => p.length >= 3 && p[0].includes("@") && Number.isFinite(Number(p[2])))
    .map(([email, code, days]) => ({ email, code: code.toUpperCase(), days: Number(days) }));
  async function submit() {
    try {
      const result = await importer.mutateAsync({ year: Number(year), rows });
      toast.success(`Loaded ${result.applied} balance${result.applied === 1 ? "" : "s"}`);
      if (result.errors.length) toast.error(result.errors.slice(0, 5).map((e) => `Line ${e.row}: ${e.message}`).join("\n"));
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Load opening balances</DialogTitle>
          <DialogDescription>For go-live: one line per person and type — email, code, days (e.g. “rahul@company.com, EL, 12.5”). Loading again replaces the earlier figure.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="w-32 space-y-1.5">
            <Label htmlFor="obYear">Year</Label>
            <Input id="obYear" type="number" value={year} onChange={(e) => setYear(e.target.value)} />
          </div>
          <Textarea rows={8} value={text} onChange={(e) => setText(e.target.value)} className="font-mono text-xs" placeholder={"rahul@company.com, CL, 4\nrahul@company.com, EL, 12.5"} />
          <p className="text-xs text-muted-foreground">{rows.length} valid line{rows.length === 1 ? "" : "s"}</p>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={!rows.length || importer.isPending}>
            {importer.isPending ? "Loading…" : `Load ${rows.length}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export default function LeaveSettingsPage() {
  const { data: types = [], isLoading } = useLeaveTypes(true);
  const accrual = useRunAccrual();
  const [editing, setEditing] = useState<{ type?: LeaveType } | null>(null);
  const [importing, setImporting] = useState(false);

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
                  <TableHead className="w-12" />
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
                      <Button size="icon-sm" variant="ghost" aria-label={`Edit ${t.name}`} onClick={() => setEditing({ type: t })}>
                        <Pencil className="size-3.5" />
                      </Button>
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
          <Button variant="outline" onClick={() => setImporting(true)}>
            <Upload className="size-4" /> Load opening balances
          </Button>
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
      {importing ? <OpeningImportDialog onClose={() => setImporting(false)} /> : null}
    </div>
  );
}
