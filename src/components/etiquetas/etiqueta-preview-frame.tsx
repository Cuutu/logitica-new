import type { LabelFormatId } from "@/lib/etiquetas/types";
import { EtiquetaLabel } from "@/components/etiquetas/etiqueta-label";
import type { ComponentProps } from "react";

type Props = ComponentProps<typeof EtiquetaLabel> & {
  formatId?: LabelFormatId;
};

const MM_PX = 3.7795275591;
const LABEL_W_MM = 100;

export function EtiquetaPreviewFrame({
  formatId = "10x10",
  ...labelProps
}: Props) {
  const heightMm =
    formatId === "10x15" || formatId === "a4-10x15" ? 150 : 100;
  const labelWpx = LABEL_W_MM * MM_PX;
  const labelHpx = heightMm * MM_PX;
  const maxW = 280;
  const scale = maxW / labelWpx;

  return (
    <div
      className="etiqueta-preview-frame"
      style={{
        width: maxW,
        height: labelHpx * scale,
      }}
    >
      <div
        style={{
          width: labelWpx,
          height: labelHpx,
          transform: `scale(${scale})`,
          transformOrigin: "top left",
        }}
      >
        <EtiquetaLabel {...labelProps} />
      </div>
    </div>
  );
}
