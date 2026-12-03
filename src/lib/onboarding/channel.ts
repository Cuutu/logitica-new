/**
 * Adaptador de canales de contacto para onboarding.
 * MVP: solo genera acciones pendientes en Superadmin.
 * Email/WhatsApp quedan preparados pero desactivados.
 */

export type OnboardingChannelPayload = {
  toName: string;
  toPhone?: string | null;
  toEmail?: string | null;
  message: string;
  logisticaId: string;
  regla: string;
};

export type OnboardingChannelResult =
  | { ok: true; channel: string; skipped?: boolean }
  | { ok: false; channel: string; error: string };

export interface OnboardingChannel {
  readonly id: string;
  readonly enabled: boolean;
  send(payload: OnboardingChannelPayload): Promise<OnboardingChannelResult>;
}

/** Canal no-op: no envía nada; el MVP vive en OnboardingAccion. */
export const pendingActionChannel: OnboardingChannel = {
  id: "pending_action",
  enabled: true,
  async send() {
    return { ok: true, channel: "pending_action", skipped: true };
  },
};

/** Placeholder email — desactivado hasta activar envío real. */
export const emailOnboardingChannel: OnboardingChannel = {
  id: "email",
  enabled: false,
  async send() {
    return { ok: true, channel: "email", skipped: true };
  },
};

/** Placeholder WhatsApp — desactivado hasta activar envío real. */
export const whatsappOnboardingChannel: OnboardingChannel = {
  id: "whatsapp",
  enabled: false,
  async send() {
    return { ok: true, channel: "whatsapp", skipped: true };
  },
};

export const onboardingChannels: OnboardingChannel[] = [
  pendingActionChannel,
  emailOnboardingChannel,
  whatsappOnboardingChannel,
];

export async function dispatchOnboardingChannels(
  payload: OnboardingChannelPayload,
): Promise<OnboardingChannelResult[]> {
  const results: OnboardingChannelResult[] = [];
  for (const channel of onboardingChannels) {
    if (!channel.enabled) {
      results.push({ ok: true, channel: channel.id, skipped: true });
      continue;
    }
    results.push(await channel.send(payload));
  }
  return results;
}
