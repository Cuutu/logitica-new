"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";

type LatLng = { lat: number; lng: number };

/** tukit primary ≈ #05BA75 */
const BRAND = "#05BA75";

function ClickToPick({ onPick }: { onPick: (p: LatLng) => void }) {
  useMapEvents({
    click(e) {
      onPick({ lat: e.latlng.lat, lng: e.latlng.lng });
    },
  });
  return null;
}

function Recenter({ center, zoom }: { center: LatLng; zoom: number }) {
  const map = useMap();
  useEffect(() => {
    map.setView([center.lat, center.lng], zoom);
    // Solo al montar: después el usuario mueve el mapa libremente.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [map]);
  return null;
}

/** Mapa para marcar a mano el punto de entrega (click o arrastrar el pin). */
export function UbicacionPickerMap({
  center,
  value,
  onChange,
  height = "280px",
}: {
  /** Centro inicial si todavía no hay punto (depósito o CABA). */
  center: LatLng;
  value: LatLng | null;
  onChange: (p: LatLng) => void;
  height?: string;
}) {
  const icon = useMemo(
    () =>
      L.divIcon({
        className: "",
        html: `<div style="
          width:22px;height:22px;border-radius:50% 50% 50% 0;
          transform:rotate(-45deg);background:${BRAND};
          border:3px solid white;box-shadow:0 2px 6px rgba(0,0,0,.4);
        "></div>`,
        iconSize: [22, 22],
        iconAnchor: [11, 22],
      }),
    [],
  );

  const start = value ?? center;

  return (
    <MapContainer
      center={[start.lat, start.lng]}
      zoom={value ? 16 : 12}
      style={{ height, width: "100%", cursor: "crosshair" }}
      scrollWheelZoom
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Recenter center={start} zoom={value ? 16 : 12} />
      <ClickToPick onPick={onChange} />
      {value ? (
        <Marker
          position={[value.lat, value.lng]}
          icon={icon}
          draggable
          eventHandlers={{
            dragend(e) {
              const ll = (e.target as L.Marker).getLatLng();
              onChange({ lat: ll.lat, lng: ll.lng });
            },
          }}
        />
      ) : null}
    </MapContainer>
  );
}
