export function isEmailConfigured() {
  return Boolean(
    process.env.EMAIL_ENABLED !== "false" &&
      process.env.BREVO_API_KEY?.trim() &&
      process.env.EMAIL_FROM?.trim(),
  );
}

export function emailFrom() {
  const email = process.env.EMAIL_FROM?.trim() ?? "";
  const name = process.env.EMAIL_FROM_NAME?.trim() || "tukit.app";
  return { email, name, formatted: `${name} <${email}>` };
}

export function appUrl() {
  return process.env.AUTH_URL?.replace(/\/$/, "") ?? "http://localhost:3000";
}

export function brandName() {
  return process.env.EMAIL_BRAND_NAME?.trim() || "tukit.app";
}
