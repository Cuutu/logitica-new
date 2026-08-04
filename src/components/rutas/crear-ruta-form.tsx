"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createRuta } from "@/app/admin/actions";
import { OptimizarOrdenButton } from "@/components/rutas/optimizar-orden-button";
import { ChevronDown, ChevronUp } from "lucide-react";
import { dateKeyAr } from "@/lib/timezone-ar";
import { formatChoferOptionLabel } from "@/lib/chofer-label";
import type { Rol } from "@/generated/prisma/client";

type EnvioPendiente = {
  id: string;
  destinatario: string;
  direccion: string;
  cliente: { nombre: string };
};

type Chofer = {
  id: string;
  telefono: string;
  user: { nombre: string; rol?: string };
};

export function CrearRutaForm({
  envios,
  choferes,
}: {
  envios: EnvioPendiente[];
  choferes: Chofer[];
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [choferId, setChoferId] = useState("");
  const [fecha, setFecha] = useState(() => dateKeyAr());
  const [selected, setSelected] = useState<string[]>([]);

  function toggle(id: string) {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  }

  function move(id: string, dir: -1 | 1) {
    setSelected((prev) => {
      const idx = prev.indexOf(id);
      if (idx < 0) return prev;
      const next = idx + dir;
      if (next < 0 || next >= prev.length) return prev;
      const copy = [...prev];
      [copy[idx], copy[next]] = [copy[next], copy[idx]];
      return copy;
    });
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!choferId) {
      toast.error("Seleccioná un chofer");
      return;
    }
    if (selected.length === 0) {
      toast.error("Seleccioná al menos un envío");
      return;
    }

    startTransition(async () => {
      const result = await createRuta({ choferId, fecha, envioIds: selected });
      if ("error" in result && result.error) {
        toast.error(result.error);
        return;
      }
      toast.success("Ruta creada");
      router.push(`/admin/rutas/${result.rutaId}`);
    });
  }

  const ordered = selected
    .map((id) => envios.find((e) => e.id === id))
    .filter(Boolean) as EnvioPendiente[];

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label>Chofer *</Label>
          <Select
            value={choferId}
            onValueChange={(v) => setChoferId(v ?? "")}
            items={choferes.map((c) => ({
              value: c.id,
              label: formatChoferOptionLabel(
                c.user.nombre,
                c.user.rol as Rol | undefined,
              ),
            }))}
          >
            <SelectTrigger className="w-full">
              <SelectValue placeholder="Seleccionar" />
            </SelectTrigger>
            <SelectContent>
              {choferes.filter((c) => c.user).map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {formatChoferOptionLabel(
                    c.user.nombre,
                    c.user.rol as Rol | undefined,
                  )}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="fecha-ruta">Fecha *</Label>
          <Input
            id="fecha-ruta"
            type="date"
            value={fecha}
            onChange={(e) => setFecha(e.target.value)}
            required
          />
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div>
          <h3 className="mb-3 font-medium">Envíos no asignados ({envios.length})</h3>
          <div className="max-h-[360px] space-y-2 overflow-y-auto rounded-lg border p-3">
            {envios.length === 0 ? (
              <p className="text-sm text-muted-foreground">No hay envíos no asignados.</p>
            ) : (
              envios.map((envio) => (
                <label
                  key={envio.id}
                  className="flex cursor-pointer items-start gap-3 rounded-md p-2 hover:bg-muted/50"
                >
                  <Checkbox
                    checked={selected.includes(envio.id)}
                    onCheckedChange={() => toggle(envio.id)}
                  />
                  <div className="min-w-0 text-sm">
                    <p className="font-medium">{envio.destinatario}</p>
                    <p className="truncate text-muted-foreground">{envio.direccion}</p>
                    <p className="text-xs text-muted-foreground">{envio.cliente.nombre}</p>
                  </div>
                </label>
              ))
            )}
          </div>
        </div>

        <div>
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-medium">Orden de paradas ({ordered.length})</h3>
            <OptimizarOrdenButton
              envioIds={selected}
              onOptimized={setSelected}
              disabled={ordered.length < 2}
            />
          </div>
          <div className="min-h-[200px] space-y-2 rounded-lg border p-3">
            {ordered.length === 0 ? (
              <p className="text-sm text-muted-foreground">
                Marcá envíos para armar la ruta.
              </p>
            ) : (
              ordered.map((envio, i) => (
                <div
                  key={envio.id}
                  className="flex items-center gap-2 rounded-md bg-muted/40 p-2 text-sm"
                >
                  <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-bold text-primary-foreground">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{envio.destinatario}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {envio.direccion}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => move(envio.id, -1)}
                      disabled={i === 0}
                    >
                      <ChevronUp className="size-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-xs"
                      onClick={() => move(envio.id, 1)}
                      disabled={i === ordered.length - 1}
                    >
                      <ChevronDown className="size-3.5" />
                    </Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <Button type="submit" disabled={pending || ordered.length === 0}>
        {pending ? "Creando..." : "Crear ruta"}
      </Button>
    </form>
  );
}
