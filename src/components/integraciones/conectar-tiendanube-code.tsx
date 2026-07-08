"use client";

import { useState, useTransition, useEffect } from "react";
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
import { connectTiendanubeWithOAuthCode } from "@/app/admin/integraciones/actions";

type Cliente = { id: string; nombre: string };

export function ConectarTiendanubeCode({
  clientes,
  initialCode = "",
}: {
  clientes: Cliente[];
  initialCode?: string;
}) {
  const router = useRouter();
  const [clienteId, setClienteId] = useState(clientes[0]?.id ?? "");
  const [code, setCode] = useState(initialCode);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (initialCode) setCode(initialCode);
  }, [initialCode]);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    startTransition(async () => {
      const result = await connectTiendanubeWithOAuthCode({ clienteId, code });
      if ("error" in result) {
        toast.error(result.error);
        return;
      }
      toast.success(`Conectado: ${result.storeName} (store ${result.storeId})`);
      setCode("");
      router.refresh();
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      <p className="text-xs text-amber-900">
        Si TN muestra error 500 pero la URL tiene{" "}
        <code className="rounded bg-amber-100 px-1">code=...</code>, copiá solo
        el code acá. Vence en ~5 min.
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
        <Label htmlFor="oauth-code">Code OAuth</Label>
        <Input
          id="oauth-code"
          value={code}
          onChange={(e) => setCode(e.target.value.trim())}
          placeholder="08a6991fc6d80be6d643fbe6a0991931b61a391b"
          className="min-h-10 font-mono text-xs"
        />
      </div>
      <Button type="submit" variant="secondary" disabled={pending} className="min-h-10">
        {pending ? "Intercambiando..." : "Conectar con code"}
      </Button>
    </form>
  );
}
