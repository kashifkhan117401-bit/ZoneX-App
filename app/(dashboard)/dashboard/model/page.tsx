"use client";

import { useState, useTransition, useCallback, useEffect } from "react";
import Link from "next/link";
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
  Sparkle,
  BookmarkCheck,
  FolderPlus,
  AlertTriangle,
  KeyRound,
} from "lucide-react";
import { UploadZone } from "@/components/shared/UploadZone";
import { generateModelAction, type ImageProvider } from "@/lib/actions/generate-model";
import { upscaleAction } from "@/lib/actions/upscale";
import { getProviderStatusAction, type ProviderStatus } from "@/lib/actions/providers";
import { ProviderSelector, PROVIDERS } from "@/components/canvas/ProviderSelector";
import {
  prepareProductImage,
  splitDataUrl,
  downloadGeneratedImage,
  getSavedApiKeys,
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
  const [provider, setProvider] = useState<ImageProvider>("gemini-2.5");
  const [isUpscaling, setIsUpscaling] = useState(false);
  const [isUpscaled, setIsUpscaled] = useState(false);
  const [projects, setProjects] = useState<ProjectItem[]>([]);
  const [selectedProject, setSelectedProject] = useState<string>("");
  const [providerStatus, setProviderStatus] = useState<ProviderStatus | null>(null);
  const [localKeysReady, setLocalKeysReady] = useState({ gemini: false, fal: false });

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

    getProviderStatusAction().then((status) => {
      const savedKeys = getSavedApiKeys();
      const hasLocalGemini = Boolean(savedKeys.geminiApiKey);
      const hasLocalFal = Boolean(savedKeys.falKey);
      setLocalKeysReady({ gemini: hasLocalGemini, fal: hasLocalFal });
      setProviderStatus(status);

      const geminiReadyNow = status.geminiConfigured || hasLocalGemini;
      const falReadyNow = status.falConfigured || hasLocalFal;
      if (!geminiReadyNow && falReadyNow) {
        setProvider("fal-flux");
      }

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

  const geminiReady = (providerStatus?.geminiConfigured ?? false) || localKeysReady.gemini;
  const falReady = (providerStatus?.falConfigured ?? false) || localKeysReady.fal;
  const anyProviderReady = geminiReady || falReady;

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

    const providerInfo = PROVIDERS.find((p) => p.id === provider)!;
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

      const savedKeys = getSavedApiKeys();
      const toastId = toast.loading(`Creating model photoshoot with ${providerInfo.name}...`, {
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
          provider,
          productImageBase64: base64,
          productImageMime: mime,
          projectId: selectedProject || undefined,
          geminiApiKey: savedKeys.geminiApiKey,
          falApiKey: savedKeys.falKey,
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
            provider: result.modelUsed || providerInfo.name,
            creditsUsed: result.creditsUsed || 2,
            createdAt: new Date().toISOString(),
          });

          const note = result.switchedProvider
            ? ` (auto-routed to ${result.modelUsed || result.provider})`
            : "";
          toast.success(`Model photoshoot created!${note}`);
        } else {
          const errMsg =
            result.error ?? "Generation failed. Check your API key or try another provider.";
          setGenerationError(errMsg);
          toast.error(errMsg);
        }
      } catch (err) {
        toast.dismiss(toastId);
        const errMsg =
          err instanceof Error
            ? err.message
            : "Request failed. Make sure the image is under 20 MB and your API key is valid.";
        setGenerationError(errMsg);
        toast.error(errMsg);
      }
    });
  };

  const handleUpscale = async () => {
    if (!generatedUrl || isUpscaling) return;
    setIsUpscaling(true);
    const toastId = toast.loading("Upscaling to 4K ultra high resolution...");
    try {
      const savedKeys = getSavedApiKeys();
      const res = await upscaleAction(generatedUrl, savedKeys.falKey);
      toast.dismiss(toastId);
      if (res.success && res.imageUrl) {
        setGeneratedUrl(res.imageUrl);
        setIsUpscaled(true);
        toast.success("Image upscaled to 4K ultra-sharp!");
      } else {
        toast.error(res.error ?? "Upscaling failed.");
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
      toast.success("Model locked as Brand Model! Future shoots will maintain this model.");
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
    <div style={{ display: "flex", height: "100vh", overflow: "hidden" }}>
      {/* ── Main Canvas ── */}
      <div style={{ flex: 1, overflow: "auto", padding: 32 }}>
        <div style={{ maxWidth: 840, margin: "0 auto" }}>
          {/* Header */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                <Users size={22} color="#ffffff" />
                <h1 style={{ fontSize: "1.5rem", fontWeight: 800, margin: 0 }}>Human Model Studio</h1>
                <span className="badge badge-purple" style={{ fontSize: "0.65rem" }}>
                  {PROVIDERS.find((p) => p.id === provider)?.credits} / render
                </span>
              </div>
              <p style={{ color: "var(--text-secondary)", fontSize: "0.85rem", margin: 0 }}>
                Create photorealistic virtual models wearing or showcasing your product.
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
                    padding: "3px 8px",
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
              padding: "10px 16px",
              background: "rgba(255,255,255,0.04)",
              border: "1px solid var(--border-default)",
              borderRadius: 10,
              marginBottom: 20,
            }}
          >
            <Shield size={16} color="#ffffff" style={{ flexShrink: 0 }} />
            <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
              <strong style={{ color: "#ffffff" }}>100% Virtual Studio Models:</strong> Generated faces are fully synthetic composites — never based on real identifiable individuals. Safe for full commercial advertising.
            </span>
          </div>

          {/* Missing API Key Banner */}
          {providerStatus && !anyProviderReady && (
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "12px 16px",
                background: "rgba(255,255,255,0.05)",
                border: "1px solid rgba(255,255,255,0.28)",
                borderRadius: 10,
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <KeyRound size={16} color="#ffffff" style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "0.78rem", color: "var(--text-secondary)" }}>
                  <strong style={{ color: "#ffffff" }}>API key required for live generation:</strong> Add{" "}
                  <code>GEMINI_API_KEY</code> or <code>FAL_KEY</code> in <code>.env.local</code> or configure it in Settings.
                </span>
              </div>
              <Link
                href="/dashboard/settings#api-keys"
                className="btn-secondary"
                style={{ fontSize: "0.74rem", padding: "6px 12px", whiteSpace: "nowrap", textDecoration: "none" }}
              >
                Configure Keys
              </Link>
            </div>
          )}

          {/* Error Banner */}
          {generationError && !isPending && (
            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                justifyContent: "space-between",
                gap: 12,
                padding: "12px 16px",
                background: "rgba(255,255,255,0.07)",
                border: "1px solid rgba(255,255,255,0.45)",
                borderRadius: 10,
                marginBottom: 20,
              }}
            >
              <div style={{ display: "flex", alignItems: "flex-start", gap: 10 }}>
                <AlertTriangle size={16} color="#ffffff" style={{ flexShrink: 0, marginTop: 2 }} />
                <div style={{ fontSize: "0.8rem", color: "#ffffff", lineHeight: 1.45 }}>
                  {generationError}
                </div>
              </div>
              {generationError.toLowerCase().includes("api key") && (
                <Link
                  href="/dashboard/settings#api-keys"
                  className="btn-secondary"
                  style={{ fontSize: "0.74rem", padding: "5px 10px", whiteSpace: "nowrap", textDecoration: "none" }}
                >
                  Open API Keys
                </Link>
              )}
            </div>
          )}

          {/* Upload product */}
          {!generatedUrl && !isPending && (
            <div className="card" style={{ padding: 24, marginBottom: 24 }}>
              <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "var(--text-primary)", marginBottom: 12 }}>
                STEP 1 — Upload your product (clothing, jewelry, cosmetic, or gadget)
              </div>
              <UploadZone onFile={handleFile} />
            </div>
          )}

          {/* Loading */}
          {isPending && (
            <div
              className="card"
              style={{
                padding: 60,
                textAlign: "center",
                marginBottom: 24,
                background: "#0f0f0f",
              }}
            >
              <div style={{ position: "relative", display: "inline-block", marginBottom: 20 }}>
                <div
                  style={{
                    width: 64,
                    height: 64,
                    border: "2px solid rgba(255,255,255,0.18)",
                    borderTop: "2px solid #ffffff",
                    borderRadius: "50%",
                    animation: "spin-slow 1s linear infinite",
                  }}
                />
                <Sparkles
                  size={22}
                  color="#ffffff"
                  style={{
                    position: "absolute",
                    top: "50%",
                    left: "50%",
                    transform: "translate(-50%, -50%)",
                  }}
                />
              </div>
              <div style={{ fontWeight: 700, fontSize: "1.05rem", marginBottom: 6 }}>
                Creating model photoshoot with {PROVIDERS.find((p) => p.id === provider)?.name}...
              </div>
              <div style={{ color: "var(--text-muted)", fontSize: "0.82rem" }}>
                Rendering virtual model · Fitting your exact product · Matching studio lighting
              </div>
              <div className="shimmer" style={{ height: 4, borderRadius: 99, marginTop: 24, width: "60%", margin: "24px auto 0" }} />
            </div>
          )}

          {/* Result */}
          {generatedUrl && !isPending && (
            <div className="animate-fade-in">
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
                <div className="badge badge-purple" style={{ fontSize: "0.75rem", display: "flex", alignItems: "center", gap: 5 }}>
                  <Users size={12} /> {gender} · {ethnicity} · {scene}
                </div>
                {isUpscaled && (
                  <span className="badge badge-green" style={{ fontSize: "0.7rem", display: "flex", alignItems: "center", gap: 4 }}>
                    <Sparkle size={11} /> 4K Ultra High-Res
                  </span>
                )}
              </div>

              <div className="card" style={{ overflow: "hidden", marginBottom: 16 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={generatedUrl}
                  alt="Generated model"
                  onError={() => {
                    setGenerationError("Generated image failed to load. Please click Re-shoot Pose to try again.");
                    setGeneratedUrl("");
                  }}
                  style={{ width: "100%", maxHeight: "620px", objectFit: "contain", display: "block", borderRadius: 12 }}
                />
              </div>

              <div style={{ display: "flex", gap: 10, flexWrap: "wrap", alignItems: "center" }}>
                <button onClick={() => handleDownload("jpg")} className="btn-primary" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Download size={15} /> Download JPG
                </button>
                <button onClick={() => handleDownload("png")} className="btn-secondary" style={{ display: "flex", alignItems: "center", gap: 6 }}>
                  <Download size={15} /> PNG
                </button>
                <button
                  onClick={handleUpscale}
                  disabled={isUpscaling || isUpscaled}
                  className="btn-secondary"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    border: isUpscaled ? "1px solid #ffffff" : undefined,
                    color: isUpscaled ? "#ffffff" : undefined,
                  }}
                >
                  {isUpscaling ? <Loader2 size={15} className="animate-spin" /> : <Maximize2 size={15} />}
                  {isUpscaled ? "4K Enhanced ✓" : "Upscale 4×"}
                </button>
                <button
                  onClick={handleLockModel}
                  className="btn-secondary"
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 6,
                    background: lockedConfig ? "#ffffff" : undefined,
                    color: lockedConfig ? "#000000" : undefined,
                    border: lockedConfig ? "1px solid #ffffff" : undefined,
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
      <aside
        style={{
          width: 390,
          background: "var(--bg-card)",
          borderLeft: "1px solid var(--border-subtle)",
          padding: 24,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 20,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div>
            <h2 style={{ fontSize: "0.95rem", fontWeight: 700, margin: "0 0 2px" }}>Model & Scene Studio</h2>
            <p style={{ fontSize: "0.75rem", color: "var(--text-muted)", margin: 0 }}>Configure human traits & surroundings</p>
          </div>
          <button
            onClick={handleLockModel}
            title={lockedConfig ? "Unlock model" : "Lock this model across shoots"}
            style={{
              padding: "5px 10px",
              borderRadius: 7,
              border: `1px solid ${lockedConfig ? "#ffffff" : "var(--border-default)"}`,
              background: lockedConfig ? "#ffffff" : "var(--bg-input)",
              color: lockedConfig ? "#000000" : "var(--text-muted)",
              fontSize: "0.72rem",
              fontWeight: lockedConfig ? 700 : 500,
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

        {/* Provider Selector */}
        <div>
          <ProviderSelector
            value={provider}
            onChange={setProvider}
            availability={providerStatus ? { geminiReady, falReady } : undefined}
          />
        </div>

        {/* Product Type */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Product Category
          </label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {PRODUCT_TYPES.map((pt) => (
              <button
                key={pt.id}
                onClick={() => setProductType(pt.id)}
                style={{
                  padding: "5px 10px",
                  borderRadius: 7,
                  border: `1px solid ${productType === pt.id ? "#ffffff" : "var(--border-default)"}`,
                  background: productType === pt.id ? "#ffffff" : "var(--bg-input)",
                  color: productType === pt.id ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.75rem",
                  fontWeight: productType === pt.id ? 700 : 400,
                  cursor: "pointer",
                }}
              >
                {pt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Gender */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Gender
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            {GENDERS.map((g) => (
              <button
                key={g}
                onClick={() => setGender(g)}
                style={{
                  flex: 1,
                  padding: "6px 8px",
                  borderRadius: 7,
                  border: `1px solid ${gender === g ? "#ffffff" : "var(--border-default)"}`,
                  background: gender === g ? "#ffffff" : "var(--bg-input)",
                  color: gender === g ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.75rem",
                  fontWeight: gender === g ? 700 : 400,
                  cursor: "pointer",
                }}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        {/* Age Range */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Age Range
          </label>
          <div style={{ display: "flex", gap: 6 }}>
            {AGE_RANGES.map((a) => (
              <button
                key={a}
                onClick={() => setAgeRange(a)}
                style={{
                  flex: 1,
                  padding: "6px 4px",
                  borderRadius: 7,
                  border: `1px solid ${ageRange === a ? "#ffffff" : "var(--border-default)"}`,
                  background: ageRange === a ? "#ffffff" : "var(--bg-input)",
                  color: ageRange === a ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.72rem",
                  fontWeight: ageRange === a ? 700 : 400,
                  cursor: "pointer",
                }}
              >
                {a}
              </button>
            ))}
          </div>
        </div>

        {/* Ethnicity */}
        <div>
          <label style={{ fontSize: "0.78rem", fontWeight: 600, color: "var(--text-secondary)", display: "block", marginBottom: 8 }}>
            Ethnicity
          </label>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 6 }}>
            {ETHNICITIES.map((e) => (
              <button
                key={e}
                onClick={() => setEthnicity(e)}
                style={{
                  padding: "6px 10px",
                  borderRadius: 7,
                  border: `1px solid ${ethnicity === e ? "#ffffff" : "var(--border-default)"}`,
                  background: ethnicity === e ? "#ffffff" : "var(--bg-input)",
                  color: ethnicity === e ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.75rem",
                  fontWeight: ethnicity === e ? 700 : 400,
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                {e}
              </button>
            ))}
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
            {SCENES.map((s) => (
              <button
                key={s.id}
                onClick={() => setScene(s.id)}
                style={{
                  padding: "8px 10px",
                  borderRadius: 7,
                  border: `1px solid ${scene === s.id ? "#ffffff" : "var(--border-default)"}`,
                  background: scene === s.id ? "#ffffff" : "var(--bg-input)",
                  color: scene === s.id ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.75rem",
                  cursor: "pointer",
                  textAlign: "left",
                }}
              >
                <div style={{ fontWeight: 700 }}>{s.label}</div>
                <div style={{ fontSize: "0.62rem", color: scene === s.id ? "rgba(0,0,0,0.65)" : "var(--text-muted)" }}>{s.desc}</div>
              </button>
            ))}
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
            {ASPECT_RATIOS.map((r) => (
              <button
                key={r.id}
                onClick={() => setAspectRatio(r.id)}
                style={{
                  flex: 1,
                  padding: "6px",
                  borderRadius: 7,
                  border: `1px solid ${aspectRatio === r.id ? "#ffffff" : "var(--border-default)"}`,
                  background: aspectRatio === r.id ? "#ffffff" : "var(--bg-input)",
                  color: aspectRatio === r.id ? "#000000" : "var(--text-secondary)",
                  fontSize: "0.72rem",
                  cursor: "pointer",
                }}
              >
                <div style={{ fontWeight: 700 }}>{r.id}</div>
                <div style={{ fontSize: "0.6rem", color: aspectRatio === r.id ? "rgba(0,0,0,0.65)" : "var(--text-muted)" }}>{r.sub}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Generate action */}
        <div style={{ borderTop: "1px solid var(--border-subtle)", paddingTop: 16 }}>
          <button
            onClick={handleGenerate}
            disabled={isPending || !productPreviewUrl}
            className="btn-primary"
            style={{
              width: "100%",
              padding: "13px",
              fontSize: "0.95rem",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            {isPending ? (
              <><Loader2 size={16} style={{ animation: "spin-slow 1s linear infinite" }} /> Generating Model Shoot...</>
            ) : (
              <><Sparkles size={16} /> Generate Model Shoot</>
            )}
          </button>
          <p style={{ textAlign: "center", color: "var(--text-muted)", fontSize: "0.72rem", marginTop: 8 }}>
            {PROVIDERS.find((p) => p.id === provider)?.credits} per render · 100% Virtual Studio
          </p>
        </div>
      </aside>
    </div>
  );
}
