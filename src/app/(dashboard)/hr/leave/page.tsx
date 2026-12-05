"use client";

import { useState } from "react";
import { CalendarPlus, ChevronLeft, ChevronRight, Palmtree } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BalanceCards } from "@/features/hrms/leave/components/balance-cards";
import { ApplyLeaveDialog } from "@/features/hrms/leave/components/apply-leave-dialog";
import { MyRequestsTable } from "@/features/hrms/leave/components/my-requests-table";
import { CompOffPanel } from "@/features/hrms/leave/components/comp-off-panel";
import { LedgerTable } from "@/features/hrms/leave/components/ledger-table";
import { UpcomingHolidaysCard } from "@/features/hrms/leave/components/upcoming-holidays-card";
import { WhoIsOffCard } from "@/features/hrms/leave/components/who-is-off-card";
import { useMyBalances, useMyLedger, useMyRequests } from "@/features/hrms/leave/hooks";
import { currentYear, isPending } from "@/features/hrms/leave/utils";

export default function MyLeavePage() {
  const [year, setYear] = useState(currentYear);
  const [tab, setTab] = useState("requests");
  const balances = useMyBalances(year);
  const requests = useMyRequests(year);
  const ledger = useMyLedger(year, tab === "history");
  const [apply, setApply] = useState<{ typeId?: string } | null>(null);
  const pending = (requests.data ?? []).filter((r) => isPending(r.status)).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="flex size-11 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Palmtree className="size-6" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">My Leave</h1>
            <p className="text-sm text-muted-foreground">Balances, requests and holidays. Requests go to your manager, then HR.</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center rounded-lg border p-0.5">
            <Button variant="ghost" size="icon-sm" aria-label="Previous year" onClick={() => setYear((y) => y - 1)}>
              <ChevronLeft className="size-4" />
            </Button>
            <span className="w-12 text-center text-sm font-medium tabular-nums">{year}</span>
            <Button variant="ghost" size="icon-sm" aria-label="Next year" onClick={() => setYear((y) => y + 1)}>
              <ChevronRight className="size-4" />
            </Button>
          </div>
          <Button onClick={() => setApply({})}>
            <CalendarPlus className="size-4" /> Apply leave
          </Button>
        </div>
      </div>

      <BalanceCards balances={balances.data} isLoading={balances.isLoading} onApply={(typeId) => setApply({ typeId })} />

      <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
        <Card className="min-w-0">
          <CardContent>
            <Tabs value={tab} onValueChange={setTab}>
              <TabsList>
                <TabsTrigger value="requests">Requests{pending ? ` (${pending} pending)` : ""}</TabsTrigger>
                <TabsTrigger value="compoff">Comp-off</TabsTrigger>
                <TabsTrigger value="history">Balance history</TabsTrigger>
              </TabsList>
              <TabsContent value="requests" className="mt-3">
                <MyRequestsTable items={requests.data ?? []} isLoading={requests.isLoading} />
              </TabsContent>
              <TabsContent value="compoff" className="mt-3">
                <CompOffPanel />
              </TabsContent>
              <TabsContent value="history" className="mt-3">
                <LedgerTable entries={ledger.data} isLoading={ledger.isLoading} />
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
        <div className="space-y-4">
          <WhoIsOffCard />
          <UpcomingHolidaysCard />
        </div>
      </div>

      {apply ? <ApplyLeaveDialog open onOpenChange={(o) => !o && setApply(null)} defaultTypeId={apply.typeId} /> : null}
    </div>
  );
}
