import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { fetchPlaceDetails, isPlacesConfigured } from "@/lib/places-google";

export async function GET(request: Request) {
  const session = await auth();
  if (!session?.user) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  if (!isPlacesConfigured()) {
    return NextResponse.json({ error: "Places no configurado" }, { status: 503 });
  }

  const placeId = new URL(request.url).searchParams.get("placeId");
  if (!placeId) {
    return NextResponse.json({ error: "placeId requerido" }, { status: 400 });
  }

  const place = await fetchPlaceDetails(placeId);
  if (!place) {
    return NextResponse.json({ error: "Lugar no encontrado" }, { status: 404 });
  }

  return NextResponse.json(place);
}
