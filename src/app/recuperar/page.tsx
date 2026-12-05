import type { Metadata } from "next";
import { AccesoShell } from "@/components/acceso/acceso-shell";
import { SolicitarRecuperacionForm } from "./solicitar-form";

export const metadata: Metadata = {
  title: "Recuperar contraseña",
  robots: { index: false, follow: false },
};

export default function RecuperarPage() {
  return (
    <AccesoShell>
      <SolicitarRecuperacionForm />
    </AccesoShell>
  );
}
