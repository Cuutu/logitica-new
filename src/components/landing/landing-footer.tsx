import Link from "next/link";
import { LANDING } from "@/lib/landing";

export function LandingFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="relative z-10 border-t border-white/[0.06] py-10">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-5 sm:px-8">
        <div className="flex flex-col gap-8 sm:flex-row sm:justify-between">
          <div>
            <p className="tukit-display text-sm font-semibold tracking-tight">
              {LANDING.displayName}
            </p>
            <p className="tukit-body mt-2 max-w-xs text-sm text-white/40">
              Software de rutas y entregas para e-commerce.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/35">
                Producto
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/55">
                <li>
                  <Link href="/#producto" className="hover:text-white">
                    Funciones
                  </Link>
                </li>
                <li>
                  <Link href="/#integraciones" className="hover:text-white">
                    Integraciones
                  </Link>
                </li>
                <li>
                  <Link href="/#faq" className="hover:text-white">
                    Preguntas frecuentes
                  </Link>
                </li>
                <li>
                  <Link href="/#seguimiento" className="hover:text-white">
                    Seguimiento del pedido
                  </Link>
                </li>
                <li>
                  <Link href={LANDING.loginUrl} className="hover:text-white">
                    Acceso operadores
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/35">
                Soluciones
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/55">
                <li>
                  <Link href="/tiendanube" className="hover:text-white">
                    Tiendanube
                  </Link>
                </li>
                <li>
                  <Link href="/mercado-libre-flex" className="hover:text-white">
                    Mercado Libre Flex
                  </Link>
                </li>
                <li>
                  <Link href="/software-de-reparto" className="hover:text-white">
                    Software de reparto
                  </Link>
                </li>
              </ul>
            </div>
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-white/35">
                Legal y contacto
              </p>
              <ul className="mt-3 space-y-2 text-sm text-white/55">
                <li>
                  <Link href={LANDING.privacyUrl} className="hover:text-white">
                    Política de privacidad
                  </Link>
                </li>
                <li>
                  <Link href={LANDING.termsUrl} className="hover:text-white">
                    Términos y condiciones
                  </Link>
                </li>
                <li>
                  <Link href={LANDING.contactUrl} className="hover:text-white">
                    Contacto
                  </Link>
                </li>
                <li>
                  <a
                    href={LANDING.whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="hover:text-white"
                  >
                    WhatsApp
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${LANDING.email}`}
                    className="hover:text-white"
                  >
                    {LANDING.email}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="flex flex-col gap-2 border-t border-white/[0.06] pt-6 text-xs text-white/30 sm:flex-row sm:items-center sm:justify-between">
          <span>
            © {year} {LANDING.displayName}
          </span>
          <span>Hecho para operaciones de reparto reales.</span>
        </div>
      </div>
    </footer>
  );
}
