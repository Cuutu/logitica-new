"use client";

import { cn } from "@/lib/utils";
import { DemoShellModeProvider } from "./demo-shell-mode";

function PhoneChrome({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("relative mx-auto w-full max-w-[390px]", className)}>
      <div className="pointer-events-none absolute -inset-6 rounded-[3rem] bg-[#05BA75]/10 blur-3xl" />

      <div className="dark relative overflow-hidden rounded-[2rem] border border-white/12 bg-[#0a0a0a] shadow-[0_40px_100px_rgba(0,0,0,0.55)]">
        <div className="relative z-10 flex h-10 items-center justify-between px-6 pt-1.5 text-[11px] font-semibold text-white/70">
          <span className="tabular-nums">9:41</span>
          <div className="absolute left-1/2 top-1 h-6 w-24 -translate-x-1/2 rounded-full bg-black" />
          <span className="text-[10px] text-white/40">LTE</span>
        </div>

        <div className="demo-phone-screen relative h-[560px] overflow-hidden overscroll-none bg-background text-foreground sm:h-[600px]">
          <DemoShellModeProvider mode="chrome">{children}</DemoShellModeProvider>
        </div>

        <div className="flex justify-center bg-[#0a0a0a] pb-2.5 pt-1">
          <div className="h-1 w-28 rounded-full bg-white/25" />
        </div>
      </div>
    </div>
  );
}

/** Línea verde sutil + T al centro — marca inicio/fin sin copy. */
function AppEdge({ edge }: { edge: "start" | "end" }) {
  return (
    <div
      className={cn(
        "flex items-center gap-3 px-6",
        edge === "start" ? "pb-2" : "pt-2",
      )}
      aria-hidden
    >
      <div className="h-px min-w-0 flex-1 bg-[#05BA75]/30" />
      <span className="select-none text-[11px] font-semibold leading-none tracking-tight text-[#05BA75]/45">
        T
      </span>
      <div className="h-px min-w-0 flex-1 bg-[#05BA75]/30" />
    </div>
  );
}

/**
 * Mobile: alto fijo un cacho bajo celu real — entra mejor en viewport con el marketing.
 */
function PhoneBleed({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative -mx-4 sm:-mx-6">
      <AppEdge edge="start" />

      <div className="dark relative flex h-[560px] flex-col border-y border-white/10 bg-background text-foreground">
        <div
          className="pointer-events-none absolute inset-y-0 left-0 w-px bg-[#05BA75]/20"
          aria-hidden
        />
        <div
          className="pointer-events-none absolute inset-y-0 right-0 w-px bg-[#05BA75]/20"
          aria-hidden
        />

        <div className="demo-phone-screen relative flex h-full min-h-0 flex-col overflow-hidden overscroll-none">
          <DemoShellModeProvider mode="bleed">{children}</DemoShellModeProvider>
        </div>
      </div>

      <AppEdge edge="end" />
    </div>
  );
}

type DemoPhoneProps = {
  children: () => React.ReactNode;
  className?: string;
};

export function DemoPhone({ children, className }: DemoPhoneProps) {
  return (
    <>
      <div className="md:hidden">
        <PhoneBleed>{children()}</PhoneBleed>
      </div>
      <div className="hidden md:block">
        <PhoneChrome className={className}>{children()}</PhoneChrome>
      </div>
    </>
  );
}
