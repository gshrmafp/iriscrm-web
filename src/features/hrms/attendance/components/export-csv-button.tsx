"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { downloadAttendanceCsv } from "@/features/hrms/attendance/api";
import { todayIso } from "@/features/hrms/attendance/utils";
import { getApiErrorMessage } from "@/lib/api-client";

export function ExportCsvButton() {
  const today = todayIso();
  const [from, setFrom] = useState(`${today.slice(0, 7)}-01`);
  const [to, setTo] = useState(today);
  const [busy, setBusy] = useState(false);

  async function download() {
    setBusy(true);
    try {
      await downloadAttendanceCsv(from, to);
    } catch (error) {
      toast.error(getApiErrorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Popover>
      <PopoverTrigger render={<Button variant="outline" size="sm" />}>
        <Download className="size-4" /> Export CSV
      </PopoverTrigger>
      <PopoverContent className="w-72 space-y-3">
        <p className="text-sm font-medium">Export attendance</p>
        <div className="grid grid-cols-2 gap-2">
          <div className="space-y-1.5">
            <Label htmlFor="csvFrom">From</Label>
            <Input id="csvFrom" type="date" value={from} max={to} onChange={(e) => setFrom(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="csvTo">To</Label>
            <Input id="csvTo" type="date" value={to} min={from} max={today} onChange={(e) => setTo(e.target.value)} />
          </div>
        </div>
        <p className="text-xs text-muted-foreground">Up to 92 days. One row per person per day.</p>
        <Button className="w-full" size="sm" onClick={download} disabled={busy || !from || !to}>
          {busy ? "Preparing…" : "Download"}
        </Button>
      </PopoverContent>
    </Popover>
  );
}
