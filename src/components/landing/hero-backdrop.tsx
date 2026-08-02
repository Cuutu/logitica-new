/** Fondo del hero: atmósfera sutil sin competir con el producto. */
export function HeroBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_18%_0%,rgba(5,186,117,0.07),transparent_48%),radial-gradient(ellipse_at_88%_35%,rgba(5,186,117,0.05),transparent_42%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,12,10,0.15)_0%,transparent_40%,rgba(5,5,5,0.5)_100%)]" />

      <div
        className="absolute inset-0 opacity-[0.1]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.04) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.04) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse at 55% 42%, black 18%, transparent 70%)",
        }}
      />

      {/* Ruta sutil detrás del área del mockup — sin endpoint suelto */}
      <svg
        className="absolute right-[-2%] top-[22%] hidden h-[62%] w-[52%] opacity-40 lg:block"
        viewBox="0 0 640 520"
        fill="none"
      >
        <path
          className="tukit-hero-route"
          d="M80 360 C 160 340, 200 240, 280 220 S 400 250, 480 210"
          stroke="rgba(5,186,117,0.22)"
          strokeWidth="1.4"
          strokeDasharray="5 11"
          strokeLinecap="round"
        />
        <circle cx="280" cy="220" r="3" fill="#05BA75" fillOpacity="0.35" />
        <circle cx="400" cy="248" r="2.5" fill="#fff" fillOpacity="0.2" />
      </svg>
    </div>
  );
}
