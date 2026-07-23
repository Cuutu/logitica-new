"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, MapPinned, Plus, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import {
  analyzeCordonesFromImage,
  confirmCordonesImport,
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

export function CordonesConfigPanel({
  zonas,
  mapaUrl,
}: {
  zonas: ZonaRow[];
  mapaUrl: string | null;
}) {
  const router = useRouter();
  const fileRef = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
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

      toast.loading("Analizando mapa con IA...", { id: "cordones-ai" });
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
      toast.success("Revisá los cordones detectados y confirmá");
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

  return (
    <div className="surface-card overflow-hidden">
      <button
        type="button"
        className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/40"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <div className="flex min-w-0 items-start gap-3">
          <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <MapPinned className="size-4" aria-hidden />
          </span>
          <div className="min-w-0">
            <h2 className="font-semibold">Cordones</h2>
            <p className="text-sm text-muted-foreground">
              {activas.length === 0
                ? "Subí el mapa o cargá AMBA (CABA / 1° / 2° / 3°)"
                : `${activas.length} cordón${activas.length === 1 ? "" : "es"} activos`}
            </p>
          </div>
        </div>
        <ChevronDown
          className={cn(
            "mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <div className="space-y-4 border-t px-4 py-4">
          {(mapaUrl || draftMapaUrl) && (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={draftMapaUrl || mapaUrl!}
              alt="Mapa de cordones"
              className="aspect-[4/3] w-full rounded-xl border bg-muted object-contain"
            />
          )}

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
                <Sparkles className="mr-1.5 size-3.5" />
                Importar desde foto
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
                Preview IA — editá antes de confirmar
              </p>
              {draft.map((c, i) => (
                <div key={`${c.nombre}-${i}`} className="space-y-2 rounded-lg bg-card p-3">
                  <Input
                    value={c.nombre}
                    onChange={(e) => {
                      const v = e.target.value;
                      setDraft((d) =>
                        d?.map((x, j) =>
                          j === i ? { ...x, nombre: v } : x,
                        ) ?? null,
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
      ) : null}
    </div>
  );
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
