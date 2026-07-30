"use client";

import { useRef, useState, useTransition } from "react";
import { Camera, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  removeClienteLogo,
  uploadClienteLogo,
} from "@/app/cliente/actions";

export function ClienteLogoForm({
  logoUrl,
  nombre,
}: {
  logoUrl: string | null;
  nombre: string;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState(logoUrl);
  const [pending, startTransition] = useTransition();

  function onFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const localUrl = URL.createObjectURL(file);
    setPreview(localUrl);

    const fd = new FormData();
    fd.append("file", file);

    startTransition(async () => {
      const result = await uploadClienteLogo(fd);
      if ("error" in result && result.error) {
        toast.error(result.error);
        setPreview(logoUrl);
        URL.revokeObjectURL(localUrl);
        if (inputRef.current) inputRef.current.value = "";
        return;
      }
      URL.revokeObjectURL(localUrl);
      if ("url" in result && result.url) {
        setPreview(result.url);
      }
      toast.success("Logo actualizado");
      if (inputRef.current) inputRef.current.value = "";
    });
  }

  function onRemove() {
    startTransition(async () => {
      const result = await removeClienteLogo();
      if ("error" in result && result.error) {
        toast.error(String(result.error));
        return;
      }
      setPreview(null);
      toast.success("Logo eliminado");
    });
  }

  return (
    <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
      <button
        type="button"
        disabled={pending}
        onClick={() => inputRef.current?.click()}
        className="group relative flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-border/80 bg-muted/40 transition-opacity hover:opacity-90 disabled:opacity-60"
        aria-label="Cambiar logo"
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={`Logo de ${nombre}`}
            className="size-full object-cover"
          />
        ) : (
          <span className="text-2xl font-bold uppercase text-muted-foreground">
            {nombre.trim().charAt(0) || "?"}
          </span>
        )}
        <span className="absolute inset-0 flex items-center justify-center bg-black/45 opacity-0 transition-opacity group-hover:opacity-100">
          <Camera className="size-5 text-white" aria-hidden />
        </span>
      </button>

      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-sm text-muted-foreground">
          JPG, PNG o WEBP · máx. 2 MB. Se ve en el panel de la logística
          cuando cargás envíos.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
          >
            {preview ? "Cambiar foto" : "Subir foto"}
          </Button>
          {preview ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={pending}
              onClick={onRemove}
              className="text-muted-foreground"
            >
              <Trash2 className="size-3.5" aria-hidden />
              Quitar
            </Button>
          ) : null}
        </div>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={onFileChange}
      />
    </div>
  );
}
