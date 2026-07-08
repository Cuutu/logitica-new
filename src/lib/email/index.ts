export {
  isEmailConfigured,
  emailFrom,
  appUrl,
  brandName,
} from "@/lib/email/config";
export { sendEmail, generateTempPassword } from "@/lib/email/send";
export type { SendEmailResult } from "@/lib/email/send";

import { appUrl } from "@/lib/email/config";
import { sendEmail } from "@/lib/email/send";
import {
  portalInviteEmail,
  portalPasswordResetEmail,
} from "@/lib/email/templates";

export async function sendPortalInviteEmail(input: {
  to: string;
  nombre: string;
  clienteNombre: string;
  password: string;
}) {
  const content = portalInviteEmail({
    nombre: input.nombre,
    clienteNombre: input.clienteNombre,
    email: input.to,
    password: input.password,
    loginUrl: `${appUrl()}/login`,
  });

  return sendEmail({ to: input.to, ...content });
}

export async function sendPortalPasswordResetEmail(input: {
  to: string;
  nombre: string;
  password: string;
}) {
  const content = portalPasswordResetEmail({
    nombre: input.nombre,
    email: input.to,
    password: input.password,
    loginUrl: `${appUrl()}/login`,
  });

  return sendEmail({ to: input.to, ...content });
}
