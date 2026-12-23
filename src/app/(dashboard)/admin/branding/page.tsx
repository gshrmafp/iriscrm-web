"use client";

import { useRef, useState, type CSSProperties } from "react";
import { Check, ImageUp, LayoutDashboard, Loader2, RotateCcw, Trash2, Users, Wallet } from "lucide-react";
import { toast } from "sonner";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Card, CardAction, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { StatusBadge } from "@/components/status-badge";
import { useMyPermissions } from "@/features/auth/use-my-permissions";
import { logoUrl, type Branding, type BrandPreset } from "@/features/branding/api";
import {
  useBranding,
  useBrandingPresets,
  useRemoveBrandingLogo,
  useResetBranding,
  useUpdateBranding,
  useUploadBrandingLogo,
} from "@/features/branding/hooks";
import { getApiErrorMessage } from "@/lib/api-client";
import { contrastRatio } from "@/lib/theme/contrast";
import { cn } from "@/lib/utils";

const MANAGE = "settings.branding.manage";
const MAX_LOGO_BYTES = 512 * 1024;
const HEX = /^#[0-9a-fA-F]{6}$/;

interface Draft {
  preset: string | null;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
}

const fromBranding = (b: Branding): Draft => ({
  preset: b.preset,
  primaryColor: b.primaryColor,
  accentColor: b.accentColor,
  sidebarColor: b.sidebarColor,
});

const sameColors = (a: Draft, b: Pick<Draft, "primaryColor" | "accentColor" | "sidebarColor">) =>
  a.primaryColor.toUpperCase() === b.primaryColor.toUpperCase() &&
  a.accentColor.toUpperCase() === b.accentColor.toUpperCase() &&
  a.sidebarColor.toUpperCase() === b.sidebarColor.toUpperCase();

/**
 * Light-mode preview variables computed in CSS (color-mix) so the preview
 * updates live while typing. The server derives the real, contrast-checked
 * shades on Save.
 */
function previewVars(d: Draft): CSSProperties {
  const ok = (c: string, fallback: string) => (HEX.test(c) ? c : fallback);
  const p = ok(d.primaryColor, "#3B4ECC");
  const a = ok(d.accentColor, "#0E9384");
  const s = ok(d.sidebarColor, "#111C40");
  return {
    "--primary": p,
    "--primary-hover": `color-mix(in srgb, ${p} 88%, black)`,
    "--primary-subtle": `color-mix(in srgb, ${p} 8%, white)`,
    "--ring": p,
    "--brand-accent": a,
    "--chart-1": p,
    "--chart-2": a,
    "--sidebar": s,
    "--sidebar-accent": `color-mix(in srgb, ${s} 92%, white)`,
    "--sidebar-foreground": `color-mix(in srgb, white 70%, ${s})`,
    "--sidebar-accent-foreground": "#FFFFFF",
    "--sidebar-primary": p,
  } as CSSProperties;
}

export default function BrandingPage() {
  const { has, isLoading: permsLoading } = useMyPermissions();
  const canManage = has(MANAGE);
  const { data: branding, isLoading } = useBranding();
  const { data: presets = [] } = useBrandingPresets(canManage);

  if (permsLoading || isLoading || !branding) {
    return <p className="text-sm text-muted-foreground">Loading…</p>;
  }
  if (!canManage) {
    return (
      <div className="space-y-2">
        <PageHeader title="Branding & Theme" />
        <p className="text-sm text-muted-foreground">You don&apos;t have permission to change the company theme.</p>
      </div>
    );
  }
  // Keyed by version so the form re-initialises after every save/reset.
  return <BrandingEditor key={branding.version} branding={branding} presets={presets} />;
}

function BrandingEditor({ branding, presets }: { branding: Branding; presets: BrandPreset[] }) {
  const saved = fromBranding(branding);
  const [draft, setDraft] = useState<Draft>(saved);
  const update = useUpdateBranding();
  const reset = useResetBranding();

  const selectedPreset = draft.preset ?? presets.find((p) => sameColors(draft, p))?.id ?? null;
  const dirty = !sameColors(draft, saved);
  const valid = HEX.test(draft.primaryColor) && HEX.test(draft.accentColor) && HEX.test(draft.sidebarColor);
  const sidebarTooLight = HEX.test(draft.sidebarColor) && contrastRatio("#FFFFFF", draft.sidebarColor) < 4.5;

  const setColor = (key: keyof Omit<Draft, "preset">, value: string) =>
    setDraft((d) => {
      const next = { ...d, [key]: value };
      return { ...next, preset: presets.find((p) => sameColors(next, p))?.id ?? null };
    });

  const save = () =>
    update.mutate(draft, {
      onSuccess: (b) =>
        toast.success(
          b.adjusted ? "Theme saved — primary was darkened slightly so white text stays readable" : "Theme saved for everyone",
        ),
      onError: (e) => toast.error(getApiErrorMessage(e)),
    });

  const restoreDefault = () =>
    reset.mutate(undefined, {
      onSuccess: () => toast.success("Restored the default Indigo & Navy theme"),
      onError: (e) => toast.error(getApiErrorMessage(e)),
    });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Branding & Theme"
        description="Company colours and logo, applied to the web app and mobile app for every user."
      />

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Theme preset</CardTitle>
              <CardDescription>Start from a tuned palette, then fine-tune the colours below if needed.</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {presets.map((p) => {
                  const active = selectedPreset === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setDraft({ preset: p.id, primaryColor: p.primaryColor, accentColor: p.accentColor, sidebarColor: p.sidebarColor })}
                      aria-pressed={active}
                      className={cn(
                        "flex items-center gap-3 rounded-md border p-3 text-left transition-colors hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                        active ? "border-primary bg-primary-subtle" : "border-border",
                      )}
                    >
                      <span className="flex shrink-0 overflow-hidden rounded-sm border border-border">
                        <span className="h-8 w-3" style={{ background: p.sidebarColor }} />
                        <span className="h-8 w-5" style={{ background: p.primaryColor }} />
                        <span className="h-8 w-3" style={{ background: p.accentColor }} />
                      </span>
                      <span className="min-w-0 flex-1 text-sm font-medium">{p.name}</span>
                      {active ? <Check className="size-4 text-primary" /> : null}
                    </button>
                  );
                })}
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Brand colours</CardTitle>
              <CardDescription>
                Hover, light and dark-mode shades are generated automatically. Status colours (green, amber, red) never change.
              </CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-3">
              <ColorField
                id="primary"
                label="Primary"
                hint="Buttons, links, active items"
                value={draft.primaryColor}
                onChange={(v) => setColor("primaryColor", v)}
                check={(c) => {
                  const r = contrastRatio("#FFFFFF", c);
                  return r >= 4.5 ? { ok: true, text: `AA ✓ ${r.toFixed(1)}:1` } : { ok: false, text: "Too light — will be darkened" };
                }}
              />
              <ColorField
                id="accent"
                label="Accent"
                hint="Highlights and second chart series"
                value={draft.accentColor}
                onChange={(v) => setColor("accentColor", v)}
              />
              <ColorField
                id="sidebar"
                label="Sidebar"
                hint="Navigation background (white text)"
                value={draft.sidebarColor}
                onChange={(v) => setColor("sidebarColor", v)}
                check={(c) => {
                  const r = contrastRatio("#FFFFFF", c);
                  return r >= 4.5 ? { ok: true, text: `AA ✓ ${r.toFixed(1)}:1` } : { ok: false, text: "Too light for white text" };
                }}
              />
            </CardContent>
          </Card>

          <LogoCard branding={branding} />

          <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
            <Button variant="ghost" onClick={restoreDefault} disabled={reset.isPending}>
              <RotateCcw /> Reset to default
            </Button>
            <div className="ml-auto flex gap-2">
              <Button variant="outline" onClick={() => setDraft(saved)} disabled={!dirty || update.isPending}>
                Cancel
              </Button>
              <Button onClick={save} disabled={!dirty || !valid || sidebarTooLight || update.isPending}>
                {update.isPending ? <Loader2 className="animate-spin" /> : null}
                {update.isPending ? "Saving…" : "Save theme"}
              </Button>
            </div>
          </div>
        </div>

        <Card className="lg:sticky lg:top-6">
          <CardHeader>
            <CardTitle>Preview</CardTitle>
            <CardDescription>Nothing changes for users until you save.</CardDescription>
          </CardHeader>
          <CardContent>
            <ThemePreview draft={draft} logo={logoUrl(branding)} />
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

function ColorField({
  id,
  label,
  hint,
  value,
  onChange,
  check,
}: {
  id: string;
  label: string;
  hint: string;
  value: string;
  onChange: (v: string) => void;
  check?: (c: string) => { ok: boolean; text: string };
}) {
  const valid = HEX.test(value);
  const result = valid && check ? check(value) : null;
  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${id}-hex`} className="text-[13px] text-foreground-secondary">
        {label}
      </Label>
      <div className="flex gap-2">
        <input
          type="color"
          aria-label={`${label} colour picker`}
          value={valid ? value : "#000000"}
          onChange={(e) => onChange(e.target.value.toUpperCase())}
          className="h-9 w-11 shrink-0 cursor-pointer rounded-md border border-input bg-card p-1"
        />
        <Input
          id={`${id}-hex`}
          value={value}
          maxLength={7}
          spellCheck={false}
          aria-invalid={!valid}
          onChange={(e) => {
            const v = e.target.value.trim();
            onChange((v.startsWith("#") ? v : `#${v}`).toUpperCase());
          }}
          className="font-mono uppercase"
        />
      </div>
      {!valid ? (
        <p className="text-xs text-destructive">Use a hex colour like #3B4ECC</p>
      ) : result ? (
        <p className={cn("text-xs", result.ok ? "text-success" : "text-warning-foreground dark:text-warning")}>{result.text}</p>
      ) : (
        <p className="text-xs text-muted-foreground">{hint}</p>
      )}
    </div>
  );
}

function LogoCard({ branding }: { branding: Branding }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const upload = useUploadBrandingLogo();
  const remove = useRemoveBrandingLogo();
  const src = logoUrl(branding);

  const onFile = (file: File | undefined) => {
    if (!file) return;
    if (file.size > MAX_LOGO_BYTES) return toast.error("Logo must be 512 KB or smaller");
    upload.mutate(file, {
      onSuccess: () => toast.success("Logo updated"),
      onError: (e) => toast.error(getApiErrorMessage(e)),
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Company logo</CardTitle>
        <CardDescription>Shown in the sidebar, on the login page and in the mobile app menu.</CardDescription>
        {src ? (
          <CardAction>
            <Button variant="ghost" size="sm" onClick={() => remove.mutate(undefined, { onError: (e) => toast.error(getApiErrorMessage(e)) })} disabled={remove.isPending}>
              <Trash2 /> Remove
            </Button>
          </CardAction>
        ) : null}
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap items-center gap-4 rounded-md border border-dashed border-input p-4">
          <div className="flex h-14 w-40 items-center justify-center rounded-md bg-sidebar px-3">
            {src ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={src} alt="Current logo" className="max-h-10 max-w-full object-contain" />
            ) : (
              <span className="text-xs text-sidebar-foreground">No logo yet</span>
            )}
          </div>
          <div className="min-w-0 flex-1 space-y-1">
            <p className="text-sm font-medium">{src ? "Replace logo" : "Upload a logo"}</p>
            <p className="text-xs text-muted-foreground">PNG, JPG or WebP · up to 512 KB · transparent background recommended</p>
          </div>
          <input
            ref={inputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              onFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button variant="outline" onClick={() => inputRef.current?.click()} disabled={upload.isPending}>
            {upload.isPending ? <Loader2 className="animate-spin" /> : <ImageUp />}
            {src ? "Replace" : "Upload"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

function ThemePreview({ draft, logo }: { draft: Draft; logo: string | null }) {
  return (
    <div style={previewVars(draft)} className="overflow-hidden rounded-md border border-border bg-background">
      <div className="flex min-h-[300px]">
        <div className="flex w-[120px] shrink-0 flex-col gap-1 bg-sidebar p-2">
          <div className="mb-2 flex h-8 items-center px-1">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="max-h-6 max-w-full object-contain" />
            ) : (
              <span className="text-xs font-semibold text-sidebar-accent-foreground">IRIS</span>
            )}
          </div>
          <span className="flex items-center gap-1.5 rounded-sm bg-sidebar-primary px-2 py-1.5 text-[11px] font-medium text-white">
            <LayoutDashboard className="size-3" /> Dashboard
          </span>
          <span className="flex items-center gap-1.5 rounded-sm px-2 py-1.5 text-[11px] text-sidebar-foreground">
            <Users className="size-3" /> Leads
          </span>
          <span className="flex items-center gap-1.5 rounded-sm bg-sidebar-accent px-2 py-1.5 text-[11px] text-sidebar-accent-foreground">
            <Wallet className="size-3" /> Hover
          </span>
        </div>
        <div className="min-w-0 flex-1 space-y-3 p-3">
          <div className="rounded-md border border-border bg-card p-3">
            <p className="text-[11px] text-muted-foreground">Pipeline value</p>
            <p className="text-lg font-semibold tabular-nums">₹2.92 Cr</p>
            <div className="mt-2 flex h-10 items-end gap-1">
              {[40, 65, 30, 80, 55].map((h, i) => (
                <span key={i} className={cn("flex-1 rounded-t-xs", i % 2 ? "bg-chart-2" : "bg-chart-1")} style={{ height: `${h}%` }} />
              ))}
            </div>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <StatusBadge label="Qualified" tone="success" />
            <StatusBadge label="Pending" tone="warning" />
            <span className="inline-flex h-5 items-center rounded-sm bg-primary-subtle px-2 text-xs font-medium text-primary">Selected</span>
          </div>
          <div className="flex gap-2">
            <Button size="sm">Primary</Button>
            <Button size="sm" variant="outline">
              Outline
            </Button>
          </div>
          <p className="text-xs">
            A <span className="font-medium text-primary underline underline-offset-2">link</span> and{" "}
            <span className="font-medium text-brand-accent">accent</span> text.
          </p>
        </div>
      </div>
    </div>
  );
}
