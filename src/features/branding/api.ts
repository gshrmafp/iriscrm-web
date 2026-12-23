import { apiClient, API_BASE_URL } from "@/lib/api-client";

export type TokenOverrides = Record<string, string>;

export interface Branding {
  preset: string | null;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
  version: number;
  updatedAt: string;
  /** Relative to the API base, e.g. "/branding/logo?v=4". */
  logoPath: string | null;
  /** True when the chosen primary was darkened to stay readable. */
  adjusted: boolean;
  /** Partial semantic-token overrides (keys as in design-tokens/tokens.json); empty = default brand. */
  tokens: { light: TokenOverrides; dark: TokenOverrides };
  chart: { light: [string, string]; dark: [string, string] } | null;
}

export interface BrandPreset {
  id: string;
  name: string;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
  tokens: { light: TokenOverrides; dark: TokenOverrides };
  chart: { light: [string, string]; dark: [string, string] };
}

export interface UpdateBrandingPayload {
  preset: string | null;
  primaryColor: string;
  accentColor: string;
  sidebarColor: string;
}

export const logoUrl = (b: Pick<Branding, "logoPath"> | null | undefined) =>
  b?.logoPath ? `${API_BASE_URL}${b.logoPath}` : null;

export async function getBranding(): Promise<Branding> {
  const { data } = await apiClient.get<Branding>("/branding");
  return data;
}

export async function getBrandingPresets(): Promise<BrandPreset[]> {
  const { data } = await apiClient.get<BrandPreset[]>("/branding/presets");
  return data;
}

export async function updateBranding(payload: UpdateBrandingPayload): Promise<Branding> {
  const { data } = await apiClient.put<Branding>("/branding", payload);
  return data;
}

export async function resetBranding(): Promise<Branding> {
  const { data } = await apiClient.post<Branding>("/branding/reset");
  return data;
}

export async function uploadBrandingLogo(file: File): Promise<Branding> {
  const form = new FormData();
  form.append("logo", file);
  const { data } = await apiClient.post<Branding>("/branding/logo", form);
  return data;
}

export async function removeBrandingLogo(): Promise<Branding> {
  const { data } = await apiClient.delete<Branding>("/branding/logo");
  return data;
}
