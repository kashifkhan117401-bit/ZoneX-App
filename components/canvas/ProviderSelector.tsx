"use client";

export type ImageProvider = "gemini-2.5" | "gemini-3.1" | "fal-flux";

export interface ProviderOption {
  id: ImageProvider;
  name: string;
  model: string;
  badge: string;
  credits: string;
  description: string;
  needsKey: "GEMINI_API_KEY" | "FAL_KEY";
}

export const PROVIDERS: ProviderOption[] = [
  {
    id: "gemini-2.5",
    name: "Gemini 2.5 Flash",
    model: "gemini-2.5-flash-image",
    badge: "Google",
    credits: "1 cr",
    description: "Real-time multimodal product photography from Google.",
    needsKey: "GEMINI_API_KEY",
  },
  {
    id: "gemini-3.1",
    name: "Gemini 3.1 Flash Image",
    model: "gemini-3.1-flash-image-preview",
    badge: "Google Ultra",
    credits: "2 cr",
    description: "Highest fidelity photorealistic image engine.",
    needsKey: "GEMINI_API_KEY",
  },
  {
    id: "fal-flux",
    name: "FLUX Kontext Pro",
    model: "fal-ai/flux-pro/kontext",
    badge: "fal.ai",
    credits: "2 cr",
    description: "Image-to-image product preservation & studio rendering.",
    needsKey: "FAL_KEY",
  },
];

interface ProviderSelectorProps {
  value: ImageProvider;
  onChange: (p: ImageProvider) => void;
  availability?: {
    geminiReady: boolean;
    falReady: boolean;
  };
}

export function ProviderSelector({ value, onChange, availability }: ProviderSelectorProps) {
  return (
    <div>
      <label
        style={{
          fontSize: "0.78rem",
          fontWeight: 600,
          color: "var(--text-secondary)",
          display: "block",
          marginBottom: 8,
        }}
      >
        Generation Engine
      </label>
      <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
        {PROVIDERS.map((p) => {
          const selected = value === p.id;
          const isReady = availability
            ? p.needsKey === "GEMINI_API_KEY"
              ? availability.geminiReady
              : availability.falReady
            : undefined;

          return (
            <button
              key={p.id}
              onClick={() => onChange(p.id)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "9px 12px",
                borderRadius: 9,
                border: `1px solid ${selected ? "#ffffff" : "var(--border-default)"}`,
                background: selected ? "rgba(255,255,255,0.10)" : "var(--bg-input)",
                cursor: "pointer",
                textAlign: "left",
                transition: "all 0.15s",
                position: "relative",
              }}
            >
              {/* Model icon */}
              <div
                style={{
                  width: 32,
                  height: 32,
                  borderRadius: 7,
                  background: selected ? "#ffffff" : "rgba(255,255,255,0.06)",
                  color: selected ? "#000000" : "#ffffff",
                  border: `1px solid ${selected ? "#ffffff" : "var(--border-subtle)"}`,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                  fontSize: "0.8rem",
                  fontWeight: 800,
                }}
              >
                {p.id === "gemini-2.5" ? "2.5" : p.id === "gemini-3.1" ? "3.1" : "FX"}
              </div>

              {/* Info */}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5, marginBottom: 2, flexWrap: "wrap" }}>
                  <span
                    style={{
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      color: "#ffffff",
                    }}
                  >
                    {p.name}
                  </span>
                  <span
                    style={{
                      fontSize: "0.6rem",
                      fontWeight: 600,
                      padding: "1px 6px",
                      borderRadius: 99,
                      background: "rgba(255,255,255,0.08)",
                      border: "1px solid rgba(255,255,255,0.2)",
                      color: "#ffffff",
                    }}
                  >
                    {p.badge}
                  </span>
                  {isReady !== undefined && (
                    <span
                      style={{
                        fontSize: "0.58rem",
                        fontWeight: 700,
                        padding: "1px 6px",
                        borderRadius: 99,
                        background: isReady ? "#ffffff" : "rgba(255,255,255,0.08)",
                        color: isReady ? "#000000" : "rgba(255,255,255,0.65)",
                        border: "1px solid rgba(255,255,255,0.25)",
                      }}
                    >
                      {isReady ? "Ready" : "Key needed"}
                    </span>
                  )}
                </div>
                <div style={{ fontSize: "0.68rem", color: "var(--text-muted)", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                  {p.description}
                </div>
              </div>

              {/* Credits pill */}
              <span
                style={{
                  fontSize: "0.65rem",
                  fontWeight: 700,
                  padding: "2px 7px",
                  borderRadius: 99,
                  background: selected ? "rgba(255,255,255,0.16)" : "rgba(255,255,255,0.06)",
                  border: `1px solid ${selected ? "rgba(255,255,255,0.4)" : "var(--border-subtle)"}`,
                  color: selected ? "#ffffff" : "var(--text-muted)",
                  flexShrink: 0,
                  marginRight: selected ? 10 : 0,
                }}
              >
                {p.credits}
              </span>

              {/* Selected indicator */}
              {selected && (
                <div
                  style={{
                    position: "absolute",
                    right: 10,
                    top: "50%",
                    transform: "translateY(-50%)",
                    width: 7,
                    height: 7,
                    borderRadius: "50%",
                    background: "#ffffff",
                  }}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
