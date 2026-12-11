"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { toast } from "sonner";
import {
  Camera,
  Download,
  Sparkles,
  RotateCcw,
  Loader2,
  Maximize2,
  FolderPlus,
  Layers,
  AlertCircle,
} from "lucide-react";
import { UploadZone } from "@/components/shared/UploadZone";
import { BeforeAfterSlider } from "@/components/canvas/BeforeAfterSlider";
import { generateProductAction } from "@/lib/actions/generate-product";
import { upscaleAction } from "@/lib/actions/upscale";
import { getStudioAvailabilityAction, type StudioAvailability } from "@/lib/actions/providers";
import {
  prepareProductImage,
  splitDataUrl,
  downloadGeneratedImage,
  recordLocalGeneration,
} from "@/lib/image-client";
import { getProjectsAction, type ProjectItem } from "@/lib/actions/projects";

// ──────────────────────────────────────────────────────────
// Scene & Camera Configuration
// ──────────────────────────────────────────────────────────
const BACKGROUNDS = [
  { id: "marble-white", label: "White Marble", prompt: "white marble surface, bright studio lighting, soft reflections" },
  { id: "wood-oak", label: "Oak Wood", prompt: "warm oak wood table surface, natural side lighting" },
  { id: "minimalist-studio", label: "Studio White", prompt: "clean white studio backdrop, soft diffused lighting, professional" },
  { id: "gradient-dark", label: "Dark Studio", prompt: "deep slate to charcoal gradient background, dramatic studio lighting" },
  { id: "gradient-warm", label: "Warm Studio", prompt: "warm neutral sandstone backdrop, soft directional sunlight" },
  { id: "outdoor-nature", label: "Outdoor Nature", prompt: "lush green outdoor setting, dappled sunlight, natural bokeh" },
  { id: "cafe", label: "Café Scene", prompt: "cozy café table, warm ambient light, blurred background" },
  { id: "concrete", label: "Urban Concrete", prompt: "raw architectural concrete surface, soft natural lighting" },
  { id: "silk-draped", label: "Silk Fabric", prompt: "flowing luxurious white silk fabric backdrop, soft highlights" },
  { id: "podium-pastel", label: "Minimal Podium", prompt: "minimalist neutral geometric podium, soft studio shadows" },
  { id: "beach-sand", label: "Sunlit Sand", prompt: "natural beach sand surface, warm coastal sunlight" },
  { id: "custom", label: "Custom Scene", prompt: "" },
];

const ANGLES = [
  { id: "front", label: "Front" },
  { id: "45-degree", label: "45° Angle" },
  { id: "top-down", label: "Top-Down (Flat Lay)" },
  { id: "close-up", label: "Detail Close-Up" },
  { id: "auto", label: "Auto Match" },
];

const ASPECT_RATIOS = [
  { id: "1:1", label: "1:1 Square", sub: "Instagram / Amazon" },
  { id: "4:5", label: "4:5 Portrait", sub: "Instagram Feed" },
  { id: "9:16", label: "9:16 Vertical", sub: "Reels / TikTok / Story" },
  { id: "16:9", label: "16:9 Landscape", sub: "Banners / Website" },
];

export default function ProductPage() {
  const [productFile, setProductFile] = useState<File | null>(null);
  const [productPreviewUrl, setProductPreviewUrl] = useState<string>("");
  const [selectedBg, setSelectedBg] = useState("marble-white");
  const [customBgPrompt, setCustomBgPrompt] = useState("");
  const [selectedAngle, setSelectedAngle] = useState("front");
  const [selectedRatio, setSelectedRatio] = useState("1:1");
  const [generatedUrl, setGeneratedUrl] = useState<string>("");
  const [generationError, setGenerationError] = useState<string>("");
  const [showComparison, setShowComparison] = useState(false);
  const [isPending, startTransition] = useTransition();
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [isUpscaled, setIsUpscaled] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [isBatchMode, setIsBatchMode] = useState(false);
  const [availability, setAvailability] = useState<StudioAvailability | null>(null);

  useEffect(() => {
    getProjectsAction().then((res) => {
      if (res.data) setProjects(res.data);
    });
    getStudioAvailabilityAction().then(setAvailability);
  }, []);

  const handleFile = useCallback((file: File, url: string) => {
    setProductFile(file);
    setProductPreviewUrl(url);
    setGeneratedUrl("");
    setGenerationError("");
    setShowComparison(false);
    setIsUpscaled(false);
  }, []);

  const handleGenerate = () => {
    if (!productPreviewUrl) {
      toast.error("Please upload a product image first.");
      return;
    }

    if (selectedBg === "custom" && !customBgPrompt.trim()) {
      toast.error("Please describe your custom background scene first.");
      return;
    }

    const bg = BACKGROUNDS.find((b) => b.id === selectedBg)!;
    const prompt = selectedBg === "custom" ? customBgPrompt.trim() : bg.prompt;

    setGenerationError("");

    startTransition(async () => {
      let base64: string;
      let mime: string;

      try {
        if (productFile) {
          const prepared = await prepareProductImage(productFile);
          base64 = prepared.base64;
          mime = prepared.mimeType;
        } else {
          const parsed = splitDataUrl(productPreviewUrl);
          base64 = parsed.base64;
          mime = parsed.mimeType;
        }
      } catch {
        const msg = "Could not process the uploaded product image. Please upload a valid JPG, PNG, or WebP file.";
        setGenerationError(msg);
        toast.error(msg);
        return;
      }

      const toastId = toast.loading("Rendering studio product photo...", {
        duration: 60000,
      });

      try {
        const result = await generateProductAction({
          background: prompt,
          backgroundId: selectedBg,
          angle: selectedAngle,
          aspectRatio: selectedRatio,
          customPrompt: selectedBg === "custom" ? customBgPrompt.trim() : undefined,
          productImageBase64: base64,
          productImageMime: mime,
          projectId: selectedProject || undefined,
        });

        toast.dismiss(toastId);

        if (result.success && result.imageUrl) {
          setGeneratedUrl(result.imageUrl);
          setGenerationError("");
          setShowComparison(false);
          setIsUpscaled(false);

          await recordLocalGeneration({
            id: result.id || String(Date.now()),
            type: "product",
            label: selectedBg === "custom" ? customBgPrompt.trim().slice(0, 48) : bg.label,
            imageUrl: result.imageUrl,
            creditsUsed: result.creditsUsed || 1,
            createdAt: new Date().toISOString(),
          });

          toast.success("Product photo ready!");
        } else {
          const errMsg = result.error ?? "Rendering failed. Please try again.";
          setGenerationError(errMsg);
          toast.error(errMsg);
        }
      } catch (err) {
        toast.dismiss(toastId);
        const errMsg =
          err instanceof Error
            ? err.message
            : "Request failed. Make sure the image is under 20 MB and try again.";
        setGenerationError(errMsg);
        toast.error(errMsg);
      }
    });
  };

  const handleUpscale = async () => {
    if (!generatedUrl || isUpscaling) return;
    setIsUpscaling(true);
    const toastId = toast.loading("Upscaling to 4K high resolution...");
    try {
      const res = await upscaleAction(generatedUrl);
      toast.dismiss(toastId);
      if (res.success && res.imageUrl) {
        setGeneratedUrl(res.imageUrl);
        setIsUpscaled(true);
        toast.success("Image upscaled to 4K resolution!");
      } else {
        toast.error(res.error ?? "Upscaling is currently unavailable.");
      }
    } catch {
      toast.dismiss(toastId);
      toast.error("Upscale request failed.");
    } finally {
      setIsUpscaling(false);
    }
  };

  const handleDownload = async (format: "jpg" | "png" = "png") => {
    if (!generatedUrl) return;
    await downloadGeneratedImage(generatedUrl, "zonex-product", format);
    toast.success(`Downloaded as ${format.toUpperCase()}`);
  };

  return (
    <div className="studio-shell">
      {/* ── Main Canvas ── */}
      <div className="studio-canvas">
        <div style={{ maxWidth: 840, margin: "0 auto" }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <Camera size={20} color="var(--brand-400)" />
                <h1 style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0 }}>Product Photography</h1>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0 }}>
                Upload a raw product image to place it into a commercial studio or lifestyle scene.
              </p>
            </div>

            {/* Mode toggle */}
            <div style={{ display: "flex", gap: 4, background: "var(--bg-surface)", padding: 4, borderRadius: 8, border: "1px solid var(--border-subtle)" }}>
              <button
                onClick={() => setIsBatchMode(false)}
                style={{
                  padding: "5px 12px",
                  borderRadius: 6,
                  border: "none",
                  background: !isBatchMode ? "var(--brand-500)" : "transparent",
                  color: !isBatchMode ? "#ffffff" : "var(--text-secondary)",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                Single Shot
              </button>
              <button
                onClick={() => setIsBatchMode(true)}
                style={{
                  padding: "5px 12px",
                  borderRadius: 6,
                  border: "none",
                  background: isBatchMode ? "var(--brand-500)" : "transparent",
                  color: isBatchMode ? "#ffffff" : "var(--text-secondary)",
                  fontSize: "0.76rem",
                  fontWeight: 600,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <Layers size={13} /> Batch
              </button>
            </div>
          </div>

          {/* Service Notice if unconfigured */}
          {availability && !availability.ready && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "12px 14px",
                background: "var(--warning-soft)",
                border: "1px solid var(--warning-border)",
                borderRadius: 8,
                marginBottom: 18,
                fontSize: "0.8rem",
                color: "var(--warning-text)",
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0 }} />
              <span>
                Studio rendering is currently offline. Please contact your workspace administrator to enable rendering.
              </span>
            </div>
          )}

          {/* Error Banner */}
          {generationError && !isPending && (
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 10,
                padding: "12px 14px",
                background: "var(--error-soft)",
                border: "1px solid var(--error-border)",
                borderRadius: 8,
                marginBottom: 18,
                fontSize: "0.82rem",
                color: "var(--error-text)",
                lineHeight: 1.45,
              }}
            >
              <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
              <span>{generationError}</span>
            </div>
          )}

          {/* Upload area */}
          {!generatedUrl && !isPending && (
            <div className="card" style={{ padding: 22, marginBottom: 24 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 }}>
                <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-primary)" }}>
                  {isBatchMode ? "Upload product photo for batch styling" : "1. Upload raw product photo"}
                </div>
                {projects.length > 0 && (
                  <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: "0.75rem", color: "var(--text-muted)" }}>
                    <FolderPlus size={14} />
                    <select
                      value={selectedProject}
                      onChange={(e) => setSelectedProject(e.target.value)}
                      style={{
                        background: "var(--bg-input)",
                        color: "var(--text-primary)",
                        border: "1px solid var(--border-default)",
                        borderRadius: 6,
                        padding: "4px 8px",
                        fontSize: "0.75rem",
                      }}
                    >
                      <option value="">No project folder</option>
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>{p.name}</option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
              <UploadZone onFile={handleFile} />
            </div>
          )}

          {/* Loading state */}
          {isPending && (
            <div className="card" style={{ padding: 56, textAlign: "center", marginBottom: 24 }}>
              <div style={{ position: "relative", display: "inline-block", marginBottom: 18 }}>
                <div
                  style={{
                    width: 52,
                    height: 52,
                    border: "2px solid var(--border-default)",
                    borderTop: "2px solid var(--brand-500)",
                    borderRadius: "50%",
                    animation: "spin-slow 1s linear infinite",
                  }}
                />
              </div>
              <div style={{ fontWeight: 600, fontSize: "1rem", marginBottom: 6 }}>
                Rendering product studio shot...
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                Preserving product geometry · Compositing background · Balancing shadows & reflections
              </div>
              <div className="shimmer" style={{ height: 4, borderRadius: 99, width: "55%", margin: "22px auto 0" }} />
            </div>
          )}

          {/* Result */}
          {generatedUrl && !isPending && (
            <div className="animate-fade-in">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => setShowComparison(false)}
                    className={!showComparison ? "btn-primary" : "btn-secondary"}
                    style={{ padding: "7px 14px", fontSize: "0.8rem" }}
                  >
                    Rendered Photo
                  </button>
                  {productPreviewUrl && (
                    <button
                      onClick={() => setShowComparison(true)}
                      className={showComparison ? "btn-primary" : "btn-secondary"}
                      style={{ padding: "7px 14px", fontSize: "0.8rem" }}
                    >
                      Before / After
                    </button>
                  )}
                </div>

                {isUpscaled && (
                  <span className="badge badge-green">
                    4K Upscaled
                  </span>
                )}
              </div>

              <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
                {showComparison && productPreviewUrl ? (
                  <BeforeAfterSlider beforeUrl={productPreviewUrl} afterUrl={generatedUrl} />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={generatedUrl}
                    alt="Rendered product"
                    onError={() => {
                      setGenerationError("Rendered image failed to load. Please click Re-render to try again.");
                      setGeneratedUrl("");
                    }}
                    style={{ width: "100%", maxHeight: "600px", objectFit: "contain", display: "block" }}
                  />
                )}
              </div>

              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                <button onClick={() => handleDownload("jpg")} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Download size={15} /> Download JPG
                </button>
                <button onClick={() => handleDownload("png")} className="btn-secondary" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Download size={15} /> PNG
                </button>
                {availability?.upscaleReady && (
                  <button
                    onClick={handleUpscale}
                    disabled={isUpscaling || isUpscaled}
                    className="btn-secondary"
                    style={{ display: "flex", alignItems: "center", gap: 6 }}
                  >
                    {isUpscaling ? <Loader2 size={15} className="animate-spin" /> : <Maximize2 size={15} />}
                    {isUpscaled ? "4K Enhanced" : "Upscale 4×"}
                  </button>
                )}
                <button
                  onClick={() => { setGeneratedUrl(""); setGenerationError(""); setShowComparison(false); }}
                  className="btn-secondary"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <RotateCcw size={15} /> Upload New
                </button>
                <button
                  onClick={handleGenerate}
                  className="btn-secondary"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Sparkles size={15} /> Re-render
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Inspector Sidebar ── */}
      <aside className="studio-inspector">
        <div>
          <h2 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 4px" }}>Scene & Framing</h2>
          <p style={{ fontSize: "0.76rem", color: "var(--text-muted)", margin: 0 }}>
            Select environment surface, camera angle, and export ratio.
          </p>
        </div>

        {/* Background Picker */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Background Environment
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 7 }}>
            {BACKGROUNDS.map((bg) => {
              const selected = selectedBg === bg.id;
              return (
                <button
                  key={bg.id}
                  onClick={() => setSelectedBg(bg.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.78rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s",
                  }}
                >
                  {bg.label}
                </button>
              );
            })}
          </div>

          {selectedBg === "custom" && (
            <textarea
              className="input-base"
              rows={3}
              placeholder="Describe your custom scene (e.g. matte black slate surface with soft side window light)..."
              value={customBgPrompt}
              onChange={(e) => setCustomBgPrompt(e.target.value)}
              style={{ marginTop: 10, fontSize: "0.78rem" }}
            />
          )}
        </div>

        {/* Angle */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Camera Angle
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ANGLES.map((a) => {
              const selected = selectedAngle === a.id;
              return (
                <button
                  key={a.id}
                  onClick={() => setSelectedAngle(a.id)}
                  style={{
                    padding: "6px 11px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                    transition: "all 0.15s",
                  }}
                >
                  {a.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Output Aspect Ratio
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {ASPECT_RATIOS.map((r) => {
              const selected = selectedRatio === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setSelectedRatio(r.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s",
                  }}
                >
                  <div style={{ fontWeight: 600, marginBottom: 1 }}>{r.id}</div>
                  <div style={{ fontSize: "0.66rem", color: "var(--text-muted)" }}>{r.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div style={{ borderTop: "1px solid var(--border-subtle)" }} />

        {/* Generate button */}
        <div>
          <button
            onClick={handleGenerate}
            disabled={isPending || !productPreviewUrl}
            className="btn-primary"
            style={{
              width: "100%",
              padding: "11px 16px",
              fontSize: "0.9rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            {isPending ? (
              <><Loader2 size={16} className="animate-spin" /> Rendering Photo...</>
            ) : (
              <><Sparkles size={16} /> Generate Product Photo</>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
