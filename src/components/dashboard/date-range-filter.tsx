"use client";

import { useState } from "react";
import { CalendarRange } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export interface DateRangeValue {
  dateFrom?: string;
  dateTo?: string;
}

type Preset = "week" | "month" | "quarter" | "year";

const PRESETS: { value: Preset; label: string }[] = [
  { value: "week", label: "This Week" },
  { value: "month", label: "This Month" },
  { value: "quarter", label: "This Quarter" },
  { value: "year", label: "This Year" },
];

function presetToRange(preset: Preset): DateRangeValue {
  const now = new Date();
  let start: Date;
  switch (preset) {
    case "week": {
      const day = now.getDay();
      const sinceMonday = (day + 6) % 7; // Mon=0 ... Sun=6
      start = new Date(now.getFullYear(), now.getMonth(), now.getDate() - sinceMonday);
      break;
    }
    case "month":
      start = new Date(now.getFullYear(), now.getMonth(), 1);
      break;
    case "quarter": {
      const quarterStartMonth = Math.floor(now.getMonth() / 3) * 3;
      start = new Date(now.getFullYear(), quarterStartMonth, 1);
      break;
    }
    case "year":
      start = new Date(now.getFullYear(), 0, 1);
      break;
  }
  return { dateFrom: start.toISOString(), dateTo: now.toISOString() };
}

// Quick presets + a bank-statement-style custom From/To range. Emits ISO
// date strings; an empty value means "all time" (this component is purely
// additive — every caller already treats a missing dateFrom/dateTo as no filter).
export function DateRangeFilter({
  value,
  onChange,
}: {
  value: DateRangeValue;
  onChange: (value: DateRangeValue) => void;
}) {
  const [activePreset, setActivePreset] = useState<Preset | null>(null);
  const [showCustom, setShowCustom] = useState(false);
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");

  function selectPreset(preset: Preset) {
    setActivePreset(preset);
    setShowCustom(false);
    onChange(presetToRange(preset));
  }


  function applyCustom() {
    setActivePreset(null);
    setShowCustom(false);
    onChange({
      dateFrom: customFrom ? new Date(customFrom).toISOString() : undefined,
      dateTo: customTo ? new Date(`${customTo}T23:59:59`).toISOString() : undefined,
    });
  }

  function clearAll() {
    setActivePreset(null);
    setShowCustom(false);
    setCustomFrom("");
    setCustomTo("");
    onChange({});
  }

  const hasFilter = !!(value.dateFrom || value.dateTo);

  // A custom range is applied when there is a filter that no preset produced.
  const customApplied = hasFilter && !activePreset;
  const allTime = !hasFilter;
  const segment = (active: boolean) =>
    cn(
      "h-7 rounded-sm px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50",
      active ? "bg-primary-subtle text-primary" : "text-muted-foreground hover:bg-muted hover:text-foreground",
    );

  // The From/To fields open in a popover anchored to the Custom button, so the
  // toolbar never wraps and the page below it doesn't jump.
  return (
    <div className="flex max-w-full items-center gap-2">
      <div role="group" aria-label="Date range" className="inline-flex max-w-full items-center gap-0.5 overflow-x-auto rounded-md border border-border bg-card p-0.5 [scrollbar-width:none]">
        <button type="button" aria-pressed={allTime} className={segment(allTime)} onClick={clearAll}>
          All time
        </button>
        {PRESETS.map((preset) => (
          <button
            key={preset.value}
            type="button"
            aria-pressed={activePreset === preset.value}
            className={segment(activePreset === preset.value)}
            onClick={() => selectPreset(preset.value)}
          >
            {preset.label}
          </button>
        ))}
      </div>
      <Popover open={showCustom} onOpenChange={setShowCustom}>
        <PopoverTrigger
          render={
            <Button
              type="button"
              size="sm"
              variant={showCustom || customApplied ? "secondary" : "outline"}
              className={cn("shrink-0", customApplied && "text-primary")}
            />
          }
        >
          <CalendarRange className="size-3.5" />
          {customApplied ? formatRange(value) : "Custom"}
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto gap-3 p-3">
          <p className="text-xs font-medium text-muted-foreground">Custom range</p>
          <div className="flex items-center gap-2">
            <Input
              type="date"
              aria-label="From date"
              value={customFrom}
              max={customTo || undefined}
              onChange={(event) => setCustomFrom(event.target.value)}
              className="h-8 w-[9.5rem]"
            />
            <span className="text-xs text-muted-foreground">to</span>
            <Input
              type="date"
              aria-label="To date"
              value={customTo}
              min={customFrom || undefined}
              onChange={(event) => setCustomTo(event.target.value)}
              className="h-8 w-[9.5rem]"
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" size="sm" variant="ghost" onClick={() => setShowCustom(false)}>
              Cancel
            </Button>
            <Button type="button" size="sm" onClick={applyCustom} disabled={!customFrom && !customTo}>
              Apply
            </Button>
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}

const SHORT_DATE = new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" });

/** "1 Dec – 24 Dec", "From 1 Dec" or "Until 24 Dec" for the Custom button once a range is applied. */
function formatRange({ dateFrom, dateTo }: DateRangeValue): string {
  const from = dateFrom ? SHORT_DATE.format(new Date(dateFrom)) : null;
  const to = dateTo ? SHORT_DATE.format(new Date(dateTo)) : null;
  if (from && to) return `${from} – ${to}`;
  return from ? `From ${from}` : `Until ${to}`;
}
