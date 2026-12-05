"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { toast } from "sonner";

/** Copiar al portapapeles con feedback (toast + estado "copiado" 2 s). */
export function useCopiar() {
  const [copiado, setCopiado] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const copiar = useCallback(async (texto: string, key = texto) => {
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(key);
      toast.success("Link copiado");
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => setCopiado(null), 2000);
    } catch {
      toast.error("No se pudo copiar. Seleccioná el link y copialo a mano.");
    }
  }, []);

  return { copiado, copiar };
}
