import type { LabelEnvio, LabelOptions } from "@/lib/etiquetas/types";
import { DEFAULT_LABEL_OPTIONS } from "@/lib/etiquetas/types";
import {
  formatCodigoDisplay,
  formatVentanaLabel,
} from "@/lib/etiquetas/format";

type EtiquetaLabelProps = {
  envio: LabelEnvio;
  options?: LabelOptions;
  compact?: boolean;
};

export function EtiquetaLabel({
  envio,
  options = {},
  compact = false,
}: EtiquetaLabelProps) {
  const opts = { ...DEFAULT_LABEL_OPTIONS, ...options };
  const ventana = formatVentanaLabel(envio.ventanaDesde, envio.ventanaHasta);
  const ref = formatCodigoDisplay(envio.codigo);

  return (
    <article
      className={`etiqueta-label ${compact ? "etiqueta-label--compact" : ""}`}
    >
      <div className="etiqueta-label__accent" aria-hidden />

      <header className="etiqueta-label__header">
        <div className="etiqueta-label__header-main">
          <span className="etiqueta-label__brand">REPARTO</span>
          {opts.showOrden && envio.orden != null && (
            <span className="etiqueta-label__badge">
              Parada {envio.orden}
            </span>
          )}
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={envio.qrDataUrl}
          alt="QR entrega"
          className="etiqueta-label__qr"
        />
      </header>

      {opts.showCliente && (
        <p className="etiqueta-label__cliente">{envio.clienteNombre}</p>
      )}

      <div className="etiqueta-label__body">
        <h2 className="etiqueta-label__dest">{envio.destinatario}</h2>
        <p className="etiqueta-label__addr">{envio.direccion}</p>

        {envio.telefono && (
          <p className="etiqueta-label__tel">
            <span className="etiqueta-label__tel-k">Tel</span>
            {envio.telefono}
          </p>
        )}

        {opts.showChofer && envio.choferNombre && (
          <p className="etiqueta-label__chofer">{envio.choferNombre}</p>
        )}

        {opts.showVentana && ventana && (
          <p className="etiqueta-label__ventana">{ventana}</p>
        )}

        {opts.showNotas && envio.notasEntrega && (
          <p className="etiqueta-label__notas">{envio.notasEntrega}</p>
        )}
      </div>

      <footer className="etiqueta-label__footer">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={envio.barcodeDataUrl}
          alt={`Código ${ref}`}
          className="etiqueta-label__barcode"
        />
        <p className="etiqueta-label__ref">
          <span className="etiqueta-label__ref-k">Ref.</span> {ref}
          <span className="etiqueta-label__ref-hint"> · escaneá para entregar</span>
        </p>
      </footer>
    </article>
  );
}
