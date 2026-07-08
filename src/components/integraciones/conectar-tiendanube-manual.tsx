"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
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
import { connectTiendanubeManual } from "@/app/admin/integraciones/actions";

type Cliente = { id: string; nombre: string };

export function ConectarTiendanubeManual({ clientes }: { clientes: Cliente[] }) {
  const router = useRouter();
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [storeId, setStoreId] = useState("");
  const [accessToken, setAccessToken] = useState("");
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await connectTiendanubeManual({
        clienteId,
        storeId,
        accessToken,
      });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(`Conectado: ${result.storeName}`);
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <p className="text-xs text-muted-foreground">
        Para pruebas sin app publicada: token + store ID desde el panel de
        partners Tiendanube.
      </p>
      <div className="space-y-2">
        <Label>Cliente</Label>
        <Select value={clienteId} onValueChange={(v) => v && setClienteId(v)}>
          <SelectTrigger className="min-h-10">
            <SelectValue />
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
        <Label htmlFor="tn-store">Store ID (user_id)</Label>
        <Input
          id="tn-store"
          value={storeId}
          onChange={(e) => setStoreId(e.target.value)}
          placeholder="1234567"
          className="min-h-10"
        />
      </div>
      <div className="space-y-2">
        <Label htmlFor="tn-token">Access token</Label>
        <Input
          id="tn-token"
          type="password"
          value={accessToken}
          onChange={(e) => setAccessToken(e.target.value)}
          placeholder="token de la app"
          className="min-h-10"
        />
      </div>
      <Button type="submit" variant="secondary" disabled={pending} className="min-h-10">
        {pending ? "Conectando..." : "Conectar manualmente"}
      </Button>
    </form>
  );
}
