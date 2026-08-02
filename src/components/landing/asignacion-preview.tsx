"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

const ZONES = [
  {
    name: "Norte",
    chofer: "Juan",
    envios: 14,
    initial: "J",
    color: "#10B981",
    fill: "rgba(16,185,129,0.12)",
    stroke: "rgba(16,185,129,0.7)",
  },
  {
    name: "Oeste",
    chofer: "Ana",
    envios: 11,
    initial: "A",
    color: "#22D3EE",
    fill: "rgba(34,211,238,0.11)",
    stroke: "rgba(34,211,238,0.65)",
  },
  {
    name: "Sur",
    chofer: "Leo",
    envios: 9,
    initial: "L",
    color: "#8B5CF6",
    fill: "rgba(139,92,246,0.12)",
    stroke: "rgba(139,92,246,0.65)",
  },
] as const;

const PINS = [
  { x: 58, y: 40, zone: 0 },
  { x: 86, y: 64, zone: 0 },
  { x: 102, y: 80, zone: 0 },
  { x: 152, y: 40, zone: 1 },
  { x: 184, y: 64, zone: 1 },
  { x: 156, y: 88, zone: 1 },
  { x: 72, y: 120, zone: 2 },
  { x: 108, y: 136, zone: 2 },
  { x: 148, y: 128, zone: 2 },
] as const;

/** Mock producto: zonas de reparto + asignación automática. */
export function AsignacionPreview() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [play, setPlay] = useState(false);

  useEffect(() => {
    const el = rootRef.current;
    if (!el) return;

    const reduced =
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    if (reduced) {
      setPlay(true);
      return;
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setPlay(true);
          observer.disconnect();
        }
      },
      { threshold: 0.35 },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative mx-auto w-full max-w-[560px] lg:max-w-none",
        play && "tukit-asignacion-play",
      )}
      aria-hidden="true"
    >
      <div className="pointer-events-none absolute -inset-5 rounded-[2rem] bg-[#05BA75]/[0.08] blur-[48px]" />

      <div className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0b0b0b] shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 border-b border-white/[0.07] px-4 py-3.5 sm:px-5">
          <div className="min-w-0">
            <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-white/40">
              Asignación
            </p>
            <p className="tukit-display mt-0.5 truncate text-[15px] font-semibold tracking-tight text-white">
              Zonas de reparto
            </p>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-[#05BA75]/35 bg-[#05BA75]/12 px-2.5 py-1 text-[10px] font-semibold tracking-wide text-[#05BA75]">
            <span className="relative flex size-1.5">
              <span className="tukit-pulse absolute inset-0 rounded-full bg-[#05BA75]/50" />
              <span className="relative size-1.5 rounded-full bg-[#05BA75]" />
            </span>
            Automático
          </span>
        </div>

        <div className="flex flex-col gap-3 p-3 sm:gap-3.5 sm:p-4">
          {/* Map */}
          <div className="relative aspect-[16/11] min-h-[200px] overflow-hidden rounded-xl border border-white/[0.08] bg-[#080808] sm:min-h-[230px] sm:aspect-[16/10]">
            <svg
              viewBox="0 0 240 160"
              className="absolute inset-0 size-full"
              preserveAspectRatio="xMidYMid slice"
            >
              <defs>
                <pattern
                  id="tukit-asignacion-grid"
                  width="16"
                  height="16"
                  patternUnits="userSpaceOnUse"
                >
                  <path
                    d="M 16 0 L 0 0 0 16"
                    fill="none"
                    stroke="rgba(255,255,255,0.035)"
                    strokeWidth="0.6"
                  />
                </pattern>
              </defs>

              <rect width="240" height="160" fill="#080808" />
              <rect width="240" height="160" fill="url(#tukit-asignacion-grid)" />

              {/* Arterias */}
              <g stroke="rgba(255,255,255,0.07)" strokeWidth="1.2" fill="none">
                <path d="M0 48 H240" />
                <path d="M0 96 H240" />
                <path d="M0 128 H240" />
                <path d="M52 0 V160" />
                <path d="M112 0 V160" />
                <path d="M168 0 V160" />
                <path d="M208 0 V160" />
              </g>
              <g stroke="rgba(255,255,255,0.045)" strokeWidth="0.7" fill="none">
                <path d="M0 24 H240" />
                <path d="M0 72 H240" />
                <path d="M26 0 V160" />
                <path d="M82 0 V160" />
                <path d="M140 0 V160" />
                <path d="M190 0 V160" />
              </g>

              {/* Calles diagonales sutiles */}
              <path
                d="M0 140 L90 40"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="0.8"
                fill="none"
              />
              <path
                d="M150 160 L240 70"
                stroke="rgba(255,255,255,0.04)"
                strokeWidth="0.8"
                fill="none"
              />

              {/* Zonas — sectores rectangulares con overlap parcial */}
              <g className="tukit-asignacion-zones">
                {/* Norte: bloque NW, bordes en calles 26/112/24/96 */}
                <path
                  className="tukit-asignacion-zone tukit-asignacion-zone-1"
                  d="M26 24 L112 24 L112 48 L126 48 L126 96 L26 96 Z"
                  fill={ZONES[0].fill}
                  stroke={ZONES[0].stroke}
                  strokeWidth="1.25"
                  strokeLinejoin="miter"
                />
                {/* Oeste: bloque NE, overlap con Norte en franja 112–126 */}
                <path
                  className="tukit-asignacion-zone tukit-asignacion-zone-2"
                  d="M112 24 L208 24 L208 112 L140 112 L140 96 L112 96 Z"
                  fill={ZONES[1].fill}
                  stroke={ZONES[1].stroke}
                  strokeWidth="1.25"
                  strokeLinejoin="miter"
                />
                {/* Sur: franja inferior, overlap ligero con Oeste en y 96–112 */}
                <path
                  className="tukit-asignacion-zone tukit-asignacion-zone-3"
                  d="M52 96 L168 96 L168 112 L190 112 L190 152 L52 152 Z"
                  fill={ZONES[2].fill}
                  stroke={ZONES[2].stroke}
                  strokeWidth="1.25"
                  strokeLinejoin="miter"
                />
              </g>

              {/* Pins envíos */}
              <g className="tukit-asignacion-pins">
                {PINS.map((pin, i) => (
                  <g
                    key={`${pin.x}-${pin.y}`}
                    className="tukit-asignacion-pin"
                    style={{ animationDelay: `${0.35 + i * 0.04}s` }}
                  >
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="3.2"
                      fill="#0b0b0b"
                      stroke={ZONES[pin.zone].color}
                      strokeWidth="1.4"
                    />
                    <circle
                      cx={pin.x}
                      cy={pin.y}
                      r="1.2"
                      fill={ZONES[pin.zone].color}
                    />
                  </g>
                ))}
              </g>

              {/* Avatares chofer */}
              <g className="tukit-asignacion-drivers">
                {[
                  { x: 68, y: 56, z: 0 as const },
                  { x: 176, y: 68, z: 1 as const },
                  { x: 108, y: 124, z: 2 as const },
                ].map((d) => (
                  <g
                    key={d.z}
                    className="tukit-asignacion-driver"
                    style={{ animationDelay: `${0.7 + d.z * 0.12}s` }}
                  >
                    <circle
                      cx={d.x}
                      cy={d.y}
                      r="8.5"
                      fill="#0c0c0c"
                      stroke={ZONES[d.z].color}
                      strokeWidth="1.6"
                    />
                    <circle
                      cx={d.x}
                      cy={d.y}
                      r="6.2"
                      fill={`${ZONES[d.z].color}22`}
                    />
                    <text
                      x={d.x}
                      y={d.y + 3.2}
                      textAnchor="middle"
                      fill={ZONES[d.z].color}
                      fontSize="7.5"
                      fontWeight="700"
                      fontFamily="var(--font-tukit-display), system-ui, sans-serif"
                    >
                      {ZONES[d.z].initial}
                    </text>
                  </g>
                ))}
              </g>

              {/* Labels calle */}
              <text
                x="8"
                y="45"
                fill="rgba(255,255,255,0.22)"
                fontSize="5.5"
                fontFamily="var(--font-tukit-body), system-ui, sans-serif"
              >
                Av. Cabildo
              </text>
              <text
                x="116"
                y="93"
                fill="rgba(255,255,255,0.18)"
                fontSize="5"
                fontFamily="var(--font-tukit-body), system-ui, sans-serif"
              >
                Monroe
              </text>
            </svg>
          </div>

          {/* Lista operativa compacta */}
          <ul className="tukit-asignacion-list divide-y divide-white/[0.06] overflow-hidden rounded-xl border border-white/[0.08] bg-white/[0.02]">
            {ZONES.map((z) => (
              <li
                key={z.name}
                className="tukit-asignacion-row grid grid-cols-[minmax(0,1fr)_auto_auto] items-center gap-2 px-3 py-2.5 sm:gap-3 sm:px-3.5"
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: z.color }}
                  />
                  <span className="tukit-display truncate text-[13px] font-semibold tracking-tight text-white">
                    {z.name}
                  </span>
                </div>
                <span className="truncate text-[12px] text-white/50">
                  {z.chofer}
                </span>
                <span className="tabular-nums text-[12px] font-medium text-white/75">
                  {z.envios}{" "}
                  <span className="font-normal text-white/40">envíos</span>
                </span>
              </li>
            ))}
          </ul>

          {/* Confirmación */}
          <p className="tukit-asignacion-confirm flex items-center gap-2 px-0.5 text-[12px] leading-snug text-[#05BA75] sm:text-[13px]">
            <span
              aria-hidden
              className="grid size-4 shrink-0 place-items-center rounded-full bg-[#05BA75]/15 text-[10px] font-bold"
            >
              ✓
            </span>
            <span>34 envíos asignados según zona y disponibilidad</span>
          </p>
        </div>
      </div>
    </div>
  );
}
