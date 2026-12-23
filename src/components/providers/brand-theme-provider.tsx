"use client";

import { useEffect } from "react";
import { useBranding } from "@/features/branding/hooks";
import { logoUrl } from "@/features/branding/api";
import { BRAND_STORAGE_KEY, BRAND_STYLE_ID, brandCss } from "@/lib/theme/brand-css";

/**
 * Applies the company brand theme (set by an admin in Administration → Branding
 * & Theme) by writing a <style> that overrides the brand CSS variables. The
 * result is cached so BRAND_BOOT_SCRIPT can paint it before hydration next time.
 */
export function BrandThemeProvider({ children }: { children: React.ReactNode }) {
  const { data: branding } = useBranding();

  useEffect(() => {
    if (!branding) return;
    const css = brandCss(branding);
    let el = document.getElementById(BRAND_STYLE_ID) as HTMLStyleElement | null;
    if (css) {
      if (!el) {
        el = document.createElement("style");
        el.id = BRAND_STYLE_ID;
        document.head.appendChild(el);
      }
      if (el.textContent !== css) el.textContent = css;
    } else {
      el?.remove();
    }
    try {
      localStorage.setItem(BRAND_STORAGE_KEY, JSON.stringify({ css, logo: logoUrl(branding), version: branding.version }));
    } catch {
      // storage full / disabled — the theme still applies for this session
    }
  }, [branding]);

  return <>{children}</>;
}
