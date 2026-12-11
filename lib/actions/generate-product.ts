"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import {
  getActiveStudioConfig,
  getEffectiveProviderKeys,
  type ImageProvider,
} from "@/lib/admin";
import { isConfiguredKey, maybeUploadDataUrlToBlob } from "@/lib/ai-generator";
import { generateProductPhoto } from "@/lib/fal";
import { generateProductPhotoGemini } from "@/lib/gemini";
import { getDb, generations, users } from "@/lib/db";
import { generateId } from "@/lib/utils";

export interface ProductGenerationConfig {
  productImageUrl?: string;
  background: string;
  backgroundId?: string;
  angle: string;
  aspectRatio: string;
  customPrompt?: string;
  productImageBase64?: string;
  productImageMime?: string;
  projectId?: string;
}

export interface GenerationResult {
  success: boolean;
  imageUrl?: string;
  error?: string;
  code?: "SERVICE_UNAVAILABLE" | "INVALID_INPUT" | "GENERATION_FAILED";
  id?: string;
  creditsUsed?: number;
}

const CREDITS_BY_PROVIDER: Record<ImageProvider, number> = {
  "gemini-2.5": 1,
  "gemini-3.1": 2,
  "fal-flux": 2,
};

async function persistGeneration(opts: {
  userId: string | null;
  projectId?: string;
  outputUrl: string;
  prompt: string;
  creditsUsed: number;
  config: Record<string, unknown>;
}) {
  if (!opts.userId) return;
  try {
    const db = getDb();
    if (!db) return;

    let [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, opts.userId));
    if (!dbUser) {
      const clerkUser = await currentUser();
      const email = clerkUser?.emailAddresses?.[0]?.emailAddress || "member@zonex.app";
      [dbUser] = await db
        .insert(users)
        .values({ clerkId: opts.userId, email })
        .returning();
    }

    await db.insert(generations).values({
      userId: dbUser.id,
      projectId: opts.projectId || null,
      type: "product",
      outputUrl: opts.outputUrl.startsWith("http") ? opts.outputUrl : null,
      prompt: opts.prompt,
      configJson: opts.config,
      creditsUsed: opts.creditsUsed,
      status: "done",
    });

    const nextCredits = Math.max(0, (dbUser.credits ?? 0) - opts.creditsUsed);
    await db
      .update(users)
      .set({ credits: nextCredits })
      .where(eq(users.id, dbUser.id));
  } catch (err) {
    console.warn("Could not persist generation record:", err);
  }
}

export async function generateProductAction(
  config: ProductGenerationConfig
): Promise<GenerationResult> {
  try {
    if (!config.productImageBase64 && !config.productImageUrl) {
      return {
        success: false,
        code: "INVALID_INPUT",
        error: "Please upload a product photo first.",
      };
    }

    let userId: string | null = null;
    try {
      const authObj = await auth();
      userId = authObj.userId;
    } catch {
      // Allow local testing without Clerk hard failure
    }

    const [studioConfig, keys] = await Promise.all([
      getActiveStudioConfig(),
      getEffectiveProviderKeys(),
    ]);

    const hasGemini = isConfiguredKey(keys.geminiApiKey);
    const hasFal = isConfiguredKey(keys.falKey);

    if (!hasGemini && !hasFal) {
      return {
        success: false,
        code: "SERVICE_UNAVAILABLE",
        error:
          "Studio rendering is not active yet. An administrator needs to configure an active rendering provider in the Admin Console.",
      };
    }

    let targetProvider: ImageProvider = studioConfig.productProvider;
    if ((targetProvider === "gemini-2.5" || targetProvider === "gemini-3.1") && !hasGemini && hasFal) {
      targetProvider = "fal-flux";
    } else if (targetProvider === "fal-flux" && !hasFal && hasGemini) {
      targetProvider = "gemini-2.5";
    }

    const creditsUsed = CREDITS_BY_PROVIDER[targetProvider] || 1;

    if (targetProvider === "gemini-2.5" || targetProvider === "gemini-3.1") {
      const result = await generateProductPhotoGemini({
        background: config.background,
        backgroundId: config.backgroundId,
        angle: config.angle,
        aspectRatio: config.aspectRatio,
        customPrompt: config.customPrompt,
        productImageBase64: config.productImageBase64,
        productImageMime: config.productImageMime,
        productImageUrl: config.productImageUrl,
        model:
          targetProvider === "gemini-3.1"
            ? "gemini-3.1-flash-image"
            : "gemini-2.5-flash-image",
        apiKey: keys.geminiApiKey,
      });

      const finalImageUrl = await maybeUploadDataUrlToBlob(result.imageUrl, "product");
      const id = generateId();
      await persistGeneration({
        userId,
        projectId: config.projectId,
        outputUrl: finalImageUrl,
        prompt: config.customPrompt || config.background,
        creditsUsed,
        config: {
          provider: targetProvider,
          modelUsed: result.model,
          backgroundId: config.backgroundId,
          angle: config.angle,
          aspectRatio: config.aspectRatio,
        },
      });

      return {
        success: true,
        imageUrl: finalImageUrl,
        id,
        creditsUsed,
      };
    }

    if (targetProvider === "fal-flux") {
      const result = await generateProductPhoto({
        productImageUrl: config.productImageUrl,
        productImageBase64: config.productImageBase64,
        productImageMime: config.productImageMime,
        background: config.background,
        backgroundId: config.backgroundId,
        angle: config.angle,
        aspectRatio: config.aspectRatio,
        customPrompt: config.customPrompt,
        apiKey: keys.falKey,
      });

      const id = generateId();
      await persistGeneration({
        userId,
        projectId: config.projectId,
        outputUrl: result.imageUrl,
        prompt: config.customPrompt || config.background,
        creditsUsed,
        config: {
          provider: targetProvider,
          modelUsed: "fal-ai/flux-pro/kontext",
          backgroundId: config.backgroundId,
          angle: config.angle,
          aspectRatio: config.aspectRatio,
        },
      });

      return {
        success: true,
        imageUrl: result.imageUrl,
        id,
        creditsUsed,
      };
    }

    return {
      success: false,
      code: "SERVICE_UNAVAILABLE",
      error: "No active studio renderer is configured.",
    };
  } catch (err) {
    console.error("generateProductAction error:", err);
    return {
      success: false,
      code: "GENERATION_FAILED",
      error: err instanceof Error ? err.message : "Rendering failed. Please try again.",
    };
  }
}
