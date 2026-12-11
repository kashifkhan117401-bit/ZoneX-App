import { redirect } from "next/navigation";
import { getAdminContext } from "@/lib/admin";
import { AdminConsoleClient } from "@/components/admin/AdminConsoleClient";

export default async function AdminPage() {
  const adminCtx = await getAdminContext();

  if (!adminCtx.isAdmin) {
    redirect("/dashboard");
  }

  return <AdminConsoleClient adminEmail={adminCtx.email} />;
}
