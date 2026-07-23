"use client";

import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";
import { Button } from "@/components/ui/button";

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

const DISMISS_KEY = "reparto-pwa-install-dismissed";

export function PwaInstallBanner() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);
  const [isIos, setIsIos] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (localStorage.getItem(DISMISS_KEY) === "1") return;
    if (localStorage.getItem("tukit-native-shell") === "1") return;

    const ua = window.navigator.userAgent;
    if (/TukitApp\//i.test(ua)) return;

    const ios =
      /iPad|iPhone|iPod/.test(ua) &&
      !(window as Window & { MSStream?: unknown }).MSStream;
    if (ios) {
      queueMicrotask(() => {
        setIsIos(true);
        setVisible(true);
      });
      return;
    }

    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      setVisible(true);
    }

    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  function dismiss() {
    localStorage.setItem(DISMISS_KEY, "1");
    setVisible(false);
  }

  async function install() {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  }

  if (!visible) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-3 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50"
    >
      <div className="surface-card mx-auto flex max-w-lg items-start gap-3 bg-background/95 p-4 shadow-2xl shadow-black/40 backdrop-blur-xl">
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">Instalá tukit</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {isIos
              ? "En Safari: Compartir → Agregar a pantalla de inicio"
              : "Acceso rápido como app — ideal para escanear QR y entregar"}
          </p>
        </div>
        <div className="flex shrink-0 gap-1">
          {!isIos && deferred && (
            <Button type="button" size="sm" className="min-h-11" onClick={install}>
              <Download className="mr-1 size-4" />
              Instalar
            </Button>
          )}
          <Button type="button" variant="ghost" size="icon" className="size-11" onClick={dismiss} aria-label="Cerrar aviso de instalación">
            <X className="size-4" />
          </Button>
        </div>
      </div>
    </div>
  );
}
