import { TOKEN_CSS_VARS } from "@/styles/token-map.generated";

type Overrides = Record<string, string>;
type BrandLike = {
  tokens: { light: Overrides; dark: Overrides };
  chart: { light: [string, string]; dark: [string, string] } | null;
};

function declarations(overrides: Overrides, chart?: [string, string]) {
  const out: string[] = [];
  for (const [token, value] of Object.entries(overrides)) {
    // Only known tokens and plain colour values reach the stylesheet.
    if (!/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(value)) continue;
    for (const cssVar of TOKEN_CSS_VARS[token] ?? []) out.push(`--${cssVar}:${value}`);
  }
  chart?.forEach((c, i) => {
    if (/^#[0-9a-fA-F]{6}$/.test(c)) out.push(`--chart-${i + 1}:${c}`);
  });
  return out.join(";");
}

/**
 * CSS that re-points the brand variables for the admin-chosen theme. Injected
 * after the main stylesheet, so equal-specificity `:root` / `.dark` rules win.
 * Returns "" for the default brand (static tokens already apply).
 */
export function brandCss(brand: BrandLike | null | undefined): string {
  if (!brand) return "";
  const light = declarations(brand.tokens.light, brand.chart?.light);
  const dark = declarations(brand.tokens.dark, brand.chart?.dark);
  if (!light && !dark) return "";
  return `:root{${light}}.dark{${dark}}`;
}

/** Inline `style` object for a scoped preview (e.g. the Branding admin page). */
export function brandStyleVars(brand: BrandLike, mode: "light" | "dark" = "light"): Record<string, string> {
  const vars: Record<string, string> = {};
  for (const decl of declarations(brand.tokens[mode], brand.chart?.[mode]).split(";")) {
    if (!decl) continue;
    const [k, v] = decl.split(":");
    vars[k] = v;
  }
  return vars;
}

export const BRAND_STORAGE_KEY = "iris-brand";
export const BRAND_STYLE_ID = "iris-brand";

/** Runs before hydration (next/script beforeInteractive): paints the cached brand to avoid a colour flash. */
export const BRAND_BOOT_SCRIPT = `try{var b=JSON.parse(localStorage.getItem("${BRAND_STORAGE_KEY}")||"null");if(b&&b.css){var s=document.createElement("style");s.id="${BRAND_STYLE_ID}";s.textContent=b.css;document.head.appendChild(s);}}catch(e){}`;
