"use client";

import { Suspense, useState } from "react";
import { signIn } from "next-auth/react";
import { useRouter, useSearchParams } from "next/navigation";
import { Package, Truck, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

function LoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const callbackUrl = searchParams.get("callbackUrl") ?? "/";
  const relogin = searchParams.get("relogin") === "1";
  const reason = searchParams.get("reason");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError("");

    const result = await signIn("credentials", {
      email,
      password,
      redirect: false,
    });

    setLoading(false);

    if (result?.error) {
      setError("Email o contraseña incorrectos");
      return;
    }

    router.push(callbackUrl);
    router.refresh();
  }

  return (
    <Card className="border-0 shadow-xl shadow-primary/5">
      <CardHeader className="pb-4">
        <CardTitle className="text-xl">Ingresar</CardTitle>
        <CardDescription>Cuenta de operador, chofer o cliente</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="h-11"
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="password">Contraseña</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="h-11"
            />
          </div>
          {relogin && (
            <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">
              {reason === "logistica_inactiva"
                ? "Tu logística está desactivada. Contactá al administrador de la plataforma."
                : "Sesión vieja o inválida. Volvé a ingresar."}
            </p>
          )}
          {error && (
            <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
              {error}
            </p>
          )}
          <Button type="submit" className="h-11 w-full text-base" disabled={loading}>
            {loading ? "Ingresando..." : "Ingresar"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

export default function LoginPage() {
  return (
    <div className="flex min-h-screen">
      <div className="relative hidden flex-1 flex-col justify-between bg-sidebar p-10 text-sidebar-foreground lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex size-11 items-center justify-center rounded-xl bg-sidebar-primary text-sidebar-primary-foreground">
            <Package className="size-6" />
          </div>
          <span className="text-xl font-bold tracking-tight">Reparto</span>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight">
            Logística última milla, simple y al día
          </h1>
          <p className="text-sidebar-foreground/70">
            Gestioná envíos, armá rutas y seguí entregas en tiempo real desde un
            solo lugar.
          </p>
          <ul className="space-y-3 text-sm text-sidebar-foreground/80">
            <li className="flex items-center gap-3">
              <MapPin className="size-4 text-sidebar-primary" />
              Mapas y geocoding automático
            </li>
            <li className="flex items-center gap-3">
              <Truck className="size-4 text-sidebar-primary" />
              App chofer mobile-first
            </li>
            <li className="flex items-center gap-3">
              <Package className="size-4 text-sidebar-primary" />
              Tracking público para destinatarios
            </li>
          </ul>
        </div>

        <p className="text-xs text-sidebar-foreground/40">
          © Reparto — operaciones de entrega
        </p>
      </div>

      <div className="flex flex-1 flex-col items-center justify-center bg-background p-6">
        <div className="mb-8 flex items-center gap-2 lg:hidden">
          <div className="flex size-10 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <Package className="size-5" />
          </div>
          <span className="text-lg font-bold">Reparto</span>
        </div>
        <div className="w-full max-w-sm">
          <Suspense
            fallback={
              <div className="h-64 animate-pulse rounded-xl bg-muted" />
            }
          >
            <LoginForm />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
