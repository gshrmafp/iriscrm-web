"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";
import { toIsoDate } from "@/features/hrms/leave/utils";
import type { TeamCalendar } from "@/types/entities";

const WEEKDAY = ["S", "M", "T", "W", "T", "F", "S"];

type Cell = { color: string; code: string; name: string; weight: number; pending: boolean; session: string } | null;

// People × days of the month. Approved leave is solid, pending is striped,
// half days fill half the cell; holidays and weekly offs are shaded.
export function TeamCalendarGrid({ data }: { data: TeamCalendar }) {
  const [y, m] = data.month.split("-").map(Number);
  const daysInMonth = new Date(y, m, 0).getDate();
  const days = Array.from({ length: daysInMonth }, (_, i) => i + 1);
  const iso = (d: number) => `${data.month}-${String(d).padStart(2, "0")}`;
  const todayIso = toIsoDate(new Date());

  const cells = useMemo(() => {
    const map = new Map<string, Cell>();
    for (const r of data.requests) {
      for (const day of r.dayBreakdown) {
        if (day.weight <= 0 || !day.date.startsWith(data.month)) continue;
        const key = `${r.employeeId}:${day.date}`;
        const prev = map.get(key);
        map.set(key, {
          color: r.leaveType.color,
          code: r.leaveType.code,
          name: r.leaveType.name,
          weight: Math.min(1, (prev?.weight ?? 0) + day.weight),
          pending: r.status !== "APPROVED",
          session: day.session,
        });
      }
    }
    return map;
  }, [data]);

  const holidayFor = (personRegion: string, d: number) => data.holidays.find((h) => h.date.slice(0, 10) === iso(d) && (!h.regionId || h.regionId === personRegion));
  const anyHoliday = (d: number) => data.holidays.find((h) => h.date.slice(0, 10) === iso(d));

  return (
    <div className="custom-scrollbar overflow-x-auto rounded-lg border">
      <table className="w-max min-w-full border-collapse text-xs">
        <thead>
          <tr className="bg-muted/40">
            <th className="sticky left-0 z-10 min-w-48 border-b border-r bg-muted/60 px-3 py-2 text-left font-medium backdrop-blur">Employee</th>
            {days.map((d) => {
              const date = new Date(y, m - 1, d);
              const holiday = anyHoliday(d);
              return (
                <th
                  key={d}
                  title={holiday?.name}
                  className={cn(
                    "w-8 min-w-8 border-b px-0 py-1 text-center font-normal",
                    holiday && "bg-purple/10 text-purple",
                    iso(d) === todayIso && "bg-primary/10 font-semibold text-primary",
                  )}
                >
                  <div className="text-[10px] text-muted-foreground">{WEEKDAY[date.getDay()]}</div>
                  <div className="tabular-nums">{d}</div>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {data.people.map((p) => (
            <tr key={p.employeeId} className="group">
              <td className="sticky left-0 z-10 border-b border-r bg-card px-3 py-1.5 group-hover:bg-muted">
                <p className="truncate font-medium">{p.isSelf ? `${p.name} (you)` : p.name}</p>
                <p className="truncate text-[10px] text-muted-foreground">{p.designation ?? p.department?.name ?? ""}</p>
              </td>
              {days.map((d) => {
                const date = new Date(y, m - 1, d);
                const cell = cells.get(`${p.employeeId}:${iso(d)}`);
                const holiday = holidayFor(p.regionId, d);
                const off = p.weeklyOffs.includes(date.getDay());
                const half = cell && cell.weight < 1;
                return (
                  <td
                    key={d}
                    className={cn("relative h-9 border-b p-0.5", holiday ? "bg-purple/10" : off ? "bg-muted/60" : iso(d) === todayIso ? "bg-primary/5" : "")}
                    title={cell ? `${cell.name}${cell.pending ? " (pending)" : ""}${half ? ` · ${cell.session === "FIRST_HALF" ? "first half" : "second half"}` : ""}` : holiday ? holiday.name : off ? "Weekly off" : undefined}
                  >
                    {cell ? (
                      <div
                        className={cn("flex h-full items-center justify-center rounded text-[9px] font-semibold text-white", half && (cell.session === "SECOND_HALF" ? "ml-[50%]" : "mr-[50%]"))}
                        style={
                          cell.pending
                            ? { backgroundImage: `repeating-linear-gradient(135deg, ${cell.color}cc 0 4px, ${cell.color}55 4px 8px)` }
                            : { backgroundColor: cell.color }
                        }
                      >
                        {half ? "" : cell.code}
                      </div>
                    ) : null}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
