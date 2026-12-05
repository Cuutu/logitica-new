"use client";

import { useCallback } from "react";
import { signIn } from "next-auth/react";
import { useRouter } from "next/navigation";

/**
 * Inicia sesión con las credenciales recién elegidas (registro o cambio de
 * contraseña). Si no se puede (ej. logística desactivada), va al fallback.
 */
export function useIniciarSesion() {
  const router = useRouter();

  return useCallback(
    async (input: { loginId: string; password: string; fallbackUrl: string }) => {
      try {
        const result = await signIn("credentials", {
          email: input.loginId,
          password: input.password,
          redirect: false,
        });
        if (result && !result.error) {
          // "/" redirige al inicio según el rol (middleware).
          router.replace("/");
          router.refresh();
          return true;
        }
      } catch {
        // Cae al fallback.
      }
      router.replace(input.fallbackUrl);
      return false;
    },
    [router],
  );
}
