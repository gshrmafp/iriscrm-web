"use client";

import type { ComponentType, ReactNode } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { Card, CardAction, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";

// Shared visual language for every dashboard-style page (main Dashboard,
// Sales Query Dashboard, ...) so KPI cards/section headers look identical
// everywhere rather than each page re-implementing its own.

export type Tone = "neutral" | "primary" | "success" | "warning" | "info" | "danger" | "purple" | "teal";

export const TONE_ICON_CLASSES: Record<Tone, string> = {
  neutral: "bg-muted text-muted-foreground",
  primary: "bg-primary-subtle text-primary",
  success: "bg-success-subtle text-success",
  warning: "bg-warning-subtle text-warning-foreground dark:text-warning",
  info: "bg-info-subtle text-info",
  danger: "bg-danger-subtle text-danger",
  purple: "bg-purple/10 text-purple",
  teal: "bg-teal/10 text-teal",
};

export function relativeTime(timestamp: number) {
  if (!timestamp) return "";
  const diffMs = Date.now() - timestamp;
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export function joinFooter(...parts: (string | null | undefined)[]) {
  return parts.filter(Boolean).join(" · ") || undefined;
}

export function computeTrend(current: number, previous: number) {
  if (previous === 0 && current === 0) return { direction: "flat" as const, pct: 0 };
  if (previous === 0) return { direction: "up" as const, pct: 100 };
  const pct = Math.round(((current - previous) / previous) * 100);
  const direction: "up" | "down" | "flat" = pct > 0 ? "up" : pct < 0 ? "down" : "flat";
  return { direction, pct: Math.abs(pct) };
}

export function TrendChip({ direction, pct }: { direction: "up" | "down" | "flat"; pct: number }) {
  const isUp = direction === "up";
  const Icon = direction === "flat" ? Minus : isUp ? TrendingUp : TrendingDown;
  return (
    <span
      title="Compared with the previous 7 days"
      className={cn(
        "inline-flex items-center gap-1 rounded-sm px-1.5 py-0.5 text-xs font-medium tabular-nums",
        direction === "flat" ? "bg-muted text-muted-foreground" : isUp ? "bg-success-subtle text-success" : "bg-danger-subtle text-danger",
      )}
    >
      <Icon className="size-3" />
      {pct}%<span className="font-normal opacity-80">vs last wk</span>
    </span>
  );
}

export function StatCard({
  label,
  value,
  valueTitle,
  icon: Icon,
  tone = "primary",
  trend,
  footer,
}: {
  label: string;
  value: string | number;
  /** Full value shown on hover when `value` is abbreviated (e.g. ₹2.92 Cr). */
  valueTitle?: string;
  icon: ComponentType<{ className?: string }>;
  tone?: Tone;
  trend?: { direction: "up" | "down" | "flat"; pct: number };
  footer?: string | null;
  /** @deprecated kept for callers; all KPI cards now share one style. */
  emphasize?: boolean;
}) {
  return (
    <Card className="h-full">
      <CardContent className="flex h-full flex-col gap-3">
        <div className="flex items-center gap-3">
          <div className={cn("flex size-9 shrink-0 items-center justify-center rounded-md", TONE_ICON_CLASSES[tone])}>
            <Icon className="size-[18px]" />
          </div>
          <p className="min-w-0 flex-1 truncate text-[13px] font-medium text-muted-foreground">{label}</p>
        </div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="truncate text-2xl font-semibold tracking-tight tabular-nums" title={valueTitle}>
            {typeof value === "number" ? value.toLocaleString("en-IN") : value}
          </p>
          {trend ? <TrendChip direction={trend.direction} pct={trend.pct} /> : null}
        </div>
        {footer ? <p className="mt-auto text-xs text-muted-foreground">{footer}</p> : null}
      </CardContent>
    </Card>
  );
}

export function SectionCard({
  title,
  icon: Icon,
  action,
  children,
}: {
  title: string;
  icon: ComponentType<{ className?: string }>;
  action?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="items-center">
        <CardTitle className="flex items-center gap-2 text-[15px] font-semibold">
          <Icon className="size-4 text-muted-foreground" />
          {title}
        </CardTitle>
        {action ? <CardAction className="self-center">{action}</CardAction> : null}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}
