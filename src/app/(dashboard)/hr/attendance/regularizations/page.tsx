"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Check, FilePenLine, X } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StatusBadge } from "@/components/status-badge";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { RegularizeDialog } from "@/features/hrms/attendance/components/regularize-dialog";
import { MyRegularizationList, REG_STATUS_TONE } from "@/features/hrms/attendance/components/regularization-list";
import { useDecideRegularization, useMyRegularizations, useRegularizationInbox } from "@/features/hrms/attendance/hooks";
import { formatDayLabel, formatDuration, formatTime } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";
import type { RegularizationRequest } from "@/types/entities";

function DecideDialog({ request, action, onClose }: { request: RegularizationRequest | null; action: "approve" | "reject"; onClose: () => void }) {
  const decide = useDecideRegularization();
  const [remark, setRemark] = useState("");
  async function submit() {
    if (!request) return;
    try {
      await decide.mutateAsync({ id: request.id, action, remark: remark.trim() || undefined });
      toast.success(action === "approve" ? "Approved — the day has been recalculated" : "Request rejected");
      onClose();
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    }
  }
  return (
    <Dialog open={!!request} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{action === "approve" ? "Approve correction" : "Reject correction"}</DialogTitle>
          {request ? (
            <DialogDescription>
              {request.employee?.user.name} · {formatDayLabel(request.workDate)} · {formatTime(request.requestedInAt)}–{formatTime(request.requestedOutAt)}
            </DialogDescription>
          ) : null}
        </DialogHeader>
        <div className="space-y-2">
          <Label htmlFor="remark">Note to the employee (optional)</Label>
          <Textarea id="remark" rows={3} value={remark} onChange={(e) => setRemark(e.target.value)} />
        </div>
        <DialogFooter>
          <Button variant={action === "approve" ? "default" : "destructive"} onClick={submit} disabled={decide.isPending}>
            {decide.isPending ? "Saving…" : action === "approve" ? "Approve" : "Reject"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function Inbox() {
  const [showAll, setShowAll] = useState(false);
  const { data: items = [], isLoading } = useRegularizationInbox(showAll ? "ALL" : "PENDING");
  const [deciding, setDeciding] = useState<{ request: RegularizationRequest; action: "approve" | "reject" } | null>(null);

  return (
    <Card>
      <CardContent className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">Requests from your team — and, for HR, everyone in your branch.</p>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={showAll} onCheckedChange={setShowAll} /> Include decided
          </label>
        </div>
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Loading…</p>
        ) : items.length === 0 ? (
          <p className="py-6 text-center text-sm text-muted-foreground">Nothing waiting for you.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {items.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 px-3 py-3">
                <EmployeeAvatar name={r.employee?.user.name ?? "?"} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">
                    {r.employee?.user.name} <span className="font-normal text-muted-foreground">· {formatDayLabel(r.workDate)}</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatTime(r.requestedInAt)} – {formatTime(r.requestedOutAt)} ({formatDuration((new Date(r.requestedOutAt).getTime() - new Date(r.requestedInAt).getTime()) / 60000)})
                    {r.approverUserId === null ? " · HR queue" : ""}
                  </p>
                  <p className="mt-0.5 text-sm">“{r.reason}”</p>
                </div>
                {r.status === "PENDING" ? (
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setDeciding({ request: r, action: "reject" })}>
                      <X className="size-3.5" /> Reject
                    </Button>
                    <Button size="sm" onClick={() => setDeciding({ request: r, action: "approve" })}>
                      <Check className="size-3.5" /> Approve
                    </Button>
                  </div>
                ) : (
                  <StatusBadge label={r.status.charAt(0) + r.status.slice(1).toLowerCase()} tone={REG_STATUS_TONE[r.status]} />
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
      {deciding ? <DecideDialog key={deciding.request.id + deciding.action} request={deciding.request} action={deciding.action} onClose={() => setDeciding(null)} /> : null}
    </Card>
  );
}

export default function RegularizationsPage() {
  const { data: mine = [] } = useMyRegularizations();
  const { data: pending = [] } = useRegularizationInbox("PENDING");
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-6">
      <PageHeader
        title="Attendance corrections"
        description="Fix missed or wrong punches. Requests go to the reporting manager, or HR when there is none."
        actions={
          <Button size="sm" onClick={() => setOpen(true)}>
            <FilePenLine className="size-4" /> New request
          </Button>
        }
      />
      <Tabs defaultValue={pending.length ? "inbox" : "mine"} key={pending.length ? "inbox" : "mine"}>
        <TabsList>
          <TabsTrigger value="inbox">To review{pending.length ? ` (${pending.length})` : ""}</TabsTrigger>
          <TabsTrigger value="mine">My requests</TabsTrigger>
        </TabsList>
        <TabsContent value="inbox" className="mt-4">
          <Inbox />
        </TabsContent>
        <TabsContent value="mine" className="mt-4">
          <Card>
            <CardContent>
              <MyRegularizationList items={mine} />
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
      {open ? <RegularizeDialog open={open} onOpenChange={setOpen} /> : null}
    </div>
  );
}
