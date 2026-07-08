"use client";

import { useCallback, useEffect, useId, useRef, useState } from "react";
import { MapPin, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

export type AddressPlace = {
  address: string;
  lat: number;
  lng: number;
};

type Props = {
  name?: string;
  id?: string;
  label?: string;
  defaultValue?: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  onPlaceSelect?: (place: AddressPlace) => void;
};

export function AddressAutocomplete({
  name = "direccion",
  id: idProp,
  label = "Dirección *",
  defaultValue = "",
  required,
  placeholder = "Buscá calle, número, barrio...",
  className,
  onPlaceSelect,
}: Props) {
  const autoId = useId();
  const inputId = idProp ?? `addr-${autoId}`;
  const [query, setQuery] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<
    { placeId: string; label: string }[]
  >([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [lat, setLat] = useState<string>("");
  const [lng, setLng] = useState<string>("");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  const fetchSuggestions = useCallback(async (input: string) => {
    if (input.trim().length < 3) {
      setSuggestions([]);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/places/autocomplete?input=${encodeURIComponent(input.trim())}`,
      );
      const data = (await res.json()) as {
        suggestions?: { placeId: string; label: string }[];
        configured?: boolean;
      };
      setConfigured(data.configured !== false);
      setSuggestions(data.suggestions ?? []);
      setOpen((data.suggestions?.length ?? 0) > 0);
    } catch {
      setSuggestions([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDocClick);
    return () => document.removeEventListener("mousedown", onDocClick);
  }, []);

  function onInputChange(value: string) {
    setQuery(value);
    setLat("");
    setLng("");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchSuggestions(value), 280);
  }

  async function pickSuggestion(placeId: string, label: string) {
    setQuery(label);
    setOpen(false);
    setSuggestions([]);

    try {
      const res = await fetch(
        `/api/places/details?placeId=${encodeURIComponent(placeId)}`,
      );
      if (!res.ok) return;
      const place = (await res.json()) as AddressPlace;
      setQuery(place.address);
      setLat(String(place.lat));
      setLng(String(place.lng));
      onPlaceSelect?.(place);
    } catch {
      setQuery(label);
    }
  }

  return (
    <div className={cn("space-y-2", className)} ref={wrapRef}>
      <Label htmlFor={inputId} className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
        <MapPin className="size-3.5" />
        {label}
      </Label>
      <div className="relative">
        <Input
          id={inputId}
          name={name}
          value={query}
          onChange={(e) => onInputChange(e.target.value)}
          onFocus={() => suggestions.length > 0 && setOpen(true)}
          required={required}
          placeholder={configured ? placeholder : "Calle, número, barrio, ciudad"}
          autoComplete="off"
          className="h-11 pr-9"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
        {open && suggestions.length > 0 && (
          <ul
            className="absolute z-[1200] mt-1 max-h-56 w-full overflow-auto rounded-md border bg-popover py-1 shadow-lg"
            role="listbox"
          >
            {suggestions.map((s) => (
              <li key={s.placeId} role="option">
                <button
                  type="button"
                  className="w-full px-3 py-2.5 text-left text-sm hover:bg-muted"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pickSuggestion(s.placeId, s.label)}
                >
                  {s.label}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
      {!configured && (
        <p className="text-xs text-muted-foreground">
          Autocompletado desactivado — escribí la dirección completa.
        </p>
      )}
      <input type="hidden" name="lat" value={lat} />
      <input type="hidden" name="lng" value={lng} />
    </div>
  );
}
