import { describe, expect, it } from "vitest";
import {
  emailOnboardingChannel,
  pendingActionChannel,
  whatsappOnboardingChannel,
  dispatchOnboardingChannels,
} from "@/lib/onboarding/channel";

describe("onboarding channel adapter", () => {
  it("MVP: pending_action enabled; email/whatsapp disabled", () => {
    expect(pendingActionChannel.enabled).toBe(true);
    expect(emailOnboardingChannel.enabled).toBe(false);
    expect(whatsappOnboardingChannel.enabled).toBe(false);
  });

  it("dispatch no envía canales externos", async () => {
    const results = await dispatchOnboardingChannels({
      toName: "Franco",
      toEmail: "a@b.com",
      message: "hola",
      logisticaId: "L1",
      regla: "SIN_LOGIN",
    });
    expect(results.every((r) => r.ok)).toBe(true);
    const email = results.find((r) => r.channel === "email");
    const wa = results.find((r) => r.channel === "whatsapp");
    expect(email && email.ok && email.skipped).toBe(true);
    expect(wa && wa.ok && wa.skipped).toBe(true);
  });
});
