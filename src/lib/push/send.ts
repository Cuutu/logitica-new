import webpush from "web-push";
import { prisma } from "@/lib/prisma";
import { isPushConfigured, vapidSubject } from "@/lib/push/config";
import { getAppBaseUrl } from "@/lib/etiquetas/app-url";

function configureVapid() {
  webpush.setVapidDetails(
    vapidSubject(),
    process.env.VAPID_PUBLIC_KEY!.trim(),
    process.env.VAPID_PRIVATE_KEY!.trim(),
  );
}

export async function sendPushToChofer(
  choferId: string,
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    requireInteraction?: boolean;
  },
) {
  if (!isPushConfigured()) return { sent: 0, skipped: true as const };

  configureVapid();

  const subs = await prisma.choferPushSubscription.findMany({
    where: { choferId },
  });

  if (subs.length === 0) return { sent: 0, skipped: true as const };

  const data = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url ?? `${getAppBaseUrl()}/chofer`,
    tag: payload.tag,
    requireInteraction: payload.requireInteraction,
  });

  let sent = 0;
  const stale: string[] = [];

  await Promise.all(
    subs.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          data,
        );
        sent++;
      } catch (err) {
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) stale.push(sub.id);
      }
    }),
  );

  if (stale.length > 0) {
    await prisma.choferPushSubscription.deleteMany({ where: { id: { in: stale } } });
  }

  return { sent, skipped: false as const };
}

export function sendPushToChoferAsync(
  choferId: string,
  payload: {
    title: string;
    body: string;
    url?: string;
    tag?: string;
    requireInteraction?: boolean;
  },
) {
  void sendPushToChofer(choferId, payload);
}
