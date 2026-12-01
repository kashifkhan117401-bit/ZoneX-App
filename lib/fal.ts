/**
 * fal.ai Client Wrapper
 *
 * Uses `fal-ai/flux-pro/kontext` (image-to-image editing) so both Product Photography
 * and AI Model Studio preserve the user's actual uploaded product rather than
 * generating unrelated text-only stock images.
 */

import { getServerFalKey, isConfiguredKey, parseDataUrl } from "@/lib/ai-generator";

export interface RemoveBgResult {
  imageUrl: string;
}

export interface GenerateProductResult {
  imageUrl: string;
  seed?: number;
}

export interface GenerateModelResult {
  imageUrl: string;
  seed?: number;
}

export interface UpscaleResult {
  imageUrl: string;
}

export interface ProductGenerationInput {
  productImageUrl?: string;
  productImageBase64?: string;
  productImageMime?: string;
  background: string;
  backgroundId?: string;
  angle: string;
  aspectRatio: string;
  customPrompt?: string;
  apiKey?: string;
}

export interface ModelGenerationInput {
  productImageUrl?: string;
  productImageBase64?: string;
  productImageMime?: string;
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
  apiKey?: string;
}

type FalAspectRatio =
  | "21:9"
  | "16:9"
  | "4:3"
  | "3:2"
  | "1:1"
  | "2:3"
  | "3:4"
  | "9:16"
  | "9:21";

function normalizeFalAspectRatio(ratio?: string): FalAspectRatio {
  switch (ratio) {
    case "1:1":
      return "1:1";
    case "4:5":
    case "3:4":
      return "3:4";
    case "4:3":
      return "4:3";
    case "9:16":
      return "9:16";
    case "16:9":
      return "16:9";
    case "2:3":
      return "2:3";
    case "3:2":
      return "3:2";
    case "21:9":
      return "21:9";
    default:
      return "1:1";
  }
}

function getFalKey(override?: string): string {
  const key = override?.trim() || getServerFalKey();
  if (!isConfiguredKey(key)) {
    throw new Error(
      "FAL_KEY is not configured. Add a valid fal.ai API key to .env.local (FAL_KEY=...) or enter it in Settings → API Keys."
    );
  }
  return key;
}

function formatFalError(err: unknown): Error {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();
  if (lower.includes("401") || lower.includes("unauthorized") || lower.includes("invalid credentials")) {
    return new Error("Your FAL_KEY is invalid or unauthorized. Verify your key at fal.ai/dashboard/keys.");
  }
  if (lower.includes("402") || lower.includes("403") || lower.includes("balance") || lower.includes("exhausted")) {
    return new Error("Your fal.ai account has insufficient balance or quota. Top up credits at fal.ai/dashboard/billing.");
  }
  return new Error(`fal.ai generation failed: ${raw.slice(0, 240)}`);
}

async function getConfiguredFal(apiKeyOverride?: string) {
  const credentials = getFalKey(apiKeyOverride);
  const { fal } = await import("@fal-ai/client");
  fal.config({ credentials });
  return fal;
}

/**
 * Ensures any base64/data-URL image is uploaded to fal storage so fal endpoints
 * always receive a fast, valid HTTPS URL.
 */
async function ensureHostedFalUrl(
  fal: Awaited<ReturnType<typeof getConfiguredFal>>,
  opts: {
    imageUrl?: string;
    base64?: string;
    mimeType?: string;
  }
): Promise<string | null> {
  if (opts.base64 && opts.mimeType) {
    const buffer = Buffer.from(opts.base64, "base64");
    const blob = new Blob([buffer], { type: opts.mimeType });
    return await fal.storage.upload(blob);
  }

  if (opts.imageUrl) {
    const parsed = parseDataUrl(opts.imageUrl);
    if (parsed) {
      const buffer = Buffer.from(parsed.base64, "base64");
      const blob = new Blob([buffer], { type: parsed.mimeType });
      return await fal.storage.upload(blob);
    }
    if (opts.imageUrl.startsWith("http://") || opts.imageUrl.startsWith("https://")) {
      return opts.imageUrl;
    }
  }

  return null;
}

// ──────────────────────────────────────────────────────────
// Background Removal (rembg)
// ──────────────────────────────────────────────────────────

export async function removeBackground(
  imageUrl: string,
  apiKey?: string
): Promise<RemoveBgResult> {
  const fal = await getConfiguredFal(apiKey);
  const hostedUrl = await ensureHostedFalUrl(fal, { imageUrl });
  if (!hostedUrl) {
    throw new Error("A valid image is required for background removal.");
  }

  const result = await (
    fal.subscribe as (
      id: string,
      opts: { input: Record<string, unknown> }
    ) => Promise<{ data: unknown }>
  )("fal-ai/imageutils/rembg", {
    input: { image_url: hostedUrl },
  });

  const url = (result.data as { image?: { url?: string } })?.image?.url;
  if (!url) {
    throw new Error("fal.ai background removal did not return an image URL.");
  }
  return { imageUrl: url };
}

// ──────────────────────────────────────────────────────────
// Product Photo Generation (FLUX Kontext Pro — Image-to-Image)
// ──────────────────────────────────────────────────────────

export async function generateProductPhoto(
  input: ProductGenerationInput
): Promise<GenerateProductResult> {
  const fal = await getConfiguredFal(input.apiKey);
  const prompt = buildProductPrompt(input);

  try {
    const hostedImageUrl = await ensureHostedFalUrl(fal, {
      imageUrl: input.productImageUrl,
      base64: input.productImageBase64,
      mimeType: input.productImageMime,
    });

    if (hostedImageUrl) {
      const result = await (
        fal.subscribe as (
          id: string,
          opts: { input: Record<string, unknown> }
        ) => Promise<{ data: unknown }>
      )("fal-ai/flux-pro/kontext", {
        input: {
          prompt,
          image_url: hostedImageUrl,
          aspect_ratio: normalizeFalAspectRatio(input.aspectRatio),
          num_images: 1,
          safety_tolerance: "2",
        },
      });

      const data = result.data as { images?: { url?: string }[]; seed?: number };
      if (data.images?.[0]?.url) {
        return { imageUrl: data.images[0].url, seed: data.seed };
      }
      throw new Error("fal.ai FLUX Kontext did not return an image.");
    }

    // Fallback to text-to-image only when no reference product photo exists
    const [width, height] = aspectRatioDimensions(input.aspectRatio);
    const result = await fal.subscribe("fal-ai/flux-pro/v1.1", {
      input: {
        prompt,
        image_size: { width, height },
        num_images: 1,
        safety_tolerance: "2",
      },
    });

    const data = result.data as { images?: { url?: string }[]; seed?: number };
    if (data.images?.[0]?.url) {
      return { imageUrl: data.images[0].url, seed: data.seed };
    }
    throw new Error("fal.ai FLUX 1.1 Pro did not return an image.");
  } catch (err) {
    throw formatFalError(err);
  }
}

// ──────────────────────────────────────────────────────────
// AI Model Photo Generation (FLUX Kontext Pro — Image-to-Image)
// ──────────────────────────────────────────────────────────

export async function generateModelPhoto(
  input: ModelGenerationInput
): Promise<GenerateModelResult> {
  const fal = await getConfiguredFal(input.apiKey);
  const prompt = buildModelPrompt(input);

  try {
    const hostedImageUrl = await ensureHostedFalUrl(fal, {
      imageUrl: input.productImageUrl,
      base64: input.productImageBase64,
      mimeType: input.productImageMime,
    });

    if (!hostedImageUrl) {
      throw new Error("Please upload a product image before generating an AI model photoshoot.");
    }

    const result = await (
      fal.subscribe as (
        id: string,
        opts: { input: Record<string, unknown> }
      ) => Promise<{ data: unknown }>
    )("fal-ai/flux-pro/kontext", {
      input: {
        prompt,
        image_url: hostedImageUrl,
        aspect_ratio: normalizeFalAspectRatio(input.aspectRatio),
        num_images: 1,
        safety_tolerance: "2",
      },
    });

    const data = result.data as { images?: { url?: string }[]; seed?: number };
    if (data.images?.[0]?.url) {
      return { imageUrl: data.images[0].url, seed: data.seed };
    }
    throw new Error("fal.ai FLUX Kontext did not return a model photo.");
  } catch (err) {
    throw formatFalError(err);
  }
}

// ──────────────────────────────────────────────────────────
// Upscaling (ESRGAN 4×)
// ──────────────────────────────────────────────────────────

export async function upscaleImage(
  imageUrl: string,
  apiKey?: string
): Promise<UpscaleResult> {
  const fal = await getConfiguredFal(apiKey);

  try {
    const hostedUrl = await ensureHostedFalUrl(fal, { imageUrl });
    if (!hostedUrl) {
      throw new Error("No valid image provided for upscaling.");
    }

    const result = await (
      fal.subscribe as (
        id: string,
        opts: { input: Record<string, unknown> }
      ) => Promise<{ data: unknown }>
    )("fal-ai/esrgan", {
      input: { image_url: hostedUrl, scale: 4 },
    });

    const url = (result.data as { image?: { url?: string } })?.image?.url;
    if (!url) {
      throw new Error("fal.ai ESRGAN upscaler did not return an image.");
    }
    return { imageUrl: url };
  } catch (err) {
    throw formatFalError(err);
  }
}

// ──────────────────────────────────────────────────────────
// Prompt Builders
// ──────────────────────────────────────────────────────────

function buildProductPrompt(input: ProductGenerationInput): string {
  const parts = [
    "Keep the exact product from the input image completely unchanged in shape, colors, branding, labels, and details",
    `replace the background and place this exact product naturally in: ${input.background}`,
    input.angle && input.angle !== "auto"
      ? `${input.angle} commercial camera angle`
      : "commercial eye-level studio angle",
    "professional 3-point studio lighting, physically accurate soft contact shadows and subtle reflections",
    "ultra-sharp commercial e-commerce catalog photograph, photorealistic textures",
    input.customPrompt ? `Additional style details: ${input.customPrompt}` : "",
    "no text overlays, no watermarks",
  ].filter(Boolean);
  return parts.join(", ");
}

function buildModelPrompt(input: ModelGenerationInput): string {
  const interaction =
    input.productType === "clothing"
      ? "wearing the exact apparel garment from the input image"
      : input.productType === "accessory"
      ? "wearing and prominently showcasing the exact fashion accessory from the input image"
      : input.productType === "cosmetic"
      ? "holding and showcasing the exact cosmetic skincare product from the input image with radiant skin"
      : input.productType === "gadget"
      ? "holding and using the exact gadget from the input image"
      : "holding and showcasing the exact commercial product from the input image";

  const parts = [
    `Commercial editorial fashion lookbook photograph featuring a ${input.gender} model`,
    `approximately ${input.ageRange} years old`,
    `${input.ethnicity} ethnicity`,
    `${input.bodyType} physique`,
    `${input.hairStyle} hairstyle`,
    `${input.pose} pose`,
    `${input.expression} facial expression`,
    interaction,
    "preserve the exact product colors, shape, and branding from the input image",
    `Scene environment: ${input.scene}`,
    "professional fashion softbox lighting, shallow depth of field, natural skin texture, photorealistic 8K photography",
    input.customPrompt ? `Custom style: ${input.customPrompt}` : "",
    "no CGI look, no watermarks",
  ].filter(Boolean);
  return parts.join(", ");
}

function aspectRatioDimensions(ratio: string): [number, number] {
  const map: Record<string, [number, number]> = {
    "1:1": [1024, 1024],
    "4:5": [896, 1120],
    "9:16": [720, 1280],
    "16:9": [1280, 720],
    "3:4": [768, 1024],
  };
  return map[ratio] ?? [1024, 1024];
}
