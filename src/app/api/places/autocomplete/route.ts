import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import {
  fetchPlaceSuggestions,
  isPlacesConfigured,
} from "@/lib/places-google";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!isPlacesConfigured()) {
    return NextResponse.json({ suggestions: [], configured: false });
  }

  const { searchParams } = new URL(request.url);
  const input = searchParams.get("input") ?? "";

  try {
    const suggestions = await fetchPlaceSuggestions(input);
    return NextResponse.json({ suggestions, configured: true });
  } catch {
    return NextResponse.json(
      { error: "Places API no disponible" },
      { status: 503 },
    );
  }
}
