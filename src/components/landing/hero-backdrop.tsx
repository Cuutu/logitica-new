import Image from "next/image";

/** Fondo del hero: grilla logística, rutas, nodos e isotipo real. */
export function HeroBackdrop() {
  return (
    <div
      className="pointer-events-none absolute inset-0 overflow-hidden"
      aria-hidden="true"
    >
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(5,186,117,0.09),transparent_50%),radial-gradient(ellipse_at_90%_40%,rgba(5,186,117,0.06),transparent_45%)]" />
      <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(8,12,10,0.2)_0%,transparent_35%,rgba(5,5,5,0.55)_100%)]" />

      <div
        className="absolute inset-0 opacity-[0.14]"
        style={{
          backgroundImage: `
            linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px),
            linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)
          `,
          backgroundSize: "48px 48px",
          maskImage:
            "radial-gradient(ellipse at 50% 40%, black 20%, transparent 72%)",
        }}
      />

      {/* isotipo real — marca de agua */}
      <div className="absolute -left-6 top-20 opacity-[0.07] sm:left-2 sm:top-14 sm:opacity-[0.08] lg:opacity-[0.09]">
        <Image
          src="/brand/tukit-mark.png"
          alt=""
          width={420}
          height={420}
          className="h-[16rem] w-[16rem] object-contain sm:h-[22rem] sm:w-[22rem] lg:h-[26rem] lg:w-[26rem]"
          priority
        />
      </div>

      {/* abstract route network — desktop */}
      <svg
        className="absolute right-[-4%] top-[18%] hidden h-[70%] w-[58%] lg:block"
        viewBox="0 0 640 520"
        fill="none"
      >
        <path
          className="tukit-hero-route"
          d="M40 380 C 120 380, 140 220, 240 200 S 360 280, 420 260 S 520 140, 600 120"
          stroke="rgba(5,186,117,0.28)"
          strokeWidth="1.5"
          strokeDasharray="6 10"
          strokeLinecap="round"
        />
        <path
          d="M80 120 C 180 140, 200 300, 300 320 S 440 300, 520 360"
          stroke="rgba(255,255,255,0.06)"
          strokeWidth="1"
          strokeDasharray="4 12"
          strokeLinecap="round"
        />

        <circle cx="240" cy="200" r="4" fill="#05BA75" fillOpacity="0.55" />
        <circle cx="240" cy="200" r="10" stroke="#05BA75" strokeOpacity="0.2" />
        <circle cx="420" cy="260" r="3.5" fill="#fff" fillOpacity="0.35" />
        <rect
          x="592"
          y="112"
          width="10"
          height="10"
          rx="1"
          fill="#05BA75"
          fillOpacity="0.7"
        />
        <circle cx="300" cy="320" r="3" fill="#fff" fillOpacity="0.25" />
        <circle cx="80" cy="120" r="2.5" fill="#fff" fillOpacity="0.2" />

        <circle r="4.5" fill="#05BA75" className="tukit-hero-courier">
          <animateMotion
            dur="9s"
            repeatCount="indefinite"
            path="M40 380 C 120 380, 140 220, 240 200 S 360 280, 420 260 S 520 140, 600 120"
          />
        </circle>
      </svg>

      <svg
        className="absolute inset-x-0 top-[42%] h-40 w-full opacity-60 lg:hidden"
        viewBox="0 0 390 120"
        fill="none"
        preserveAspectRatio="none"
      >
        <path
          className="tukit-hero-route"
          d="M10 80 C 90 80, 110 40, 180 45 S 280 90, 380 55"
          stroke="rgba(5,186,117,0.22)"
          strokeWidth="1.25"
          strokeDasharray="5 9"
          strokeLinecap="round"
        />
        <circle r="3.5" fill="#05BA75" className="tukit-hero-courier">
          <animateMotion
            dur="8s"
            repeatCount="indefinite"
            path="M10 80 C 90 80, 110 40, 180 45 S 280 90, 380 55"
          />
        </circle>
        <rect
          x="372"
          y="48"
          width="8"
          height="8"
          rx="1"
          fill="#05BA75"
          fillOpacity="0.65"
        />
      </svg>
    </div>
  );
}
