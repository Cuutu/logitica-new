import Link from "next/link";
import { LANDING } from "@/lib/landing";

const linkClass =
  "inline-block text-white/60 transition-colors hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#05BA75]";

export function LandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 border-t border-white/[0.06] py-8 sm:py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 pl-[max(1.25rem,env(safe-area-inset-left))] pr-[max(1.25rem,env(safe-area-inset-right))] pb-[env(safe-area-inset-bottom)] sm:gap-9 sm:pl-[max(2rem,env(safe-area-inset-left))] sm:pr-[max(2rem,env(safe-area-inset-right))]">
        <div className="flex flex-col gap-8 lg:flex-row lg:justify-between lg:gap-12">
          <div className="max-w-xs shrink-0">
            <p className="tukit-display text-sm font-semibold tracking-tight text-white">
              {LANDING.displayName}
            </p>
            <p className="tukit-body mt-2 text-sm leading-relaxed text-white/50">
              Software para organizar envíos, rutas y entregas.
            </p>
          </div>

          <div className="grid min-w-0 grid-cols-2 gap-x-6 gap-y-8 sm:grid-cols-3 sm:gap-x-10 lg:flex-1 lg:justify-end">
            <nav aria-labelledby="footer-producto">
              <p
                id="footer-producto"
                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50"
              >
                Producto
              </p>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li>
                  <a href="/#producto" className={linkClass}>
                    Funciones
                  </a>
                </li>
                <li>
                  <Link href="/demo" className={linkClass}>
                    Cómo funciona
                  </Link>
                </li>
                <li>
                  <a href="/#integraciones" className={linkClass}>
                    Integraciones
                  </a>
                </li>
                <li>
                  <a href="/#producto" className={linkClass}>
                    Seguimiento al cliente
                  </a>
                </li>
                <li>
                  <a href="/#faq" className={linkClass}>
                    Preguntas frecuentes
                  </a>
                </li>
              </ul>
            </nav>

            <nav aria-labelledby="footer-acceso">
              <p
                id="footer-acceso"
                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50"
              >
                Acceso y soporte
              </p>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li>
                  <a
                    href={LANDING.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    Solicitar una demo
                  </a>
                </li>
                <li>
                  <Link href={LANDING.loginUrl} className={linkClass}>
                    Ingresar como operador
                  </Link>
                </li>
                <li>
                  <a href="/#seguimiento" className={linkClass}>
                    Seguimiento de un pedido
                  </a>
                </li>
                <li>
                  <a href="/#soporte" className={linkClass}>
                    Soporte
                  </a>
                </li>
                <li>
                  <a
                    href={LANDING.supportWhatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={linkClass}
                  >
                    WhatsApp
                  </a>
                </li>
              </ul>
            </nav>

            <nav aria-labelledby="footer-legal" className="col-span-2 sm:col-span-1">
              <p
                id="footer-legal"
                className="text-[11px] font-semibold uppercase tracking-[0.18em] text-white/50"
              >
                Legal y contacto
              </p>
              <ul className="mt-3.5 space-y-2.5 text-sm">
                <li>
                  <Link href={LANDING.privacyUrl} className={linkClass}>
                    Política de privacidad
                  </Link>
                </li>
                <li>
                  <Link href={LANDING.termsUrl} className={linkClass}>
                    Términos y condiciones
                  </Link>
                </li>
                <li>
                  <Link href={LANDING.contactUrl} className={linkClass}>
                    Contacto
                  </Link>
                </li>
                <li>
                  <a
                    href={`mailto:${LANDING.email}`}
                    className={`${linkClass} break-all`}
                  >
                    {LANDING.email}
                  </a>
                </li>
              </ul>
            </nav>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-5 text-xs text-white/40 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {year} {LANDING.displayName}
          </span>
          <span>Hecho para operaciones de reparto reales.</span>
        </div>
      </div>
    </footer>
  );
}
