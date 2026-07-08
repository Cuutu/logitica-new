import { requireAdmin } from "@/lib/session";
import { buildLiveSnapshot } from "@/lib/live-snapshot";
import { LiveOpsBoard } from "@/components/admin/live-ops-board";

export default async function EnVivoPage() {
  await requireAdmin();
  const initial = await buildLiveSnapshot();

  return <LiveOpsBoard initial={initial} />;
}
