import { requireAdmin } from "@/lib/session";
import { buildLiveSnapshot } from "@/lib/live-snapshot";
import { LiveOpsBoard } from "@/components/admin/live-ops-board";

export default async function EnVivoPage() {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const initial = await buildLiveSnapshot(logisticaId);

  return <LiveOpsBoard initial={initial} />;
}
