import {
  LABEL_FORMATS,
  type LabelEnvio,
  type LabelFormatId,
  type LabelOptions,
} from "@/lib/etiquetas/types";
import { EtiquetaLabel } from "@/components/etiquetas/etiqueta-label";

type Props = {
  envios: LabelEnvio[];
  formatId: LabelFormatId;
  options?: LabelOptions;
};

export function EtiquetasPrintSheet({ envios, formatId, options }: Props) {
  const format = LABEL_FORMATS[formatId];

  if (format.perPage === 1) {
    return (
      <>
        {envios.map((envio) => (
          <section
            key={envio.id}
            className="etiqueta-page etiqueta-page--single"
            data-format={formatId}
          >
            <EtiquetaLabel envio={envio} options={options} />
          </section>
        ))}
      </>
    );
  }

  const chunks: LabelEnvio[][] = [];
  for (let i = 0; i < envios.length; i += format.perPage) {
    chunks.push(envios.slice(i, i + format.perPage));
  }

  return (
    <>
      {chunks.map((chunk, pageIdx) => (
        <section
          key={pageIdx}
          className="etiqueta-page etiqueta-page--a4"
          data-format={formatId}
          style={{
            gridTemplateColumns: `repeat(${format.cols ?? 2}, ${format.widthMm}mm)`,
            gridTemplateRows: `repeat(${format.rows ?? 5}, ${format.heightMm}mm)`,
          }}
        >
          {chunk.map((envio) => (
            <EtiquetaLabel key={envio.id} envio={envio} options={options} compact />
          ))}
        </section>
      ))}
    </>
  );
}
