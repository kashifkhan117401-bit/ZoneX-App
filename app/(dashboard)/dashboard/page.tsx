"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Camera,
  Users,
  TrendingUp,
  Clock,
  ArrowRight,
  Image as ImageIcon,
} from "lucide-react";
import { getLocalGenerations, type StoredGeneration } from "@/lib/image-client";
import { getWorkspaceSummaryAction, type WorkspaceSummary } from "@/lib/actions/workspace";

const EMPTY_GENERATIONS: StoredGeneration[] = [];
let cachedRawGenerations: string | null = null;
let cachedParsedGenerations: StoredGeneration[] = EMPTY_GENERATIONS;

function subscribeToStorage(callback: () => void) {
  window.addEventListener("storage", callback);
  return () => window.removeEventListener("storage", callback);
}

function getClientGenerationsSnapshot(): StoredGeneration[] {
  const raw = localStorage.getItem("zonex_recent_generations");
  if (raw === cachedRawGenerations) {
    return cachedParsedGenerations;
  }
  cachedRawGenerations = raw;
  cachedParsedGenerations = getLocalGenerations();
  return cachedParsedGenerations;
}

function getServerGenerationsSnapshot(): StoredGeneration[] {
  return EMPTY_GENERATIONS;
}

function formatRelativeTime(isoDate: string): string {
  const diffMs = Date.now() - new Date(isoDate).getTime();
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr${hours === 1 ? "" : "s"} ago`;
  const days = Math.floor(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}

export default function DashboardPage() {
  const localGenerations = useSyncExternalStore(
    subscribeToStorage,
    getClientGenerationsSnapshot,
    getServerGenerationsSnapshot
  );
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);

  useEffect(() => {
    getWorkspaceSummaryAction().then(setSummary);
  }, []);

  const recentGenerations =
    summary?.dbConnected && summary.recentGenerations.length > 0
      ? summary.recentGenerations
      : localGenerations;

  const totalGenerated =
    summary?.dbConnected ? summary.totalGenerated : localGenerations.length;
  const totalCreditsUsed =
    summary?.dbConnected
      ? summary.creditsUsed
      : localGenerations.reduce((sum, g) => sum + (g.creditsUsed || 0), 0);
  const lastGenerationTime =
    recentGenerations.length > 0
      ? formatRelativeTime(recentGenerations[0].createdAt)
      : "—";

  return (
    <div style={{ padding: "32px 36px", maxWidth: 1080, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 28 }}>
        <h1 style={{ fontSize: "1.6rem", fontWeight: 700, margin: "0 0 6px" }}>
          Studio Overview
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem", margin: 0 }}>
          Create catalog product photography and model lookbooks for your store.
        </p>
      </div>

      {/* Quick actions */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: 16, marginBottom: 28 }}>
        <Link href="/dashboard/product" style={{ textDecoration: "none" }}>
          <div className="card" style={{ padding: 22, cursor: "pointer" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  background: "var(--brand-soft)",
                  border: "1px solid var(--brand-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Camera size={20} color="var(--brand-400)" />
              </div>
              <ArrowRight size={17} color="var(--text-muted)" />
            </div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, margin: "0 0 6px", color: "var(--text-primary)" }}>
              Product Photography
            </h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Upload a product photo and composite it into studio, lifestyle, or custom scenes.
            </p>
          </div>
        </Link>

        <Link href="/dashboard/model" style={{ textDecoration: "none" }}>
          <div className="card" style={{ padding: 22, cursor: "pointer" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
              <div
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: 8,
                  background: "var(--brand-soft)",
                  border: "1px solid var(--brand-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Users size={20} color="var(--brand-400)" />
              </div>
              <ArrowRight size={17} color="var(--text-muted)" />
            </div>
            <h2 style={{ fontSize: "1.05rem", fontWeight: 700, margin: "0 0 6px", color: "var(--text-primary)" }}>
              Model Studio
            </h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Showcase apparel, accessories, or cosmetics with customizable studio models.
            </p>
          </div>
        </Link>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 32 }}>
        {[
          { icon: ImageIcon, label: "Total Renders", value: String(totalGenerated), sub: "images created" },
          {
            icon: TrendingUp,
            label: "Credits Used",
            value: String(totalCreditsUsed),
            sub: summary?.credits !== null && summary?.credits !== undefined
              ? `${summary.credits} credits remaining`
              : "session total",
          },
          {
            icon: Clock,
            label: "Last Activity",
            value: lastGenerationTime,
            sub: recentGenerations.length > 0 ? recentGenerations[0].label : "no renders yet",
          },
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
              <stat.icon size={15} color="var(--text-muted)" />
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 500 }}>{stat.label}</span>
            </div>
            <div style={{ fontSize: "1.55rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: 2, fontVariantNumeric: "tabular-nums" }}>
              {stat.value}
            </div>
            <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
              {stat.sub}
            </div>
          </div>
        ))}
      </div>

      {/* Recent Generations */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, margin: 0 }}>Recent Renders</h2>
          <Link href="/dashboard/projects" style={{ fontSize: "0.8rem", color: "var(--brand-400)", textDecoration: "none", fontWeight: 500 }}>
            View projects →
          </Link>
        </div>

        {recentGenerations.length === 0 ? (
          <div
            className="card"
            style={{
              padding: 40,
              textAlign: "center",
              borderStyle: "dashed",
            }}
          >
            <ImageIcon size={26} color="var(--text-muted)" style={{ margin: "0 auto 10px" }} />
            <div style={{ fontWeight: 600, fontSize: "0.95rem", marginBottom: 4 }}>
              No renders yet
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "0.82rem", margin: "0 0 18px" }}>
              Upload a product image in Product Studio or Model Studio to create your first shot.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <Link href="/dashboard/product" className="btn-primary" style={{ textDecoration: "none", fontSize: "0.82rem", padding: "8px 16px" }}>
                Open Product Studio
              </Link>
              <Link href="/dashboard/model" className="btn-secondary" style={{ textDecoration: "none", fontSize: "0.82rem", padding: "8px 16px" }}>
                Open Model Studio
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(190px, 1fr))", gap: 14 }}>
            {recentGenerations.map((gen) => (
              <div key={gen.id} className="card" style={{ overflow: "hidden" }}>
                <div style={{ position: "relative", aspectRatio: "1", background: "var(--bg-overlay)" }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={gen.imageUrl}
                    alt={gen.label}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div style={{ position: "absolute", top: 8, left: 8 }}>
                    <span
                      className="badge"
                      style={{
                        fontSize: "0.64rem",
                        background: "rgba(17, 24, 39, 0.78)",
                        color: "#ffffff",
                        border: "1px solid rgba(255, 255, 255, 0.16)",
                      }}
                    >
                      {gen.type === "product" ? "Product" : "Model"}
                    </span>
                  </div>
                </div>
                <div style={{ padding: "10px 12px" }}>
                  <div style={{ fontSize: "0.8rem", fontWeight: 500, color: "var(--text-primary)", marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {gen.label}
                  </div>
                  <div style={{ fontSize: "0.7rem", color: "var(--text-muted)" }}>
                    {formatRelativeTime(gen.createdAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
