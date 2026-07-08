import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import { homeForRol } from "@/lib/auth-routes";

export default async function HomePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  redirect(
    homeForRol(
      session.user.rol,
      session.user.logisticaId,
      session.user.logisticaActiva,
    ),
  );
}
