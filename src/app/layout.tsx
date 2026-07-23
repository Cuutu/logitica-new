import type { Metadata } from "next";
import { Plus_Jakarta_Sans, Geist_Mono } from "next/font/google";
import { Toaster } from "@/components/ui/sonner";
import { Providers } from "@/components/providers";
import "./globals.css";

const jakarta = Plus_Jakarta_Sans({
  variable: "--font-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jakartaHeading = Plus_Jakarta_Sans({
  variable: "--font-heading",
  subsets: ["latin"],
  weight: ["600", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.AUTH_URL?.replace(/\/$/, "") || "https://tukit.app",
  ),
  title: {
    default: "tukit.app — Software de rutas y entregas para e-commerce",
    template: "%s · tukit.app",
  },
  description:
    "Gestioná pedidos, rutas, choferes y seguimiento de entregas desde un solo lugar. Integraciones con Tiendanube y Mercado Libre.",
  applicationName: "tukit",
  keywords: [
    "software de reparto",
    "logística e-commerce",
    "rutas de entrega",
    "Tiendanube",
    "Mercado Libre Flex",
    "seguimiento de envíos",
    "tukit",
  ],
  authors: [{ name: "tukit.app" }],
  creator: "tukit.app",
  alternates: {
    canonical: "/",
  },
  openGraph: {
    type: "website",
    locale: "es_AR",
    url: "https://tukit.app",
    siteName: "tukit.app",
    title: "tukit.app — Software de rutas y entregas para e-commerce",
    description:
      "Gestioná pedidos, rutas, choferes y seguimiento de entregas desde un solo lugar. Integraciones con Tiendanube y Mercado Libre.",
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "tukit.app — software de rutas y entregas",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "tukit.app — Software de rutas y entregas para e-commerce",
    description:
      "Gestioná pedidos, rutas, choferes y seguimiento de entregas desde un solo lugar.",
    images: ["/og.png"],
  },
  robots: {
    index: true,
    follow: true,
  },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "48x48" },
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icons/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180" }],
    shortcut: "/favicon.ico",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "tukit",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={`${jakarta.variable} ${jakartaHeading.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <link rel="icon" href="/favicon.ico" sizes="any" />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/icons/apple-touch-icon.png" />
        <link rel="manifest" href="/manifest.webmanifest" />
        <meta name="theme-color" content="#050505" />
      </head>
      <body className="min-h-full flex flex-col">
        <Providers>
          {children}
          <Toaster richColors position="top-center" />
        </Providers>
      </body>
    </html>
  );
}
