"use client";

import { createContext, useContext } from "react";

export type DemoShellMode = "bleed" | "chrome";

const DemoShellModeContext = createContext<DemoShellMode>("chrome");

export function DemoShellModeProvider({
  mode,
  children,
}: {
  mode: DemoShellMode;
  children: React.ReactNode;
}) {
  return (
    <DemoShellModeContext.Provider value={mode}>
      {children}
    </DemoShellModeContext.Provider>
  );
}

export function useDemoShellMode() {
  return useContext(DemoShellModeContext);
}

/** Mismo alto siempre; scroll interno en chrome y bleed. */
export function useDemoScrollClass() {
  return "demo-phone-scroll min-h-0 flex-1 overflow-y-auto";
}

export function useDemoShellClass() {
  return "relative flex h-full min-h-0 flex-col";
}
