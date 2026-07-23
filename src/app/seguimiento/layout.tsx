import type { Metadata } from "next";
import { Space_Grotesk, DM_Sans } from "next/font/google";

const display = Space_Grotesk({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-tukit-display",
});

const body = DM_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-tukit-body",
});

export const metadata: Metadata = {
  title: "Seguimiento de envío",
  description: "Seguí tu pedido en tiempo real con tukit.app",
  robots: { index: false, follow: false },
};

export default function SeguimientoLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div
      className={`${display.variable} ${body.variable} tukit-landing min-h-dvh bg-[#050505] text-white antialiased`}
    >
      <div className="pointer-events-none fixed inset-0 overflow-hidden" aria-hidden>
        <div className="absolute left-1/2 top-[-10%] h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-[#05BA75]/[0.08] blur-[120px]" />
      </div>
      <div className="relative z-10">{children}</div>
    </div>
  );
}
