import type { Metadata, Viewport } from "next";
import { requireChofer } from "@/lib/session";
import { PwaRegister } from "@/components/chofer/pwa-register";
import { PwaInstallBanner } from "@/components/chofer/pwa-install-banner";
import { ChoferOfflineBanner } from "@/components/chofer/chofer-offline-banner";
import { ChoferPushPrompt } from "@/components/chofer/chofer-push-prompt";
import { ChoferGpsBanner } from "@/components/chofer/chofer-gps-banner";
import { ChoferBottomNav } from "@/components/chofer/chofer-bottom-nav";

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
  await requireChofer();

  return (
    <div className="dark min-h-dvh bg-background text-foreground">
      <PwaRegister />
      <ChoferPushPrompt />
      <PwaInstallBanner />
      <ChoferGpsBanner />
      <ChoferOfflineBanner />
      <div className="pb-[calc(5.5rem+env(safe-area-inset-bottom))]">
        {children}
      </div>
      <ChoferBottomNav />
    </div>
  );
}
