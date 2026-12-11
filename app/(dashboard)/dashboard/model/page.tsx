"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import { toast } from "sonner";
import {
  Users,
  Sparkles,
  Download,
  RotateCcw,
  Loader2,
  Lock,
  Shield,
  Maximize2,
  BookmarkCheck,
  FolderPlus,
  AlertCircle,
} from "lucide-react";
import { UploadZone } from "@/components/shared/UploadZone";
import { generateModelAction } from "@/lib/actions/generate-model";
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
// Configuration Options
// ──────────────────────────────────────────────────────────
const GENDERS = ["Female", "Male", "Non-binary"];
const AGE_RANGES = ["18–24", "25–34", "35–44", "45–55", "55+"];
const ETHNICITIES = [
  "East Asian", "South Asian", "Southeast Asian",
  "Black / African", "Hispanic / Latino",
  "Middle Eastern", "White / Caucasian", "Mixed",
];
const BODY_TYPES = ["Slim", "Athletic", "Average", "Curvy", "Plus-size"];
const HAIR_STYLES = ["Short", "Medium wavy", "Long straight", "Long curly", "Braids", "Buzz cut", "Natural afro"];
const POSES = ["Standing neutral", "Walking", "Sitting", "Arms crossed", "Hands on hips", "Casual lean", "Looking over shoulder"];
const EXPRESSIONS = ["Natural smile", "Editorial / Serious", "Warm & friendly", "Confident", "Candid laughter"];

const SCENES = [
  { id: "studio-white", label: "Studio White", desc: "Clean white cyclorama" },
  { id: "studio-dark", label: "Studio Dark", desc: "Moody dramatic lighting" },
  { id: "urban-street", label: "Urban Street", desc: "City sidewalk with soft bokeh" },
  { id: "modern-loft", label: "Modern Loft", desc: "Bright interior with natural light" },
  { id: "coffee-shop", label: "Coffee Shop", desc: "Warm cozy café atmosphere" },
  { id: "nature-park", label: "Nature / Park", desc: "Lush greenery & golden hour" },
  { id: "luxury-hotel", label: "Luxury Hotel", desc: "Opulent architecture backdrop" },
  { id: "gym-fitness", label: "Gym & Fitness", desc: "Modern aesthetic fitness studio" },
];

const PRODUCT_TYPES = [
  { id: "clothing", label: "Clothing / Apparel" },
  { id: "accessory", label: "Accessory / Jewelry" },
  { id: "cosmetic", label: "Cosmetics / Skincare" },
  { id: "gadget", label: "Gadget / Electronics" },
  { id: "general", label: "General Product" },
];

const ASPECT_RATIOS = [
  { id: "1:1", label: "1:1", sub: "Square" },
  { id: "4:5", label: "4:5", sub: "Portrait" },
  { id: "9:16", label: "9:16", sub: "Story / Reel" },
  { id: "16:9", label: "16:9", sub: "Landscape" },
];

export default function ModelPage() {
  const [productFile, setProductFile] = useState<File | null>(null);
  const [productPreviewUrl, setProductPreviewUrl] = useState("");
  const [generatedUrl, setGeneratedUrl] = useState("");
  const [generationError, setGenerationError] = useState("");
  const [isPending, startTransition] = useTransition();
  const [lockedConfig, setLockedConfig] = useState(false);
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [isUpscaled, setIsUpscaled] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [availability, setAvailability] = useState<StudioAvailability | null>(null);

  // Model config
  const [gender, setGender] = useState("Female");
  const [ageRange, setAgeRange] = useState("25–34");
  const [ethnicity, setEthnicity] = useState("East Asian");
  const [bodyType, setBodyType] = useState("Athletic");
  const [hairStyle, setHairStyle] = useState("Long straight");
  const [pose, setPose] = useState("Standing neutral");
  const [expression, setExpression] = useState("Natural smile");
  const [scene, setScene] = useState("studio-white");
  const [productType, setProductType] = useState("clothing");
  const [aspectRatio, setAspectRatio] = useState("4:5");

  useEffect(() => {
    getProjectsAction().then((res) => {
      if (res.data) setProjects(res.data);
    });

    getStudioAvailabilityAction().then((status) => {
      setAvailability(status);
      const saved = localStorage.getItem("zonex_brand_model");
      if (saved) {
        try {
          const parsed = JSON.parse(saved);
          if (parsed.gender) setGender(parsed.gender);
          if (parsed.ethnicity) setEthnicity(parsed.ethnicity);
          if (parsed.ageRange) setAgeRange(parsed.ageRange);
          if (parsed.bodyType) setBodyType(parsed.bodyType);
          if (parsed.hairStyle) setHairStyle(parsed.hairStyle);
          setLockedConfig(true);
        } catch {
          // ignore
        }
      }
    });
  }, []);

  const handleFile = useCallback((file: File, url: string) => {
    setProductFile(file);
    setProductPreviewUrl(url);
    setGeneratedUrl("");
    setGenerationError("");
    setIsUpscaled(false);
  }, []);

  const handleGenerate = () => {
    if (!productPreviewUrl) {
      toast.error("Please upload your product image first.");
      return;
    }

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

      const toastId = toast.loading("Rendering model lookbook shoot...", {
        duration: 60000,
      });

      try {
        const result = await generateModelAction({
          gender,
          ageRange,
          ethnicity,
          bodyType,
          hairStyle,
          pose,
          expression,
          scene,
          productType,
          aspectRatio,
          productImageBase64: base64,
          productImageMime: mime,
          projectId: selectedProject || undefined,
        });

        toast.dismiss(toastId);

        if (result.success && result.imageUrl) {
          setGeneratedUrl(result.imageUrl);
          setGenerationError("");
          setIsUpscaled(false);

          const sceneLabel = SCENES.find((s) => s.id === scene)?.label || scene;
          await recordLocalGeneration({
            id: result.id || String(Date.now()),
            type: "model",
            label: `${gender} · ${ethnicity} · ${sceneLabel}`,
            imageUrl: result.imageUrl,
            creditsUsed: result.creditsUsed || 2,
            createdAt: new Date().toISOString(),
          });

          toast.success("Model photoshoot ready!");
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
      toast.error("Upscaling failed.");
    } finally {
      setIsUpscaling(false);
    }
  };

  const handleLockModel = () => {
    const nextLocked = !lockedConfig;
    setLockedConfig(nextLocked);
    if (nextLocked) {
      localStorage.setItem("zonex_brand_model", JSON.stringify({ gender, ethnicity, ageRange, bodyType, hairStyle }));
      toast.success("Model locked as Brand Model! Future shoots will keep this identity.");
    } else {
      localStorage.removeItem("zonex_brand_model");
      toast.info("Brand model unlocked.");
    }
  };

  const handleDownload = async (format: "jpg" | "png" = "png") => {
    if (!generatedUrl) return;
    await downloadGeneratedImage(generatedUrl, "zonex-model", format);
    toast.success(`Downloaded as ${format.toUpperCase()}`);
  };

  return (
    <div className="studio-shell">
      {/* ── Main Canvas ── */}
      <div className="studio-canvas">
        <div style={{ maxWidth: 840, margin: "0 auto" }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18, gap: 12, flexWrap: "wrap" }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <Users size={20} color="var(--brand-400)" />
                <h1 style={{ fontSize: "1.4rem", fontWeight: 700, margin: 0 }}>Human Model Studio</h1>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0 }}>
                Create studio lookbooks with virtual models wearing or presenting your product.
              </p>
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

          {/* Ethics / Safety banner */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 10,
              padding: "10px 14px",
              background: "var(--success-soft)",
              border: "1px solid var(--success-border)",
              borderRadius: 8,
              marginBottom: 18,
            }}
          >
            <Shield size={15} color="var(--success-text)" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
              <strong style={{ color: "var(--success-text)" }}>Synthetic Studio Models:</strong> All model portraits are fully synthetic composites — never based on real identifiable individuals.
            </span>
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

          {/* Upload product */}
          {!generatedUrl && !isPending && (
            <div className="card" style={{ padding: 22, marginBottom: 24 }}>
              <div style={{ fontSize: "0.82rem", fontWeight: 600, color: "var(--text-primary)", marginBottom: 12 }}>
                1. Upload product photo (apparel, jewelry, cosmetic, or gadget)
              </div>
              <UploadZone onFile={handleFile} />
            </div>
          )}

          {/* Loading */}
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
                Rendering model photoshoot...
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                Composing virtual model · Fitting your exact product · Matching studio lighting
              </div>
              <div className="shimmer" style={{ height: 4, borderRadius: 99, width: "55%", margin: "22px auto 0" }} />
            </div>
          )}

          {/* Result */}
          {generatedUrl && !isPending && (
            <div className="animate-fade-in">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
                <div className="badge badge-neutral" style={{ fontSize: "0.75rem" }}>
                  <Users size={12} /> {gender} · {ethnicity} · {SCENES.find((s) => s.id === scene)?.label || scene}
                </div>
                {isUpscaled && (
                  <span className="badge badge-green">
                    4K Upscaled
                  </span>
                )}
              </div>

              <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={generatedUrl}
                  alt="Generated model"
                  onError={() => {
                    setGenerationError("Rendered image failed to load. Please click Re-shoot Pose to try again.");
                    setGeneratedUrl("");
                  }}
                  style={{ width: "100%", maxHeight: "620px", objectFit: "contain", display: "block" }}
                />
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
                  onClick={handleLockModel}
                  className="btn-secondary"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    borderColor: lockedConfig ? "var(--success-border)" : undefined,
                    color: lockedConfig ? "var(--success-text)" : undefined,
                  }}
                >
                  {lockedConfig ? <BookmarkCheck size={15} /> : <Lock size={15} />}
                  {lockedConfig ? "Brand Model Locked" : "Save as Brand Model"}
                </button>
                <button
                  onClick={() => { setGeneratedUrl(""); setGenerationError(""); }}
                  className="btn-secondary"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <RotateCcw size={15} /> New Model
                </button>
                <button
                  onClick={handleGenerate}
                  className="btn-secondary"
                  style={{ display: "flex", alignItems: "center", gap: 6 }}
                >
                  <Sparkles size={15} /> Re-shoot Pose
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── Configurator Sidebar ── */}
      <aside className="studio-inspector">
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 2px" }}>Model & Scene</h2>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>Configure appearance & backdrop</p>
          </div>
          <button
            onClick={handleLockModel}
            title={lockedConfig ? "Unlock model" : "Lock this model across shoots"}
            style={{
              padding: "5px 10px",
              borderRadius: 7,
              border: `1px solid ${lockedConfig ? "var(--success-border)" : "var(--border-default)"}`,
              background: lockedConfig ? "var(--success-soft)" : "var(--bg-input)",
              color: lockedConfig ? "var(--success-text)" : "var(--text-secondary)",
              fontSize: "0.72rem",
              fontWeight: 600,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
            }}
          >
            <Lock size={12} />
            {lockedConfig ? "Locked" : "Lock"}
          </button>
        </div>

        {/* Product Type */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Product Category
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {PRODUCT_TYPES.map((pt) => {
              const selected = productType === pt.id;
              return (
                <button
                  key={pt.id}
                  onClick={() => setProductType(pt.id)}
                  style={{
                    padding: "5px 10px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                  }}
                >
                  {pt.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Gender */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Gender
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            {GENDERS.map((g) => {
              const selected = gender === g;
              return (
                <button
                  key={g}
                  onClick={() => setGender(g)}
                  style={{
                    flex: 1,
                    padding: "6px 8px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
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

        {/* Age Range */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Age Range
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            {AGE_RANGES.map((a) => {
              const selected = ageRange === a;
              return (
                <button
                  key={a}
                  onClick={() => setAgeRange(a)}
                  style={{
                    flex: 1,
                    padding: "6px 4px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.72rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                  }}
                >
                  {a}
                </button>
              );
            })}
          </div>
        </div>

        {/* Ethnicity */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Ethnicity
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {ETHNICITIES.map((e) => {
              const selected = ethnicity === e;
              return (
                <button
                  key={e}
                  onClick={() => setEthnicity(e)}
                  style={{
                    padding: "6px 10px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
                    fontWeight: selected ? 600 : 400,
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  {e}
                </button>
              );
            })}
          </div>
        </div>

        {/* Body Type & Hair Style */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Body Type
            </label>
            <select
              className="input-base"
              value={bodyType}
              onChange={(e) => setBodyType(e.target.value)}
              style={{ fontSize: "0.75rem", padding: "6px 8px" }}
            >
              {BODY_TYPES.map((b) => <option key={b} value={b}>{b}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Hair Style
            </label>
            <select
              className="input-base"
              value={hairStyle}
              onChange={(e) => setHairStyle(e.target.value)}
              style={{ fontSize: "0.75rem", padding: "6px 8px" }}
            >
              {HAIR_STYLES.map((h) => <option key={h} value={h}>{h}</option>)}
            </select>
          </div>
        </div>

        {/* Scene */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Environment / Scene
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {SCENES.map((s) => {
              const selected = scene === s.id;
              return (
                <button
                  key={s.id}
                  onClick={() => setScene(s.id)}
                  style={{
                    padding: "8px 10px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.75rem",
                    cursor: "pointer",
                    textAlign: "left",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{s.label}</div>
                  <div style={{ fontSize: "0.64rem", color: "var(--text-muted)" }}>{s.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Pose & Expression */}
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Pose
            </label>
            <select
              className="input-base"
              value={pose}
              onChange={(e) => setPose(e.target.value)}
              style={{ fontSize: "0.75rem", padding: "6px 8px" }}
            >
              {POSES.map((p) => <option key={p} value={p}>{p}</option>)}
            </select>
          </div>
          <div>
            <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 6 }}>
              Expression
            </label>
            <select
              className="input-base"
              value={expression}
              onChange={(e) => setExpression(e.target.value)}
              style={{ fontSize: "0.75rem", padding: "6px 8px" }}
            >
              {EXPRESSIONS.map((ex) => <option key={ex} value={ex}>{ex}</option>)}
            </select>
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Output Format
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            {ASPECT_RATIOS.map((r) => {
              const selected = aspectRatio === r.id;
              return (
                <button
                  key={r.id}
                  onClick={() => setAspectRatio(r.id)}
                  style={{
                    flex: 1,
                    padding: "6px",
                    borderRadius: 7,
                    border: `1px solid ${selected ? "var(--brand-500)" : "var(--border-default)"}`,
                    background: selected ? "var(--brand-soft)" : "var(--bg-input)",
                    color: selected ? "var(--text-primary)" : "var(--text-secondary)",
                    fontSize: "0.72rem",
                    cursor: "pointer",
                  }}
                >
                  <div style={{ fontWeight: 600 }}>{r.id}</div>
                  <div style={{ fontSize: "0.62rem", color: "var(--text-muted)" }}>{r.sub}</div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Generate action */}
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 14 }}>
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
              <><Loader2 size={16} className="animate-spin" /> Rendering Model Shoot...</>
            ) : (
              <><Sparkles size={16} /> Generate Model Shoot</>
            )}
          </button>
        </div>
      </aside>
    </div>
  );
}
