"use server";

import { auth } from "@clerk/nextjs/server";
import { upscaleImage } from "@/lib/fal";

export interface UpscaleResponse {
  success: boolean;
  imageUrl?: string;
  error?: string;
}

export async function upscaleAction(
  imageUrl: string,
  falApiKey?: string
): Promise<UpscaleResponse> {
  try {
    try {
      await auth();
    } catch {
      // Allow local testing without Clerk hard failure
    }

    if (!imageUrl) {
      return { success: false, error: "No image URL provided for upscaling." };
    }

    const result = await upscaleImage(imageUrl, falApiKey);
    return {
      success: true,
      imageUrl: result.imageUrl,
    };
  } catch (err) {
    console.error("Upscale error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Upscaling failed.",
    };
  }
}
