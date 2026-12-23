"use client";

import { useBranding } from "@/features/branding/hooks";
import { logoUrl } from "@/features/branding/api";
import { cn } from "@/lib/utils";

/**
 * Company logo from Branding settings; falls back to the IRIS wordmark.
 * `tone="onDark"` is for the navy sidebar.
 */
export function BrandLogo({
  className,
  tone = "default",
  compact = false,
}: {
  className?: string;
  tone?: "default" | "onDark";
  /** Mark only (no wordmark) — for the minimized sidebar rail. */
  compact?: boolean;
}) {
  const { data: branding } = useBranding();
  const src = logoUrl(branding);

  if (src) {
    return (
      // Remote, admin-uploaded image of unknown size — a plain <img> avoids next/image domain config.
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt="Company logo"
        className={cn(compact ? "size-8 object-contain" : "h-8 w-auto max-w-[160px] self-start object-contain object-left", className)}
      />
    );
  }

  return (
    <span className={cn("flex items-center gap-2", className)}>
      <span className="flex size-8 items-center justify-center rounded-md bg-primary text-sm font-bold text-primary-foreground">
        I
      </span>
      {compact ? null : (
      <span
        className={cn(
          "text-[15px] font-semibold tracking-tight",
          tone === "onDark" ? "text-sidebar-accent-foreground" : "text-foreground",
        )}
      >
        IRIS
      </span>
      )}
    </span>
  );
}
