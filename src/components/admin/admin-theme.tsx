"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { cn } from "@/lib/utils";

export type AdminTheme = "light" | "dark" | "system";

const STORAGE_KEY = "reparto-admin-theme";

type AdminThemeContextValue = {
  theme: AdminTheme;
  resolved: "light" | "dark";
  setTheme: (theme: AdminTheme) => void;
};

const AdminThemeContext = createContext<AdminThemeContextValue | null>(null);

function resolveTheme(theme: AdminTheme): "light" | "dark" {
  if (theme === "dark") return "dark";
  if (theme === "light") return "light";
  if (typeof window === "undefined") return "light";
  return window.matchMedia("(prefers-color-scheme: dark)").matches
    ? "dark"
    : "light";
}

export function AdminThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<AdminTheme>("dark");
  const [resolved, setResolved] = useState<"light" | "dark">("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === "light" || stored === "dark") {
      setThemeState(stored);
      setResolved(resolveTheme(stored));
    } else if (stored === "system") {
      const migrated = resolveTheme("system");
      setThemeState(migrated);
      setResolved(migrated);
      localStorage.setItem(STORAGE_KEY, migrated);
    } else {
      setResolved(resolveTheme("dark"));
    }
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!mounted) return;
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => setResolved(resolveTheme(theme));
    apply();
    mq.addEventListener("change", apply);
    return () => mq.removeEventListener("change", apply);
  }, [theme, mounted]);

  // Los componentes con portal (Dialog, Sheet, Dropdown, Select) se montan
  // directo en <body>, fuera del div con la clase "dark" de acá abajo. Sin
  // esto quedaban siempre en paleta clara sin importar el tema elegido.
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.classList.toggle("dark", resolved === "dark");
    return () => {
      document.documentElement.classList.remove("dark");
    };
  }, [resolved, mounted]);

  const setTheme = useCallback((next: AdminTheme) => {
    setThemeState(next);
    localStorage.setItem(STORAGE_KEY, next);
    setResolved(resolveTheme(next));
  }, []);

  const value = useMemo(
    () => ({ theme, resolved, setTheme }),
    [theme, resolved, setTheme],
  );

  return (
    <AdminThemeContext.Provider value={value}>
      <div
        className={cn(
          "min-h-screen w-full bg-background text-foreground",
          mounted && resolved === "dark" && "dark",
        )}
      >
        {children}
      </div>
    </AdminThemeContext.Provider>
  );
}

export function useAdminTheme() {
  const ctx = useContext(AdminThemeContext);
  if (!ctx) {
    throw new Error("useAdminTheme debe usarse dentro de AdminThemeProvider");
  }
  return ctx;
}
