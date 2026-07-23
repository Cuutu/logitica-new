import { MAP_ROUTE_COLORS } from "@/lib/map-utils";
import type { DemoDriver, DemoOrder } from "./types";

export const DEMO_DEPOT = {
  lat: -34.5995,
  lng: -58.437,
  label: "Depósito",
};

export const DEMO_DRIVERS: DemoDriver[] = [
  { id: "d1", name: "Juan", capacity: 14, color: MAP_ROUTE_COLORS[0]! },
  { id: "d2", name: "Ana", capacity: 11, color: MAP_ROUTE_COLORS[1]! },
  { id: "d3", name: "Leo", capacity: 10, color: MAP_ROUTE_COLORS[2]! },
  { id: "d4", name: "Carlos Ruiz", capacity: 9, color: MAP_ROUTE_COLORS[3]! },
];

/**
 * 12 pedidos — estados diversificados (no todos 1/2):
 * Juan 2/3 · Ana 1/4 · Leo 3/3 · Carlos 0/2
 */
export const INITIAL_ORDERS: DemoOrder[] = [
  // Juan — 2/3
  {
    id: "4821",
    address: "Av. Santa Fe 3200",
    barrio: "Palermo",
    status: "entregado",
    driverId: "d1",
    lat: -34.5868,
    lng: -58.4102,
    orden: 1,
  },
  {
    id: "4820",
    address: "Thames 1800",
    barrio: "Palermo",
    status: "entregado",
    driverId: "d1",
    lat: -34.5879,
    lng: -58.4305,
    orden: 2,
  },
  {
    id: "4819",
    address: "Cabildo 2400",
    barrio: "Belgrano",
    status: "en_camino",
    driverId: "d1",
    lat: -34.5622,
    lng: -58.4565,
    orden: 3,
  },
  // Ana — 1/4
  {
    id: "4818",
    address: "Rivadavia 4800",
    barrio: "Caballito",
    status: "entregado",
    driverId: "d2",
    lat: -34.6195,
    lng: -58.4412,
    orden: 1,
  },
  {
    id: "4817",
    address: "Medrano 800",
    barrio: "Almagro",
    status: "en_camino",
    driverId: "d2",
    lat: -34.6065,
    lng: -58.4205,
    orden: 2,
  },
  {
    id: "4816",
    address: "Corrientes 5100",
    barrio: "Villa Crespo",
    status: "asignado",
    driverId: "d2",
    lat: -34.5988,
    lng: -58.4395,
    orden: 3,
  },
  {
    id: "4815",
    address: "Scalabrini Ortiz 1500",
    barrio: "Palermo",
    status: "pendiente",
    driverId: "d2",
    lat: -34.5912,
    lng: -58.4238,
    orden: 4,
  },
  // Leo — 3/3 (ruta cerrada)
  {
    id: "4814",
    address: "San Juan 3600",
    barrio: "Boedo",
    status: "entregado",
    driverId: "d3",
    lat: -34.6288,
    lng: -58.4162,
    orden: 1,
  },
  {
    id: "4813",
    address: "Independencia 3200",
    barrio: "Boedo",
    status: "entregado",
    driverId: "d3",
    lat: -34.6225,
    lng: -58.4128,
    orden: 2,
  },
  {
    id: "4812",
    address: "La Rioja 900",
    barrio: "Balvanera",
    status: "entregado",
    driverId: "d3",
    lat: -34.6128,
    lng: -58.4055,
    orden: 3,
  },
  // Carlos — 0/2
  {
    id: "4811",
    address: "Av. Rivadavia 6800",
    barrio: "Flores",
    status: "asignado",
    driverId: "d4",
    lat: -34.6282,
    lng: -58.4635,
    orden: 1,
  },
  {
    id: "4810",
    address: "Nazca 2100",
    barrio: "Flores",
    status: "pendiente",
    driverId: "d4",
    lat: -34.6315,
    lng: -58.4712,
    orden: 2,
  },
];

export const DEMO_CLIENTES = [
  { id: "c1", name: "Tienda Norte", enviosHoy: 12, deuda: "$48.200" },
  { id: "c2", name: "Moda Sur", enviosHoy: 8, deuda: "$21.500" },
  { id: "c3", name: "Electro BA", enviosHoy: 5, deuda: "$0" },
  { id: "c4", name: "Pet Shop Palermo", enviosHoy: 3, deuda: "$9.800" },
];

export const DEMO_INFORMES = {
  creados: 48,
  entregados: 39,
  fallidos: 2,
  tasa: "81%",
  topZonas: [
    { name: "Palermo", n: 11 },
    { name: "Belgrano", n: 9 },
    { name: "Caballito", n: 7 },
  ],
  topChoferes: [
    { name: "Juan", n: 14 },
    { name: "Ana", n: 12 },
    { name: "Leo", n: 10 },
  ],
};
