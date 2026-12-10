import type { Metadata, Viewport } from "next";
import { requireChofer } from "@/lib/session";
import { canManageLogistica } from "@/lib/capabilities";
import { PwaRegister } from "@/components/chofer/pwa-register";
import { PwaInstallBanner } from "@/components/chofer/pwa-install-banner";
import { ChoferOfflineBanner } from "@/components/chofer/chofer-offline-banner";
import { ChoferPushPrompt } from "@/components/chofer/chofer-push-prompt";
import { ChoferGpsBanner } from "@/components/chofer/chofer-gps-banner";
import { ChoferBottomNav } from "@/components/chofer/chofer-bottom-nav";
import { LocationSimulationBanner } from "@/components/chofer/location-simulation-banner";

export const metadata: Metadata = {
  title: "tukit Chofer",
  description: "App chofer — rutas y entregas",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "tukit",
  },
  applicationName: "tukit",
};

export const viewport: Viewport = {
  themeColor: "#050505",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
};

export default async function ChoferLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await requireChofer();
  const showGestion = canManageLogistica(session.user);

  return (
    <div className="dark min-h-dvh bg-background text-foreground">
      <LocationSimulationBanner />
      <PwaRegister />
      <ChoferPushPrompt />
      <PwaInstallBanner />
      <ChoferGpsBanner />
      <ChoferOfflineBanner />
      {showGestion ? (
        <div className="sticky top-0 z-20 border-b border-white/10 bg-[#050505]/90 px-4 py-2 backdrop-blur-md">
          <p className="text-center text-[11px] font-medium tracking-wide text-[#05ba75]/90">
            Modo chofer
          </p>
        </div>
      ) : null}
      <div className="pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        {children}
      </div>
      <ChoferBottomNav />
    </div>
  );
}
