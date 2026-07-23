import type { Metadata } from "next";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { homeForRol } from "@/lib/auth-routes";
import { LandingPage } from "@/components/landing/landing-page";
import { LANDING } from "@/lib/landing";

export const metadata: Metadata = {
  title: { absolute: LANDING.seo.title },
  description: LANDING.seo.description,
  alternates: { canonical: "/" },
  openGraph: {
    title: LANDING.seo.title,
    description: LANDING.seo.description,
    url: "/",
  },
};

export default async function HomePage() {  const session = await auth();
  if (session?.user) {
    redirect(
      homeForRol(
        session.user.rol,
        session.user.logisticaId,
        session.user.logisticaActiva,
      ),
    );
  }

  return <LandingPage />;
}
