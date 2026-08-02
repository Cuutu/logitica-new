import { generateBarcodeDataUrl, generateQrDataUrl } from "@/lib/etiquetas/codes";

const DEMO_CODE = "TK-4821-PM";
const DEMO_QR_PAYLOAD = "https://tukit.app/seguimiento/demo-4821";

/** Mock roadmap — preparación de etiquetas (próximamente). */
export async function EtiquetasPreview() {
  const [qrDataUrl, barcodeDataUrl] = await Promise.all([
    generateQrDataUrl(DEMO_QR_PAYLOAD, 220),
    generateBarcodeDataUrl(DEMO_CODE),
  ]);

  return (
    <div
      className="relative mx-auto w-full max-w-[440px] lg:mx-0 lg:max-w-none"
      aria-hidden="true"
    >
      <div className="absolute -inset-5 rounded-[2rem] bg-[#05BA75]/[0.05] blur-[36px]" />

      <div className="relative grid gap-3 sm:grid-cols-[0.95fr_1.05fr] sm:items-stretch">
        {/* Thermal label 100×150 mm (2:3), ~9% larger */}
        <div className="flex items-center justify-center py-1 sm:py-0">
          <article
            className="relative w-full max-w-[184px] origin-center rotate-[0.6deg] overflow-hidden rounded-[2px] bg-[#f7f6f3] text-black shadow-[0_18px_40px_rgba(0,0,0,0.55),0_2px_6px_rgba(0,0,0,0.35)] sm:max-w-[202px]"
            style={{ aspectRatio: "2 / 3" }}
          >
            {/* Minimal paper grain */}
            <div
              className="pointer-events-none absolute inset-0 opacity-[0.35] mix-blend-multiply"
              style={{
                backgroundImage:
                  "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 200 200' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='3' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.28'/%3E%3C/svg%3E\")",
              }}
            />

            <div className="relative flex h-full flex-col px-[7.5%] pb-[5.5%] pt-[6.5%] font-[system-ui,Segoe_UI,Arial,sans-serif]">
              {/* Header */}
              <header className="flex shrink-0 items-start justify-between gap-2">
                <span className="text-[9px] font-black uppercase tracking-[0.14em] text-black sm:text-[10px]">
                  tukit
                </span>
                <div className="text-right leading-tight">
                  <p className="text-[8px] font-bold tracking-wide text-black sm:text-[9px]">
                    ENVÍO #4821
                  </p>
                  <p className="mt-0.5 text-[7px] font-medium text-neutral-700 sm:text-[8px]">
                    PAQUETE 1/1
                  </p>
                </div>
              </header>

              <div className="mt-[5%] h-px shrink-0 bg-black" />

              {/* Destinatario */}
              <div className="mt-[4%] shrink-0">
                <p className="text-[7px] font-bold uppercase tracking-[0.16em] text-neutral-700 sm:text-[8px]">
                  Destinatario
                </p>
                <p className="mt-1 text-[13px] font-black uppercase leading-[1.05] tracking-[-0.02em] text-black sm:text-[15px]">
                  María Gómez
                </p>
              </div>

              {/* Dirección */}
              <div className="mt-[3.5%] shrink-0">
                <p className="text-[10px] font-semibold leading-snug text-black sm:text-[11px]">
                  Bulnes 1180, 3° B
                </p>
                <p className="mt-0.5 text-[9px] leading-snug text-neutral-800 sm:text-[10px]">
                  Palermo · CABA
                </p>
                <p className="mt-0.5 text-[8px] font-medium text-neutral-700 sm:text-[9px]">
                  CP C1425
                </p>
              </div>

              {/* Meta secundaria */}
              <div className="mt-[3.5%] shrink-0 space-y-0.5 text-[7px] leading-snug text-neutral-700 sm:text-[8px]">
                <p>
                  <span className="font-semibold text-neutral-800">Origen:</span>{" "}
                  Tienda Demo
                </p>
                <p>
                  <span className="font-semibold text-neutral-800">Despacho:</span>{" "}
                  01/08/2026
                </p>
                <p>
                  <span className="font-semibold text-neutral-800">Tel:</span>{" "}
                  11 •••• 4821
                </p>
                <p>
                  <span className="font-semibold text-neutral-800">
                    Referencia:
                  </span>{" "}
                  entregar en portería
                </p>
              </div>

              <div className="mt-[4%] h-px shrink-0 bg-black" />

              {/* Ruta / parada + codes */}
              <div className="mt-[3.5%] flex min-h-0 flex-1 flex-col">
                <div className="flex shrink-0 items-end justify-between gap-2">
                  <p className="text-[9px] font-black uppercase tracking-[0.08em] text-black sm:text-[10px]">
                    Ruta Norte
                  </p>
                  <p className="text-[9px] font-black uppercase tracking-[0.08em] text-black sm:text-[10px]">
                    Parada 07
                  </p>
                </div>

                <div className="mt-[4%] flex min-h-0 flex-1 items-end gap-[5%]">
                  {/* ~23 mm on 100 mm label */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={qrDataUrl}
                    alt=""
                    width={72}
                    height={72}
                    className="aspect-square w-[23%] shrink-0 self-end bg-white object-contain"
                  />
                  <div className="flex min-w-0 flex-1 flex-col justify-end pb-[2px]">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={barcodeDataUrl}
                      alt=""
                      className="h-8 w-full object-fill object-left sm:h-9"
                    />
                    <p className="mt-1.5 text-center font-mono text-[8px] font-semibold tracking-[0.18em] text-black sm:text-[9px]">
                      {DEMO_CODE}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* Prepare panel */}
        <div className="flex flex-col overflow-hidden rounded-2xl border border-dashed border-white/18 bg-[#0b0b0b] shadow-[0_20px_50px_rgba(0,0,0,0.4)]">
          <div className="flex items-start justify-between gap-2 border-b border-white/[0.07] px-3.5 py-3">
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase tracking-[0.16em] text-white/40">
                Preparar etiquetas
              </p>
              <p className="mt-0.5 text-[12px] text-white/55">
                3 paquetes seleccionados
              </p>
            </div>
            <span className="shrink-0 rounded-full border border-white/15 bg-white/[0.04] px-2 py-0.5 text-[10px] font-semibold text-white/55">
              En desarrollo
            </span>
          </div>

          <div className="flex flex-1 flex-col gap-3 p-3.5">
            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
                Formato
              </p>
              <p className="mt-1 text-[13px] font-medium text-white/80">
                100 × 150 mm
              </p>
            </div>

            <div>
              <p className="text-[10px] font-medium uppercase tracking-[0.14em] text-white/35">
                Contenido
              </p>
              <ul className="mt-1.5 space-y-1">
                {[
                  "Código QR",
                  "Código de barras",
                  "Destinatario",
                  "Dirección",
                ].map((item) => (
                  <li
                    key={item}
                    className="flex items-center gap-2 text-[12px] text-white/70"
                  >
                    <span className="text-[#05BA75]/80">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="mt-auto space-y-1.5 pt-1">
              <span
                role="presentation"
                className="pointer-events-none flex h-10 w-full select-none items-center justify-center rounded-full bg-[#1a1a1a] text-[12px] font-semibold text-white/30"
              >
                Generar etiquetas
              </span>
              <p className="text-center text-[11px] font-medium text-white/40">
                Próximamente
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
