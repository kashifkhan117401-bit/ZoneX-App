import { auth, currentUser } from "@clerk/nextjs/server";
import { eq } from "drizzle-orm";
import { getDb, systemSettings, users } from "@/lib/db";
import {
  getServerFalKey,
  getServerGeminiKey,
  isConfiguredKey,
} from "@/lib/ai-generator";

export type ImageProvider = "gemini-2.5" | "gemini-3.1" | "fal-flux";

export interface StudioModelConfig {
  productProvider: ImageProvider;
  modelProvider: ImageProvider;
}

export interface StudioRuntimeKeys {
  geminiApiKey?: string;
  falKey?: string;
}

const VALID_PROVIDERS = new Set<ImageProvider>([
  "gemini-2.5",
  "gemini-3.1",
  "fal-flux",
]);

function parseCsvEnv(value?: string): string[] {
  if (!value) return [];
  return value
    .split(",")
    .map((item) => item.trim().toLowerCase())
    .filter(Boolean);
}

const globalStore = globalThis as typeof globalThis & {
  __zonexStudioModelConfig?: StudioModelConfig;
  __zonexStudioRuntimeKeys?: StudioRuntimeKeys;
};

export async function getAdminContext(): Promise<{
  isAdmin: boolean;
  userId: string | null;
  email: string | null;
}> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return { isAdmin: false, userId: null, email: null };
    }

    const user = await currentUser();
    const emails = (user?.emailAddresses ?? [])
      .map((e) => e.emailAddress?.trim().toLowerCase())
      .filter((e): e is string => Boolean(e));
    const primaryEmail = emails[0] ?? null;

    if (user?.publicMetadata?.role === "admin") {
      return { isAdmin: true, userId, email: primaryEmail };
    }

    const adminIds = parseCsvEnv(process.env.ADMIN_USER_IDS);
    if (adminIds.includes(userId.toLowerCase())) {
      return { isAdmin: true, userId, email: primaryEmail };
    }

    const adminEmails = parseCsvEnv(process.env.ADMIN_EMAILS);
    if (emails.some((email) => adminEmails.includes(email))) {
      return { isAdmin: true, userId, email: primaryEmail };
    }

    const db = getDb();
    if (db) {
      const [dbUser] = await db
        .select({ role: users.role })
        .from(users)
        .where(eq(users.clerkId, userId));
      if (dbUser?.role === "admin") {
        return { isAdmin: true, userId, email: primaryEmail };
      }
    }

    return { isAdmin: false, userId, email: primaryEmail };
  } catch {
    return { isAdmin: false, userId: null, email: null };
  }
}

export async function requireAdmin(): Promise<{
  userId: string;
  email: string | null;
}> {
  const ctx = await getAdminContext();
  if (!ctx.isAdmin || !ctx.userId) {
    throw new Error("Forbidden: Admin access required.");
  }
  return { userId: ctx.userId, email: ctx.email };
}

function getDefaultProviderFromEnv(): ImageProvider {
  if (getServerGeminiKey()) return "gemini-2.5";
  if (getServerFalKey()) return "fal-flux";
  return "gemini-2.5";
}

export async function getActiveStudioConfig(): Promise<StudioModelConfig> {
  const fallback = getDefaultProviderFromEnv();
  const defaults: StudioModelConfig = {
    productProvider: fallback,
    modelProvider: fallback,
  };

  try {
    const db = getDb();
    if (db) {
      const [row] = await db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.key, "studio_model_config"));
      if (row?.valueJson && typeof row.valueJson === "object") {
        const val = row.valueJson as Partial<StudioModelConfig>;
        return {
          productProvider:
            val.productProvider && VALID_PROVIDERS.has(val.productProvider)
              ? val.productProvider
              : defaults.productProvider,
          modelProvider:
            val.modelProvider && VALID_PROVIDERS.has(val.modelProvider)
              ? val.modelProvider
              : defaults.modelProvider,
        };
      }
    }
  } catch (err) {
    console.warn("Could not load studio_model_config from DB:", err);
  }

  if (globalStore.__zonexStudioModelConfig) {
    return globalStore.__zonexStudioModelConfig;
  }

  return defaults;
}

export async function saveActiveStudioConfig(
  config: StudioModelConfig
): Promise<void> {
  globalStore.__zonexStudioModelConfig = config;
  const db = getDb();
  if (!db) return;

  await db
    .insert(systemSettings)
    .values({
      key: "studio_model_config",
      valueJson: config,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        valueJson: config,
        updatedAt: new Date(),
      },
    });
}

export async function getEffectiveProviderKeys(): Promise<{
  geminiApiKey?: string;
  falKey?: string;
  geminiSource: "env" | "admin" | "none";
  falSource: "env" | "admin" | "none";
}> {
  const envGemini = getServerGeminiKey();
  const envFal = getServerFalKey();

  let adminKeys: StudioRuntimeKeys = globalStore.__zonexStudioRuntimeKeys || {};

  try {
    const db = getDb();
    if (db) {
      const [row] = await db
        .select()
        .from(systemSettings)
        .where(eq(systemSettings.key, "studio_provider_keys"));
      if (row?.valueJson && typeof row.valueJson === "object") {
        adminKeys = row.valueJson as StudioRuntimeKeys;
      }
    }
  } catch (err) {
    console.warn("Could not load studio_provider_keys from DB:", err);
  }

  const adminGemini = isConfiguredKey(adminKeys.geminiApiKey)
    ? adminKeys.geminiApiKey.trim()
    : undefined;
  const adminFal = isConfiguredKey(adminKeys.falKey)
    ? adminKeys.falKey.trim()
    : undefined;

  return {
    geminiApiKey: adminGemini || envGemini,
    falKey: adminFal || envFal,
    geminiSource: adminGemini ? "admin" : envGemini ? "env" : "none",
    falSource: adminFal ? "admin" : envFal ? "env" : "none",
  };
}

export async function saveAdminProviderKeys(
  keys: StudioRuntimeKeys
): Promise<void> {
  const cleaned: StudioRuntimeKeys = {};
  if (isConfiguredKey(keys.geminiApiKey)) {
    cleaned.geminiApiKey = keys.geminiApiKey.trim();
  }
  if (isConfiguredKey(keys.falKey)) {
    cleaned.falKey = keys.falKey.trim();
  }

  globalStore.__zonexStudioRuntimeKeys = cleaned;

  const db = getDb();
  if (!db) return;

  await db
    .insert(systemSettings)
    .values({
      key: "studio_provider_keys",
      valueJson: cleaned,
      updatedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: systemSettings.key,
      set: {
        valueJson: cleaned,
        updatedAt: new Date(),
      },
    });
}
