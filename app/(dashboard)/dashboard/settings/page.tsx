"use client";

import { useState, useEffect } from "react";
import { useUser } from "@clerk/nextjs";
import { toast } from "sonner";
import {
  User,
  Palette,
  CreditCard,
  Save,
  Shield,
  Zap,
  Check,
  Loader2,
  ExternalLink,
} from "lucide-react";
import { saveBrandPresetAction, getBrandPresetsAction } from "@/lib/actions/presets";
import { getWorkspaceSummaryAction, type WorkspaceSummary } from "@/lib/actions/workspace";

const PLANS = [
  { id: "free", name: "Free", price: "$0", credits: 20, features: ["20 free starter credits", "Product Photography & Model Studio", "Standard resolution exports"] },
  { id: "starter", name: "Starter", price: "$19", credits: 200, features: ["200 credits/mo", "All studio scenes", "No watermark", "High resolution exports"] },
  { id: "pro", name: "Pro", price: "$49", credits: 800, highlight: true, features: ["800 credits/mo", "4× high-res upscaling", "Brand Model locking", "Priority processing"] },
  { id: "business", name: "Business", price: "$149", credits: 3000, features: ["3,000 credits/mo", "4× high-res upscaling", "Unlimited Brand Presets", "Batch generation"] },
];

export default function SettingsPage() {
  const { user } = useUser();
  const [activeTab, setActiveTab] = useState<"billing" | "brand" | "profile">("billing");
  const [presetName, setPresetName] = useState("My Brand Defaults");
  const [bgStyle, setBgStyle] = useState("marble-white");
  const [modelGender, setModelGender] = useState("Female");
  const [defaultRatio, setDefaultRatio] = useState("1:1");
  const [customPrompt, setCustomPrompt] = useState("");
  const [isSavingPreset, setIsSavingPreset] = useState(false);
  const [isCheckingOut, setIsCheckingOut] = useState<string | null>(null);
  const [summary, setSummary] = useState<WorkspaceSummary | null>(null);

  const tabs = [
    { id: "billing" as const, label: "Billing & Credits", icon: CreditCard },
    { id: "brand" as const, label: "Brand Presets", icon: Palette },
    { id: "profile" as const, label: "Profile", icon: User },
  ];

  useEffect(() => {
    getWorkspaceSummaryAction().then(setSummary);

    getBrandPresetsAction().then((res) => {
      if (res.presets && res.presets.length > 0) {
        const p = res.presets[0].presetJson as Record<string, string>;
        if (p.name) setPresetName(p.name);
        if (p.defaultBg) setBgStyle(p.defaultBg);
        if (p.defaultGender) setModelGender(p.defaultGender);
        if (p.defaultRatio) setDefaultRatio(p.defaultRatio);
      }
    });
  }, []);

  const handleSavePreset = async () => {
    setIsSavingPreset(true);
    const res = await saveBrandPresetAction({
      name: presetName,
      defaultBg: bgStyle,
      defaultGender: modelGender,
      defaultRatio,
      customPrompt,
    });
    setIsSavingPreset(false);
    if (res.success) {
      localStorage.setItem("zonex_default_bg", bgStyle);
      localStorage.setItem("zonex_default_gender", modelGender);
      localStorage.setItem("zonex_default_ratio", defaultRatio);
      toast.success("Brand preset saved and applied!");
    } else {
      toast.error(res.error ?? "Failed to save preset");
    }
  };

  const handleUpgrade = async (planId: string) => {
    if (planId === "free") return;
    setIsCheckingOut(planId);
    const toastId = toast.loading("Redirecting to secure Stripe Checkout...");
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planId }),
      });
      const data = await res.json();
      toast.dismiss(toastId);
      if (data.url) {
        window.location.href = data.url;
      } else {
        toast.error(data.error ?? "Could not initiate checkout session.");
      }
    } catch {
      toast.dismiss(toastId);
      toast.error("Stripe checkout request failed.");
    } finally {
      setIsCheckingOut(null);
    }
  };

  const activePlanId = summary?.plan || "free";
  const displayCredits =
    summary?.credits !== null && summary?.credits !== undefined
      ? summary.credits.toLocaleString()
      : "—";

  return (
    <div style={{ padding: "32px 36px", maxWidth: 880, margin: "0 auto" }}>
      <h1 style={{ fontSize: "1.5rem", fontWeight: 700, marginBottom: 22 }}>Settings & Billing</h1>

      {/* Tabs */}
      <div style={{ display: "flex", gap: 4, marginBottom: 26, borderBottom: "1px solid var(--border-subtle)" }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setActiveTab(t.id)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              padding: "9px 16px",
              border: "none",
              background: "transparent",
              color: activeTab === t.id ? "var(--text-primary)" : "var(--text-secondary)",
              fontWeight: activeTab === t.id ? 600 : 400,
              fontSize: "0.86rem",
              cursor: "pointer",
              borderBottom: activeTab === t.id ? "2px solid var(--brand-500)" : "2px solid transparent",
              marginBottom: -1,
              transition: "all 0.15s",
            }}
          >
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {/* Billing Tab */}
      {activeTab === "billing" && (
        <div>
          {/* Credits summary */}
          <div
            className="card"
            style={{
              padding: 22,
              marginBottom: 26,
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <div
                style={{
                  width: 48,
                  height: 48,
                  borderRadius: 10,
                  background: "var(--brand-soft)",
                  border: "1px solid var(--brand-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <Zap size={22} color="var(--brand-400)" />
              </div>
              <div>
                <div style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginBottom: 2 }}>
                  Current balance
                </div>
                <div style={{ fontSize: "1.75rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
                  {displayCredits}{" "}
                  <span style={{ fontSize: "0.95rem", fontWeight: 400, color: "var(--text-secondary)" }}>
                    {displayCredits === "—" ? "" : "credits"}
                  </span>
                </div>
                <div style={{ fontSize: "0.74rem", color: "var(--text-muted)", textTransform: "capitalize" }}>
                  {activePlanId} plan
                </div>
              </div>
            </div>

            <button
              onClick={() => handleUpgrade("credits_100")}
              className="btn-secondary"
              style={{ fontSize: "0.8rem", padding: "8px 14px" }}
            >
              +100 Credits ($10)
            </button>
          </div>

          {/* Plans */}
          <h2 style={{ fontSize: "1.05rem", fontWeight: 700, marginBottom: 14 }}>Subscription Plans</h2>
          <div id="billing" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))", gap: 14 }}>
            {PLANS.map((plan) => {
              const isCurrent = plan.id === activePlanId;
              return (
                <div
                  key={plan.name}
                  className="card"
                  style={{
                    borderColor: plan.highlight ? "var(--brand-500)" : isCurrent ? "var(--success-border)" : "var(--border-subtle)",
                    padding: 20,
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "space-between",
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                      <span style={{ fontSize: "0.86rem", fontWeight: 700 }}>{plan.name}</span>
                      {isCurrent ? (
                        <span className="badge badge-green" style={{ fontSize: "0.62rem" }}>
                          <Check size={9} /> Current
                        </span>
                      ) : plan.highlight ? (
                        <span className="badge badge-blue" style={{ fontSize: "0.62rem" }}>
                          Popular
                        </span>
                      ) : null}
                    </div>
                    <div style={{ fontSize: "1.65rem", fontWeight: 800, marginBottom: 2 }}>
                      {plan.price}
                      <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)", fontWeight: 400 }}>/mo</span>
                    </div>
                    <div style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginBottom: 14 }}>
                      {plan.credits.toLocaleString()} credits
                    </div>
                    <ul style={{ margin: "0 0 16px", padding: "0 0 0 14px", fontSize: "0.74rem", color: "var(--text-secondary)", lineHeight: 1.75 }}>
                      {plan.features.map((f) => <li key={f}>{f}</li>)}
                    </ul>
                  </div>

                  <button
                    onClick={() => handleUpgrade(plan.id)}
                    className={plan.highlight ? "btn-primary" : "btn-secondary"}
                    disabled={isCurrent || plan.id === "free" || isCheckingOut === plan.id}
                    style={{
                      width: "100%",
                      padding: "8px",
                      fontSize: "0.8rem",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 6,
                    }}
                  >
                    {isCheckingOut === plan.id ? (
                      <><Loader2 size={13} className="animate-spin" /> Redirecting...</>
                    ) : isCurrent ? (
                      "Active Plan"
                    ) : (
                      <>{plan.name === "Business" ? "Get Business" : "Upgrade"} <ExternalLink size={12} /></>
                    )}
                  </button>
                </div>
              );
            })}
          </div>
          <p style={{ fontSize: "0.74rem", color: "var(--text-muted)", marginTop: 16, textAlign: "center" }}>
            Payments are encrypted and handled via Stripe · Cancel or switch plans anytime
          </p>
        </div>
      )}

      {/* Brand Presets Tab */}
      {activeTab === "brand" && (
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 6 }}>Brand Design Presets</h2>
          <p style={{ fontSize: "0.82rem", color: "var(--text-secondary)", marginBottom: 20 }}>
            Save default scenes, models, and dimensions so every team render adheres to your brand aesthetic.
          </p>
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>Preset Title</label>
              <input
                className="input-base"
                value={presetName}
                onChange={(e) => setPresetName(e.target.value)}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>Default Product Background</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {["marble-white", "minimalist-studio", "gradient-dark", "outdoor-nature", "wood-oak", "concrete"].map((bg) => {
                  const selected = bgStyle === bg;
                  return (
                    <button
                      key={bg}
                      onClick={() => setBgStyle(bg)}
                      style={{
                        padding: "6px 12px",
                        borderRadius: 7,
                        border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                        background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                        color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                        fontSize: "0.76rem",
                        fontWeight: selected ? 600 : 400,
                        cursor: "pointer",
                      }}
                    >
                      {bg.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase())}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>Default Model Gender</label>
              <div style={{ display: "flex", gap: 6 }}>
                {["Female", "Male", "Non-binary"].map((g) => {
                  const selected = modelGender === g;
                  return (
                    <button
                      key={g}
                      onClick={() => setModelGender(g)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 7,
                        border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                        background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                        color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                        fontSize: "0.76rem",
                        fontWeight: selected ? 600 : 400,
                        cursor: "pointer",
                      }}
                    >
                      {g}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>Default Aspect Ratio</label>
              <div style={{ display: "flex", gap: 6 }}>
                {["1:1", "4:5", "9:16", "16:9"].map((r) => {
                  const selected = defaultRatio === r;
                  return (
                    <button
                      key={r}
                      onClick={() => setDefaultRatio(r)}
                      style={{
                        padding: "6px 14px",
                        borderRadius: 7,
                        border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                        background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                        color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                        fontSize: "0.76rem",
                        fontWeight: selected ? 600 : 400,
                        cursor: "pointer",
                      }}
                    >
                      {r}
                    </button>
                  );
                })}
              </div>
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>Persistent Brand Style Prompt</label>
              <textarea
                className="input-base"
                rows={2}
                placeholder="e.g. soft diffused natural daylight, clean editorial catalog finish"
                value={customPrompt}
                onChange={(e) => setCustomPrompt(e.target.value)}
              />
            </div>
            <button
              onClick={handleSavePreset}
              disabled={isSavingPreset}
              className="btn-primary"
              style={{ alignSelf: "flex-start", display: "flex", alignItems: "center", gap: 6 }}
            >
              {isSavingPreset ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              Save Brand Preset
            </button>
          </div>
        </div>
      )}

      {/* Profile Tab */}
      {activeTab === "profile" && (
        <div className="card" style={{ padding: 24 }}>
          <h2 style={{ fontSize: "1rem", fontWeight: 700, marginBottom: 18 }}>Account Details</h2>
          <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
                Display Name
              </label>
              <input
                className="input-base"
                value={user?.fullName || user?.firstName || user?.username || ""}
                disabled
                style={{ opacity: 0.75 }}
              />
            </div>
            <div>
              <label style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
                Email Address
              </label>
              <input
                className="input-base"
                value={user?.primaryEmailAddress?.emailAddress || ""}
                disabled
                style={{ opacity: 0.75 }}
              />
              <p style={{ fontSize: "0.72rem", color: "var(--text-muted)", marginTop: 6 }}>
                Account identity is managed by your authenticated Clerk session.
              </p>
            </div>
            <div
              style={{
                display: "flex",
                gap: 8,
                alignItems: "center",
                padding: "10px 14px",
                background: "var(--success-soft)",
                border: "1px solid var(--success-border)",
                borderRadius: 8,
              }}
            >
              <Shield size={14} color="var(--success-text)" />
              <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                Protected with <strong style={{ color: "var(--text-primary)" }}>Clerk Authentication</strong>
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
