import { NextResponse } from "next/server";
import { MobileDriverError } from "@/lib/mobile-driver/errors";

const NO_STORE_HEADERS = {
  "Cache-Control": "no-store",
  Pragma: "no-cache",
};

export function mobileJson(
  body: unknown,
  init?: { status?: number; headers?: HeadersInit },
) {
  const headers = new Headers(init?.headers);
  for (const [name, value] of Object.entries(NO_STORE_HEADERS)) {
    if (!headers.has(name)) headers.set(name, value);
  }
  return NextResponse.json(body, {
    status: init?.status,
    headers,
  });
}

export function mobileErrorResponse(error: unknown) {
  if (error instanceof MobileDriverError) {
    return mobileJson(
      {
        error: {
          code: error.code,
          message: error.message,
          ...(error.details ? { details: error.details } : {}),
        },
      },
      { status: error.status },
    );
  }

  return mobileJson(
    { error: { code: "INTERNAL_ERROR", message: "Error interno" } },
    { status: 500 },
  );
}

export async function readJsonObject(request: Request) {
  let value: unknown;
  try {
    value = await request.json();
  } catch {
    throw new MobileDriverError("INVALID_INPUT");
  }

  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  return value as Record<string, unknown>;
}

export function readRequiredString(
  value: unknown,
  options?: { maxLength?: number },
) {
  if (typeof value !== "string") throw new MobileDriverError("INVALID_INPUT");
  const normalized = value.trim();
  if (!normalized || normalized.length > (options?.maxLength ?? 200)) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  return normalized;
}

export function readRequiredSecret(value: unknown, maxLength = 200) {
  if (typeof value !== "string" || value.length === 0 || value.length > maxLength) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  return value;
}

export function readExpectedVersion(value: unknown) {
  if (!Number.isInteger(value) || (value as number) < 0) {
    throw new MobileDriverError("INVALID_INPUT");
  }
  return value as number;
}

export function readOccurredAt(value: unknown) {
  if (value == null) return new Date();
  if (typeof value !== "string") throw new MobileDriverError("INVALID_INPUT");
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) throw new MobileDriverError("INVALID_INPUT");
  return parsed;
}
