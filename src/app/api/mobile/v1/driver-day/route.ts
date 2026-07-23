import { requireMobileDriver } from "@/lib/mobile-driver/auth";
import { mobileErrorResponse, mobileJson } from "@/lib/mobile-driver/api";
import { getDriverDay } from "@/lib/mobile-driver/routes";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const auth = await requireMobileDriver(request);
    const date = new URL(request.url).searchParams.get("date") ?? undefined;
    return mobileJson(await getDriverDay(auth, date));
  } catch (error) {
    return mobileErrorResponse(error);
  }
}
