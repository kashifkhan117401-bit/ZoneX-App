/**
 * Google Gemini Native Image Generation & Editing Engine
 *
 * Uses `@google/genai` multimodal image generation (`gemini-2.5-flash-image` and
 * `gemini-3.1-flash-image` / `gemini-3.1-flash-image-preview`) with the user's
 * uploaded product photo as reference so generated images preserve the real product.
 */

import { getServerGeminiKey, isConfiguredKey, parseDataUrl } from "@/lib/ai-generator";

export type GeminiModel =
  | "gemini-2.5-flash-image"
  | "gemini-3.1-flash-image";

export interface GeminiImageResult {
  imageUrl: string;
  mimeType: string;
  model: string;
}

export interface GeminiProductInput {
  background: string;
  backgroundId?: string;
  angle: string;
  aspectRatio: string;
  customPrompt?: string;
  productImageBase64?: string;
  productImageMime?: string;
  productImageUrl?: string;
  model?: GeminiModel;
  apiKey?: string;
}

export interface GeminiModelInput {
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
  productImageUrl?: string;
  model?: GeminiModel;
  apiKey?: string;
}

const VALID_GEMINI_ASPECT_RATIOS = new Set([
  "1:1",
  "3:4",
  "4:3",
  "4:5",
  "5:4",
  "9:16",
  "16:9",
  "2:3",
  "3:2",
  "21:9",
]);

function normalizeGeminiAspectRatio(ratio?: string): string {
  if (ratio && VALID_GEMINI_ASPECT_RATIOS.has(ratio)) {
    return ratio;
  }
  return "1:1";
}

function getCandidateModels(requested: GeminiModel): string[] {
  if (requested === "gemini-3.1-flash-image") {
    return [
      "gemini-3.1-flash-image-preview",
      "gemini-3.1-flash-image",
      "gemini-2.5-flash-image",
    ];
  }
  return ["gemini-2.5-flash-image", "gemini-2.5-flash-image-preview"];
}

function isModelNotFoundError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  return (
    lower.includes("404") ||
    lower.includes("not found") ||
    lower.includes("is not supported") ||
    lower.includes("does not exist") ||
    lower.includes("model not found")
  );
}

function formatGeminiError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (lower.includes("api_key_invalid") || lower.includes("api key not valid") || lower.includes("invalid api key")) {
    return new Error(
      "Your GEMINI_API_KEY is invalid. Verify your key at Google AI Studio (aistudio.google.com/apikey)."
    );
  }
  if (lower.includes("quota") || lower.includes("resource_exhausted") || lower.includes("429")) {
    return new Error(
      "Google Gemini API quota or rate limit exceeded. Wait a moment, check billing on your Google AI Studio project, or switch to fal.ai FLUX."
    );
  }
  if (lower.includes("permission_denied") || lower.includes("403")) {
    return new Error(
      "Google Gemini API access denied (403). Ensure the Generative Language API and image generation are enabled for your key."
    );
  }
  if (lower.includes("safety") || lower.includes("prohibited") || lower.includes("blocked")) {
    return new Error(
      "Generation was blocked by Gemini safety filters. Try a different prompt, pose, or product image."
    );
  }
  return new Error(`Google Gemini generation failed: ${raw.slice(0, 240)}`);
}

function resolveInlineImage(input: {
  productImageBase64?: string;
  productImageMime?: string;
  productImageUrl?: string;
}): { base64: string; mimeType: string } | null {
  if (input.productImageBase64 && input.productImageMime) {
    return {
      base64: input.productImageBase64,
      mimeType: input.productImageMime,
    };
  }
  return parseDataUrl(input.productImageUrl);
}

async function runGeminiImageGeneration(opts: {
  apiKey?: string;
  requestedModel: GeminiModel;
  prompt: string;
  aspectRatio: string;
  image: { base64: string; mimeType: string } | null;
}): Promise<GeminiImageResult> {
  const apiKey = opts.apiKey?.trim() || getServerGeminiKey();
  if (!isConfiguredKey(apiKey)) {
    throw new Error(
      "GEMINI_API_KEY is not configured. Add a valid Google AI Studio key to .env.local (GEMINI_API_KEY=...) or enter it in Settings → API Keys."
    );
  }

  const { GoogleGenAI } = await import("@google/genai");
  const ai = new GoogleGenAI({ apiKey });

  const parts: Array<{ text?: string; inlineData?: { mimeType: string; data: string } }> = [];
  if (opts.image) {
    parts.push({
      inlineData: {
        mimeType: opts.image.mimeType,
        data: opts.image.base64,
      },
    });
  }
  parts.push({ text: opts.prompt });

  const candidateModels = getCandidateModels(opts.requestedModel);
  const aspectRatio = normalizeGeminiAspectRatio(opts.aspectRatio);
  let lastError: unknown = null;

  for (const modelId of candidateModels) {
    try {
      const response = await ai.models.generateContent({
        model: modelId,
        contents: [
          {
            role: "user",
            parts: parts as unknown as import("@google/genai").Part[],
          },
        ],
        config: {
          responseModalities: ["IMAGE", "TEXT"],
          imageConfig: {
            aspectRatio,
          },
        },
      });

      const candidate = response.candidates?.[0];
      const responseParts = candidate?.content?.parts ?? [];
      const imagePart = responseParts.find(
        (p: { inlineData?: { mimeType?: string; data?: string } }) =>
          p.inlineData?.mimeType?.startsWith("image/") && p.inlineData?.data
      );

      if (imagePart?.inlineData?.data) {
        const mimeType = imagePart.inlineData.mimeType || "image/png";
        return {
          imageUrl: `data:${mimeType};base64,${imagePart.inlineData.data}`,
          mimeType,
          model: modelId,
        };
      }

      const textFeedback = responseParts
        .map((p: { text?: string }) => p.text)
        .filter(Boolean)
        .join(" ")
        .trim();
      const finishReason = candidate?.finishReason;
      const blockReason = response.promptFeedback?.blockReason;

      throw new Error(
        blockReason
          ? `Gemini blocked the request (${blockReason}). Try adjusting your prompt or image.`
          : textFeedback
          ? `Gemini did not return an image: ${textFeedback.slice(0, 200)}`
          : `Gemini returned no image (finishReason: ${finishReason ?? "unknown"}).`
      );
    } catch (err) {
      lastError = err;
      if (isModelNotFoundError(err)) {
        console.warn(`Gemini model "${modelId}" unavailable, trying next compatible model...`);
        continue;
      }
      throw formatGeminiError(err);
    }
  }

  throw formatGeminiError(lastError);
}

// ──────────────────────────────────────────────────────────
// Product Photo Generation
// ──────────────────────────────────────────────────────────

export async function generateProductPhotoGemini(
  input: GeminiProductInput
): Promise<GeminiImageResult> {
  const requestedModel = input.model || "gemini-2.5-flash-image";
  const image = resolveInlineImage(input);
  const prompt = buildProductPromptGemini(input, Boolean(image));

  return runGeminiImageGeneration({
    apiKey: input.apiKey,
    requestedModel,
    prompt,
    aspectRatio: input.aspectRatio || "1:1",
    image,
  });
}

// ──────────────────────────────────────────────────────────
// AI Model Photo Generation
// ──────────────────────────────────────────────────────────

export async function generateModelPhotoGemini(
  input: GeminiModelInput
): Promise<GeminiImageResult> {
  const requestedModel = input.model || "gemini-2.5-flash-image";
  const image = resolveInlineImage(input);
  const prompt = buildModelPromptGemini(input, Boolean(image));

  return runGeminiImageGeneration({
    apiKey: input.apiKey,
    requestedModel,
    prompt,
    aspectRatio: input.aspectRatio || "4:5",
    image,
  });
}

// ──────────────────────────────────────────────────────────
// Prompt Builders
// ──────────────────────────────────────────────────────────

function getSceneDescription(sceneId: string): string {
  const map: Record<string, string> = {
    "studio-white":
      "in a pristine high-end cyclorama white photo studio with soft diffused ambient lighting and gentle natural shadows",
    "studio-dark":
      "in a dramatic luxury studio with moody rim lighting, dark textured backdrop, and cinematic shadows",
    "urban-street":
      "walking along a modern chic city sidewalk, upscale storefronts and soft urban bokeh in the background, golden hour daylight",
    "modern-loft":
      "inside a bright sunlit minimalist architectural loft with floor-to-ceiling industrial windows and warm natural light",
    "coffee-shop":
      "in a cozy stylish European specialty cafe with warm ambient lighting, wooden tables, and soft blurred background",
    "nature-park":
      "in a lush green sunlit park with natural golden hour sunlight filtering through trees",
    "luxury-hotel":
      "in the lobby of a 5-star luxury boutique hotel with marble columns and warm ambient lighting",
    "gym-fitness":
      "in a state-of-the-art aesthetic fitness studio with clean architectural lighting",
  };
  return map[sceneId] || `in a ${sceneId} environment`;
}

function getAngleDescription(angle: string): string {
  const map: Record<string, string> = {
    front: "clean straight-on eye-level front commercial product angle",
    "eye-level": "straight-on eye-level commercial camera angle",
    "45-degree": "flattering 45-degree three-quarter commercial product angle",
    "high-angle": "45-degree elevated top-down perspective",
    "top-down": "direct overhead top-down flat lay composition",
    "flat-lay": "direct overhead top-down flat lay composition",
    "close-up": "close-up detail focus highlighting craftsmanship and material textures",
    macro: "ultra close-up macro focus highlighting fine textures and craftsmanship",
    "low-angle": "heroic low-angle perspective looking slightly upward",
  };
  return map[angle] || angle;
}

export function buildProductPromptGemini(
  input: GeminiProductInput,
  hasReferenceImage = true
): string {
  const angleText =
    input.angle && input.angle !== "auto"
      ? getAngleDescription(input.angle)
      : "optimal commercial studio camera angle";
  const bgText = input.background || "clean luxury minimalist studio backdrop";
  const custom = input.customPrompt
    ? `Additional styling requirements: ${input.customPrompt}.`
    : "";

  const subjectLine = hasReferenceImage
    ? "CRITICAL: Preserve the EXACT product shown in the reference image — keep its exact shape, colors, proportions, materials, label, logo, and typography completely faithful and unchanged. Remove the original background completely and place this exact product seamlessly into the new scene."
    : "Subject: Featured commercial e-commerce product, razor sharp focus, pristine surfaces.";

  return [
    "Generate a photorealistic, studio-grade commercial e-commerce advertising photograph.",
    subjectLine,
    `Setting & Background: Place the product naturally on/in ${bgText}.`,
    `Camera & Perspective: ${angleText}.`,
    "Lighting & Realism: Professional 3-point studio lighting matched to the environment, physically accurate soft contact shadows beneath the product, realistic subtle reflections, natural color grading.",
    custom,
    "Quality: Ultra-sharp commercial catalog photography, 8K clarity, no watermarks, no extra random text overlays, no distorted logos.",
  ]
    .filter(Boolean)
    .join(" ");
}

export function buildModelPromptGemini(
  input: GeminiModelInput,
  hasReferenceImage = true
): string {
  const interaction =
    input.productType === "clothing"
      ? "wearing the exact apparel garment from the reference image naturally fitted on their body"
      : input.productType === "accessory"
      ? "wearing and prominently showcasing the exact accessory/jewelry from the reference image"
      : input.productType === "cosmetic"
      ? "naturally holding and showcasing the exact cosmetic/skincare product from the reference image with radiant skin"
      : input.productType === "gadget"
      ? "naturally holding and interacting with the exact gadget/electronics product from the reference image"
      : "naturally holding, wearing, or presenting the exact product from the reference image";

  const sceneText = getSceneDescription(input.scene);
  const custom = input.customPrompt ? `Specific custom details: ${input.customPrompt}.` : "";

  const referenceInstruction = hasReferenceImage
    ? `CRITICAL: The model MUST feature the EXACT product from the reference image — preserve its exact colors, design, shape, branding, and material details faithfully. Model is ${interaction}.`
    : `Product Interaction: Model is ${interaction}.`;

  return [
    "Generate an award-winning high-fashion commercial e-commerce photoshoot, editorial catalog quality.",
    referenceInstruction,
    `Synthetic Human Model: ${input.gender}, ${input.ageRange} years old, ${input.ethnicity} ethnicity, ${input.bodyType} physique, with ${input.hairStyle} hair.`,
    `Expression & Pose: ${input.expression} expression, ${input.pose} posture, natural authentic body language.`,
    `Environment & Scene: Photographed ${sceneText}.`,
    "Photography & Lighting: Shot on full-frame camera, natural skin texture, shallow depth of field with creamy bokeh, professional fashion lighting matching the scene.",
    custom,
    "Quality: Ultra-photorealistic commercial campaign photo, no CGI look, authentic human anatomy and hands, no watermarks.",
  ]
    .filter(Boolean)
    .join(" ");
}
