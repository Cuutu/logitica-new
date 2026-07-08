import type { Metadata, Viewport } from "next";
import { requireChofer } from "@/lib/session";
import { PwaRegister } from "@/components/chofer/pwa-register";
import { PwaInstallBanner } from "@/components/chofer/pwa-install-banner";
import { ChoferOfflineBanner } from "@/components/chofer/chofer-offline-banner";
import { ChoferPushPrompt } from "@/components/chofer/chofer-push-prompt";
import { ChoferGpsBanner } from "@/components/chofer/chofer-gps-banner";

export const metadata: Metadata = {
  title: "Reparto Chofer",
  description: "App chofer — rutas y entregas",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Reparto",
  },
  applicationName: "Reparto",
};

export const viewport: Viewport = {
  themeColor: "#0f766e",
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
    <>
      <PwaRegister />
      <ChoferPushPrompt />
      <ChoferGpsBanner />
      <ChoferOfflineBanner />
      {children}
      <PwaInstallBanner />
    </>
  );
}
