"use server";

import { auth } from "@clerk/nextjs/server";
import {
  getServerFalKey,
  getServerGeminiKey,
  isConfiguredKey,
  maybeUploadDataUrlToBlob,
} from "@/lib/ai-generator";
import { generateModelPhoto } from "@/lib/fal";
import { generateModelPhotoGemini } from "@/lib/gemini";
import { getDb, generations, users } from "@/lib/db";
import { eq } from "drizzle-orm";
import { generateId } from "@/lib/utils";

export type ImageProvider = "gemini-2.5" | "gemini-3.1" | "fal-flux";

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
  provider: ImageProvider;
  productImageBase64?: string;
  productImageMime?: string;
  projectId?: string;
  geminiApiKey?: string;
  falApiKey?: string;
}

export interface GenerationResult {
  success: boolean;
  imageUrl?: string;
  error?: string;
  code?: "MISSING_API_KEY" | "INVALID_INPUT" | "GENERATION_FAILED";
  id?: string;
  creditsUsed?: number;
  provider?: ImageProvider;
  modelUsed?: string;
  switchedProvider?: boolean;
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
      [dbUser] = await db
        .insert(users)
        .values({ clerkId: opts.userId, email: "user@zonex.ai" })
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

    const effectiveGeminiKey = config.geminiApiKey?.trim() || getServerGeminiKey();
    const effectiveFalKey = config.falApiKey?.trim() || getServerFalKey();
    const hasGemini = isConfiguredKey(effectiveGeminiKey);
    const hasFal = isConfiguredKey(effectiveFalKey);

    if (!hasGemini && !hasFal) {
      return {
        success: false,
        code: "MISSING_API_KEY",
        error:
          "No AI image generation API key is configured. Add GEMINI_API_KEY or FAL_KEY in .env.local (or Settings → API Keys) to generate real AI model photoshoots.",
      };
    }

    let targetProvider: ImageProvider = config.provider;
    let switchedProvider = false;

    if ((targetProvider === "gemini-2.5" || targetProvider === "gemini-3.1") && !hasGemini && hasFal) {
      targetProvider = "fal-flux";
      switchedProvider = true;
    } else if (targetProvider === "fal-flux" && !hasFal && hasGemini) {
      targetProvider = "gemini-2.5";
      switchedProvider = true;
    }

    const creditsUsed = CREDITS_BY_PROVIDER[targetProvider] || 2;

    // ── Google Gemini 2.5 / 3.1 (Multimodal Image Editing) ──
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
        apiKey: effectiveGeminiKey,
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
        provider: targetProvider,
        modelUsed: result.model,
        switchedProvider,
      };
    }

    // ── fal.ai FLUX Kontext Pro (Image-to-Image) ──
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
        apiKey: effectiveFalKey,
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
        provider: targetProvider,
        modelUsed: "fal-ai/flux-pro/kontext",
        switchedProvider,
      };
    }

    return { success: false, code: "INVALID_INPUT", error: "Unknown provider selected." };
  } catch (err) {
    console.error("generateModelAction error:", err);
    return {
      success: false,
      code: "GENERATION_FAILED",
      error: err instanceof Error ? err.message : "Generation failed. Please try again.",
    };
  }
}
