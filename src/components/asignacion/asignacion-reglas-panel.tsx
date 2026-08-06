"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Pencil, Plus, Trash2, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import {
  deleteAsignacionRegla,
  toggleAsignacionRegla,
  upsertAsignacionRegla,
} from "@/app/admin/asignacion/actions";
import { TerritorioMapaEditorLazy } from "@/components/asignacion/territorio-mapa-editor-lazy";
import {
  parsePolygonJson,
  insertVertexSmart,
  type LatLng,
} from "@/lib/asignacion/polygon";
import { MAP_ROUTE_COLORS } from "@/lib/map-utils";
import { cn } from "@/lib/utils";

type ReglaRow = {
  id: string;
  nombre: string;
  choferId: string;
  choferNombre: string;
  choferes: { id: string; nombre: string }[];
  color: string | null;
  polygon: unknown;
  activo: boolean;
};

type Option = { id: string; nombre: string };

function colorForChofer(choferId: string, index: number) {
  return MAP_ROUTE_COLORS[index % MAP_ROUTE_COLORS.length]!;
}

export function AsignacionReglasPanel({
  reglas,
  choferes,
}: {
  reglas: ReglaRow[];
  choferes: Option[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [drawing, setDrawing] = useState(false);
  const [draftClosed, setDraftClosed] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [choferIds, setChoferIds] = useState<string[]>([]);
  const [nombre, setNombre] = useState("");
  const [draft, setDraft] = useState<LatLng[]>([]);

  const choferIndex = useMemo(() => {
    const m = new Map<string, number>();
    choferes.forEach((c, i) => m.set(c.id, i));
    return m;
  }, [choferes]);

  const territorios = useMemo(
    () =>
      reglas
        .map((r) => {
          const polygon = parsePolygonJson(r.polygon);
          if (!polygon) return null;
          return {
            id: r.id,
            nombre: r.nombre || r.choferNombre,
            choferNombre: r.choferNombre,
            color:
              r.color ||
              colorForChofer(r.choferId, choferIndex.get(r.choferId) ?? 0),
            polygon,
            activo: r.activo,
          };
        })
        .filter((t): t is NonNullable<typeof t> => t != null),
    [reglas, choferIndex],
  );

  function startCreate() {
    setEditingId(null);
    setSelectedId(null);
    setDraft([]);
    setDraftClosed(false);
    setNombre("");
    setChoferIds(choferes[0]?.id ? [choferes[0].id] : []);
    setDrawing(true);
  }

  function startEdit(id: string) {
    const r = reglas.find((x) => x.id === id);
    if (!r) return;
    const polygon = parsePolygonJson(r.polygon);
    if (!polygon) {
      toast.error("Este territorio no tiene polígono válido");
      return;
    }
    setEditingId(id);
    setSelectedId(id);
    setChoferIds(
      r.choferes.length > 0 ? r.choferes.map((c) => c.id) : [r.choferId],
    );
    setNombre(r.nombre);
    setDraft(polygon);
    setDraftClosed(true);
    setDrawing(true);
  }

  function cancelDraw() {
    setDrawing(false);
    setEditingId(null);
    setDraft([]);
    setDraftClosed(false);
    setChoferIds([]);
  }

  function undoVertex() {
    setDraftClosed(false);
    setDraft((prev) => prev.slice(0, -1));
  }

  function setChoferAt(index: number, id: string) {
    setChoferIds((prev) => {
      const next = [...prev];
      next[index] = id;
      return next;
    });
  }

  function addChoferSlot() {
    const available = choferes.find((c) => !choferIds.includes(c.id));
    if (!available) {
      toast.message("Todos los choferes ya están en este territorio");
      return;
    }
    setChoferIds((prev) => [...prev, available.id]);
  }

  function removeChoferAt(index: number) {
    setChoferIds((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((_, i) => i !== index);
    });
  }

  function save() {
    const ids = [...new Set(choferIds.filter(Boolean))];
    if (ids.length === 0) {
      toast.error("Elegí al menos un chofer");
      return;
    }
    if (draft.length < 3) {
      toast.error("Necesitás al menos 3 puntitos");
      return;
    }
    const primary = ids[0]!;
    const color = colorForChofer(primary, choferIndex.get(primary) ?? 0);
    startTransition(async () => {
      const result = await upsertAsignacionRegla({
        id: editingId ?? undefined,
        choferIds: ids,
        nombre: nombre.trim() || undefined,
        polygon: draft,
        color,
        activo: true,
      });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success(editingId ? "Territorio actualizado" : "Territorio creado");
      cancelDraw();
      router.refresh();
    });
  }

  function toggle(id: string, activo: boolean) {
    startTransition(async () => {
      const result = await toggleAsignacionRegla(id, activo);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      router.refresh();
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const result = await deleteAsignacionRegla(id);
      if (result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Territorio eliminado");
      if (selectedId === id) setSelectedId(null);
      cancelDraw();
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      {drawing ? (
        <TerritorioMapaEditorLazy
          territorios={territorios}
          draft={draft}
          drawing={drawing}
          draftClosed={draftClosed}
          selectedId={selectedId}
          onSelect={(id) => setSelectedId(id)}
          onDraftAdd={(lat, lng) => {
            setDraft((prev) =>
              insertVertexSmart(prev, [lat, lng], draftClosed),
            );
          }}
          onDraftMoveVertex={(index, lat, lng) =>
            setDraft((prev) =>
              prev.map((p, i) => (i === index ? [lat, lng] : p)),
            )
          }
          onCloseDraft={() => {
            if (draft.length < 3) return;
            setDraftClosed(true);
            toast.success("Zona cerrada");
          }}
        />
      ) : null}

      <AdminWriteOnly>
        {drawing ? (
          <div className="surface-card space-y-4 p-4">
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label>Choferes del territorio</Label>
                <p className="text-xs text-muted-foreground">
                  Uno alcanza. Si agregás más, en esa zona gana el de menos
                  carga.
                </p>
              </div>
              {choferIds.map((id, index) => {
                const usedElsewhere = new Set(
                  choferIds.filter((_, i) => i !== index),
                );
                const options = choferes.filter(
                  (c) => c.id === id || !usedElsewhere.has(c.id),
                );
                const items = options.map((c) => ({
                  value: c.id,
                  label: c.nombre,
                }));
                return (
                  <div key={`slot-${index}`} className="flex items-center gap-2">
                    <Select
                      value={id}
                      onValueChange={(v) => v && setChoferAt(index, v)}
                      items={items}
                    >
                      <SelectTrigger className="h-11 w-full flex-1">
                        <SelectValue
                          placeholder={
                            index === 0 ? "Chofer principal" : "Otro chofer"
                          }
                        />
                      </SelectTrigger>
                      <SelectContent>
                        {options.map((c) => (
                          <SelectItem key={c.id} value={c.id} label={c.nombre}>
                            {c.nombre}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {choferIds.length > 1 ? (
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="shrink-0"
                        onClick={() => removeChoferAt(index)}
                        aria-label="Quitar chofer"
                      >
                        <X className="size-4" />
                      </Button>
                    ) : null}
                  </div>
                );
              })}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addChoferSlot}
                disabled={choferIds.length >= choferes.length}
              >
                <Plus className="size-4" />
                Agregar otro chofer
              </Button>
            </div>

            <div className="space-y-1.5">
              <Label>Nombre (opcional)</Label>
              <Input
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Caballito / Boedo"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={pending || draft.length < 3}
                onClick={save}
              >
                Guardar territorio
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={pending || draft.length === 0}
                onClick={undoVertex}
              >
                <Undo2 className="size-4" />
                Deshacer punto
              </Button>
              <Button
                type="button"
                variant="ghost"
                disabled={pending}
                onClick={cancelDraw}
              >
                Cancelar
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-2">
            <Button
              type="button"
              onClick={startCreate}
              disabled={choferes.length === 0}
            >
              <Plus className="size-4" />
              Dibujar territorio
            </Button>
            {selectedId ? (
              <>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => startEdit(selectedId)}
                >
                  <Pencil className="size-4" />
                  Editar selección
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={pending}
                  onClick={() => remove(selectedId)}
                >
                  <Trash2 className="size-4" />
                  Eliminar
                </Button>
              </>
            ) : null}
          </div>
        )}
      </AdminWriteOnly>

      <div className="surface-card overflow-hidden">
        {reglas.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-muted-foreground">
            Sin territorios. Dibujá un polígono y asignale uno o más choferes.
          </p>
        ) : (
          <ul className="divide-y">
            {reglas.map((r) => {
              const color =
                r.color ||
                colorForChofer(r.choferId, choferIndex.get(r.choferId) ?? 0);
              const verts = parsePolygonJson(r.polygon)?.length ?? 0;
              const nChoferes = r.choferes.length || 1;
              return (
                <li
                  key={r.id}
                  className={cn(
                    "flex flex-wrap items-center justify-between gap-3 px-4 py-3",
                    !r.activo && "opacity-50",
                    selectedId === r.id && "bg-primary/5",
                  )}
                >
                  <button
                    type="button"
                    className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    onClick={() =>
                      setSelectedId((prev) => (prev === r.id ? null : r.id))
                    }
                  >
                    <span
                      className="size-3 shrink-0 rounded-full"
                      style={{ backgroundColor: color }}
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-medium">
                        {r.nombre || r.choferNombre}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {r.choferNombre} · {nChoferes} chofer
                        {nChoferes === 1 ? "" : "es"} · {verts} puntos
                        {!r.activo ? " · inactivo" : ""}
                      </span>
                    </span>
                  </button>
                  <AdminWriteOnly>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => startEdit(r.id)}
                      >
                        Editar
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={pending}
                        onClick={() => toggle(r.id, !r.activo)}
                      >
                        {r.activo ? "Desactivar" : "Activar"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        disabled={pending}
                        onClick={() => remove(r.id)}
                        aria-label="Eliminar"
                      >
                        <Trash2 className="size-4" />
                      </Button>
                    </div>
                  </AdminWriteOnly>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
