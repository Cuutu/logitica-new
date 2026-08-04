export const APP_MODE_COOKIE = "tukit-app-mode";
export type AppMode = "GESTION" | "CHOFER";

export function parseAppMode(value: string | undefined | null): AppMode | null {
  if (value === "GESTION" || value === "CHOFER") return value;
  return null;
}
