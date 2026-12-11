import { SignInButton, SignUpButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import {
  Aperture,
  ArrowRight,
  Camera,
  Check,
  Layers,
  Upload,
  Users,
  SlidersHorizontal,
  Download,
} from "lucide-react";

export default async function LandingPage() {
  const { userId } = await auth();
  if (userId) redirect("/dashboard");

  const capabilities = [
    {
      icon: Camera,
      title: "Product Studio",
      desc: "Place raw product shots onto clean marble, wood, studio cyclorama, or custom backgrounds with realistic shadows and lighting.",
    },
    {
      icon: Users,
      title: "Model Lookbooks",
      desc: "Showcase apparel, accessories, cosmetics, and gadgets with customizable virtual studio models across curated environments.",
    },
    {
      icon: Layers,
      title: "Brand Presets",
      desc: "Save your brand's preferred backgrounds, framing ratios, and model profiles so product catalogs stay visually consistent.",
    },
  ];

  const workflow = [
    {
      step: "01",
      icon: Upload,
      title: "Upload product photo",
      desc: "Drop a standard JPG, PNG, or WebP shot of your item.",
    },
    {
      step: "02",
      icon: SlidersHorizontal,
      title: "Choose scene & framing",
      desc: "Pick background surfaces, camera angles, or model traits.",
    },
    {
      step: "03",
      icon: Download,
      title: "Compare & export",
      desc: "Inspect before/after fidelity, upscale if needed, and download.",
    },
  ];

  const plans = [
    {
      name: "Free",
      price: "$0",
      credits: "20 starter credits",
      cta: "Get started",
      highlight: false,
      items: ["Product Photography studio", "Model Lookbook studio", "JPG & PNG exports"],
    },
    {
      name: "Starter",
      price: "$19",
      credits: "200 credits / mo",
      cta: "Choose Starter",
      highlight: false,
      items: ["200 monthly credits", "All studio environments", "Project folders"],
    },
    {
      name: "Pro",
      price: "$49",
      credits: "800 credits / mo",
      cta: "Choose Pro",
      highlight: true,
      items: ["800 monthly credits", "4× high-res upscaling", "Brand consistency presets"],
    },
    {
      name: "Business",
      price: "$149",
      credits: "3,000 credits / mo",
      cta: "Choose Business",
      highlight: false,
      items: ["3,000 monthly credits", "Unlimited brand presets", "Priority processing"],
    },
  ];

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg-base)", color: "var(--text-primary)" }}>
      {/* Top Navigation */}
      <header
        style={{
          borderBottom: "1px solid var(--border-subtle)",
          position: "sticky",
          top: 0,
          zIndex: 50,
          background: "rgba(255, 255, 255, 0.92)",
          backdropFilter: "blur(10px)",
        }}
      >
        <div
          style={{
            maxWidth: 1140,
            margin: "0 auto",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div
              style={{
                width: 30,
                height: 30,
                borderRadius: 7,
                background: "var(--brand-500)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Aperture size={17} color="#ffffff" />
            </div>
            <span style={{ fontFamily: "'Plus Jakarta Sans', sans-serif", fontWeight: 700, fontSize: "1.05rem", letterSpacing: "-0.02em" }}>
              ZoneX
            </span>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <SignInButton mode="modal">
              <button className="btn-secondary" style={{ padding: "7px 14px", fontSize: "0.82rem" }}>
                Sign in
              </button>
            </SignInButton>
            <SignUpButton mode="modal">
              <button className="btn-primary" style={{ padding: "7px 14px", fontSize: "0.82rem" }}>
                Get started
              </button>
            </SignUpButton>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section style={{ maxWidth: 1140, margin: "0 auto", padding: "84px 24px 64px" }}>
        <div style={{ maxWidth: 700, margin: "0 auto", textAlign: "center" }}>
          <span className="badge badge-blue" style={{ marginBottom: 18 }}>
            E-Commerce Visual Studio
          </span>
          <h1
            style={{
              fontSize: "clamp(2.25rem, 4.5vw, 3.5rem)",
              fontWeight: 800,
              margin: "0 0 18px",
              color: "var(--text-primary)",
            }}
          >
            Commercial product photography without booking a studio
          </h1>
          <p
            style={{
              fontSize: "1.05rem",
              color: "var(--text-secondary)",
              lineHeight: 1.65,
              margin: "0 auto 30px",
              maxWidth: 580,
            }}
          >
            Upload a clean product shot, choose your surface lighting or model lookbook setup, and export catalog-ready imagery for storefronts and campaigns.
          </p>

          <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
            <SignUpButton mode="modal">
              <button className="btn-primary" style={{ padding: "11px 22px", display: "inline-flex", alignItems: "center", gap: 6 }}>
                Open Studio <ArrowRight size={15} />
              </button>
            </SignUpButton>
            <SignInButton mode="modal">
              <button className="btn-secondary" style={{ padding: "11px 20px" }}>
                Sign in to workspace
              </button>
            </SignInButton>
          </div>
        </div>

        {/* Clean 3-Step Workflow Bar */}
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 14,
            marginTop: 56,
          }}
        >
          {workflow.map((item) => (
            <div
              key={item.step}
              className="card"
              style={{
                padding: 20,
                display: "flex",
                alignItems: "flex-start",
                gap: 14,
              }}
            >
              <div
                style={{
                  width: 34,
                  height: 34,
                  borderRadius: 8,
                  background: "var(--bg-overlay)",
                  border: "1px solid var(--border-default)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flexShrink: 0,
                }}
              >
                <item.icon size={16} color="var(--brand-400)" />
              </div>
              <div>
                <div style={{ fontSize: "0.7rem", fontWeight: 600, color: "var(--text-muted)", marginBottom: 3 }}>
                  STEP {item.step}
                </div>
                <div style={{ fontSize: "0.92rem", fontWeight: 600, marginBottom: 4 }}>
                  {item.title}
                </div>
                <div style={{ fontSize: "0.8rem", color: "var(--text-secondary)", lineHeight: 1.5 }}>
                  {item.desc}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Capabilities */}
      <section style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 24px 64px", borderTop: "1px solid var(--border-subtle)" }}>
        <div style={{ marginBottom: 28 }}>
          <h2 style={{ fontSize: "1.55rem", margin: "0 0 8px" }}>Built for product teams & online stores</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", margin: 0 }}>
            Consistent framing, lighting, and brand presets across every SKU.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
            gap: 16,
          }}
        >
          {capabilities.map((cap) => (
            <div key={cap.title} className="card" style={{ padding: 24 }}>
              <div
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 8,
                  background: "var(--brand-soft)",
                  border: "1px solid var(--brand-border)",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 14,
                }}
              >
                <cap.icon size={18} color="var(--brand-400)" />
              </div>
              <h3 style={{ fontSize: "1rem", margin: "0 0 8px" }}>{cap.title}</h3>
              <p style={{ color: "var(--text-secondary)", lineHeight: 1.6, margin: 0, fontSize: "0.86rem" }}>
                {cap.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Pricing */}
      <section style={{ maxWidth: 1140, margin: "0 auto", padding: "48px 24px 80px", borderTop: "1px solid var(--border-subtle)" }}>
        <div style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: "1.55rem", margin: "0 0 8px" }}>Simple credit pricing</h2>
          <p style={{ color: "var(--text-secondary)", fontSize: "0.92rem", margin: 0 }}>
            Start free and scale as your catalog grows.
          </p>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 16,
          }}
        >
          {plans.map((p) => (
            <div
              key={p.name}
              className="card"
              style={{
                padding: 22,
                borderColor: p.highlight ? "var(--brand-500)" : "var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
                  <span style={{ fontSize: "0.9rem", fontWeight: 600 }}>{p.name}</span>
                  {p.highlight && <span className="badge badge-blue">Popular</span>}
                </div>
                <div style={{ fontSize: "1.9rem", fontWeight: 800, marginBottom: 2 }}>
                  {p.price}
                  <span style={{ fontSize: "0.82rem", color: "var(--text-muted)", fontWeight: 400 }}>/mo</span>
                </div>
                <div style={{ fontSize: "0.78rem", color: "var(--text-secondary)", marginBottom: 16 }}>
                  {p.credits}
                </div>
                <ul style={{ listStyle: "none", padding: 0, margin: "0 0 20px", display: "flex", flexDirection: "column", gap: 8 }}>
                  {p.items.map((item) => (
                    <li key={item} style={{ display: "flex", alignItems: "center", gap: 8, fontSize: "0.8rem", color: "var(--text-secondary)" }}>
                      <Check size={14} color="var(--brand-400)" style={{ flexShrink: 0 }} />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <SignUpButton mode="modal">
                <button
                  className={p.highlight ? "btn-primary" : "btn-secondary"}
                  style={{ width: "100%" }}
                >
                  {p.cta}
                </button>
              </SignUpButton>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer
        style={{
          borderTop: "1px solid var(--border-subtle)",
          padding: "24px",
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: "0.78rem",
        }}
      >
        © 2026 ZoneX. Virtual model imagery is synthetically generated for commercial product presentation.
      </footer>
    </div>
  );
}
