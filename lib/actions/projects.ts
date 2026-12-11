"use server";

import { auth, currentUser } from "@clerk/nextjs/server";
import { getDb, projects, users } from "@/lib/db";
import { eq, desc } from "drizzle-orm";
import { generateId } from "@/lib/utils";

export interface ProjectItem {
  id: string;
  name: string;
  productType: string;
  createdAt: Date;
  count: number;
}

async function resolveDbUser(userId: string) {
  const db = getDb();
  if (!db) return null;

  let [dbUser] = await db.select().from(users).where(eq(users.clerkId, userId));
  if (!dbUser) {
    const clerkUser = await currentUser();
    const email = clerkUser?.emailAddresses?.[0]?.emailAddress || "member@zonex.app";
    [dbUser] = await db
      .insert(users)
      .values({ clerkId: userId, email })
      .returning();
  }
  return { db, dbUser };
}

export async function getProjectsAction(): Promise<{
  success: boolean;
  data?: ProjectItem[];
  error?: string;
}> {
  try {
    const { userId } = await auth();
    if (!userId) return { success: false, error: "Not authenticated" };

    const resolved = await resolveDbUser(userId);
    if (!resolved) {
      return { success: true, data: [] };
    }

    const { db, dbUser } = resolved;
    const userProjects = await db
      .select()
      .from(projects)
      .where(eq(projects.userId, dbUser.id))
      .orderBy(desc(projects.createdAt));

    return {
      success: true,
      data: userProjects.map((p) => ({
        id: p.id,
        name: p.name,
        productType: p.productType || "general",
        createdAt: p.createdAt,
        count: 0,
      })),
    };
  } catch (err) {
    console.error("getProjectsAction error:", err);
    return {
      success: false,
      data: [],
      error: "Could not load projects.",
    };
  }
}

export async function createProjectAction(
  name: string,
  productType: string = "general"
) {
  try {
    const { userId } = await auth();
    if (!userId) return { success: false, error: "Not authenticated" };

    const resolved = await resolveDbUser(userId);
    if (!resolved) {
      return {
        success: true,
        project: {
          id: generateId(),
          name,
          productType,
          createdAt: new Date(),
        },
      };
    }

    const { db, dbUser } = resolved;
    const [newProj] = await db
      .insert(projects)
      .values({
        userId: dbUser.id,
        name,
        productType,
      })
      .returning();

    return { success: true, project: newProj };
  } catch (err) {
    console.error("createProjectAction error:", err);
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to create project",
    };
  }
}

export async function deleteProjectAction(id: string) {
  try {
    const { userId } = await auth();
    if (!userId) return { success: false, error: "Not authenticated" };

    const db = getDb();
    if (!db) {
      return { success: true };
    }

    await db.delete(projects).where(eq(projects.id, id));
    return { success: true };
  } catch (err) {
    return {
      success: false,
      error: err instanceof Error ? err.message : "Failed to delete project",
    };
  }
}
