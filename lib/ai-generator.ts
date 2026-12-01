/**
 * ZoneX Core AI Utilities & Key Validation
 *
 * Provides shared helpers for API key validation, data URL parsing,
 * aspect ratio dimension mapping, and optional Pollinations gateway support.
 */

export interface AIImageOptions {
  prompt: string;
  aspectRatio: string;
  seed?: number;
  apiKey?: string;
}

const PLACEHOLDER_PATTERNS = [
  "placeholder",
  "your_",
  "your-",
  "xxx",
  "changeme",
  "replace_me",
  "insert_",
  "example",
];

/**
 * Returns true only if the provided API key is a real, non-placeholder secret.
 */
export function isConfiguredKey(key?: string | null): key is string {
  if (!key) return false;
  const trimmed = key.trim();
  if (trimmed.length < 8) return false;
  const lower = trimmed.toLowerCase();
  return !PLACEHOLDER_PATTERNS.some((pattern) => lower.includes(pattern));
}

/**
 * Resolves the Gemini API key from common Vercel / Next.js environment variable names.
 */
export function getServerGeminiKey(): string | undefined {
  const candidates = [
    process.env.GEMINI_API_KEY,
    process.env.GOOGLE_API_KEY,
    process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    process.env.NEXT_PUBLIC_GEMINI_API_KEY,
  ];
  return candidates.find((k) => isConfiguredKey(k))?.trim();
}

/**
 * Resolves the fal.ai API key from common Vercel / Next.js environment variable names.
 */
export function getServerFalKey(): string | undefined {
  const candidates = [
    process.env.FAL_KEY,
    process.env.FAL_API_KEY,
    process.env.NEXT_PUBLIC_FAL_KEY,
  ];
  return candidates.find((k) => isConfiguredKey(k))?.trim();
}

/**
 * Uploads a generated base64 Data URL to Vercel Blob when BLOB_READ_WRITE_TOKEN
 * is configured, keeping Vercel serverless responses small and fast.
 */
export async function maybeUploadDataUrlToBlob(
  imageUrl: string,
  prefix: "product" | "model"
): Promise<string> {
  if (!imageUrl.startsWith("data:") || !isConfiguredKey(process.env.BLOB_READ_WRITE_TOKEN)) {
    return imageUrl;
  }

  const parsed = parseDataUrl(imageUrl);
  if (!parsed) return imageUrl;

  try {
    const { put } = await import("@vercel/blob");
    const ext = parsed.mimeType.includes("png")
      ? "png"
      : parsed.mimeType.includes("webp")
      ? "webp"
      : "jpg";
    const buffer = Buffer.from(parsed.base64, "base64");
    const blob = await put(
      `zonex/${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`,
      buffer,
      {
        access: "public",
        contentType: parsed.mimeType,
      }
    );
    return blob.url;
  } catch (err) {
    console.warn("Vercel Blob upload skipped (falling back to inline Data URL):", err);
    return imageUrl;
  }
}

export function getDimensionsForRatio(ratio: string): { width: number; height: number } {
  switch (ratio) {
    case "1:1":
      return { width: 1024, height: 1024 };
    case "4:5":
      return { width: 896, height: 1120 };
    case "9:16":
      return { width: 720, height: 1280 };
    case "16:9":
      return { width: 1280, height: 720 };
    case "3:4":
      return { width: 768, height: 1024 };
    case "4:3":
      return { width: 1024, height: 768 };
    default:
      return { width: 1024, height: 1024 };
  }
}

/**
 * Extracts raw base64 and mimeType from a `data:image/...;base64,...` URL.
 */
export function parseDataUrl(
  dataUrl?: string | null
): { base64: string; mimeType: string } | null {
  if (!dataUrl || !dataUrl.startsWith("data:")) return null;
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) return null;
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1).trim();
  const mimeMatch = header.match(/^data:([^;]+);base64$/i);
  if (!mimeMatch || !base64) return null;
  return {
    mimeType: mimeMatch[1],
    base64,
  };
}

/**
 * Optional Pollinations unified gateway (`gen.pollinations.ai`) text-to-image generator.
 * Strictly validates that an actual image payload is returned and never returns unverified URLs.
 */
export async function generateFluxImage(
  opts: AIImageOptions
): Promise<{ imageUrl: string; mimeType: string }> {
  const apiKey = opts.apiKey || process.env.POLLINATIONS_API_KEY;
  if (!isConfiguredKey(apiKey)) {
    throw new Error(
      "No image generation API key configured. Add GEMINI_API_KEY or FAL_KEY to .env.local (or in Settings)."
    );
  }

  const { width, height } = getDimensionsForRatio(opts.aspectRatio);
  const seed = opts.seed || Math.floor(Math.random() * 1000000);
  const encodedPrompt = encodeURIComponent(opts.prompt.trim());
  const url = `https://gen.pollinations.ai/image/${encodedPrompt}?width=${width}&height=${height}&model=flux&seed=${seed}&nologo=true`;

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 45000);

  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: "image/*",
        Authorization: `Bearer ${apiKey.trim()}`,
      },
    });

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Pollinations gateway returned HTTP ${response.status}${detail ? `: ${detail.slice(0, 140)}` : ""}`
      );
    }

    const contentType = response.headers.get("content-type") || "";
    if (!contentType.startsWith("image/")) {
      throw new Error(`Unexpected content-type from image gateway: ${contentType || "unknown"}`);
    }

    const arrayBuffer = await response.arrayBuffer();
    if (arrayBuffer.byteLength < 1024) {
      throw new Error("Image gateway returned an empty or invalid image.");
    }

    const mimeType = contentType.split(";")[0];
    const base64 = Buffer.from(arrayBuffer).toString("base64");
    return {
      imageUrl: `data:${mimeType};base64,${base64}`,
      mimeType,
    };
  } finally {
    clearTimeout(timeoutId);
  }
}
