"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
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
import { getTiendanubeConnectUrl } from "@/app/admin/integraciones/actions";
import { ExternalLink } from "lucide-react";

type Cliente = { id: string; nombre: string };

export function ConectarTiendanubeOAuth({
  clientes,
  configured,
}: {
  clientes: Cliente[];
  configured: boolean;
}) {
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [storeSlug, setStoreSlug] = useState("tusociotest");
  const [pending, startTransition] = useTransition();

  function handleConnect() {
    if (!clienteId) {
      toast.error("Elegí un cliente");
      return;
    }
    startTransition(async () => {
      const result = await getTiendanubeConnectUrl(
        clienteId,
        storeSlug.trim() || undefined,
      );
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      window.location.href = result.url;
    });
  }

  if (!configured) {
    return (
      <p className="text-sm text-amber-800">
        Falta configurar{" "}
        <code className="rounded bg-amber-100 px-1">TIENDANUBE_APP_ID</code> y{" "}
        <code className="rounded bg-amber-100 px-1">TIENDANUBE_APP_SECRET</code>{" "}
        en Vercel / .env
      </p>
    );
  }

  return (
    <div className="space-y-3">
      <div className="space-y-2">
        <Label>Cliente Reparto (marca / vendedor)</Label>
        <Select value={clienteId} onValueChange={(v) => v && setClienteId(v)}>
          <SelectTrigger className="min-h-10">
            <SelectValue placeholder="Elegir cliente" />
          </SelectTrigger>
          <SelectContent>
            {clientes.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.nombre}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="tn-slug">Slug tienda (opcional)</Label>
        <Input
          id="tn-slug"
          value={storeSlug}
          onChange={(e) => setStoreSlug(e.target.value)}
          placeholder="tusociotest"
          className="min-h-10"
        />
        <p className="text-[11px] text-muted-foreground">
          Si login central falla, probá slug demo → abre admin tienda con state
          correcto.
        </p>
      </div>
      <Button
        type="button"
        onClick={handleConnect}
        disabled={pending || !clienteId}
        className="min-h-10"
      >
        <ExternalLink className="mr-2 size-4" />
        {pending ? "Redirigiendo..." : "Conectar con Tiendanube"}
      </Button>
    </div>
  );
}
