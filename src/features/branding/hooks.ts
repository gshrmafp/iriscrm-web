import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as api from "@/features/branding/api";

export const brandingKeys = {
  current: ["branding"] as const,
  presets: ["branding", "presets"] as const,
};

/** Public company brand — safe to call before login. */
export function useBranding() {
  return useQuery({
    queryKey: brandingKeys.current,
    queryFn: api.getBranding,
    staleTime: 60_000,
    refetchOnWindowFocus: true,
  });
}

export function useBrandingPresets(enabled = true) {
  return useQuery({ queryKey: brandingKeys.presets, queryFn: api.getBrandingPresets, staleTime: Infinity, enabled });
}

function useBrandingMutation<TArg>(fn: (arg: TArg) => Promise<api.Branding>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: fn,
    // Write the fresh brand straight into the cache so the theme applies now.
    onSuccess: (branding) => queryClient.setQueryData(brandingKeys.current, branding),
  });
}

export const useUpdateBranding = () => useBrandingMutation(api.updateBranding);
export const useResetBranding = () => useBrandingMutation<void>(() => api.resetBranding());
export const useUploadBrandingLogo = () => useBrandingMutation(api.uploadBrandingLogo);
export const useRemoveBrandingLogo = () => useBrandingMutation<void>(() => api.removeBrandingLogo());
