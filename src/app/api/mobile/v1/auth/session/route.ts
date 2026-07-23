import type { DriverDevicePlatform } from "@/generated/prisma/client";
import {
  createMobileDriverSession,
  requireMobileDriver,
  revokeMobileDriverSession,
} from "@/lib/mobile-driver/auth";
import {
  mobileErrorResponse,
  mobileJson,
  readJsonObject,
  readRequiredSecret,
  readRequiredString,
} from "@/lib/mobile-driver/api";
import { MobileDriverError } from "@/lib/mobile-driver/errors";

export const dynamic = "force-dynamic";

function readPlatform(value: unknown): DriverDevicePlatform {
  if (value === "IOS" || value === "ANDROID" || value === "UNKNOWN") {
    return value;
  }
  throw new MobileDriverError("INVALID_INPUT");
}

export async function POST(request: Request) {
  try {
    const body = await readJsonObject(request);
    const result = await createMobileDriverSession({
      email: readRequiredString(body.email, { maxLength: 320 }),
      password: readRequiredSecret(body.password),
      installationId: readRequiredString(body.installationId, { maxLength: 200 }),
      platform: readPlatform(body.platform),
      appVersion:
        typeof body.appVersion === "string"
          ? readRequiredString(body.appVersion, { maxLength: 60 })
          : undefined,
    });
    return mobileJson(result, { status: 201 });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}

export async function GET(request: Request) {
  try {
    const auth = await requireMobileDriver(request);
    return mobileJson({
      session: {
        userId: auth.userId,
        driverId: auth.choferId,
        logisticaId: auth.logisticaId,
        deviceId: auth.deviceId,
      },
    });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    await requireMobileDriver(request);
    await revokeMobileDriverSession(request);
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "no-store" },
    });
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
