/** Normaliza URL Neon/pg para silenciar warning SSL de pg v8 */
export function normalizeDatabaseUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const ssl = parsed.searchParams.get("sslmode");
    if (ssl && !parsed.searchParams.has("uselibpqcompat")) {
      parsed.searchParams.set("uselibpqcompat", "true");
    }
    return parsed.toString();
  } catch {
    return url;
  }
}
