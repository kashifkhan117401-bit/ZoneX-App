"use server";

import { getEffectiveProviderKeys } from "@/lib/admin";

export interface StudioAvailability {
  ready: boolean;
  upscaleReady: boolean;
}

/**
 * Public-safe readiness check for the Studio UI.
 * Never exposes provider names, model identifiers, or API keys.
 */
export async function getStudioAvailabilityAction(): Promise<StudioAvailability> {
  const keys = await getEffectiveProviderKeys();
  return {
    ready: Boolean(keys.geminiApiKey || keys.falKey),
    upscaleReady: Boolean(keys.falKey),
  };
}
