"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, DollarSign, MapPinned, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Dialog } from "@/components/ui/dialog";
import {
  FormDialogActions,
  FormDialogBody,
  FormDialogContent,
} from "@/components/admin/form-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import {
  analyzeCordonesFromImage,
  confirmCordonesImport,
  saveClienteZonaTarifas,
  seedZonasAmba,
  uploadCordonesMapa,
  upsertZona,
} from "@/app/admin/liquidaciones/actions";
import { cn } from "@/lib/utils";
import type { CordonesDraftZona } from "@/lib/zonas/vision-import";

type ZonaRow = {
  id: string;
  nombre: string;
  matchKeys: string;
  orden: number;
  activo: boolean;
};

type ClienteTarifaRow = {
  id: string;
  nombre: string;
  tarifaPorEnvio: number | null;
  tarifas: { zonaId: string; monto: number }[];
};

export function CordonesConfigPanel({
  zonas,
  mapaUrl,
  clientes = [],
  className,
}: {
  zonas: ZonaRow[];
  mapaUrl: string | null;
  clientes?: ClienteTarifaRow[];
  className?: string;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const [mapaOpen, setMapaOpen] = useState(false);
  const [tarifasOpen, setTarifasOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [nombre, setNombre] = useState("");
  const [matchKeys, setMatchKeys] = useState("");
  const [draft, setDraft] = useState<CordonesDraftZona[] | null>(null);
  const [draftMapaUrl, setDraftMapaUrl] = useState<string | null>(null);

  const activas = zonas.filter((z) => z.activo);

  function startCreate() {
    setCreating(true);
    setEditingId(null);
    setNombre("");
    setMatchKeys("");
  }

  function startEdit(z: ZonaRow) {
    setCreating(false);
    setEditingId(z.id);
    setNombre(z.nombre);
    setMatchKeys(z.matchKeys);
  }

  function cancelEdit() {
    setCreating(false);
    setEditingId(null);
  }

  function saveZona() {
    startTransition(async () => {
      const result = await upsertZona({
        id: editingId ?? undefined,
        nombre,
        matchKeys,
        orden: editingId
          ? zonas.find((z) => z.id === editingId)?.orden
          : (zonas.length + 1) * 10,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(editingId ? "Cordón actualizado" : "Cordón creado");
      cancelEdit();
      router.refresh();
    });
  }

  function seed() {
    startTransition(async () => {
      const result = await seedZonasAmba();
      if ("error" in result && result.error) {
        toast.error(String(result.error));
        return;
      }
      toast.success("Cordones AMBA cargados (CABA / 1° / 2° / 3°)");
      router.refresh();
    });
  }

  function onPickFile(file: File | undefined) {
    if (!file) return;
    startTransition(async () => {
      const fd = new FormData();
      fd.set("file", file);

      const upload = await uploadCordonesMapa(fd);
      if ("error" in upload && upload.error) {
        toast.error(upload.error);
        return;
      }

      toast.loading("Procesando mapa...", { id: "cordones-ai" });
      const analyzed = await analyzeCordonesFromImage(fd);
      toast.dismiss("cordones-ai");

      if ("error" in analyzed && analyzed.error) {
        toast.error(analyzed.error);
        if ("url" in upload && upload.url) router.refresh();
        return;
      }

      if (!("cordones" in analyzed) || !analyzed.cordones?.length) {
        toast.error("No se detectaron cordones");
        return;
      }

      setDraft(analyzed.cordones);
      setDraftMapaUrl(
        "url" in upload && upload.url ? upload.url : (mapaUrl ?? null),
      );
      toast.success("Mapa procesado — revisá y confirmá");
      router.refresh();
    });
  }

  function confirmDraft() {
    if (!draft?.length) return;
    startTransition(async () => {
      const result = await confirmCordonesImport({
        cordones: draft.map((c) => ({
          nombre: c.nombre,
          matchKeys: c.matchKeys,
          orden: c.orden,
        })),
        mapaUrl: draftMapaUrl,
        deactivateOthers: true,
      });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(`${result.count ?? draft.length} cordones guardados`);
      setDraft(null);
      setDraftMapaUrl(null);
      router.refresh();
    });
  }

  const subtitle =
    activas.length === 0
      ? "Subí el mapa o cargá AMBA (CABA / 1° / 2° / 3°)"
      : `${activas.length} cordón${activas.length === 1 ? "" : "es"} activos`;

  const body = (
    <div className="space-y-4">
      {mapaUrl || draftMapaUrl ? (
        <div className="space-y-2">
          <button
            type="button"
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-border/60 bg-muted/25 px-3 py-2.5 text-left text-sm transition-colors hover:bg-muted/40"
            aria-expanded={mapaOpen}
            onClick={() => setMapaOpen((v) => !v)}
          >
            <span className="inline-flex items-center gap-2 font-medium text-foreground/90">
              <MapPinned className="size-3.5 shrink-0 text-primary" aria-hidden />
              Ver foto
            </span>
            <ChevronDown
              className={cn(
                "size-4 shrink-0 text-muted-foreground transition-transform",
                mapaOpen && "rotate-180",
              )}
              aria-hidden
            />
          </button>
          {mapaOpen ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={draftMapaUrl || mapaUrl!}
              alt="Mapa de cordones"
              className="aspect-[4/3] w-full rounded-xl border bg-muted object-contain"
            />
          ) : null}
        </div>
      ) : null}

      <AdminWriteOnly>
        <div className="flex flex-wrap gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              onPickFile(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => fileRef.current?.click()}
          >
            Importar desde foto
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => setTarifasOpen(true)}
          >
            Tarifas
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={seed}
          >
            Seed AMBA
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={pending}
            onClick={startCreate}
          >
            <Plus className="mr-1 size-4" />
            Nuevo
          </Button>
        </div>
      </AdminWriteOnly>

      {draft ? (
        <div className="space-y-3 rounded-xl border border-primary/30 bg-primary/5 p-3">
          <p className="text-sm font-medium">
            Preview — editá antes de confirmar
          </p>
          {draft.map((c, i) => (
            <div key={`${c.nombre}-${i}`} className="space-y-2 rounded-lg bg-card p-3">
              <Input
                value={c.nombre}
                onChange={(e) => {
                  const v = e.target.value;
                  setDraft((d) =>
                    d?.map((x, j) => (j === i ? { ...x, nombre: v } : x)) ??
                    null,
                  );
                }}
                placeholder="Nombre"
                className="h-10 font-medium"
              />
              <Input
                value={c.matchKeys}
                onChange={(e) => {
                  const v = e.target.value;
                  setDraft((d) =>
                    d?.map((x, j) =>
                      j === i ? { ...x, matchKeys: v } : x,
                    ) ?? null,
                  );
                }}
                placeholder="Partidos / aliases (coma)"
                className="h-10 text-sm"
              />
              {c.precioHint != null ? (
                <p className="text-xs text-muted-foreground">
                  Precio sugerido en imagen: ${c.precioHint}
                </p>
              ) : null}
            </div>
          ))}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="outline"
              className="flex-1"
              disabled={pending}
              onClick={() => {
                setDraft(null);
                setDraftMapaUrl(null);
              }}
            >
              Cancelar
            </Button>
            <Button
              type="button"
              className="flex-1"
              disabled={pending}
              onClick={confirmDraft}
            >
              Confirmar cordones
            </Button>
          </div>
        </div>
      ) : null}

      <ul className="divide-y rounded-xl border">
        {activas.length === 0 && !creating ? (
          <li className="px-4 py-6 text-center text-sm text-muted-foreground">
            Sin cordones. Importá una foto o usá Seed AMBA.
          </li>
        ) : null}
        {activas.map((z) => (
          <li key={z.id} className="px-4 py-3">
            {editingId === z.id ? (
              <ZonaForm
                nombre={nombre}
                matchKeys={matchKeys}
                pending={pending}
                onNombre={setNombre}
                onKeys={setMatchKeys}
                onSave={saveZona}
                onCancel={cancelEdit}
              />
            ) : (
              <button
                type="button"
                className="w-full text-left"
                onClick={() => startEdit(z)}
              >
                <p className="font-medium">{z.nombre}</p>
                <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                  {z.matchKeys || "Sin aliases de match"}
                </p>
              </button>
            )}
          </li>
        ))}
      </ul>

      {creating ? (
        <div className="rounded-xl border p-3">
          <ZonaForm
            nombre={nombre}
            matchKeys={matchKeys}
            pending={pending}
            onNombre={setNombre}
            onKeys={setMatchKeys}
            onSave={saveZona}
            onCancel={cancelEdit}
          />
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      <button
        type="button"
        className={cn(
          "flex h-11 w-full items-center gap-2.5 rounded-[11px] border border-border/60 bg-muted/25 px-3 text-left transition-colors",
          "hover:bg-muted/40 dark:border-white/[0.06] dark:bg-muted/20",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
          className,
        )}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <MapPinned className="size-3.5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1 truncate">
          <span className="font-semibold text-sm">Cordones</span>
          <span className="text-muted-foreground/70"> · {subtitle}</span>
        </span>
        <ChevronDown className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      </button>

      <Dialog
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setMapaOpen(false);
        }}
      >
        <FormDialogContent
          icon={<MapPinned />}
          title="Cordones"
          description={subtitle}
          showCloseButton
          className="sm:max-w-2xl"
        >
          <FormDialogBody className="max-h-[min(70vh,640px)] overflow-y-auto">
            {body}
          </FormDialogBody>
        </FormDialogContent>
      </Dialog>

      <TarifasDialog
        open={tarifasOpen}
        onOpenChange={setTarifasOpen}
        clientes={clientes}
        zonas={activas.map((z) => ({ id: z.id, nombre: z.nombre }))}
      />
    </>
  );
}

function TarifasDialog({
  open,
  onOpenChange,
  clientes,
  zonas,
}: {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  clientes: ClienteTarifaRow[];
  zonas: { id: string; nombre: string }[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const cliente = clientes.find((c) => c.id === clienteId);
  const [draft, setDraft] = useState<Record<string, string>>(() =>
    buildTarifaDraft(cliente, zonas),
  );

  function handleOpenChange(next: boolean) {
    onOpenChange(next);
    if (next) {
      const first = clientes[0];
      setClienteId(first?.id ?? "");
      setDraft(buildTarifaDraft(first, zonas));
    }
  }

  function selectCliente(id: string) {
    setClienteId(id);
    setDraft(buildTarifaDraft(clientes.find((c) => c.id === id), zonas));
  }

  function save() {
    if (!clienteId) return;
    startTransition(async () => {
      const tarifas = zonas.map((z) => {
        const raw = draft[z.id]?.trim();
        if (!raw) return { zonaId: z.id, monto: null };
        const n = Number(raw.replace(",", "."));
        return {
          zonaId: z.id,
          monto: Number.isFinite(n) ? n : null,
        };
      });
      const result = await saveClienteZonaTarifas({ clienteId, tarifas });
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Tarifas guardadas");
      onOpenChange(false);
      router.refresh();
    });
  }

  const selectItems = clientes.map((c) => ({
    value: c.id,
    label: c.nombre,
  }));

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <FormDialogContent
        icon={<DollarSign />}
        title="Tarifas"
        description="Precio por cliente × cordón"
        showCloseButton
      >
        <FormDialogBody className="space-y-4">
          {zonas.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Creá cordones primero para cargar precios por zona.
            </p>
          ) : clientes.length === 0 ? (
            <p className="text-sm text-muted-foreground">No hay clientes.</p>
          ) : (
            <>
              <p className="text-xs text-muted-foreground">
                Vacío = tarifa base
                {cliente?.tarifaPorEnvio != null
                  ? ` ($${cliente.tarifaPorEnvio})`
                  : " ($500)"}
                .
              </p>

              <div className="space-y-2">
                <Label>Cliente</Label>
                <Select
                  value={clienteId}
                  onValueChange={(v) => v && selectCliente(v)}
                  items={selectItems}
                >
                  <SelectTrigger className="h-11 w-full">
                    <SelectValue placeholder="Elegir cliente" />
                  </SelectTrigger>
                  <SelectContent>
                    {clientes.map((c) => (
                      <SelectItem key={c.id} value={c.id} label={c.nombre}>
                        {c.nombre}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-3">
                {zonas.map((z) => (
                  <div key={z.id} className="space-y-1.5">
                    <Label className="text-sm">{z.nombre}</Label>
                    <Input
                      type="number"
                      inputMode="decimal"
                      min={0}
                      step="100"
                      placeholder="—"
                      value={draft[z.id] ?? ""}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, [z.id]: e.target.value }))
                      }
                      className="h-11"
                    />
                  </div>
                ))}
              </div>
            </>
          )}
        </FormDialogBody>

        <FormDialogActions>
          <AdminWriteOnly>
            <Button
              type="button"
              className="h-11 w-full"
              disabled={pending || zonas.length === 0 || !clienteId}
              onClick={save}
            >
              {pending ? "Guardando..." : "Guardar tarifas"}
            </Button>
          </AdminWriteOnly>
        </FormDialogActions>
      </FormDialogContent>
    </Dialog>
  );
}

function buildTarifaDraft(
  cliente: ClienteTarifaRow | undefined,
  zonas: { id: string }[],
): Record<string, string> {
  const map = new Map(cliente?.tarifas.map((t) => [t.zonaId, t.monto]) ?? []);
  const out: Record<string, string> = {};
  for (const z of zonas) {
    const m = map.get(z.id);
    out[z.id] = m != null ? String(m) : "";
  }
  return out;
}

function ZonaForm({
  nombre,
  matchKeys,
  pending,
  onNombre,
  onKeys,
  onSave,
  onCancel,
}: {
  nombre: string;
  matchKeys: string;
  pending: boolean;
  onNombre: (v: string) => void;
  onKeys: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label>Nombre</Label>
        <Input
          value={nombre}
          onChange={(e) => onNombre(e.target.value)}
          placeholder="1° cordón"
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Aliases / partidos (coma)</Label>
        <Input
          value={matchKeys}
          onChange={(e) => onKeys(e.target.value)}
          placeholder="San Isidro, Vicente López, ..."
          className="h-11"
        />
      </div>
      <div className="flex gap-2">
        <Button
          type="button"
          variant="outline"
          className="flex-1"
          onClick={onCancel}
          disabled={pending}
        >
          Cancelar
        </Button>
        <Button
          type="button"
          className="flex-1"
          onClick={onSave}
          disabled={pending || !nombre.trim()}
        >
          Guardar
        </Button>
      </div>
    </div>
  );
}
