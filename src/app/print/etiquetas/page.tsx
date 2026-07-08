import { notFound } from "next/navigation";
import { requireAdminPanel } from "@/lib/admin-access";
import { fetchLabelsByIds, fetchLabelsByRutaId } from "@/lib/etiquetas/fetch";
import { requireLogisticaScope } from "@/lib/tenant";
import {
  parseLabelFormat,
  parseLabelOptions,
} from "@/lib/etiquetas/types";
import { EtiquetasPrintSheet } from "@/components/etiquetas/etiquetas-print-sheet";
import { EtiquetasPrintToolbar } from "@/components/etiquetas/etiquetas-print-toolbar";

type PageProps = {
  searchParams: Promise<{
    ids?: string;
    ruta?: string;
    formato?: string;
    auto?: string;
    cliente?: string;
    notas?: string;
    orden?: string;
    ventana?: string;
    chofer?: string;
  }>;
};

export default async function PrintEtiquetasPage({ searchParams }: PageProps) {
  await requireAdminPanel();
  const { logisticaId } = await requireLogisticaScope();
  const params = await searchParams;

  const formatId = parseLabelFormat(params.formato);
  const options = parseLabelOptions(params);

  let envios;
  if (params.ruta) {
    envios = await fetchLabelsByRutaId(params.ruta, logisticaId);
  } else if (params.ids) {
    envios = await fetchLabelsByIds(params.ids.split(","), logisticaId);
  } else {
    notFound();
  }

  if (!envios.length) {
    notFound();
  }

  return (
    <div className="etiquetas-root" data-format={formatId}>
      <EtiquetasPrintToolbar
        count={envios.length}
        formatId={formatId}
        autoPrint={params.auto === "1"}
      />
      <EtiquetasPrintSheet
        envios={envios}
        formatId={formatId}
        options={options}
      />
    </div>
  );
}
