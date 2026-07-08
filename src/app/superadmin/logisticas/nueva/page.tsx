"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { createLogistica } from "@/app/superadmin/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export default function NuevaLogisticaPage() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const fd = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await createLogistica({
        nombre: String(fd.get("nombre") ?? ""),
        slug: String(fd.get("slug") ?? ""),
        adminNombre: String(fd.get("adminNombre") ?? ""),
        adminEmail: String(fd.get("adminEmail") ?? ""),
        adminPassword: String(fd.get("adminPassword") ?? ""),
      });

      if ("error" in result && result.error) {
        setError(result.error);
        return;
      }

      router.push("/superadmin/logisticas");
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-lg space-y-6">
      <div>
        <Link
          href="/superadmin/logisticas"
          className="text-sm text-muted-foreground hover:underline"
        >
          ← Volver
        </Link>
        <h1 className="mt-2 text-2xl font-semibold">Nueva logística</h1>
        <p className="text-sm text-muted-foreground">
          Creá operador + usuario admin inicial.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Datos</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="nombre">Nombre</Label>
              <Input
                id="nombre"
                name="nombre"
                placeholder="Logística Norte"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="slug">Slug (opcional)</Label>
              <Input
                id="slug"
                name="slug"
                placeholder="logistica-norte"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminNombre">Nombre admin</Label>
              <Input id="adminNombre" name="adminNombre" required />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminEmail">Email admin</Label>
              <Input
                id="adminEmail"
                name="adminEmail"
                type="email"
                required
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="adminPassword">Contraseña admin</Label>
              <Input
                id="adminPassword"
                name="adminPassword"
                type="password"
                required
                minLength={6}
              />
            </div>
            {error && (
              <p className="text-sm text-destructive">{error}</p>
            )}
            <Button type="submit" disabled={pending} className="w-full">
              {pending ? "Creando…" : "Crear logística"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
