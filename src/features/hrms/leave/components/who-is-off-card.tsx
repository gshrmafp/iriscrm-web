"use client";

import { Plane } from "lucide-react";
import { Card } from "@/components/ui/card";
import { EmployeeAvatar } from "@/features/hrms/employees/components/employee-avatar";
import { useWhoIsOff } from "@/features/hrms/leave/hooks";
import { CardTitleRow } from "@/features/hrms/attendance/components/punch-widget";
import { LeaveTypeChip } from "@/features/hrms/leave/components/leave-type-chip";

export function WhoIsOffCard() {
  const { data = [], isLoading } = useWhoIsOff();
  return (
    <Card className="gap-0 overflow-hidden py-0">
      <CardTitleRow icon={Plane} title="Away today" subtitle="Your team and teammates" />
      <div className="divide-y">
        {isLoading ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Loading…</p>
        ) : data.length === 0 ? (
          <p className="px-5 py-4 text-sm text-muted-foreground">Everyone&apos;s in today.</p>
        ) : (
          data.map((row) => (
            <div key={row.requestId} className="flex items-center gap-3 px-5 py-2.5">
              <EmployeeAvatar name={row.person.name} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{row.person.isSelf ? "You" : row.person.name}</p>
                <p className="truncate text-xs text-muted-foreground">{row.session === "FULL" ? "Full day" : row.session === "FIRST_HALF" ? "First half" : "Second half"}</p>
              </div>
              <LeaveTypeChip type={row.leaveType} full />
            </div>
          ))
        )}
      </div>
    </Card>
  );
}
