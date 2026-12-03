import { describe, expect, it } from "vitest";
import {
  mercadolibreWebhookDedupeKey,
  parseMercadolibreNotification,
} from "@/lib/mercadolibre/inbox";
import type { MercadolibreNotification } from "@/lib/mercadolibre/client";

describe("mercadolibre inbox", () => {
  const sample: MercadolibreNotification = {
    resource: "/shipments/12345",
    user_id: 999,
    topic: "shipments",
    application_id: 42,
    sent: "2026-08-28T10:00:00.000Z",
  };

  it("parsea notificación desde raw JSON", () => {
    const raw = JSON.stringify(sample);
    expect(parseMercadolibreNotification(raw)).toEqual(sample);
  });

  it("dedupe key estable por user/topic/resource/sent", () => {
    const key = mercadolibreWebhookDedupeKey(sample);
    expect(key).toBe("999|shipments|/shipments/12345|2026-08-28T10:00:00.000Z");
    expect(mercadolibreWebhookDedupeKey({ ...sample, sent: undefined })).toBe(
      "999|shipments|/shipments/12345|",
    );
  });

  it("dedupe key null si faltan campos obligatorios", () => {
    expect(
      mercadolibreWebhookDedupeKey({
        ...sample,
        resource: "",
      }),
    ).toBeNull();
  });

  it("raw inválido → null", () => {
    expect(parseMercadolibreNotification("not-json")).toBeNull();
  });
});
