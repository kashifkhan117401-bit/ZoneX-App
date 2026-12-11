"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { UserButton, useUser } from "@clerk/nextjs";
import {
  Aperture,
  LayoutDashboard,
  Camera,
  Users,
  FolderOpen,
  Settings,
  ShieldCheck,
  CreditCard,
} from "lucide-react";

interface SidebarProps {
  isAdmin?: boolean;
  credits?: number | null;
  plan?: string;
}

const navItems = [
  { href: "/dashboard", icon: LayoutDashboard, label: "Overview", exact: true },
  { href: "/dashboard/product", icon: Camera, label: "Product Studio" },
  { href: "/dashboard/model", icon: Users, label: "Model Studio" },
  { href: "/dashboard/projects", icon: FolderOpen, label: "Projects" },
  { href: "/dashboard/settings", icon: Settings, label: "Settings" },
];

export function Sidebar({ isAdmin = false, credits = null, plan = "studio" }: SidebarProps) {
  const pathname = usePathname();
  const { user } = useUser();

  const displayName =
    user?.fullName ||
    user?.firstName ||
    user?.username ||
    "Workspace Member";
  const displayEmail = user?.primaryEmailAddress?.emailAddress || "";
  const formattedPlan = plan
    ? `${plan.charAt(0).toUpperCase()}${plan.slice(1)} plan`
    : "Studio";

  return (
    <aside className="sidebar">
      {/* Logo */}
      <div
        style={{
          padding: "18px 16px 14px",
          borderBottom: "1px solid var(--border-subtle)",
        }}
      >
        <Link href="/dashboard" style={{ display: "flex", alignItems: "center", gap: 10, textDecoration: "none" }}>
          <div
            style={{
              width: 30,
              height: 30,
              borderRadius: 7,
              background: "var(--brand-500)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
            }}
          >
            <Aperture size={17} color="#ffffff" />
          </div>
          <span
            style={{
              fontFamily: "'Plus Jakarta Sans', sans-serif",
              fontWeight: 700,
              fontSize: "1.05rem",
              color: "var(--text-primary)",
              letterSpacing: "-0.02em",
            }}
          >
            ZoneX
          </span>
        </Link>
      </div>

      {/* Workspace / Credits card */}
      <div style={{ padding: "12px 14px", borderBottom: "1px solid var(--border-subtle)" }}>
        <div
          style={{
            background: "var(--bg-card)",
            border: "1px solid var(--border-subtle)",
            borderRadius: 8,
            padding: "10px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <div>
            <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", marginBottom: 2 }}>
              {credits !== null ? "Credits remaining" : "Workspace"}
            </div>
            <div style={{ fontSize: "1.05rem", fontWeight: 700, color: "var(--text-primary)", fontVariantNumeric: "tabular-nums" }}>
              {credits !== null ? credits.toLocaleString() : "Active"}
            </div>
          </div>
          <Link href="/dashboard/settings#billing">
            <button
              className="btn-secondary"
              style={{
                fontSize: "0.72rem",
                padding: "5px 9px",
                display: "flex",
                alignItems: "center",
                gap: 4,
              }}
            >
              <CreditCard size={11} /> Billing
            </button>
          </Link>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: "10px 8px", overflowY: "auto" }}>
        <div style={{ fontSize: "0.68rem", fontWeight: 600, color: "var(--text-muted)", padding: "6px 10px 4px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
          Workspace
        </div>
        {navItems.map((item) => {
          const active = item.exact ? pathname === item.href : pathname.startsWith(item.href);
          return (
            <Link
              key={item.href}
              href={item.href}
              style={{ textDecoration: "none", display: "block", marginBottom: 2 }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 7,
                  background: active ? "var(--bg-overlay)" : "transparent",
                  border: active ? "1px solid var(--border-default)" : "1px solid transparent",
                  color: active ? "var(--text-primary)" : "var(--text-secondary)",
                  transition: "all 0.15s",
                  cursor: "pointer",
                }}
                className={!active ? "sidebar-nav-item" : ""}
              >
                <item.icon size={16} color={active ? "var(--brand-400)" : "currentColor"} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "0.85rem", fontWeight: active ? 600 : 400, flex: 1 }}>
                  {item.label}
                </span>
              </div>
            </Link>
          );
        })}

        {/* Admin-only navigation */}
        {isAdmin && (
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: "0.68rem", fontWeight: 600, color: "var(--text-muted)", padding: "6px 10px 4px", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              Administration
            </div>
            <Link
              href="/dashboard/admin"
              style={{ textDecoration: "none", display: "block" }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 10,
                  padding: "8px 10px",
                  borderRadius: 7,
                  background: pathname.startsWith("/dashboard/admin") ? "var(--brand-soft)" : "transparent",
                  border: pathname.startsWith("/dashboard/admin") ? "1px solid var(--brand-border)" : "1px solid transparent",
                  color: pathname.startsWith("/dashboard/admin") ? "var(--brand-400)" : "var(--text-secondary)",
                  transition: "all 0.15s",
                  cursor: "pointer",
                }}
                className={!pathname.startsWith("/dashboard/admin") ? "sidebar-nav-item" : ""}
              >
                <ShieldCheck size={16} style={{ flexShrink: 0 }} />
                <span style={{ fontSize: "0.85rem", fontWeight: pathname.startsWith("/dashboard/admin") ? 600 : 400, flex: 1 }}>
                  Admin Console
                </span>
              </div>
            </Link>
          </div>
        )}
      </nav>

      {/* Bottom user area */}
      <div
        style={{
          padding: "12px 14px",
          borderTop: "1px solid var(--border-subtle)",
          display: "flex",
          alignItems: "center",
          gap: 10,
        }}
      >
        <UserButton
          appearance={{
            elements: {
              avatarBox: { width: 32, height: 32 },
            },
          }}
        />
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontSize: "0.8rem", fontWeight: 600, color: "var(--text-primary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {displayName}
          </div>
          <div style={{ fontSize: "0.7rem", color: "var(--text-muted)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
            {displayEmail || formattedPlan}
          </div>
        </div>
      </div>

      <style>{`
        .sidebar-nav-item:hover {
          background: rgba(255, 255, 255, 0.04) !important;
          color: var(--text-primary) !important;
        }
      `}</style>
    </aside>
  );
}
