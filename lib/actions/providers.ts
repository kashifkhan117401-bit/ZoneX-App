"use server";

import { getServerFalKey, getServerGeminiKey } from "@/lib/ai-generator";

export interface ProviderStatus {
  geminiConfigured: boolean;
  falConfigured: boolean;
  hasAnyProvider: boolean;
}

export async function getProviderStatusAction(): Promise<ProviderStatus> {
  const geminiConfigured = Boolean(getServerGeminiKey());
  const falConfigured = Boolean(getServerFalKey());
  return {
    geminiConfigured,
    falConfigured,
    hasAnyProvider: geminiConfigured || falConfigured,
  };
}
