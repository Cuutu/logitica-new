"use client";

import dynamic from "next/dynamic";
import type { LatLng } from "@/lib/asignacion/polygon";
import type { TerritorioMapItem } from "@/components/asignacion/territorio-mapa-editor";

const Editor = dynamic(
  () =>
    import("./territorio-mapa-editor").then((m) => ({
      default: m.TerritorioMapaEditor,
    })),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-[min(55vh,480px)] items-center justify-center rounded-xl border bg-muted/40 text-sm text-muted-foreground">
        Cargando mapa…
      </div>
    ),
  },
);

export function TerritorioMapaEditorLazy(props: {
  territorios: TerritorioMapItem[];
  draft: LatLng[];
  drawing: boolean;
  draftClosed: boolean;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  onDraftAdd: (lat: number, lng: number) => void;
  onDraftMoveVertex: (index: number, lat: number, lng: number) => void;
  onCloseDraft: () => void;
  height?: string;
}) {
  return <Editor {...props} />;
}
