"use server";

import { desc } from "drizzle-orm";
import {
  getActiveStudioConfig,
  getEffectiveProviderKeys,
  requireAdmin,
  saveActiveStudioConfig,
  saveAdminProviderKeys,
  type ImageProvider,
} from "@/lib/admin";
import { isConfiguredKey } from "@/lib/ai-generator";
import { getDb, generations } from "@/lib/db";

export interface AdminModelMetadata {
  id: ImageProvider;
  name: string;
  modelId: string;
  provider: string;
  tier: string;
  creditsPerRender: number;
  description: string;
  requires: "GEMINI_API_KEY" | "FAL_KEY";
}

export interface AdminGenerationLog {
  id: string;
  type: string;
  prompt: string | null;
  creditsUsed: number;
  status: string;
  modelUsed: string | null;
  createdAt: string;
}

export interface AdminDashboardData {
  productProvider: ImageProvider;
  modelProvider: ImageProvider;
  geminiReady: boolean;
  falReady: boolean;
  geminiSource: "env" | "admin" | "none";
  falSource: "env" | "admin" | "none";
  blobConfigured: boolean;
  databaseConfigured: boolean;
  stripeConfigured: boolean;
  recentLogs: AdminGenerationLog[];
}

export async function getAdminConfigAction(): Promise<{
  success: boolean;
  data?: AdminDashboardData;
  error?: string;
}> {
  try {
    await requireAdmin();

    const [activeConfig, keys] = await Promise.all([
      getActiveStudioConfig(),
      getEffectiveProviderKeys(),
    ]);

    let recentLogs: AdminGenerationLog[] = [];
    const db = getDb();
    if (db) {
      const rows = await db
        .select()
        .from(generations)
        .orderBy(desc(generations.createdAt))
        .limit(20);

      recentLogs = rows.map((row) => {
        const cfg = (row.configJson ?? {}) as { modelUsed?: string; provider?: string };
        return {
          id: row.id,
          type: row.type,
          prompt: row.prompt,
          creditsUsed: row.creditsUsed,
          status: row.status,
          modelUsed: cfg.modelUsed || cfg.provider || null,
          createdAt: row.createdAt.toISOString(),
        };
      });
    }

    return {
      success: true,
      data: {
        productProvider: activeConfig.productProvider,
        modelProvider: activeConfig.modelProvider,
        geminiReady: Boolean(keys.geminiApiKey),
        falReady: Boolean(keys.falKey),
        geminiSource: keys.geminiSource,
        falSource: keys.falSource,
        blobConfigured: isConfiguredKey(process.env.BLOB_READ_WRITE_TOKEN),
        databaseConfigured: Boolean(db),
        stripeConfigured: isConfiguredKey(process.env.STRIPE_SECRET_KEY),
        recentLogs,
      },
    };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to load admin configuration.",
    };
  }
}

export async function updateAdminModelConfigAction(input: {
  productProvider: ImageProvider;
  modelProvider: ImageProvider;
}): Promise<{ success: boolean; error?: string }> {
  try {
    await requireAdmin();
    await saveActiveStudioConfig({
      productProvider: input.productProvider,
      modelProvider: input.modelProvider,
    });
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to update model configuration.",
    };
  }
}

export async function updateAdminKeysAction(input: {
  geminiApiKey?: string;
  falKey?: string;
}): Promise<{ success: boolean; error?: string }> {
  try {
    await requireAdmin();
    await saveAdminProviderKeys({
      geminiApiKey: input.geminiApiKey,
      falKey: input.falKey,
    });
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to save provider keys.",
    };
  }
}

export async function clearAdminOverrideKeysAction(): Promise<{
  success: boolean;
  error?: string;
}> {
  try {
    await requireAdmin();
    await saveAdminProviderKeys({});
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to clear keys.",
    };
  }
}
