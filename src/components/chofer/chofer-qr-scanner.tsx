"use client";

import { useCallback, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { QrCode } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";

type BarcodeDetectorLike = {
  detect: (source: ImageBitmapSource) => Promise<{ rawValue: string }[]>;
};

export function ChoferQrScanner() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [open, setOpen] = useState(false);
  const [manual, setManual] = useState("");
  const [scanning, setScanning] = useState(false);
  const loopRef = useRef<number | null>(null);

  const stopCamera = useCallback(() => {
    if (loopRef.current != null) {
      cancelAnimationFrame(loopRef.current);
      loopRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setScanning(false);
  }, []);

  function goToCodigo(raw: string) {
    const codigo = raw.trim().split("/").pop()?.split("?")[0] ?? "";
    if (!codigo) {
      toast.error("Código inválido");
      return;
    }
    stopCamera();
    setOpen(false);
    router.push(`/chofer/escaneo/${encodeURIComponent(codigo)}`);
  }

  async function startCamera() {
    const Detector = (
      window as Window & { BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike }
    ).BarcodeDetector;

    if (!Detector) {
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" },
        audio: false,
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) return;
      video.srcObject = stream;
      await video.play();

      const detector = new Detector({ formats: ["qr_code"] });
      setScanning(true);

      const tick = async () => {
        if (!videoRef.current || !streamRef.current) return;
        try {
          const codes = await detector.detect(videoRef.current);
          const hit = codes[0]?.rawValue;
          if (hit) {
            goToCodigo(hit);
            return;
          }
        } catch {
          /* frame skip */
        }
        loopRef.current = requestAnimationFrame(() => void tick());
      };
      loopRef.current = requestAnimationFrame(() => void tick());
    } catch {
      toast.message("No se pudo abrir cámara — ingresá el código manual");
    }
  }

  function handleOpen() {
    setOpen(true);
    setManual("");
    setTimeout(() => void startCamera(), 200);
  }

  function handleClose() {
    stopCamera();
    setOpen(false);
  }

  const hasDetector =
    typeof window !== "undefined" &&
    "BarcodeDetector" in window;

  return (
    <>
      <Button
        type="button"
        variant="outline"
        className="min-h-12 w-full text-sm font-semibold"
        onClick={handleOpen}
      >
        <QrCode className="mr-2 size-4" />
        Escanear QR / código
      </Button>

      <Dialog open={open} onOpenChange={(v) => (v ? handleOpen() : handleClose())}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Escanear envío</DialogTitle>
          </DialogHeader>

          {hasDetector ? (
            <div className="relative aspect-square overflow-hidden rounded-lg bg-black">
              <video
                ref={videoRef}
                className="size-full object-cover"
                playsInline
                muted
              />
              {scanning && (
                <p className="absolute inset-x-0 bottom-2 text-center text-xs text-white/90">
                  Apuntá al QR de la etiqueta
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Tu navegador no escanea QR automático. Ingresá el código de la etiqueta.
            </p>
          )}

          <form
            className="flex gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (manual.trim()) goToCodigo(manual.trim());
            }}
          >
            <Input
              value={manual}
              onChange={(e) => setManual(e.target.value)}
              placeholder="Código del envío"
              className="min-h-11"
              autoComplete="off"
            />
            <Button type="submit" className="min-h-11 shrink-0">
              Ir
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
