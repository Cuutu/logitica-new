import { redirect } from "next/navigation";

export default function AdminMapaPage() {
  redirect("/admin/rutas?mapa=1");
}
