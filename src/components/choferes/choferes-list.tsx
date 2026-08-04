"use client";

import { useDeferredValue, useMemo, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ChevronDown,
  ExternalLink,
  Mail,
  MapPin,
  MapPinOff,
  MoreVertical,
  Phone,
  Route,
  Search,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { ChoferActivoCell } from "@/components/choferes/chofer-activo-cell";
import { ChoferUbicacionCell } from "@/components/choferes/chofer-ubicacion-cell";
import { ChoferLiquidarSheet } from "@/components/choferes/chofer-liquidar-sheet";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { toggleChoferActivo, toggleChoferUbicacion } from "@/app/admin/actions";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cn } from "@/lib/utils";
import { choferBadgeFromUserRol } from "@/lib/capabilities";
import type { Rol } from "@/generated/prisma/client";

export type ChoferListItem = {
  id: string;
  telefono: string;
  activo: boolean;
  ubicacionHabilitada: boolean;
  user: { nombre: string; email: string; rol?: Rol | string };
  rutasCount: number;
};

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesChofer(c: ChoferListItem, query: string) {
  if (!query) return true;
  const haystack = normalizeSearch(
    [c.user.nombre, c.user.email, c.telefono].join(" "),
  );
  return query.split(/\s+/).every((part) => haystack.includes(part));
}

export function ChoferesList({ choferes }: { choferes: ChoferListItem[] }) {
  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const deferredQuery = useDeferredValue(query);
  const normalized = normalizeSearch(deferredQuery);

  const filtered = useMemo(
    () => choferes.filter((c) => matchesChofer(c, normalized)),
    [choferes, normalized],
  );

  if (choferes.length === 0) {
    return (
      <div className="surface-muted flex flex-col items-center justify-center p-10 text-center">
        <p className="font-medium text-muted-foreground">Sin choferes</p>
        <p className="mt-1 text-sm text-muted-foreground/80">
          Creá el primero para asignar rutas
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
          aria-hidden
        />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar chofer…"
          aria-label="Buscar chofer"
          className="h-11 rounded-[11px] border-border/60 bg-muted/25 pl-9 pr-9 dark:bg-muted/20"
          autoComplete="off"
          autoCorrect="off"
          spellCheck={false}
        />
        {query ? (
          <button
            type="button"
            className="absolute right-2 top-1/2 inline-flex size-8 -translate-y-1/2 items-center justify-center rounded-lg text-muted-foreground hover:bg-muted/50 hover:text-foreground"
            aria-label="Limpiar búsqueda"
            onClick={() => setQuery("")}
          >
            <X className="size-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-border/50 bg-muted/15 px-4 py-8 text-center text-sm text-muted-foreground">
          Ningún chofer coincide con la búsqueda.
        </div>
      ) : (
        <>
          <ul className="space-y-1.5 md:hidden">
            {filtered.map((c) => (
              <ChoferCard
                key={c.id}
                chofer={c}
                expanded={expandedId === c.id}
                onToggle={() =>
                  setExpandedId((id) => (id === c.id ? null : c.id))
                }
              />
            ))}
          </ul>

          <div className="hidden overflow-hidden rounded-2xl border border-border/70 bg-card shadow-sm shadow-black/10 dark:border-white/[0.07] dark:shadow-black/35 md:block">
            <Table>
              <TableHeader>
                <TableRow className="border-border/50 bg-muted/25 hover:bg-muted/25">
                  <TableHead className="h-11 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Chofer
                  </TableHead>
                  <TableHead className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Rutas
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Estado
                  </TableHead>
                  <TableHead className="h-11 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Seguimiento GPS
                  </TableHead>
                  <TableHead className="h-11 w-[1%] px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Acciones
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((c) => (
                  <ChoferDesktopRow key={c.id} chofer={c} />
                ))}
              </TableBody>
            </Table>
          </div>
        </>
      )}
    </div>
  );
}

function ChoferDesktopRow({ chofer: c }: { chofer: ChoferListItem }) {
  const router = useRouter();
  const [menuOpen, setMenuOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const hasEmail = Boolean(c.user.email?.trim());
  const hasTelefono = Boolean(c.telefono?.trim());
  const hasContacto = hasEmail || hasTelefono;

  function toggleActivo() {
    startTransition(async () => {
      await toggleChoferActivo(c.id, !c.activo);
      toast.success(c.activo ? "Chofer desactivado" : "Chofer activado");
    });
  }

  function toggleGps() {
    startTransition(async () => {
      const result = await toggleChoferUbicacion(c.id, !c.ubicacionHabilitada);
      if (result && "error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(
        c.ubicacionHabilitada
          ? "GPS desactivado para este chofer"
          : "GPS activado para este chofer",
      );
    });
  }

  return (
    <TableRow className="h-[4.5rem] border-border/40 hover:bg-primary/[0.04]">
      <TableCell className="px-4 py-3">
        <div className="min-w-0 space-y-0.5">
          <p className="truncate text-[15px] font-semibold tracking-tight">
            {c.user.nombre}
            {choferBadgeFromUserRol(c.user.rol as Rol | undefined) ? (
              <Badge
                variant="secondary"
                className="ml-2 align-middle text-[10px] font-medium"
              >
                {choferBadgeFromUserRol(c.user.rol as Rol | undefined)}
              </Badge>
            ) : null}
          </p>
          {hasContacto ? (
            <div className="space-y-0.5 text-[13px] text-muted-foreground">
              {hasEmail ? <p className="truncate">{c.user.email}</p> : null}
              {hasTelefono ? <p className="truncate">{c.telefono}</p> : null}
            </div>
          ) : (
            <p className="text-[13px] text-muted-foreground/70">
              Sin datos de contacto
            </p>
          )}
        </div>
      </TableCell>
      <TableCell className="px-4 py-3 text-right text-sm tabular-nums">
        {c.rutasCount}
      </TableCell>
      <TableCell className="px-4 py-3">
        <Badge
          variant={c.activo ? "default" : "secondary"}
          className={cn(
            "h-6 rounded-md px-2 text-[11px] font-semibold uppercase tracking-wide",
            c.activo
              ? "bg-primary/15 text-primary hover:bg-primary/15"
              : "bg-muted text-muted-foreground hover:bg-muted",
          )}
        >
          {c.activo ? "Activo" : "Inactivo"}
        </Badge>
      </TableCell>
      <TableCell className="px-4 py-3">
        <Badge
          variant="secondary"
          className={cn(
            "h-6 gap-1 rounded-md px-2 text-[11px] font-semibold uppercase tracking-wide",
            c.ubicacionHabilitada
              ? "bg-sky-500/12 text-sky-300 hover:bg-sky-500/12"
              : "bg-muted text-muted-foreground hover:bg-muted",
          )}
        >
          {c.ubicacionHabilitada ? (
            <MapPin className="size-3" aria-hidden />
          ) : (
            <MapPinOff className="size-3" aria-hidden />
          )}
          {c.ubicacionHabilitada ? "GPS activo" : "GPS inactivo"}
        </Badge>
      </TableCell>
      <TableCell className="px-4 py-3">
        <div className="flex items-center justify-end gap-1.5">
          <ChoferLiquidarSheet
            choferId={c.id}
            choferNombre={c.user.nombre}
            triggerLabel="Liquidar"
            triggerClassName="h-9 min-h-9 rounded-[10px] px-3 text-sm font-semibold"
          />
          <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
            <DropdownMenuTrigger
              className={cn(
                "inline-flex size-10 items-center justify-center rounded-[10px]",
                "text-muted-foreground transition-colors",
                "hover:bg-muted/60 hover:text-foreground",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
              )}
              aria-label={`Opciones de ${c.user.nombre}`}
            >
              <MoreVertical className="size-5" aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent
              align="end"
              sideOffset={2}
              className="min-w-48 duration-0 data-open:animate-none data-closed:animate-none"
            >
              <DropdownMenuItem
                className="gap-2 py-2.5"
                onClick={() => {
                  setMenuOpen(false);
                  router.push(`/admin/choferes/${c.id}`);
                }}
              >
                <ExternalLink className="size-4" aria-hidden />
                Abrir detalle
              </DropdownMenuItem>
              <AdminWriteOnly>
                <DropdownMenuItem
                  className="gap-2 py-2.5"
                  disabled={pending}
                  onClick={() => {
                    setMenuOpen(false);
                    toggleActivo();
                  }}
                >
                  {c.activo ? "Desactivar chofer" : "Activar chofer"}
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-2 py-2.5"
                  disabled={pending}
                  onClick={() => {
                    setMenuOpen(false);
                    toggleGps();
                  }}
                >
                  {c.ubicacionHabilitada ? "Desactivar GPS" : "Activar GPS"}
                </DropdownMenuItem>
              </AdminWriteOnly>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </TableCell>
    </TableRow>
  );
}

function ChoferCard({
  chofer: c,
  expanded,
  onToggle,
}: {
  chofer: ChoferListItem;
  expanded: boolean;
  onToggle: () => void;
}) {
  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border border-border/70 bg-card",
        "shadow-sm shadow-black/10 dark:border-white/[0.07] dark:shadow-black/35",
      )}
    >
      <button
        type="button"
        className="flex w-full items-center gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/20 active:bg-muted/30"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-snug tracking-tight">
          {c.user.nombre}
        </span>
        {choferBadgeFromUserRol(c.user.rol as Rol | undefined) ? (
          <span className="shrink-0 rounded-md bg-primary/15 px-1.5 py-0.5 text-[10px] font-medium text-primary">
            {choferBadgeFromUserRol(c.user.rol as Rol | undefined)}
          </span>
        ) : null}
        {!c.activo ? (
          <span className="shrink-0 rounded-md bg-muted/50 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
            Inactivo
          </span>
        ) : null}
        <ChevronDown
          className={cn(
            "size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200",
            expanded && "rotate-180",
          )}
          aria-hidden
        />
      </button>

      {expanded ? (
        <div className="space-y-3 border-t border-border/35 px-4 pb-3.5 pt-3">
          <div className="space-y-1 text-sm">
            <p className="flex items-center gap-2 text-[13px] text-foreground/85">
              <Mail className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{c.user.email}</span>
            </p>
            <p className="flex items-center gap-2 text-[13px] text-foreground/85">
              <Phone className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate">{c.telefono}</span>
            </p>
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Route className="size-3.5 shrink-0 opacity-80" />
              <span>
                {c.rutasCount} ruta{c.rutasCount === 1 ? "" : "s"}
              </span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <ChoferActivoCell choferId={c.id} activo={c.activo} compact />
            <ChoferUbicacionCell
              choferId={c.id}
              habilitada={c.ubicacionHabilitada}
              compact
            />
          </div>

          <div className="flex gap-2 pt-0.5">
            <Link
              href={`/admin/choferes/${c.id}`}
              prefetch={false}
              className={cn(
                "inline-flex h-11 min-h-11 flex-1 items-center justify-center gap-1.5 rounded-[11px]",
                "border border-border/80 bg-transparent px-3 text-sm font-medium",
                "transition-colors hover:bg-muted/40",
              )}
            >
              Ver ficha
            </Link>
            <ChoferLiquidarSheet
              choferId={c.id}
              choferNombre={c.user.nombre}
              triggerLabel="Liquidar"
              showTriggerIcon
              triggerClassName="h-11 min-h-11 flex-1 gap-1.5 rounded-[11px] px-3 text-sm font-semibold"
            />
          </div>
        </div>
      ) : null}
    </li>
  );
}
