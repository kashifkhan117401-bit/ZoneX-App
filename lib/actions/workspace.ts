"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { desc, eq } from "drizzle-orm";
import { getDb, generations, users } from "@/lib/db";

export interface WorkspaceGenerationItem {
  id: string;
  type: "product" | "model";
  label: string;
  imageUrl: string;
  creditsUsed: number;
  createdAt: string;
}

export interface WorkspaceSummary {
  dbConnected: boolean;
  credits: number | null;
  plan: string;
  totalGenerated: number;
  creditsUsed: number;
  recentGenerations: WorkspaceGenerationItem[];
}

export async function getWorkspaceSummaryAction(): Promise<WorkspaceSummary> {
  try {
    const { userId } = await auth();
    if (!userId) {
      return {
        dbConnected: false,
        credits: null,
        plan: "starter",
        totalGenerated: 0,
        creditsUsed: 0,
        recentGenerations: [],
      };
    }

    const db = getDb();
    if (!db) {
      return {
        dbConnected: false,
        credits: null,
        plan: "studio",
        totalGenerated: 0,
        creditsUsed: 0,
        recentGenerations: [],
      };
    }

    const user = await currentUser();
    const email = user?.emailAddresses?.[0]?.emailAddress || "member@zonex.app";

    let [dbUser] = await db
      .select()
      .from(users)
      .where(eq(users.clerkId, userId));

    if (!dbUser) {
      [dbUser] = await db
        .insert(users)
        .values({ clerkId: userId, email })
        .returning();
    }

    const userGenerations = await db
      .select()
      .from(generations)
      .where(eq(generations.userId, dbUser.id))
      .orderBy(desc(generations.createdAt))
      .limit(24);

    const creditsUsed = userGenerations.reduce(
      (sum, g) => sum + (g.creditsUsed || 0),
      0
    );

    const recentGenerations: WorkspaceGenerationItem[] = userGenerations
      .filter((g) => Boolean(g.outputUrl))
      .map((g) => ({
        id: g.id,
        type: g.type === "model" ? "model" : "product",
        label: g.prompt || (g.type === "model" ? "Model shoot" : "Product photo"),
        imageUrl: g.outputUrl as string,
        creditsUsed: g.creditsUsed,
        createdAt: g.createdAt.toISOString(),
      }));

    return {
      dbConnected: true,
      credits: dbUser.credits,
      plan: dbUser.plan,
      totalGenerated: userGenerations.length,
      creditsUsed,
      recentGenerations,
    };
  } catch (err) {
    console.warn("getWorkspaceSummaryAction error:", err);
    return {
      dbConnected: false,
      credits: null,
      plan: "studio",
      totalGenerated: 0,
      creditsUsed: 0,
      recentGenerations: [],
    };
  }
}
