"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Mail, MessageCircle } from "lucide-react";
import { testEmail, testWhatsApp } from "@/app/admin/actions";
import { AdminWriteOnly } from "@/components/admin/admin-panel-context";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Props = {
  whatsAppConfigured: boolean;
  emailConfigured: boolean;
  defaultPhone: string;
  defaultEmail: string;
  template: string;
};

export function TestNotificationsPanel({
  whatsAppConfigured,
  emailConfigured,
  defaultPhone,
  defaultEmail,
  template,
}: Props) {
  const [phone, setPhone] = useState(defaultPhone);
  const [email, setEmail] = useState(defaultEmail);
  const [pendingWa, startWa] = useTransition();
  const [pendingEmail, startEmail] = useTransition();

  function handleWhatsApp() {
    startWa(async () => {
      try {
        const result = await testWhatsApp(phone);
        if ("error" in result && result.error) {
          toast.error(result.error, { duration: 12000 });
          return;
        }
        if ("warning" in result && result.warning) {
          toast.warning(result.warning, { duration: 12000 });
        }
        toast.success(
          result.messageId
            ? `WhatsApp enviado a +${result.to} (${result.messageId.slice(0, 12)}…)`
            : `WhatsApp enviado a +${result.to}`,
        );
      } catch {
        toast.error("No autorizado o error de sesión.");
      }
    });
  }

  function handleEmail() {
    startEmail(async () => {
      try {
        const result = await testEmail(email);
        if ("error" in result && result.error) {
          toast.error(result.error, { duration: 12000 });
          return;
        }
        toast.success(`Email de prueba enviado a ${result.to}`);
      } catch {
        toast.error("No autorizado o error de sesión.");
      }
    });
  }

  return (
    <section className="surface-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold">Notificaciones</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            Email (Brevo) + WhatsApp sandbox
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={emailConfigured ? "default" : "secondary"}>
            Email {emailConfigured ? "OK" : "—"}
          </Badge>
          <Badge variant={whatsAppConfigured ? "default" : "secondary"}>
            WPP {whatsAppConfigured ? "OK" : "—"}
          </Badge>
        </div>
      </div>

      <AdminWriteOnly>
        <div className="mt-5 space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="test-email" className="text-xs font-medium text-muted-foreground">
                Email destino
              </label>
              <Input
                id="test-email"
                type="email"
                autoComplete="email"
                placeholder="tu@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={pendingEmail || !emailConfigured}
                className="mt-1"
              />
            </div>
            <Button
              type="button"
              disabled={pendingEmail || !emailConfigured || !email.trim()}
              className="min-h-9 shrink-0"
              onClick={handleEmail}
            >
              <Mail className="size-4" />
              {pendingEmail ? "Enviando…" : "Test email"}
            </Button>
          </div>

          <div className="flex flex-col gap-3 border-t pt-4 sm:flex-row sm:items-end">
            <div className="min-w-0 flex-1">
              <label htmlFor="whatsapp-test-phone" className="text-xs font-medium text-muted-foreground">
                Teléfono Meta tester — <code className="rounded bg-muted px-1">{template}</code>
              </label>
              <Input
                id="whatsapp-test-phone"
                type="tel"
                inputMode="tel"
                placeholder="+54911…"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                disabled={pendingWa || !whatsAppConfigured}
                className="mt-1"
              />
            </div>
            <Button
              type="button"
              disabled={pendingWa || !whatsAppConfigured || !phone.trim()}
              variant="secondary"
              className="min-h-9 shrink-0"
              onClick={handleWhatsApp}
            >
              <MessageCircle className="size-4" />
              {pendingWa ? "Enviando…" : "Test WhatsApp"}
            </Button>
          </div>
        </div>

        <p className="mt-3 text-xs text-muted-foreground">
          Brevo: verificá remitente en brevo.com → Senders. WPP: cuenta locked = apelar en Meta.
        </p>
      </AdminWriteOnly>
    </section>
  );
}
