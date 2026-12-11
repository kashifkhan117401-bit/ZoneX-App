"use client";

export interface PreparedImage {
  base64: string;
  mimeType: string;
  dataUrl: string;
}

export interface StoredGeneration {
  id: string;
  type: "product" | "model";
  label: string;
  imageUrl: string;
  creditsUsed: number;
  createdAt: string;
}

const GENERATIONS_STORAGE_KEY = "zonex_recent_generations";

/**
 * Converts a File into a clean, size-optimized base64 payload so uploads stay
 * well within Server Action / serverless limits while preserving visual fidelity.
 */
export async function prepareProductImage(
  file: File,
  maxDimension = 1536
): Promise<PreparedImage> {
  const originalDataUrl = await readFileAsDataUrl(file);

  try {
    const img = await loadHtmlImage(originalDataUrl);
    const needsResize = img.width > maxDimension || img.height > maxDimension;
    const isLargeFile = file.size > 1.5 * 1024 * 1024;

    if (!needsResize && !isLargeFile) {
      return splitDataUrl(originalDataUrl);
    }

    const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return splitDataUrl(originalDataUrl);
    }

    ctx.drawImage(img, 0, 0, width, height);

    const isPng = file.type === "image/png";
    let outputDataUrl = isPng
      ? canvas.toDataURL("image/png")
      : canvas.toDataURL("image/jpeg", 0.9);

    if (outputDataUrl.length > 3 * 1024 * 1024) {
      outputDataUrl = canvas.toDataURL("image/jpeg", 0.88);
    }

    return splitDataUrl(outputDataUrl);
  } catch {
    return splitDataUrl(originalDataUrl);
  }
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = () => reject(new Error("Failed to read uploaded image file."));
    reader.readAsDataURL(file);
  });
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Failed to decode image."));
    img.src = src;
  });
}

export function splitDataUrl(dataUrl: string): PreparedImage {
  const commaIdx = dataUrl.indexOf(",");
  if (commaIdx === -1) {
    throw new Error("Invalid image data URL.");
  }
  const header = dataUrl.slice(0, commaIdx);
  const base64 = dataUrl.slice(commaIdx + 1);
  const mimeType = header.split(":")[1]?.split(";")[0] || "image/jpeg";
  return { base64, mimeType, dataUrl };
}

/**
 * Downloads a generated image (Data URL or HTTPS URL) in the requested format.
 */
export async function downloadGeneratedImage(
  imageUrl: string,
  filenamePrefix: string,
  format: "jpg" | "png" = "png"
): Promise<void> {
  const targetMime = format === "png" ? "image/png" : "image/jpeg";
  const filename = `${filenamePrefix}-${Date.now()}.${format}`;

  try {
    const img = await loadHtmlImage(imageUrl);
    const canvas = document.createElement("canvas");
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      if (format === "jpg") {
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }
      ctx.drawImage(img, 0, 0);
      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, targetMime, 0.94)
      );
      if (blob) {
        const blobUrl = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = blobUrl;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blobUrl), 2000);
        return;
      }
    }
  } catch {
    // Fall back to direct anchor download if cross-origin canvas export is restricted
  }

  const a = document.createElement("a");
  a.href = imageUrl;
  a.download = filename;
  a.target = "_blank";
  a.rel = "noopener noreferrer";
  document.body.appendChild(a);
  a.click();
  a.remove();
}

export function getLocalGenerations(): StoredGeneration[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(GENERATIONS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredGeneration[]) : [];
  } catch {
    return [];
  }
}

/**
 * Stores a compact thumbnail copy of a real generation in localStorage so the
 * Dashboard reflects recent studio renders even when no database is attached.
 */
export async function recordLocalGeneration(
  gen: StoredGeneration
): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    let previewUrl = gen.imageUrl;
    if (previewUrl.startsWith("data:") && previewUrl.length > 250_000) {
      try {
        const img = await loadHtmlImage(previewUrl);
        const maxThumb = 480;
        const scale = Math.min(1, maxThumb / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          previewUrl = canvas.toDataURL("image/jpeg", 0.8);
        }
      } catch {
        // keep original URL if thumbnail generation fails
      }
    }

    const existing = getLocalGenerations();
    const updated = [{ ...gen, imageUrl: previewUrl }, ...existing].slice(0, 12);
    localStorage.setItem(GENERATIONS_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // ignore storage quota errors
  }
}
