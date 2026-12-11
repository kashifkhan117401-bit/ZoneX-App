import { Sidebar } from "@/components/dashboard/Sidebar";
import { getAdminContext } from "@/lib/admin";
import { getWorkspaceSummaryAction } from "@/lib/actions/workspace";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const [adminCtx, summary] = await Promise.all([
    getAdminContext(),
    getWorkspaceSummaryAction(),
  ]);

  return (
    <div style={{ display: "flex", minHeight: "100vh", background: "var(--bg-base)" }}>
      <Sidebar
        isAdmin={adminCtx.isAdmin}
        credits={summary.credits}
        plan={summary.plan}
      />
      <main style={{ flex: 1, overflow: "auto", minWidth: 0 }}>
        {children}
      </main>
    </div>
  );
}
