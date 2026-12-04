"use client";

import { use, useState } from "react";
import Link from "next/link";
import { ArrowLeft, UserRound } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { MonthGrid } from "@/features/hrms/attendance/components/month-grid";
import { PunchList } from "@/features/hrms/attendance/components/punch-list";
import { EmployeeAttendanceSettings } from "@/features/hrms/attendance/components/employee-attendance-settings";
import { useEmployeeMonth, usePunchLog } from "@/features/hrms/attendance/hooks";
import { ATTENDANCE_STATUS_LABELS, currentMonth, formatDayLabel, formatDuration, shiftMonth } from "@/features/hrms/attendance/utils";
import type { AttendanceStatus } from "@/types/entities";

const SUMMARY: AttendanceStatus[] = ["PRESENT", "LATE", "HALF_DAY", "ABSENT", "MISSED_PUNCH", "REGULARIZED", "WEEKLY_OFF"];

export default function EmployeeAttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [month, setMonth] = useState(currentMonth);
  const [date, setDate] = useState<string | null>(null);
  const { has } = useMyPermissions();
  const { data, isLoading, isError } = useEmployeeMonth(id, month);
  const [y, m] = month.split("-").map(Number);
  const monthEnd = new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10);
  const { data: punches } = usePunchLog({ employeeId: id, from: date ?? `${month}-01`, to: date ?? monthEnd, pageSize: 200 });

  if (isError) {
    return (
      <div className="space-y-4">
        <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/hr/attendance/team" />}>
          <ArrowLeft className="size-4" /> Team attendance
        </Button>
        <p className="text-sm text-muted-foreground">This employee doesn&apos;t exist or isn&apos;t visible to you.</p>
      </div>
    );
  }

  const employee = data?.employee;
  return (
    <div className="space-y-6">
      <Button variant="ghost" size="sm" nativeButton={false} render={<Link href="/hr/attendance/team" />}>
        <ArrowLeft className="size-4" /> Team attendance
      </Button>
      <PageHeader
        title={employee ? employee.user.name : isLoading ? "Loading…" : "Attendance"}
        description={employee ? [employee.userId, employee.designation?.name, employee.department?.name, employee.user.region?.name].filter(Boolean).join(" · ") : undefined}
        actions={
          employee ? (
            <Button variant="outline" size="sm" nativeButton={false} render={<Link href={`/hr/employees/${employee.userId}`} />}>
              <UserRound className="size-4" /> Profile
            </Button>
          ) : null
        }
      />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Month</CardTitle>
            <CardAction>
              <span className="text-sm text-muted-foreground">{formatDuration(data?.workedMinutes ?? 0)} worked</span>
            </CardAction>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-1.5">
              {SUMMARY.map((s) => (
                <span key={s} className="rounded-md border px-2 py-0.5 text-xs">
                  {ATTENDANCE_STATUS_LABELS[s]} <span className="font-semibold tabular-nums">{data?.summary[s] ?? 0}</span>
                </span>
              ))}
            </div>
            <MonthGrid
              month={month}
              days={data?.days ?? []}
              onMonthChange={(delta) => {
                setMonth((v) => shiftMonth(v, delta));
                setDate(null);
              }}
              onDayClick={(d) => setDate((cur) => (cur === d ? null : d))}
              selectedDate={date ?? undefined}
            />
          </CardContent>
        </Card>
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">{date ? `Punches · ${formatDayLabel(date)}` : "Punches this month"}</CardTitle>
              {date ? (
                <CardAction>
                  <Button size="xs" variant="ghost" onClick={() => setDate(null)}>
                    Whole month
                  </Button>
                </CardAction>
              ) : null}
            </CardHeader>
            <CardContent>
              {punches?.items.length ? (
                <PunchList punches={punches.items} compact />
              ) : (
                <p className="text-sm text-muted-foreground">No punches{date ? " on this day" : " this month"}.</p>
              )}
            </CardContent>
          </Card>
          {has(HR_PERMISSIONS.ATTENDANCE_MANAGE) && employee ? <EmployeeAttendanceSettings employeeId={employee.userId} regionId={employee.user.regionId} /> : null}
        </div>
      </div>
    </div>
  );
}
