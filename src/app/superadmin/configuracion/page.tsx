import { redirect } from "next/navigation";
import { requireSuperAdmin } from "@/lib/tenant";

/** Pricing vive en cada logística — no hay config global. */
export default async function SuperadminConfiguracionPage() {
  await requireSuperAdmin();
  redirect("/superadmin/logisticas");
}
