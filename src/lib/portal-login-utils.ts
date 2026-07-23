const PORTAL_EMAIL_SUFFIX = "@portal.tukit.app";

export function portalUserEmail(clienteId: string) {
  return `${clienteId}${PORTAL_EMAIL_SUFFIX}`;
}

export function isPortalSyntheticEmail(email: string) {
  return email.endsWith(PORTAL_EMAIL_SUFFIX);
}

export function portalLoginLabel(user: { email: string; nombre: string }) {
  return isPortalSyntheticEmail(user.email) ? user.nombre : user.email;
}
