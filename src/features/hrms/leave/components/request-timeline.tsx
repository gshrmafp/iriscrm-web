import { Check, Clock, Minus, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { timelineSteps } from "@/features/hrms/leave/utils";
import type { LeaveRequest } from "@/types/entities";

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "Asia/Kolkata" }) : null;

// Applied → Manager → HR, with who acted, when and their note.
export function RequestTimeline({ request, compact = false }: { request: LeaveRequest; compact?: boolean }) {
  const steps = timelineSteps(request);
  if (compact) {
    return (
      <div className="flex flex-wrap items-center gap-1 text-[11px] text-muted-foreground">
        {steps.map((s, i) => (
          <span key={s.label} className="inline-flex items-center gap-1">
            {i > 0 ? <span className="text-muted-foreground/50">→</span> : null}
            <span
              className={cn(
                "inline-flex items-center gap-0.5",
                s.state === "done" && "text-success",
                s.state === "current" && "font-medium text-warning-foreground dark:text-warning",
                s.state === "rejected" && "text-danger",
              )}
            >
              {s.state === "done" ? <Check className="size-3" /> : s.state === "current" ? <Clock className="size-3" /> : s.state === "rejected" ? <X className="size-3" /> : null}
              {s.label}
              {s.who && s.label !== "Applied" ? <span className="font-normal text-muted-foreground">({s.who})</span> : null}
              {s.state === "skipped" && s.label === "Manager" ? <span className="font-normal text-muted-foreground/70">· skipped</span> : null}
            </span>
          </span>
        ))}
      </div>
    );
  }
  return (
    <ol className="space-y-0">
      {steps.map((s, i) => {
        const Icon = s.state === "done" ? Check : s.state === "current" ? Clock : s.state === "rejected" ? X : Minus;
        return (
          <li key={s.label} className="relative flex gap-3 pb-4 last:pb-0">
            {i < steps.length - 1 ? <span className="absolute left-[11px] top-6 h-[calc(100%-1rem)] w-px bg-border" /> : null}
            <span
              className={cn(
                "z-[1] flex size-6 shrink-0 items-center justify-center rounded-full border bg-background",
                s.state === "done" && "border-success bg-success/10 text-success",
                s.state === "current" && "border-warning bg-warning/10 text-warning-foreground dark:text-warning",
                s.state === "rejected" && "border-danger bg-danger/10 text-danger",
                (s.state === "todo" || s.state === "skipped") && "text-muted-foreground",
              )}
            >
              <Icon className="size-3.5" />
            </span>
            <div className="min-w-0 pt-0.5">
              <p className="text-sm font-medium leading-tight">
                {s.label}
                {s.state === "current" ? <span className="font-normal text-muted-foreground"> · waiting{s.who ? ` for ${s.who}` : ""}</span> : null}
                {s.state === "skipped" ? <span className="font-normal text-muted-foreground"> · {s.label === "Manager" ? "approved by HR directly" : "not needed"}</span> : null}
              </p>
              {s.state === "todo" && s.who ? <p className="text-xs text-muted-foreground">Next: {s.who}</p> : null}
              {s.state !== "current" && s.state !== "todo" && (s.who || s.at) ? (
                <p className="text-xs text-muted-foreground">{[s.who, fmt(s.at)].filter(Boolean).join(" · ")}</p>
              ) : null}
              {s.note ? <p className="mt-1 rounded-md bg-muted/60 px-2 py-1 text-xs">“{s.note}”</p> : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}
