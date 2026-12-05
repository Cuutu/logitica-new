import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight, Phone, Mail } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/session";
import { choferWhereLogistica } from "@/lib/tenant";
import { PageHeader } from "@/components/admin/page-header";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ChoferActivoCell } from "@/components/choferes/chofer-activo-cell";
import { ChoferUbicacionCell } from "@/components/choferes/chofer-ubicacion-cell";
import { ChoferPasswordLink } from "@/components/choferes/chofer-password-link";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { maybeFinalizeRutaIfCompleta } from "@/lib/rutas/finalize";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

type PageProps = { params: Promise<{ id: string }> };

export default async function ChoferDetailPage({ params }: PageProps) {
  const session = await requireAdmin();
  const logisticaId = session.user.logisticaId!;
  const { id } = await params;

  let chofer = await prisma.chofer.findFirst({
    where: { id, ...choferWhereLogistica(logisticaId) },
    include: {
      user: true,
      rutas: {
        include: { envios: { select: { estado: true } } },
        orderBy: { fecha: "desc" },
        take: 20,
      },
    },
  });

  if (!chofer) notFound();

  const repaired = await Promise.all(
    chofer.rutas
      .filter((r) => r.estado === "EN_CURSO")
      .map((r) => maybeFinalizeRutaIfCompleta(r.id)),
  );
  if (repaired.some(Boolean)) {
    chofer = await prisma.chofer.findFirst({
      where: { id, ...choferWhereLogistica(logisticaId) },
      include: {
        user: true,
        rutas: {
          include: { envios: { select: { estado: true } } },
          orderBy: { fecha: "desc" },
          take: 20,
        },
      },
    });
    if (!chofer) notFound();
  }

  const totalParadas = chofer.rutas.reduce((a, r) => a + r.envios.length, 0);
  const totalEntregas = chofer.rutas.reduce(
    (a, r) => a + r.envios.filter((e) => e.estado === "ENTREGADO").length,
    0,
  );
  const tasa = totalParadas
    ? Math.round((totalEntregas / totalParadas) * 100)
    : 0;

  return (
    <div className="space-y-5">
      <Link
        href="/admin/choferes"
        className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
        prefetch={false}
      >
        ← Volver
      </Link>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <PageHeader
          title={chofer.user.nombre}
          className="flex-1"
        />
        <div className="flex flex-col items-stretch gap-2 sm:items-end">
          <ChoferActivoCell choferId={chofer.id} activo={chofer.activo} />
          <ChoferUbicacionCell
            choferId={chofer.id}
            habilitada={chofer.ubicacionHabilitada}
          />
        </div>
      </div>

      <div className="flex flex-col gap-2 text-sm text-muted-foreground sm:flex-row sm:flex-wrap sm:gap-x-4">
        <a
          href={`mailto:${chofer.user.email}`}
          className="inline-flex items-center gap-1.5 hover:text-foreground"
        >
          <Mail className="size-3.5 shrink-0" aria-hidden />
          <span className="truncate">{chofer.user.email}</span>
        </a>
        <a
          href={`tel:${chofer.telefono}`}
          className="inline-flex items-center gap-1.5 hover:text-foreground"
        >
          <Phone className="size-3.5 shrink-0" aria-hidden />
          {chofer.telefono}
        </a>
      </div>

      {chofer.user.rol === "CHOFER" ? (
        <AdminWriteOnly>
          <ChoferPasswordLink
            choferId={chofer.id}
            nombre={chofer.user.nombre}
            telefono={chofer.telefono}
          />
        </AdminWriteOnly>
      ) : null}

      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <div className="surface-card p-3 sm:p-4">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
            Rutas
          </p>
          <p className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">
            {chofer.rutas.length}
          </p>
        </div>
        <div className="surface-card p-3 sm:p-4">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
            Entregas
          </p>
          <p className="mt-0.5 text-xl font-bold tabular-nums text-green-600 sm:text-2xl">
            {totalEntregas}
          </p>
        </div>
        <div className="surface-card p-3 sm:p-4">
          <p className="text-[10px] font-medium uppercase tracking-wide text-muted-foreground sm:text-xs">
            Éxito
          </p>
          <p className="mt-0.5 text-xl font-bold tabular-nums sm:text-2xl">
            {tasa}%
          </p>
        </div>
      </div>

      <div>
        <h2 className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-muted-foreground">
          Historial de rutas
        </h2>

        {chofer.rutas.length === 0 ? (
          <p className="rounded-xl border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            Sin rutas todavía
          </p>
        ) : (
          <>
            <ul className="space-y-2 md:hidden">
              {chofer.rutas.map((ruta) => {
                const ok = ruta.envios.filter(
                  (e) => e.estado === "ENTREGADO",
                ).length;
                const fail = ruta.envios.filter(
                  (e) => e.estado === "FALLIDO",
                ).length;
                const resumen =
                  fail > 0
                    ? `${ok} entregados · ${fail} fallidos`
                    : `${ok}/${ruta.envios.length} entregados`;
                return (
                  <li key={ruta.id}>
                    <Link
                      href={`/admin/rutas/${ruta.id}`}
                      className="surface-card flex items-center gap-3 p-3.5 transition-colors hover:bg-muted/40"
                      prefetch={false}
                    >
                      <div className="min-w-0 flex-1">
                        <p className="font-medium">
                          {new Intl.DateTimeFormat("es-AR", {
                            weekday: "short",
                            day: "numeric",
                            month: "short",
                          }).format(ruta.fecha)}
                        </p>
                        <p className="mt-0.5 text-xs text-muted-foreground">
                          {resumen} ·{" "}
                          {ruta.estado === "EN_CURSO" ? "En curso" : "Finalizada"}
                        </p>
                      </div>
                      <ChevronRight
                        className="size-4 shrink-0 text-muted-foreground/50"
                        aria-hidden
                      />
                    </Link>
                  </li>
                );
              })}
            </ul>

            <div className="surface-card hidden overflow-hidden md:block">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/40 hover:bg-muted/40">
                    <TableHead className="font-semibold">Fecha</TableHead>
                    <TableHead className="font-semibold">Paradas</TableHead>
                    <TableHead className="font-semibold">Entregados</TableHead>
                    <TableHead className="font-semibold">Fallidos</TableHead>
                    <TableHead className="font-semibold">Estado</TableHead>
                    <TableHead className="w-8" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {chofer.rutas.map((ruta, i) => {
                    const ok = ruta.envios.filter(
                      (e) => e.estado === "ENTREGADO",
                    ).length;
                    const fail = ruta.envios.filter(
                      (e) => e.estado === "FALLIDO",
                    ).length;
                    return (
                      <TableRow
                        key={ruta.id}
                        className={cn(
                          "interactive",
                          i % 2 === 0 ? "bg-background" : "bg-muted/20",
                        )}
                      >
                        <TableCell>
                          {new Intl.DateTimeFormat("es-AR").format(ruta.fecha)}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {ruta.envios.length}
                        </TableCell>
                        <TableCell className="tabular-nums">{ok}</TableCell>
                        <TableCell className="tabular-nums">{fail}</TableCell>
                        <TableCell>
                          {ruta.estado === "EN_CURSO"
                            ? "En curso"
                            : "Finalizada"}
                        </TableCell>
                        <TableCell>
                          <Link
                            href={`/admin/rutas/${ruta.id}`}
                            className="inline-flex p-1 text-muted-foreground hover:text-primary"
                            prefetch={false}
                          >
                            <ChevronRight className="size-4" />
                          </Link>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
