"use server";

import { requireAdminPanel } from "@/lib/admin-access";
import { fetchLabelsByIds } from "@/lib/etiquetas/fetch";

export async function getEtiquetaPreview(envioId: string) {
  await requireAdminPanel();
  const labels = await fetchLabelsByIds([envioId]);
  return labels[0] ?? null;
}
