"use server";

import { requireAdminPanel } from "@/lib/admin-access";
import { fetchLabelsByIds } from "@/lib/etiquetas/fetch";
import { requireLogisticaScopeAction } from "@/lib/tenant";

export async function getEtiquetaPreview(envioId: string) {
  await requireAdminPanel();
  const { logisticaId } = await requireLogisticaScopeAction();
  const labels = await fetchLabelsByIds([envioId], logisticaId);
  return labels[0] ?? null;
}
