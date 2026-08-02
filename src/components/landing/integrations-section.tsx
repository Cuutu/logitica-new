import {
  INTEGRATION_STATUSES,
  INTEGRATION_STATUS_LABEL,
  type IntegrationStatus,
} from "@/lib/landing";

function StatusBadge({ status }: { status: IntegrationStatus }) {
  const styles: Record<IntegrationStatus, string> = {
    disponible: "border-[#05BA75]/40 bg-[#05BA75]/12 text-[#05BA75]",
    beta_privada:
      "border-violet-400/30 bg-violet-400/[0.1] text-violet-200/90",
    proximamente: "border-white/15 bg-white/[0.04] text-white/45",
  };

  return (
    <span
      className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.14em] ${styles[status]}`}
    >
      {INTEGRATION_STATUS_LABEL[status]}
    </span>
  );
}

const betaChannels = [
  {
    key: "tiendanube" as const,
    name: "Tiendanube",
    body: "Importá automáticamente los pedidos de tu tienda y organizalos dentro de Tukit.",
    logo: "/brand/tiendanube-wordmark.png",
    logoClass: "h-7 w-auto max-w-[11rem]",
    showName: false,
  },
  {
    key: "mercadolibre" as const,
    name: "Mercado Libre Flex",
    body: "Centralizá tus envíos Flex junto con el resto de tu operación.",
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
      <div className="pointer-events-none absolute inset-0">
        <div className="absolute right-0 top-24 size-[18rem] rounded-full bg-[#05BA75]/[0.04] blur-[90px]" />
      </div>

      <div className="relative mx-auto max-w-6xl px-5 sm:px-8">
        <div className="max-w-2xl">
          <p className="text-[11px] font-medium uppercase tracking-[0.28em] text-[#05BA75]">
            Integraciones
          </p>
          <h2 className="tukit-display mt-4 text-[clamp(2rem,5vw,3.25rem)] font-bold leading-[1.05] tracking-[-0.04em] text-white">
            Todos tus pedidos, en una sola operación
          </h2>
          <p className="tukit-body mt-4 max-w-xl text-[15px] leading-relaxed text-white/55 sm:text-base">
            Cargalos manualmente o mediante archivo. Las integraciones con
            Tiendanube y Mercado Libre Flex se encuentran en beta privada.
          </p>
        </div>

        {/* Primary — available today */}
        <div className="tukit-enter mt-12 rounded-2xl border border-[#05BA75]/25 bg-gradient-to-br from-[#05BA75]/[0.08] via-white/[0.03] to-transparent p-6 shadow-[0_24px_60px_rgba(0,0,0,0.25)] sm:p-8">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0 max-w-2xl">
              <h3 className="tukit-display text-xl font-semibold tracking-tight text-white sm:text-2xl">
                Carga manual y mediante archivo
              </h3>
              <p className="tukit-body mt-3 text-[15px] leading-relaxed text-white/60">
                Ingresá pedidos individualmente, desde una foto o captura, o
                importá toda tu operación desde Excel o CSV.
              </p>
            </div>
            <StatusBadge status={INTEGRATION_STATUSES.manual} />
          </div>
        </div>

        {/* Secondary — private beta */}
        <div className="mt-10 sm:mt-12">
          <p className="text-[11px] font-medium uppercase tracking-[0.22em] text-white/40">
            Integraciones en beta
          </p>

          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {betaChannels.map((ch) => (
              <li
                key={ch.key}
                className="tukit-bento flex h-full flex-col rounded-2xl border border-white/[0.1] bg-white/[0.035] p-6 sm:p-7"
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex min-w-0 items-center gap-3">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={ch.logo}
                      alt={ch.showName ? "" : ch.name}
                      className={`${ch.logoClass} object-contain object-left`}
                    />
                    {ch.showName ? (
                      <span className="tukit-display text-base font-semibold tracking-tight text-white sm:text-lg">
                        {ch.name}
                      </span>
                    ) : null}
                  </div>
                  <StatusBadge status={INTEGRATION_STATUSES[ch.key]} />
                </div>
                <p className="tukit-body mt-4 flex-1 text-sm leading-relaxed text-white/55">
                  {ch.body}
                </p>
              </li>
            ))}
          </ul>

          <p className="tukit-body mt-4 max-w-2xl text-[13px] leading-relaxed text-white/40 sm:text-sm">
            Estamos validando estas integraciones con operaciones seleccionadas.
          </p>
        </div>
      </div>
    </section>
  );
}
