"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import {
  getActiveStudioConfig,
  getEffectiveProviderKeys,
  type ImageProvider,
} from "@/lib/admin";
import { isConfiguredKey, maybeUploadDataUrlToBlob } from "@/lib/ai-generator";
import { generateModelPhoto } from "@/lib/fal";
import { generateModelPhotoGemini } from "@/lib/gemini";
import { getDb, generations, users } from "@/lib/db";
import { generateId } from "@/lib/utils";

export interface ModelGenerationConfig {
  productImageUrl?: string;
  gender: string;
  ageRange: string;
  ethnicity: string;
  bodyType: string;
  hairStyle: string;
  pose: string;
  expression: string;
  scene: string;
  productType: string;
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
  "gemini-2.5": 2,
  "gemini-3.1": 3,
  "fal-flux": 3,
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
      type: "model",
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
    console.warn("Could not persist model generation record:", err);
  }
}

export async function generateModelAction(
  config: ModelGenerationConfig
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

    let targetProvider: ImageProvider = studioConfig.modelProvider;
    if ((targetProvider === "gemini-2.5" || targetProvider === "gemini-3.1") && !hasGemini && hasFal) {
      targetProvider = "fal-flux";
    } else if (targetProvider === "fal-flux" && !hasFal && hasGemini) {
      targetProvider = "gemini-2.5";
    }

    const creditsUsed = CREDITS_BY_PROVIDER[targetProvider] || 2;

    if (targetProvider === "gemini-2.5" || targetProvider === "gemini-3.1") {
      const result = await generateModelPhotoGemini({
        gender: config.gender,
        ageRange: config.ageRange,
        ethnicity: config.ethnicity,
        bodyType: config.bodyType,
        hairStyle: config.hairStyle,
        pose: config.pose,
        expression: config.expression,
        scene: config.scene,
        productType: config.productType,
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

      const finalImageUrl = await maybeUploadDataUrlToBlob(result.imageUrl, "model");
      const id = generateId();
      await persistGeneration({
        userId,
        projectId: config.projectId,
        outputUrl: finalImageUrl,
        prompt: `${config.gender} · ${config.ethnicity} · ${config.scene}`,
        creditsUsed,
        config: {
          provider: targetProvider,
          modelUsed: result.model,
          gender: config.gender,
          ethnicity: config.ethnicity,
          scene: config.scene,
          productType: config.productType,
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
      const result = await generateModelPhoto({
        productImageUrl: config.productImageUrl,
        productImageBase64: config.productImageBase64,
        productImageMime: config.productImageMime,
        gender: config.gender,
        ageRange: config.ageRange,
        ethnicity: config.ethnicity,
        bodyType: config.bodyType,
        hairStyle: config.hairStyle,
        pose: config.pose,
        expression: config.expression,
        scene: config.scene,
        productType: config.productType,
        aspectRatio: config.aspectRatio,
        customPrompt: config.customPrompt,
        apiKey: keys.falKey,
      });

      const id = generateId();
      await persistGeneration({
        userId,
        projectId: config.projectId,
        outputUrl: result.imageUrl,
        prompt: `${config.gender} · ${config.ethnicity} · ${config.scene}`,
        creditsUsed,
        config: {
          provider: targetProvider,
          modelUsed: "fal-ai/flux-pro/kontext",
          gender: config.gender,
          ethnicity: config.ethnicity,
          scene: config.scene,
          productType: config.productType,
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
    console.error("generateModelAction error:", err);
    return {
      success: false,
      code: "GENERATION_FAILED",
      error: err instanceof Error ? err.message : "Rendering failed. Please try again.",
    };
  }
}
