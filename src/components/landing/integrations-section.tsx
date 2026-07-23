import {
  INTEGRATION_STATUSES,
  INTEGRATION_STATUS_LABEL,
  type IntegrationStatus,
} from "@/lib/landing";

function StatusBadge({ status }: { status: IntegrationStatus }) {
  const styles: Record<IntegrationStatus, string> = {
    disponible: "border-[#05BA75]/35 bg-[#05BA75]/10 text-[#05BA75]",
    acceso_anticipado: "border-amber-400/30 bg-amber-400/10 text-amber-200/90",
    proximamente: "border-white/15 bg-white/[0.04] text-white/45",
  };

  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${styles[status]}`}
    >
      {INTEGRATION_STATUS_LABEL[status]}
    </span>
  );
}

const channels = [
  {
    key: "tiendanube" as const,
    name: "Tiendanube",
    body: "Importá los pedidos de tu tienda y organizalos dentro de tu operación de reparto.",
    logo: "/brand/tiendanube-wordmark.png",
    logoClass: "h-7 w-auto max-w-[11rem]",
    showName: false,
  },
  {
    key: "mercadolibre" as const,
    name: "Mercado Libre Flex",
    body: "Centralizá los envíos compatibles con tu operación y administralos junto con el resto de tus entregas.",
    logo: "/brand/mercadolibre-mark-v2.png",
    logoClass: "h-8 w-auto",
    showName: true,
  },
] as const;

export function IntegrationsSection() {
  return (
    <section
      id="integraciones"
      className="relative border-t border-white/[0.06] py-24 sm:py-32"
    >
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Integraciones
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em]">
            Conectá los canales{" "}
            <span className="text-white/30">que ya usás.</span>
          </h2>
          <p className="tukit-body mt-4 max-w-lg text-[15px] leading-relaxed text-white/45">
            Importá pedidos desde tus canales y operá todo desde tukit. El
            alcance exacto depende de cada integración.
          </p>
        </div>

        <ul className="mt-12 grid gap-4 md:grid-cols-2">
          {channels.map((ch) => (
            <li
              key={ch.key}
              className="tukit-bento rounded-2xl border border-white/[0.09] bg-white/[0.03] p-6 sm:p-7"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="flex items-center gap-3">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={ch.logo}
                    alt={ch.showName ? "" : ch.name}
                    className={`${ch.logoClass} object-contain object-left`}
                  />
                  {ch.showName ? (
                    <span className="tukit-display text-lg font-semibold tracking-tight">
                      {ch.name}
                    </span>
                  ) : null}
                </div>
                <StatusBadge status={INTEGRATION_STATUSES[ch.key]} />
              </div>
              <p className="tukit-body mt-4 text-sm leading-relaxed text-white/50">
                {ch.body}
              </p>
            </li>
          ))}
        </ul>

        <div className="mt-4 rounded-2xl border border-dashed border-white/15 bg-white/[0.02] p-6 sm:p-7">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="tukit-display text-lg font-semibold tracking-tight">
              Carga manual o mediante archivo
            </h3>
            <StatusBadge status={INTEGRATION_STATUSES.manual} />
          </div>
          <p className="tukit-body mt-3 max-w-2xl text-sm leading-relaxed text-white/50">
            También podés usar tukit.app aunque no vendas mediante una
            integración.
          </p>
        </div>
      </div>
    </section>
  );
}
