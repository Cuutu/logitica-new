import type { Metadata } from "next";
import "./etiquetas-print.css";

export const metadata: Metadata = {
  title: "Imprimir etiquetas — Reparto",
};

export default function PrintEtiquetasLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
