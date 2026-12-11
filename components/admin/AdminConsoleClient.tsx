"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  ShieldCheck,
  Cpu,
  KeyRound,
  Database,
  Save,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Activity,
  Trash2,
} from "lucide-react";
import {
  getAdminConfigAction,
  updateAdminModelConfigAction,
  updateAdminKeysAction,
  clearAdminOverrideKeysAction,
  type AdminDashboardData,
} from "@/lib/actions/admin";
import type { ImageProvider } from "@/lib/admin";

interface ModelCatalogItem {
  id: ImageProvider;
  name: string;
  modelId: string;
  provider: string;
  credits: number;
  description: string;
  requires: "gemini" | "fal";
}

const MODEL_CATALOG: ModelCatalogItem[] = [
  {
    id: "gemini-2.5",
    name: "Gemini 2.5 Flash",
    modelId: "gemini-2.5-flash-image",
    provider: "Google GenAI",
    credits: 1,
    description: "Fast multimodal image editing and scene compositing.",
    requires: "gemini",
  },
  {
    id: "gemini-3.1",
    name: "Gemini 3.1 Flash Image",
    modelId: "gemini-3.1-flash-image-preview",
    provider: "Google GenAI",
    credits: 2,
    description: "Higher-fidelity studio rendering and detail preservation.",
    requires: "gemini",
  },
  {
    id: "fal-flux",
    name: "FLUX Kontext Pro",
    modelId: "fal-ai/flux-pro/kontext",
    provider: "fal.ai",
    credits: 2,
    description: "Image-to-image commercial studio compositing via fal.ai.",
    requires: "fal",
  },
];

export function AdminConsoleClient({ adminEmail }: { adminEmail: string | null }) {
  const [data, setData] = useState<AdminDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [productProvider, setProductProvider] = useState<ImageProvider>("gemini-2.5");
  const [modelProvider, setModelProvider] = useState<ImageProvider>("gemini-2.5");
  const [savingModels, setSavingModels] = useState(false);

  const [geminiApiKey, setGeminiApiKey] = useState("");
  const [falKey, setFalKey] = useState("");
  const [savingKeys, setSavingKeys] = useState(false);

  const refreshConfig = async () => {
    setLoading(true);
    const res = await getAdminConfigAction();
    if (res.success && res.data) {
      setData(res.data);
      setProductProvider(res.data.productProvider);
      setModelProvider(res.data.modelProvider);
      setError("");
    } else {
      setError(res.error || "Unable to load admin configuration.");
    }
    setLoading(false);
  };

  useEffect(() => {
    let active = true;
    getAdminConfigAction().then((res) => {
      if (!active) return;
      if (res.success && res.data) {
        setData(res.data);
        setProductProvider(res.data.productProvider);
        setModelProvider(res.data.modelProvider);
        setError("");
      } else {
        setError(res.error || "Unable to load admin configuration.");
      }
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleSaveModels = async () => {
    setSavingModels(true);
    const res = await updateAdminModelConfigAction({
      productProvider,
      modelProvider,
    });
    setSavingModels(false);
    if (res.success) {
      toast.success("Active studio models updated.");
      refreshConfig();
    } else {
      toast.error(res.error || "Failed to update model routing.");
    }
  };

  const handleSaveKeys = async () => {
    setSavingKeys(true);
    const res = await updateAdminKeysAction({
      geminiApiKey: geminiApiKey || undefined,
      falKey: falKey || undefined,
    });
    setSavingKeys(false);
    if (res.success) {
      toast.success("Provider keys updated on server.");
      setGeminiApiKey("");
      setFalKey("");
      refreshConfig();
    } else {
      toast.error(res.error || "Failed to save provider keys.");
    }
  };

  const handleClearKeys = async () => {
    const res = await clearAdminOverrideKeysAction();
    if (res.success) {
      toast.success("Cleared runtime key overrides (falling back to environment variables).");
      refreshConfig();
    } else {
      toast.error(res.error || "Failed to clear overrides.");
    }
  };

  if (loading) {
    return (
      <div style={{ padding: "48px 36px", textAlign: "center", color: "var(--text-muted)" }}>
        <Loader2 size={22} className="animate-spin" style={{ margin: "0 auto 10px" }} />
        Loading Admin Console...
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: "36px", maxWidth: 720, margin: "0 auto" }}>
        <div className="card" style={{ padding: 24, borderColor: "var(--error-border)", color: "var(--error-text)" }}>
          {error}
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: "32px 36px", maxWidth: 1040, margin: "0 auto" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 26, flexWrap: "wrap", gap: 12 }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
            <ShieldCheck size={22} color="var(--brand-400)" />
            <h1 style={{ fontSize: "1.5rem", fontWeight: 700, margin: 0 }}>Admin Console</h1>
            <span className="badge badge-blue">Restricted</span>
          </div>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0 }}>
            Manage rendering models, provider credentials, and platform diagnostics. Hidden from standard workspace users.
          </p>
        </div>
        {adminEmail && (
          <div className="badge badge-neutral" style={{ fontSize: "0.75rem" }}>
            Signed in as {adminEmail}
          </div>
        )}
      </div>

      {/* Infrastructure Health Row */}
      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 12, marginBottom: 24 }}>
          {[
            { label: "Google Gemini", ready: data.geminiReady, note: data.geminiSource === "admin" ? "Admin override" : data.geminiSource === "env" ? "Env var" : "Not configured" },
            { label: "fal.ai (Kontext & ESRGAN)", ready: data.falReady, note: data.falSource === "admin" ? "Admin override" : data.falSource === "env" ? "Env var" : "Not configured" },
            { label: "Postgres Database", ready: data.databaseConfigured, note: data.databaseConfigured ? "Connected" : "Unconfigured" },
            { label: "Vercel Blob", ready: data.blobConfigured, note: data.blobConfigured ? "Connected" : "Optional" },
          ].map((item) => (
            <div key={item.label} className="card" style={{ padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                <span style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-primary)" }}>{item.label}</span>
                {item.ready ? (
                  <CheckCircle2 size={15} color="var(--success-text)" />
                ) : (
                  <AlertCircle size={15} color="var(--warning-text)" />
                )}
              </div>
              <div style={{ fontSize: "0.74rem", color: item.ready ? "var(--success-text)" : "var(--text-muted)" }}>
                {item.note}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Model Routing Section */}
      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, flexWrap: "wrap", gap: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <Cpu size={18} color="var(--brand-400)" />
            <div>
              <h2 style={{ fontSize: "1.02rem", fontWeight: 700, margin: 0 }}>Active Studio Models</h2>
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                Choose which backend model powers Product Studio and Model Studio for all users.
              </p>
            </div>
          </div>

          <button
            onClick={handleSaveModels}
            disabled={savingModels}
            className="btn-primary"
            style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.82rem" }}
          >
            {savingModels ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
            Save Model Assignment
          </button>
        </div>

        {/* Model Catalog Table */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 12, marginBottom: 20 }}>
          {MODEL_CATALOG.map((m) => {
            const keyReady = m.requires === "gemini" ? data?.geminiReady : data?.falReady;
            return (
              <div
                key={m.id}
                style={{
                  padding: 16,
                  borderRadius: 8,
                  background: "var(--bg-raised)",
                  border: "1px solid var(--border-subtle)",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                  <span style={{ fontSize: "0.88rem", fontWeight: 700 }}>{m.name}</span>
                  <span className={`badge ${keyReady ? "badge-green" : "badge-amber"}`}>
                    {keyReady ? "Ready" : "Key missing"}
                  </span>
                </div>
                <div style={{ fontSize: "0.72rem", color: "var(--brand-400)", fontFamily: "monospace", marginBottom: 6 }}>
                  {m.modelId}
                </div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-secondary)", marginBottom: 10, lineHeight: 1.45 }}>
                  {m.description}
                </div>
                <div style={{ fontSize: "0.72rem", color: "var(--text-muted)" }}>
                  Provider: {m.provider} · {m.credits} credit{m.credits > 1 ? "s" : ""}/render
                </div>
              </div>
            );
          })}
        </div>

        {/* Assignment Dropdowns */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 16 }}>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Product Studio Model
            </label>
            <select
              className="input-base"
              value={productProvider}
              onChange={(e) => setProductProvider(e.target.value as ImageProvider)}
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.modelId})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Model Studio Model
            </label>
            <select
              className="input-base"
              value={modelProvider}
              onChange={(e) => setModelProvider(e.target.value as ImageProvider)}
            >
              {MODEL_CATALOG.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name} ({m.modelId})
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* API Key Overrides */}
      <div className="card" style={{ padding: 24, marginBottom: 24 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16, flexWrap: "wrap", gap: 10 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <KeyRound size={18} color="var(--brand-400)" />
            <div>
              <h2 style={{ fontSize: "1.02rem", fontWeight: 700, margin: 0 }}>Provider Credentials</h2>
              <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
                Environment variables in Vercel are active automatically. Optionally set runtime overrides below.
              </p>
            </div>
          </div>

          {(data?.geminiSource === "admin" || data?.falSource === "admin") && (
            <button
              onClick={handleClearKeys}
              className="btn-secondary"
              style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.78rem" }}
            >
              <Trash2 size={13} /> Clear Runtime Overrides
            </button>
          )}
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16, marginBottom: 16 }}>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              GEMINI_API_KEY
            </label>
            <input
              type="password"
              className="input-base"
              placeholder={data?.geminiReady ? "Configured (enter new key to override)" : "AIza..."}
              value={geminiApiKey}
              onChange={(e) => setGeminiApiKey(e.target.value)}
            />
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              FAL_KEY
            </label>
            <input
              type="password"
              className="input-base"
              placeholder={data?.falReady ? "Configured (enter new key to override)" : "key_id:key_secret"}
              value={falKey}
              onChange={(e) => setFalKey(e.target.value)}
            />
          </div>
        </div>

        <button
          onClick={handleSaveKeys}
          disabled={savingKeys || (!geminiApiKey && !falKey)}
          className="btn-secondary"
          style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.82rem" }}
        >
          {savingKeys ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
          Save Key Overrides
        </button>
      </div>

      {/* Generation Logs */}
      <div className="card" style={{ padding: 24 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
          <Activity size={18} color="var(--brand-400)" />
          <div>
            <h2 style={{ fontSize: "1.02rem", fontWeight: 700, margin: 0 }}>Recent Platform Generations</h2>
            <p style={{ fontSize: "0.78rem", color: "var(--text-muted)", margin: "2px 0 0" }}>
              Model telemetry and credit usage logged in Postgres.
            </p>
          </div>
        </div>

        {!data?.databaseConfigured ? (
          <div style={{ padding: 20, borderRadius: 8, background: "var(--bg-raised)", border: "1px solid var(--border-subtle)", display: "flex", alignItems: "center", gap: 10, fontSize: "0.8rem", color: "var(--text-muted)" }}>
            <Database size={16} />
            Connect <code>DATABASE_URL</code> in Vercel to persist generation logs and model routing across serverless instances.
          </div>
        ) : data.recentLogs.length === 0 ? (
          <div style={{ padding: 20, borderRadius: 8, background: "var(--bg-raised)", border: "1px solid var(--border-subtle)", fontSize: "0.8rem", color: "var(--text-muted)" }}>
            No generations recorded in database yet.
          </div>
        ) : (
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "0.8rem" }}>
              <thead>
                <tr style={{ borderBottom: "1px solid var(--border-subtle)", textAlign: "left", color: "var(--text-muted)" }}>
                  <th style={{ padding: "8px 10px" }}>Type</th>
                  <th style={{ padding: "8px 10px" }}>Model</th>
                  <th style={{ padding: "8px 10px" }}>Prompt / Scene</th>
                  <th style={{ padding: "8px 10px" }}>Credits</th>
                  <th style={{ padding: "8px 10px" }}>Time</th>
                </tr>
              </thead>
              <tbody>
                {data.recentLogs.map((log) => (
                  <tr key={log.id} style={{ borderBottom: "1px solid var(--border-subtle)" }}>
                    <td style={{ padding: "9px 10px", textTransform: "capitalize" }}>{log.type}</td>
                    <td style={{ padding: "9px 10px", fontFamily: "monospace", fontSize: "0.74rem", color: "var(--brand-400)" }}>
                      {log.modelUsed || "—"}
                    </td>
                    <td style={{ padding: "9px 10px", color: "var(--text-secondary)", maxWidth: 280, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {log.prompt || "—"}
                    </td>
                    <td style={{ padding: "9px 10px" }}>{log.creditsUsed}</td>
                    <td style={{ padding: "9px 10px", color: "var(--text-muted)" }}>
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
