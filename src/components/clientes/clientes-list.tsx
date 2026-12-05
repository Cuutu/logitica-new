"use client";

import { useDeferredValue, useMemo, useState, type ReactNode } from "react";
import {
  ChevronDown,
  KeyRound,
  Mail,
  MoreVertical,
  Package,
  Pencil,
  Phone,
  Search,
  Tags,
  Trash2,
  X,
} from "lucide-react";
import { ClienteFormSheet } from "@/components/clientes/cliente-form-sheet";
import { ClienteDeleteDialog } from "@/components/clientes/cliente-delete-dialog";
import { ClienteTarifasSheet } from "@/components/clientes/cliente-tarifas-sheet";
import { ClienteLiquidarSheet } from "@/components/clientes/cliente-liquidar-sheet";
import { PortalAccessSheet } from "@/components/clientes/portal-access-sheet";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { formatMoney } from "@/lib/liquidaciones/format";
import { cn } from "@/lib/utils";
import { Input } from "@/components/ui/input";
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
import type { EstadoLiquidacion } from "@/generated/prisma/client";

type PortalUser = {
  id: string;
  email: string;
  nombre: string;
  activo: boolean;
  portalPendiente?: boolean;
};

type LiquidacionRow = {
  id: string;
  estado: EstadoLiquidacion;
  total: number;
  periodoDesde: string;
  periodoHasta: string;
  entregas: number;
};

export type ClienteListItem = {
  id: string;
  nombre: string;
  telefono: string | null;
  email: string | null;
  tarifaPorEnvio: number | null;
  tarifas: { zonaId: string; monto: number }[];
  _count: { envios: number; portalUsers: number };
  portalUsers: PortalUser[];
  porCobrar: number;
  liquidaciones: LiquidacionRow[];
};

type Zona = { id: string; nombre: string };

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim();
}

function matchesCliente(c: ClienteListItem, query: string) {
  if (!query) return true;
  const haystack = normalizeSearch(
    [c.nombre, c.telefono ?? "", c.email ?? ""].join(" "),
  );
  return query.split(/\s+/).every((part) => haystack.includes(part));
}

/** Buscador + slot toolbar (Cordones) + children + lista filtrada */
export function ClientesBrowser({
  clientes,
  zonas,
  mapaUrl,
  toolbarExtra,
  children,
}: {
  clientes: ClienteListItem[];
  zonas: Zona[];
  mapaUrl: string | null;
  toolbarExtra?: ReactNode;
  children?: ReactNode;
}) {
  const [query, setQuery] = useState("");
  const deferredQuery = useDeferredValue(query);
  const normalized = normalizeSearch(deferredQuery);

  const filtered = useMemo(
    () => clientes.filter((c) => matchesCliente(c, normalized)),
    [clientes, normalized],
  );

  const search = clientes.length > 0 ? (
    <div className="relative min-w-0 w-full">
      <Search
        className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground/70"
        aria-hidden
      />
      <Input
        type="search"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Buscar cliente…"
        aria-label="Buscar cliente"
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
  ) : null;

  return (
    <>
      {search || toolbarExtra ? (
        <div className="grid grid-cols-1 items-center gap-3 md:grid-cols-[minmax(0,1fr)_240px]">
          {search}
          {toolbarExtra ? (
            <div className="min-w-0 w-full">{toolbarExtra}</div>
          ) : null}
        </div>
      ) : null}

      {children}

      <ClientesList
        clientes={filtered}
        totalCount={clientes.length}
        searchActive={normalized.length > 0}
        zonas={zonas}
        mapaUrl={mapaUrl}
      />
    </>
  );
}

export function ClientesList({
  clientes,
  zonas,
  mapaUrl,
  totalCount,
  searchActive = false,
}: {
  clientes: ClienteListItem[];
  zonas: Zona[];
  mapaUrl: string | null;
  totalCount?: number;
  searchActive?: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const allCount = totalCount ?? clientes.length;

  if (allCount === 0) {
    return (
      <div className="surface-card px-4 py-10 text-center text-sm text-muted-foreground">
        Todavía no hay clientes. Creá el primero.
      </div>
    );
  }

  if (clientes.length === 0 && searchActive) {
    return (
      <div className="rounded-2xl border border-border/50 bg-muted/15 px-4 py-8 text-center text-sm text-muted-foreground">
        Ningún cliente coincide con la búsqueda.
      </div>
    );
  }

  return (
    <>
      <ul className="space-y-1.5 md:hidden">
        {clientes.map((c) => (
          <ClienteCard
            key={c.id}
            cliente={c}
            zonas={zonas}
            mapaUrl={mapaUrl}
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
                Cliente
              </TableHead>
              <TableHead className="h-11 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Contacto
              </TableHead>
              <TableHead className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Envíos
              </TableHead>
              <TableHead className="h-11 px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Por cobrar
              </TableHead>
              <TableHead className="h-11 px-4 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Portal
              </TableHead>
              <TableHead className="h-11 w-[1%] px-4 text-right text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                Acciones
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {clientes.map((c) => (
              <ClienteDesktopRow
                key={c.id}
                cliente={c}
                zonas={zonas}
                mapaUrl={mapaUrl}
              />
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}

function ClienteDesktopRow({
  cliente: c,
  zonas,
  mapaUrl,
}: {
  cliente: ClienteListItem;
  zonas: Zona[];
  mapaUrl: string | null;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [tarifasOpen, setTarifasOpen] = useState(false);
  const [portalOpen, setPortalOpen] = useState(false);
  const hasTelefono = Boolean(c.telefono?.trim());
  const hasEmail = Boolean(c.email?.trim());
  const hasContacto = hasTelefono || hasEmail;

  return (
    <TableRow className="h-[4.5rem] border-border/40 hover:bg-primary/[0.04]">
      <TableCell className="px-4 py-3">
        <p className="truncate text-[15px] font-semibold tracking-tight">
          {c.nombre}
        </p>
      </TableCell>
      <TableCell className="px-4 py-3">
        {hasContacto ? (
          <div className="min-w-0 space-y-0.5 text-[13px] text-muted-foreground">
            {hasTelefono ? <p className="truncate">{c.telefono}</p> : null}
            {hasEmail ? <p className="truncate">{c.email}</p> : null}
          </div>
        ) : (
          <p className="text-[13px] text-muted-foreground/70">
            Sin datos de contacto
          </p>
        )}
      </TableCell>
      <TableCell className="px-4 py-3 text-right tabular-nums text-sm">
        {c._count.envios}
      </TableCell>
      <TableCell className="px-4 py-3 text-right text-sm tabular-nums">
        {c.porCobrar > 0 ? formatMoney(c.porCobrar) : "—"}
      </TableCell>
      <TableCell className="px-4 py-3">
        <PortalAccessSheet
          clienteId={c.id}
          clienteNombre={c.nombre}
          clienteTelefono={c.telefono}
          portalUsers={c.portalUsers}
          presentation="summary"
          open={portalOpen}
          onOpenChange={setPortalOpen}
        />
      </TableCell>
      <TableCell className="px-4 py-3">
        <div className="flex items-center justify-end gap-1.5">
          <ClienteLiquidarSheet
            clienteId={c.id}
            clienteNombre={c.nombre}
            porCobrar={c.porCobrar}
            triggerLabel="Liquidar"
            hideAmountBadge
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
              aria-label={`Opciones de ${c.nombre}`}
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
                  setEditOpen(true);
                }}
              >
                <Pencil className="size-4" aria-hidden />
                Editar cliente
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 py-2.5"
                onClick={() => {
                  setMenuOpen(false);
                  setTarifasOpen(true);
                }}
              >
                <Tags className="size-4" aria-hidden />
                Tarifas
              </DropdownMenuItem>
              <DropdownMenuItem
                className="gap-2 py-2.5"
                onClick={() => {
                  setMenuOpen(false);
                  setPortalOpen(true);
                }}
              >
                <KeyRound className="size-4" aria-hidden />
                Administrar portal
              </DropdownMenuItem>
              <AdminWriteOnly>
                <DropdownMenuItem
                  variant="destructive"
                  className="gap-2 py-2.5"
                  onClick={() => {
                    setMenuOpen(false);
                    setDeleteOpen(true);
                  }}
                >
                  <Trash2 className="size-4" aria-hidden />
                  Eliminar cliente
                </DropdownMenuItem>
              </AdminWriteOnly>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        {editOpen ? (
          <ClienteFormSheet
            cliente={c}
            open={editOpen}
            onOpenChange={setEditOpen}
            hideTrigger
          />
        ) : null}
        {deleteOpen ? (
          <ClienteDeleteDialog
            clienteId={c.id}
            clienteNombre={c.nombre}
            enviosCount={c._count.envios}
            open={deleteOpen}
            onOpenChange={setDeleteOpen}
            hideTrigger
          />
        ) : null}
        {tarifasOpen ? (
          <ClienteTarifasSheet
            clienteId={c.id}
            clienteNombre={c.nombre}
            tarifaPorEnvio={c.tarifaPorEnvio}
            tarifas={c.tarifas}
            zonas={zonas}
            mapaUrl={mapaUrl}
            open={tarifasOpen}
            onOpenChange={setTarifasOpen}
            hideTrigger
          />
        ) : null}
      </TableCell>
    </TableRow>
  );
}

function portalUsuariosLabel(n: number) {
  if (n === 0) return "Sin usuarios habilitados";
  if (n === 1) return "1 usuario habilitado";
  return `${n} usuarios habilitados`;
}

function ClienteCard({
  cliente: c,
  zonas,
  mapaUrl,
  expanded,
  onToggle,
}: {
  cliente: ClienteListItem;
  zonas: Zona[];
  mapaUrl: string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const [portalOpen, setPortalOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const portalN = c._count.portalUsers;
  const hasTelefono = Boolean(c.telefono?.trim());
  const hasEmail = Boolean(c.email?.trim());
  const hasContacto = hasTelefono || hasEmail;

  return (
    <li
      className={cn(
        "overflow-hidden rounded-2xl border border-border/70 bg-card",
        "shadow-sm shadow-black/10 dark:border-white/[0.07] dark:shadow-black/35",
      )}
    >
      <div className="flex items-stretch">
        <button
          type="button"
          className="flex min-w-0 flex-1 items-center gap-2 px-3.5 py-2.5 text-left transition-colors hover:bg-muted/20 active:bg-muted/30"
          aria-expanded={expanded}
          onClick={onToggle}
        >
          <span className="min-w-0 flex-1 truncate text-[15px] font-semibold leading-snug tracking-tight">
            {c.nombre}
          </span>
          <ChevronDown
            className={cn(
              "size-4 shrink-0 text-muted-foreground/60 transition-transform duration-200",
              expanded && "rotate-180",
            )}
            aria-hidden
          />
        </button>

        <DropdownMenu open={menuOpen} onOpenChange={setMenuOpen}>
          <DropdownMenuTrigger
            className={cn(
              "inline-flex size-10 shrink-0 items-center justify-center self-center rounded-[10px]",
              "mr-1 text-muted-foreground transition-colors",
              "hover:bg-muted/60 hover:text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
            )}
            aria-label={`Opciones de ${c.nombre}`}
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
          >
            <MoreVertical className="size-5" aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent
            align="end"
            sideOffset={2}
            className="min-w-44 duration-0 data-open:animate-none data-closed:animate-none"
          >
            <DropdownMenuItem
              className="gap-2 py-2.5"
              onClick={() => {
                setMenuOpen(false);
                setEditOpen(true);
              }}
            >
              <Pencil className="size-4" aria-hidden />
              Editar cliente
            </DropdownMenuItem>
            <AdminWriteOnly>
              <DropdownMenuItem
                variant="destructive"
                className="gap-2 py-2.5"
                onClick={() => {
                  setMenuOpen(false);
                  setDeleteOpen(true);
                }}
              >
                <Trash2 className="size-4" aria-hidden />
                Eliminar cliente
              </DropdownMenuItem>
            </AdminWriteOnly>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {expanded ? (
        <div className="space-y-2.5 border-t border-border/35 px-4 pb-3.5 pt-3">
          {c.porCobrar > 0 ? (
            <p className="text-sm font-medium tabular-nums text-primary">
              Por cobrar {formatMoney(c.porCobrar)}
            </p>
          ) : null}

          <div className="space-y-1 text-sm">
            {hasContacto ? (
              <>
                {hasTelefono ? (
                  <p className="flex items-center gap-2 text-[13px] text-foreground/85">
                    <Phone className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{c.telefono}</span>
                  </p>
                ) : null}
                {hasEmail ? (
                  <p className="flex items-center gap-2 text-[13px] text-foreground/85">
                    <Mail className="size-3.5 shrink-0 text-muted-foreground" />
                    <span className="truncate">{c.email}</span>
                  </p>
                ) : null}
              </>
            ) : (
              <p className="text-[12px] leading-snug text-muted-foreground/75">
                Sin datos de contacto
              </p>
            )}
            <p className="flex items-center gap-2 text-[13px] text-muted-foreground">
              <Package className="size-3.5 shrink-0 opacity-80" />
              <span>
                {c._count.envios} envío{c._count.envios === 1 ? "" : "s"}
              </span>
            </p>
          </div>

          <div className="flex gap-2 pt-0.5">
            <ClienteTarifasSheet
              clienteId={c.id}
              clienteNombre={c.nombre}
              tarifaPorEnvio={c.tarifaPorEnvio}
              tarifas={c.tarifas}
              zonas={zonas}
              mapaUrl={mapaUrl}
              triggerLabel="Tarifas"
              showTriggerIcon
              triggerClassName="h-11 min-h-11 flex-1 gap-1.5 rounded-[11px] border-border/80 bg-transparent px-3 text-sm font-medium"
            />
            <ClienteLiquidarSheet
              clienteId={c.id}
              clienteNombre={c.nombre}
              porCobrar={c.porCobrar}
              triggerLabel="Liquidar"
              showTriggerIcon
              hideAmountBadge
              triggerClassName="h-11 min-h-11 flex-1 gap-1.5 rounded-[11px] px-3 text-sm font-semibold"
            />
          </div>

          <div className="-mx-4 border-t border-border/35 bg-muted/[0.08] dark:bg-black/15">
            <button
              type="button"
              className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-left transition-colors hover:bg-muted/25 active:bg-muted/35"
              aria-expanded={portalOpen}
              onClick={() => setPortalOpen((v) => !v)}
            >
              <span className="min-w-0">
                <span className="block text-[13px] font-medium leading-tight text-foreground/85">
                  Acceso al portal
                </span>
                <span className="mt-0.5 block text-xs text-muted-foreground/80">
                  {portalUsuariosLabel(portalN)}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "size-4 shrink-0 text-muted-foreground/70 transition-transform",
                  portalOpen && "rotate-180",
                )}
              />
            </button>

            {portalOpen ? (
              <div className="border-t border-border/30 px-4 py-3">
                <PortalAccessSheet
                  clienteId={c.id}
                  clienteNombre={c.nombre}
                  clienteTelefono={c.telefono}
                  portalUsers={c.portalUsers}
                />
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {editOpen ? (
        <ClienteFormSheet
          cliente={c}
          open={editOpen}
          onOpenChange={setEditOpen}
          hideTrigger
        />
      ) : null}
      {deleteOpen ? (
        <ClienteDeleteDialog
          clienteId={c.id}
          clienteNombre={c.nombre}
          enviosCount={c._count.envios}
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          hideTrigger
        />
      ) : null}
    </li>
  );
}
