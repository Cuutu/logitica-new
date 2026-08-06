import { describe, expect, it, beforeEach, afterEach } from "vitest";
import { authorizeCronBearer } from "@/lib/cron-auth";

describe("authorizeCronBearer", () => {
  const prev = process.env.CRON_SECRET;

  afterEach(() => {
    if (prev === undefined) delete process.env.CRON_SECRET;
    else process.env.CRON_SECRET = prev;
  });

  beforeEach(() => {
    process.env.CRON_SECRET = "cron-test-secret-value";
  });

  it("header correcto → ok", () => {
    const r = authorizeCronBearer(
      new Request("http://localhost/api/cron/tiendanube", {
        headers: { authorization: "Bearer cron-test-secret-value" },
      }),
    );
    expect(r).toEqual({ ok: true });
  });

  it("header ausente → 401", () => {
    const r = authorizeCronBearer(
      new Request("http://localhost/api/cron/tiendanube"),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(401);
  });

  it("header incorrecto → 401", () => {
    const r = authorizeCronBearer(
      new Request("http://localhost/api/cron/tiendanube", {
        headers: { authorization: "Bearer wrong" },
      }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(401);
  });

  it("esquema no Bearer → 401", () => {
    const r = authorizeCronBearer(
      new Request("http://localhost/api/cron/tiendanube", {
        headers: { authorization: "Basic cron-test-secret-value" },
      }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(401);
  });

  it("query string correcta sin header → 401", () => {
    const r = authorizeCronBearer(
      new Request(
        "http://localhost/api/cron/tiendanube?secret=cron-test-secret-value",
      ),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(401);
  });

  it("CRON_SECRET ausente → 500 sin filtrar secreto", () => {
    delete process.env.CRON_SECRET;
    const r = authorizeCronBearer(
      new Request("http://localhost/api/cron/tiendanube", {
        headers: { authorization: "Bearer anything" },
      }),
    );
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.status).toBe(500);
    expect(r.body.error).toBe("cron_misconfigured");
    expect(JSON.stringify(r.body)).not.toMatch(/cron-test|Bearer|secret=/i);
  });
});
