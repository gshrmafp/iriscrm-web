"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Text clamped to a few lines with a "Read more" / "Show less" toggle. The
 * toggle only appears when the text is actually cut off.
 */
export function ExpandableText({
  text,
  lines = 2,
  quoted = false,
  size = "sm",
  className,
}: {
  text: string;
  lines?: 1 | 2 | 3 | 4;
  quoted?: boolean;
  size?: "xs" | "sm";
  className?: string;
}) {
  const ref = useRef<HTMLParagraphElement>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || expanded) return;
    const check = () => setOverflows(el.scrollHeight > el.clientHeight + 1);
    check();
    const observer = new ResizeObserver(check);
    observer.observe(el);
    return () => observer.disconnect();
  }, [text, expanded]);

  const clamp = { 1: "line-clamp-1", 2: "line-clamp-2", 3: "line-clamp-3", 4: "line-clamp-4" }[lines];

  return (
    <div className={className}>
      <p ref={ref} className={cn(size === "xs" ? "text-xs" : "text-sm", "whitespace-pre-line break-words text-muted-foreground", !expanded && clamp)}>
        {quoted ? `“${text}”` : text}
      </p>
      {overflows || expanded ? (
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          className="mt-0.5 text-xs font-medium text-primary hover:underline"
          aria-expanded={expanded}
        >
          {expanded ? "Show less" : "Read more"}
        </button>
      ) : null}
    </div>
  );
}
