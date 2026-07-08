export type InformesPeriod = 7 | 30 | 90;

export type DailyPoint = {
  date: string;
  label: string;
  entregados: number;
  fallidos: number;
  creados: number;
};

export type RankingRow = {
  id: string;
  nombre: string;
  entregados: number;
  fallidos: number;
  total: number;
  tasa: number;
};

export type MotivoRow = {
  motivo: string;
  count: number;
};

export type InformesData = {
  period: InformesPeriod;
  from: string;
  to: string;
  kpis: {
    creados: number;
    entregados: number;
    fallidos: number;
    tasaExito: number;
    rutas: number;
    rutasFinalizadas: number;
  };
  daily: DailyPoint[];
  porEstado: { estado: string; count: number }[];
  choferes: RankingRow[];
  clientes: RankingRow[];
  motivosFallido: MotivoRow[];
};
