import { requireMobileDriver } from "@/lib/mobile-driver/auth";
import {
  mobileErrorResponse,
  mobileJson,
  readExpectedVersion,
  readJsonObject,
  readOccurredAt,
  readRequiredString,
} from "@/lib/mobile-driver/api";
import { finishDriverRoute } from "@/lib/mobile-driver/routes";

export const dynamic = "force-dynamic";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  try {
    const auth = await requireMobileDriver(request);
    const body = await readJsonObject(request);
    const { id } = await params;
    const result = await finishDriverRoute(auth, {
      routeId: id,
      expectedVersion: readExpectedVersion(body.expectedVersion),
      clientMutationId: readRequiredString(body.clientMutationId, {
        maxLength: 128,
      }),
      occurredAt: readOccurredAt(body.occurredAt),
    });
    return mobileJson(result);
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
