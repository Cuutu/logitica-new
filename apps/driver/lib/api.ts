import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

const TOKEN_KEY = 'tukit.driver.session';
const DRIVER_NAME_KEY = 'tukit.driver.name';
const INSTALLATION_KEY = 'tukit.driver.installation';

const developmentApi = Platform.select({
  android: 'http://10.0.2.2:3000',
  ios: 'http://127.0.0.1:3000',
  default: 'http://127.0.0.1:3000',
});

export const API_URL = process.env.EXPO_PUBLIC_API_URL ?? developmentApi;

export type StopState =
  | 'ASIGNADA'
  | 'EN_CAMINO'
  | 'ENTREGADA'
  | 'FALLIDA'
  | 'CANCELADA';

export interface DriverStop {
  id: string;
  envioId: string;
  order: number | null;
  state: StopState;
  recipient: string;
  address: string;
  phone: string | null;
  notes: string | null;
  windowFrom: string | null;
  windowTo: string | null;
  latitude: number | null;
  longitude: number | null;
  version: number;
  source: 'HISTORICAL' | 'LEGACY';
}

export interface DriverRoute {
  id: string;
  date: string;
  state: 'PLANIFICADA' | 'EN_CURSO' | 'FINALIZADA';
  version: number;
  startedAt: string | null;
  finishedAt: string | null;
  stops: DriverStop[];
  summary: { total: number; terminal: number; open: number };
}

export interface DriverDay {
  date: string;
  routes: DriverRoute[];
  summary: {
    totalRoutes: number;
    activeRoutes: number;
    totalStops: number;
    openStops: number;
  };
}

interface ApiErrorBody {
  error?: { code?: string; message?: string; details?: { count?: number } };
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: { count?: number },
  ) {
    super(message);
  }
}

async function installationId() {
  const existing = await SecureStore.getItemAsync(INSTALLATION_KEY);
  if (existing) return existing;
  const created = `android-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  await SecureStore.setItemAsync(INSTALLATION_KEY, created);
  return created;
}

async function request<T>(path: string, init?: RequestInit, token?: string) {
  const response = await fetch(`${API_URL}${path}`, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  const body = response.status === 204 ? null : await response.json();
  if (!response.ok) {
    const error = body as ApiErrorBody;
    throw new ApiError(
      response.status,
      error.error?.code ?? 'UNKNOWN_ERROR',
      error.error?.message ?? 'No se pudo completar la operación',
      error.error?.details,
    );
  }
  return body as T;
}

export async function restoreSession() {
  const [token, driverName] = await Promise.all([
    SecureStore.getItemAsync(TOKEN_KEY),
    SecureStore.getItemAsync(DRIVER_NAME_KEY),
  ]);
  return token ? { token, driverName } : null;
}

export async function login(email: string, password: string) {
  const result = await request<{ token: string; driver: { name: string } }>(
    '/api/mobile/v1/auth/session',
    {
      method: 'POST',
      body: JSON.stringify({
        email,
        password,
        installationId: await installationId(),
        platform: Platform.OS === 'ios' ? 'IOS' : 'ANDROID',
        appVersion: '0.1.0-local',
      }),
    },
  );
  await Promise.all([
    SecureStore.setItemAsync(TOKEN_KEY, result.token),
    SecureStore.setItemAsync(DRIVER_NAME_KEY, result.driver.name),
  ]);
  return result;
}

export async function validateSession(token: string) {
  return request('/api/mobile/v1/auth/session', undefined, token);
}

export async function logout(token: string) {
  try {
    await request('/api/mobile/v1/auth/session', { method: 'DELETE' }, token);
  } finally {
    await Promise.all([
      SecureStore.deleteItemAsync(TOKEN_KEY),
      SecureStore.deleteItemAsync(DRIVER_NAME_KEY),
    ]);
  }
}

export async function getDriverDay(token: string) {
  return request<DriverDay>('/api/mobile/v1/driver-day', undefined, token);
}

function mutationId(action: string, routeId: string) {
  return `${action}-${routeId}-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export async function startRoute(token: string, route: DriverRoute) {
  return request(
    `/api/mobile/v1/routes/${route.id}/start`,
    {
      method: 'POST',
      body: JSON.stringify({
        expectedVersion: route.version,
        clientMutationId: mutationId('start', route.id),
        occurredAt: new Date().toISOString(),
      }),
    },
    token,
  );
}

export async function finishRoute(token: string, route: DriverRoute) {
  return request(
    `/api/mobile/v1/routes/${route.id}/finish`,
    {
      method: 'POST',
      body: JSON.stringify({
        expectedVersion: route.version,
        clientMutationId: mutationId('finish', route.id),
        occurredAt: new Date().toISOString(),
      }),
    },
    token,
  );
}
