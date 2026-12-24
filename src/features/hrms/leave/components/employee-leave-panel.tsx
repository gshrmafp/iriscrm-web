"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ChevronLeft, ChevronRight, SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NativeSelect } from "@/features/hrms/employees/components/profile-fields";
import { useAdjustBalance, useEmployeeBalances, useEmployeeLedger } from "@/features/hrms/leave/hooks";
import { currentYear, formatDays } from "@/features/hrms/leave/utils";
import { BalanceCards } from "@/features/hrms/leave/components/balance-cards";
import { LedgerTable } from "@/features/hrms/leave/components/ledger-table";
import { getApiErrorMessage } from "@/lib/api-client";
import type { LeaveBalance } from "@/types/entities";

function AdjustDialog({ userId, year, balances, onClose }: { userId: string; year: number; balances: LeaveBalance[]; onClose: () => void }) {
  const adjust = useAdjustBalance();
  const tracked = balances.filter((b) => b.tracksBalance);
  const [typeId, setTypeId] = useState(tracked[0]?.leaveType.id ?? "");
  const [days, setDays] = useState("");
  const [note, setNote] = useState("");
  const current = tracked.find((b) => b.leaveType.id === typeId);
  const n = Number(days);
  async function submit() {
    try {
      await adjust.mutateAsync({ userId, leaveTypeId: typeId, year, days: n, note: note.trim() });
      toast.success("Balance adjusted");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Adjust leave balance</DialogTitle>
          <DialogDescription>Add days (e.g. a special grant) or remove them (e.g. a correction). Every change is recorded with your note.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-[1fr_7rem] gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="adjType">Leave type</Label>
              <NativeSelect id="adjType" value={typeId} onChange={setTypeId} options={tracked.map((b) => ({ value: b.leaveType.id, label: b.leaveType.name }))} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="adjDays">Days (+/−)</Label>
              <Input id="adjDays" type="number" step="0.5" value={days} onChange={(e) => setDays(e.target.value)} placeholder="e.g. 2 or -1" />
            </div>
          </div>
          {current && Number.isFinite(n) && n !== 0 ? (
            <p className="text-sm text-muted-foreground tabular-nums">
              {year} balance {formatDays(current.balance)} → <span className="font-medium text-foreground">{formatDays(current.balance + n)}</span>
            </p>
          ) : null}
          <div className="space-y-1.5">
            <Label htmlFor="adjNote">Note</Label>
            <Textarea id="adjNote" rows={2} maxLength={500} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why the change" />
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={adjust.isPending || !typeId || !Number.isFinite(n) || n === 0 || note.trim().length < 3}>
            {adjust.isPending ? "Saving…" : "Save adjustment"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// Employee profile → Leave tab: balances, history and (for HR) adjustments.
export function EmployeeLeavePanel({ userId, canAdjust }: { userId: string; canAdjust: boolean }) {
  const [year, setYear] = useState(currentYear);
  const balances = useEmployeeBalances(userId, year);
  const ledger = useEmployeeLedger(userId, year);
  const [adjusting, setAdjusting] = useState(false);
  if (balances.isError) return <p className="py-6 text-center text-sm text-muted-foreground">Leave details aren&apos;t visible to you.</p>;
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center rounded-lg border p-0.5">
          <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}>
            <ChevronLeft className="size-4" />
          </Button>
          <span className="w-12 text-center text-sm font-medium tabular-nums">{year}</span>
          <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => setYear((y) => y + 1)}>
            <ChevronRight className="size-4" />
          </Button>
        </div>
        {canAdjust && balances.data ? (
          <Button size="sm" variant="outline" className="ml-auto" onClick={() => setAdjusting(true)}>
            <SlidersHorizontal className="size-3.5" /> Adjust balance
          </Button>
        ) : null}
      </div>
      <BalanceCards balances={balances.data} isLoading={balances.isLoading} />
      <Card>
        <CardContent>
          <p className="mb-2 text-sm font-semibold">Balance history</p>
          <LedgerTable entries={ledger.data} isLoading={ledger.isLoading} />
        </CardContent>
      </Card>
      {adjusting && balances.data ? <AdjustDialog userId={userId} year={year} balances={balances.data} onClose={() => setAdjusting(false)} /> : null}
    </div>
  );
}
