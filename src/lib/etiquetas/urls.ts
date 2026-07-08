import type { LabelFormatId, LabelOptions } from "@/lib/etiquetas/types";

export function buildEtiquetasPrintUrl(input: {
  ids?: string[];
  rutaId?: string;
  formato?: LabelFormatId;
  options?: LabelOptions;
  autoPrint?: boolean;
}) {
  const params = new URLSearchParams();

  if (input.rutaId) {
    params.set("ruta", input.rutaId);
  } else if (input.ids?.length) {
    params.set("ids", input.ids.join(","));
  }

  if (input.formato) params.set("formato", input.formato);
  if (input.options?.showCliente === false) params.set("cliente", "0");
  if (input.options?.showNotas === false) params.set("notas", "0");
  if (input.options?.showOrden === false) params.set("orden", "0");
  if (input.options?.showVentana) params.set("ventana", "1");
  if (input.options?.showChofer) params.set("chofer", "1");
  if (input.autoPrint) params.set("auto", "1");

  return `/print/etiquetas?${params.toString()}`;
}
