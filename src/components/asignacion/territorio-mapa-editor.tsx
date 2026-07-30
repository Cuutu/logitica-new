"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  MapContainer,
  TileLayer,
  Polygon,
  Marker,
  Polyline,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { DEFAULT_MAP_CENTER } from "@/lib/map-utils";
import { bboxOverlap, type LatLng } from "@/lib/asignacion/polygon";

/** tukit primary ≈ #05BA75 */
const BRAND = "#05BA75";

export type TerritorioMapItem = {
  id: string;
  nombre: string;
  choferNombre: string;
  color: string;
  polygon: LatLng[];
  activo: boolean;
};

function vertexIcon(opts: {
  color: string;
  first?: boolean;
  canClose?: boolean;
}) {
  const size = opts.first ? (opts.canClose ? 18 : 14) : 12;
  const ring = opts.canClose
    ? `box-shadow:0 0 0 4px ${opts.color}55,0 1px 4px rgba(0,0,0,.35);`
    : `box-shadow:0 1px 4px rgba(0,0,0,.35);`;
  return L.divIcon({
    className: "",
    html: `<div style="
      width:${size}px;height:${size}px;border-radius:50%;
      background:white;border:3px solid ${opts.color};
      ${ring}
      cursor:pointer;
    "></div>`,
    iconSize: [size, size],
    iconAnchor: [size / 2, size / 2],
  });
}

function ClickToAdd({
  enabled,
  draft,
  draftClosed,
  onAdd,
  onClose,
}: {
  enabled: boolean;
  draft: LatLng[];
  draftClosed: boolean;
  onAdd: (lat: number, lng: number) => void;
  onClose: () => void;
}) {
  useMapEvents({
    click(e) {
      if (!enabled) return;
      // Cerca del primer punto (≥3, abierto) → cerrar
      if (!draftClosed && draft.length >= 3) {
        const [lat0, lng0] = draft[0]!;
        const d = e.latlng.distanceTo(L.latLng(lat0, lng0));
        if (d < 28) {
          onClose();
          return;
        }
      }
      onAdd(e.latlng.lat, e.latlng.lng);
    },
  });
  return null;
}

function FitToPolygons({ rings }: { rings: LatLng[][] }) {
  const map = useMap();
  const key = rings.map((r) => r.length).join(",");
  useEffect(() => {
    const all = rings.flat();
    if (all.length === 0) {
      map.setView([DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng], 12);
      return;
    }
    if (all.length === 1) {
      map.setView(all[0]!, 14);
      return;
    }
    map.fitBounds(L.latLngBounds(all), { padding: [40, 40] });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- key captura largo
  }, [key, map]);
  return null;
}

export function TerritorioMapaEditor({
  territorios,
  draft,
  drawing,
  draftClosed,
  selectedId,
  onSelect,
  onDraftAdd,
  onDraftMoveVertex,
  onCloseDraft,
  height = "min(55vh, 480px)",
}: {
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
  const overlapIds = useMemo(() => {
    const set = new Set<string>();
    for (let i = 0; i < territorios.length; i++) {
      for (let j = i + 1; j < territorios.length; j++) {
        const a = territorios[i]!;
        const b = territorios[j]!;
        if (!a.activo || !b.activo) continue;
        if (bboxOverlap(a.polygon, b.polygon)) {
          set.add(a.id);
          set.add(b.id);
        }
      }
    }
    return set;
  }, [territorios]);

  const fitRings = useMemo(
    () => territorios.map((t) => t.polygon),
    [territorios],
  );

  const canClose = drawing && !draftClosed && draft.length >= 3;
  const showPreviewFill = drawing && draft.length >= 3;
  const showPreviewLine = drawing && draft.length >= 2;

  const hint = !drawing
    ? null
      : draftClosed
      ? "Zona cerrada · tocá un borde para sumar un punto · Guardar"
      : draft.length === 0
        ? "Tocá el mapa para el primer punto"
        : draft.length < 3
          ? `Seguí marcando puntos (${draft.length}) · la forma se previsualiza`
          : "Tocá el primer punto para cerrar · o un borde para ajustar";

  return (
    <div className="space-y-2">
      {overlapIds.size > 0 ? (
        <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-800 dark:text-amber-200">
          Hay territorios que se pisan (OK). En overlap gana el chofer con menos
          carga hoy.
        </p>
      ) : null}

      <div
        className="relative isolate z-0 overflow-hidden rounded-xl border"
        style={{ height }}
      >
        <MapContainer
          center={[DEFAULT_MAP_CENTER.lat, DEFAULT_MAP_CENTER.lng]}
          zoom={12}
          style={{ height: "100%", width: "100%" }}
          scrollWheelZoom
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <FitToPolygons rings={fitRings} />
          <ClickToAdd
            enabled={drawing}
            draft={draft}
            draftClosed={draftClosed}
            onAdd={onDraftAdd}
            onClose={onCloseDraft}
          />

          {territorios.map((t) => {
            const selected = selectedId === t.id;
            const overlaps = overlapIds.has(t.id);
            return (
              <Polygon
                key={t.id}
                positions={t.polygon}
                pathOptions={{
                  color: t.color,
                  fillColor: t.color,
                  fillOpacity: selected ? 0.45 : overlaps ? 0.28 : 0.22,
                  weight: selected ? 3 : 2,
                  dashArray: overlaps && !selected ? "6 4" : undefined,
                  opacity: t.activo ? 1 : 0.35,
                }}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e);
                    if (drawing) return;
                    onSelect(selected ? null : t.id);
                  },
                }}
              />
            );
          })}

          {/* Preview Roomix: fill cerrado en vivo */}
          {showPreviewFill ? (
            <Polygon
              positions={draft}
              pathOptions={{
                color: BRAND,
                fillColor: BRAND,
                fillOpacity: draftClosed ? 0.35 : 0.18,
                weight: 2.5,
                dashArray: "8 6",
                opacity: 0.95,
              }}
            />
          ) : null}

          {/* Línea abierta mientras van 2 puntos */}
          {showPreviewLine && !showPreviewFill ? (
            <Polyline
              positions={draft}
              pathOptions={{
                color: BRAND,
                weight: 2.5,
                dashArray: "8 6",
                opacity: 0.9,
              }}
            />
          ) : null}

          {/* Guía fantasma: último → primero cuando ya se puede cerrar */}
          {canClose ? (
            <Polyline
              positions={[draft[draft.length - 1]!, draft[0]!]}
              pathOptions={{
                color: BRAND,
                weight: 2,
                dashArray: "2 8",
                opacity: 0.55,
              }}
            />
          ) : null}

          {draft.map((pt, i) => {
            const isFirst = i === 0;
            return (
              <Marker
                key={`d-${i}`}
                position={pt}
                draggable
                zIndexOffset={isFirst ? 600 : 400}
                icon={vertexIcon({
                  color: BRAND,
                  first: isFirst,
                  canClose: isFirst && canClose,
                })}
                eventHandlers={{
                  click: (e) => {
                    L.DomEvent.stopPropagation(e);
                    if (isFirst && canClose) onCloseDraft();
                  },
                  dragend: (e) => {
                    const m = e.target as L.Marker;
                    const { lat, lng } = m.getLatLng();
                    onDraftMoveVertex(i, lat, lng);
                  },
                }}
              />
            );
          })}
        </MapContainer>

        {hint ? (
          <div className="pointer-events-none absolute inset-x-0 top-0 z-[500] bg-background/85 px-3 py-2 text-center text-xs font-medium text-foreground backdrop-blur">
            {hint}
          </div>
        ) : null}
      </div>
    </div>
  );
}
