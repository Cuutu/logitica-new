export function getAppBaseUrl() {
  if (process.env.AUTH_URL) {
    return process.env.AUTH_URL.replace(/\/$/, "");
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export function buildTrackingUrl(codigo: string) {
  return `${getAppBaseUrl()}/seguimiento/${codigo}`;
}

export function buildChoferEscaneoUrl(codigo: string) {
  return `${getAppBaseUrl()}/chofer/escaneo/${codigo}`;
}
