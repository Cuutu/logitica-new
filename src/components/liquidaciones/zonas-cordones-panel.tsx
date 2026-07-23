"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ChevronDown, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  upsertZona,
  seedZonasAmba,
} from "@/app/admin/liquidaciones/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { cn } from "@/lib/utils";

type ZonaRow = {
  id: string;
  nombre: string;
  matchKeys: string;
  orden: number;
  activo: boolean;
};

export function ZonasCordonesPanel({ zonas }: { zonas: ZonaRow[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [nombre, setNombre] = useState("");
  const [matchKeys, setMatchKeys] = useState("");

  function startCreate() {
    setOpen(true);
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

  function cancel() {
    setCreating(false);
    setEditingId(null);
  }

  function save() {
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
      cancel();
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
      toast.success("Cordones AMBA cargados");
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
        <div className="min-w-0">
          <h2 className="font-semibold">Cordones (zonas)</h2>
          <p className="text-sm text-muted-foreground">
            {zonas.length === 0
              ? "Detectamos la zona del pedido por dirección."
              : `${zonas.length} cordón${zonas.length === 1 ? "" : "es"}`}
          </p>
        </div>
        <ChevronDown
          className={cn(
            "mt-0.5 size-5 shrink-0 text-muted-foreground transition-transform",
            open && "rotate-180",
          )}
        />
      </button>

      {open ? (
        <>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t px-4 py-2">
            <AdminWriteOnly>
              <div className="flex flex-wrap gap-2">
                {zonas.length === 0 ? (
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={pending}
                    onClick={seed}
                  >
                    Cargar típicos AMBA
                  </Button>
                ) : null}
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
          </div>

          <ul className="divide-y border-t">
            {zonas.length === 0 && !creating ? (
              <li className="px-4 py-6 text-center text-sm text-muted-foreground">
                Sin cordones. Cargá AMBA o creá uno.
              </li>
            ) : null}
            {zonas.map((z) => (
              <li key={z.id} className="px-4 py-3">
                {editingId === z.id ? (
                  <ZonaForm
                    nombre={nombre}
                    matchKeys={matchKeys}
                    pending={pending}
                    onNombre={setNombre}
                    onKeys={setMatchKeys}
                    onSave={save}
                    onCancel={cancel}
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
            <div className="border-t px-4 py-3">
              <ZonaForm
                nombre={nombre}
                matchKeys={matchKeys}
                pending={pending}
                onNombre={setNombre}
                onKeys={setMatchKeys}
                onSave={save}
                onCancel={cancel}
              />
            </div>
          ) : null}
        </>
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
          placeholder="CABA"
          className="h-11"
        />
      </div>
      <div className="space-y-1.5">
        <Label>Aliases (coma)</Label>
        <Input
          value={matchKeys}
          onChange={(e) => onKeys(e.target.value)}
          placeholder="Capital Federal, CABA, ..."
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
          className={cn("flex-1")}
          onClick={onSave}
          disabled={pending || !nombre.trim()}
        >
          Guardar
        </Button>
      </div>
    </div>
  );
}
