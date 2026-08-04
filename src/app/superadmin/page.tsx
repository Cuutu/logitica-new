import { requireSuperAdmin } from "@/lib/tenant";
import { getSuperadminDashboardData } from "@/lib/superadmin/dashboard-query";
import { SuperadminDashboard } from "@/components/superadmin/superadmin-dashboard";

export default async function SuperAdminDashboardPage() {
  await requireSuperAdmin();
  const data = await getSuperadminDashboardData();
  return <SuperadminDashboard kpis={data.kpis} rows={data.rows} />;
}
