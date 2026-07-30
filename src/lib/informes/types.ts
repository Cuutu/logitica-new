export type InformesPeriodKey = 7 | 30 | 90 | "custom";

export type DailyPoint = {
  date: string;
  label: string;
  entregados: number;
  fallidos: number;
  creados: number;
  /** Estados no terminales (PENDIENTE, ASIGNADO, EN_CAMINO, REPROGRAMADO). */
  pendientes: number;
};

export type ChartPoint = {
  key: string;
  label: string;
  entregados: number;
  fallidos: number;
  pendientes: number;
  total: number;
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

export type KpiDelta = {
  /** Diferencia absoluta vs período anterior. */
  abs: number;
  /** Variación porcentual; null si el anterior era 0. */
  pct: number | null;
  /** previous value for display helpers */
  previous: number;
  /**
   * false cuando el período anterior no tiene base comparable
   * (p.ej. cero envíos / cero intentos).
   */
  comparable: boolean;
};

export type InformesKpis = {
  creados: number;
  entregados: number;
  fallidos: number;
  tasaExito: number;
  intentos: number;
  rutas: number;
  rutasFinalizadas: number;
};

export type InformesData = {
  period: InformesPeriodKey;
  from: string;
  to: string;
  /** Días inclusivos del rango. */
  dayCount: number;
  rangeLabel: string;
  kpis: InformesKpis;
  previousKpis: InformesKpis;
  deltas: {
    creados: KpiDelta;
    entregados: KpiDelta;
    fallidos: KpiDelta;
    tasaExito: KpiDelta;
  };
  daily: DailyPoint[];
  chart: ChartPoint[];
  chartGranularity: "day" | "week" | "month";
  chartSummary: {
    total: number;
    promedioDiario: number;
    peakLabel: string;
    peakTotal: number;
  };
  porEstado: { estado: string; count: number }[];
  choferes: RankingRow[];
  clientes: RankingRow[];
  motivosFallido: MotivoRow[];
};

/** @deprecated Prefer InformesPeriodKey — kept for callers that only use 7/30/90. */
export type InformesPeriod = 7 | 30 | 90;
