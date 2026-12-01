"use client";

import { useSyncExternalStore } from "react";
import Link from "next/link";
import {
  Camera,
  Users,
  Zap,
  TrendingUp,
  Clock,
  ArrowRight,
  Image as ImageIcon,
  Sparkles,
} from "lucide-react";
import { getLocalGenerations, type StoredGeneration } from "@/lib/image-client";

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
  const recentGenerations = useSyncExternalStore(
    subscribeToStorage,
    getClientGenerationsSnapshot,
    getServerGenerationsSnapshot
  );

  const totalGenerated = recentGenerations.length;
  const totalCreditsUsed = recentGenerations.reduce((sum, g) => sum + (g.creditsUsed || 0), 0);
  const lastGenerationTime =
    recentGenerations.length > 0 ? formatRelativeTime(recentGenerations[0].createdAt) : "—";

  return (
    <div style={{ padding: "32px 40px", maxWidth: 1100, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <h1 style={{ fontSize: "1.75rem", fontWeight: 800, marginBottom: 6 }}>
          Welcome to <span className="gradient-text">ZoneX</span> ✦
        </h1>
        <p style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
          Generate professional product photos and AI model shoots in seconds.
        </p>
      </div>

      {/* Quick actions */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 32 }}>
        <Link href="/dashboard/product" style={{ textDecoration: "none" }}>
          <div
            className="card gradient-border"
            style={{
              padding: 24,
              background: "linear-gradient(135deg, rgba(26,95,248,0.10), rgba(26,95,248,0.04))",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: "linear-gradient(135deg, var(--brand-500), #3b82f6)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Camera size={22} color="white" />
              </div>
              <ArrowRight size={18} color="var(--text-muted)" />
            </div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 6 }}>Product Photography</h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Upload a product and swap backgrounds with studio, lifestyle, or custom scenes.
            </p>
            <div style={{ marginTop: 14 }}>
              <span className="badge badge-blue" style={{ fontSize: "0.65rem" }}><Zap size={10} /> 1–2 credits per image</span>
            </div>
          </div>
        </Link>

        <Link href="/dashboard/model" style={{ textDecoration: "none" }}>
          <div
            className="card gradient-border"
            style={{
              padding: 24,
              background: "linear-gradient(135deg, rgba(139,92,246,0.10), rgba(139,92,246,0.04))",
              cursor: "pointer",
              transition: "all 0.2s",
            }}
          >
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 16 }}>
              <div
                style={{
                  width: 44,
                  height: 44,
                  borderRadius: 10,
                  background: "linear-gradient(135deg, var(--accent-500), #c084fc)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Users size={22} color="white" />
              </div>
              <ArrowRight size={18} color="var(--text-muted)" />
            </div>
            <h2 style={{ fontSize: "1.1rem", fontWeight: 700, marginBottom: 6 }}>AI Model Studio</h2>
            <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", margin: 0, lineHeight: 1.5 }}>
              Generate fully synthetic AI models wearing, holding, or using your products.
            </p>
            <div style={{ marginTop: 14 }}>
              <span className="badge badge-purple" style={{ fontSize: "0.65rem" }}><Sparkles size={10} /> 2–3 credits per image</span>
            </div>
          </div>
        </Link>
      </div>

      {/* Stats row */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 16, marginBottom: 32 }}>
        {[
          { icon: ImageIcon, label: "Total Generated", value: String(totalGenerated), sub: "real AI renders" },
          { icon: TrendingUp, label: "Credits Used", value: String(totalCreditsUsed), sub: "of 20 free credits" },
          { icon: Clock, label: "Last Generation", value: lastGenerationTime, sub: totalGenerated > 0 ? recentGenerations[0].provider : "no generations yet" },
        ].map((stat) => (
          <div key={stat.label} className="card" style={{ padding: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
              <stat.icon size={15} color="var(--text-muted)" />
              <span style={{ fontSize: "0.75rem", color: "var(--text-muted)", fontWeight: 500 }}>{stat.label}</span>
            </div>
            <div style={{ fontSize: "1.75rem", fontWeight: 800, color: "white", marginBottom: 2 }}>{stat.value}</div>
            <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>{stat.sub}</div>
          </div>
        ))}
      </div>

      {/* Recent Generations */}
      <div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, margin: 0 }}>Recent Generations</h2>
          <Link href="/dashboard/projects" style={{ fontSize: "0.8rem", color: "#60a5fa", textDecoration: "none" }}>
            View projects →
          </Link>
        </div>

        {recentGenerations.length === 0 ? (
          <div
            className="card"
            style={{
              padding: 40,
              textAlign: "center",
              border: "1px dashed rgba(255,255,255,0.12)",
            }}
          >
            <ImageIcon size={28} color="var(--text-muted)" style={{ margin: "0 auto 10px" }} />
            <div style={{ fontWeight: 700, fontSize: "0.95rem", marginBottom: 4 }}>
              No generated images yet
            </div>
            <p style={{ color: "var(--text-muted)", fontSize: "0.8rem", margin: "0 0 16px" }}>
              Upload a product photo in Product Photography or AI Model Studio to create your first real AI render.
            </p>
            <div style={{ display: "flex", gap: 10, justifyContent: "center" }}>
              <Link href="/dashboard/product" className="btn-primary" style={{ textDecoration: "none", fontSize: "0.8rem", padding: "8px 16px" }}>
                Open Product Studio
              </Link>
              <Link href="/dashboard/settings#api-keys" className="btn-secondary" style={{ textDecoration: "none", fontSize: "0.8rem", padding: "8px 16px" }}>
                Configure API Keys
              </Link>
            </div>
          </div>
        ) : (
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(180px, 1fr))", gap: 12 }}>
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
                    <span className={`badge ${gen.type === "product" ? "badge-blue" : "badge-purple"}`} style={{ fontSize: "0.6rem" }}>
                      {gen.type === "product" ? "Product" : "Model"}
                    </span>
                  </div>
                </div>
                <div style={{ padding: "10px 12px" }}>
                  <div style={{ fontSize: "0.78rem", fontWeight: 500, color: "var(--text-primary)", marginBottom: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                    {gen.label}
                  </div>
                  <div style={{ fontSize: "0.68rem", color: "var(--text-muted)" }}>
                    {formatRelativeTime(gen.createdAt)} · {gen.provider}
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
