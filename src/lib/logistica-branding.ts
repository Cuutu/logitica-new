export type LogisticaBranding = {
  nombre: string;
  logoUrl?: string | null;
  colorPrimary?: string | null;
};

const HEX_COLOR = /^#[0-9A-Fa-f]{6}$/;

export function isValidBrandColor(value: string | null | undefined) {
  return !!value && HEX_COLOR.test(value);
}

export function brandingStyle(colorPrimary?: string | null) {
  if (!isValidBrandColor(colorPrimary)) return undefined;
  return {
    ["--logistica-primary" as string]: colorPrimary!,
  };
}

export function brandingAccentClass(colorPrimary?: string | null) {
  return isValidBrandColor(colorPrimary) ? "bg-[var(--logistica-primary)]" : "";
}
