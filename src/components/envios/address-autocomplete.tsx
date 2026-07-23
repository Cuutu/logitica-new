"use client";

import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
  defaultLat?: number;
  defaultLng?: number;
  required?: boolean;
  placeholder?: string;
  className?: string;
  onPlaceSelect?: (place: AddressPlace) => void;
};

type Suggestion = { placeId: string; label: string };

export function AddressAutocomplete({
  name = "direccion",
  id: idProp,
  label = "Dirección *",
  defaultValue = "",
  defaultLat,
  defaultLng,
  required,
  placeholder = "Buscá calle, número, barrio…",
  className,
  onPlaceSelect,
}: Props) {
  const autoId = useId();
  const inputId = idProp ?? `addr-${autoId}`;
  const [query, setQuery] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [lat, setLat] = useState<string>(
    defaultLat != null ? String(defaultLat) : "",
  );
  const [lng, setLng] = useState<string>(
    defaultLng != null ? String(defaultLng) : "",
  );
  const [menuBox, setMenuBox] = useState<{
    top: number;
    left: number;
    width: number;
  } | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const updateMenuBox = useCallback(() => {
    const el = inputRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    setMenuBox({
      top: r.bottom + 4,
      left: r.left,
      width: r.width,
    });
  }, []);

  const fetchSuggestions = useCallback(async (input: string) => {
    if (input.trim().length < 3) {
      setSuggestions([]);
      setOpen(false);
      return;
    }

    setLoading(true);
    try {
      const res = await fetch(
        `/api/places/autocomplete?input=${encodeURIComponent(input.trim())}`,
      );
      const data = (await res.json()) as {
        suggestions?: Suggestion[];
        configured?: boolean;
      };
      setConfigured(data.configured !== false);
      const next = data.suggestions ?? [];
      setSuggestions(next);
      setOpen(next.length > 0);
    } catch {
      setSuggestions([]);
      setOpen(false);
    } finally {
      setLoading(false);
    }
  }, []);

  useLayoutEffect(() => {
    if (!open) {
      setMenuBox(null);
      return;
    }
    updateMenuBox();
    window.addEventListener("resize", updateMenuBox);
    window.addEventListener("scroll", updateMenuBox, true);
    return () => {
      window.removeEventListener("resize", updateMenuBox);
      window.removeEventListener("scroll", updateMenuBox, true);
    };
  }, [open, suggestions, updateMenuBox]);

  useEffect(() => {
    function onDocClick(e: MouseEvent) {
      const t = e.target as Node;
      if (wrapRef.current?.contains(t)) return;
      if ((e.target as HTMLElement)?.closest?.("[data-address-menu]")) return;
      setOpen(false);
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

  async function pickSuggestion(placeId: string, labelText: string) {
    setQuery(labelText);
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
      setQuery(labelText);
    }
  }

  const showMenu = open && suggestions.length > 0 && menuBox;

  return (
    <div className={cn("space-y-2", className)} ref={wrapRef}>
      <Label
        htmlFor={inputId}
        className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground"
      >
        <MapPin className="size-3.5" />
        {label}
      </Label>
      <div className="relative">
        <Input
          ref={inputRef}
          id={inputId}
          name={name}
          value={query}
          onChange={(e) => onInputChange(e.target.value)}
          onFocus={() => {
            if (suggestions.length > 0) {
              updateMenuBox();
              setOpen(true);
            }
          }}
          required={required}
          placeholder={
            configured ? placeholder : "Calle, número, barrio, ciudad"
          }
          autoComplete="off"
          className="h-11 pr-9"
        />
        {loading && (
          <Loader2 className="absolute right-3 top-1/2 size-4 -translate-y-1/2 animate-spin text-muted-foreground" />
        )}
      </div>

      {showMenu
        ? createPortal(
            <ul
              data-address-menu
              className="fixed z-[1300] max-h-56 overflow-auto rounded-xl border bg-popover py-1 shadow-xl"
              style={{
                top: menuBox.top,
                left: menuBox.left,
                width: menuBox.width,
              }}
              role="listbox"
            >
              {suggestions.map((s) => (
                <li key={s.placeId} role="option">
                  <button
                    type="button"
                    className="w-full px-3 py-2.5 text-left text-sm hover:bg-muted active:bg-muted"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickSuggestion(s.placeId, s.label)}
                  >
                    {s.label}
                  </button>
                </li>
              ))}
            </ul>,
            document.body,
          )
        : null}

      {!configured && (
        <p className="text-xs text-amber-600 dark:text-amber-400">
          Falta <code className="font-mono">GOOGLE_MAPS_API_KEY</code> en .env
          (Places + Geocoding). Sin eso no hay sugerencias.
        </p>
      )}
      {configured && lat && lng ? (
        <p className="text-xs text-muted-foreground">
          Ubicación lista ({Number(lat).toFixed(5)}, {Number(lng).toFixed(5)})
        </p>
      ) : null}
      <input type="hidden" name="lat" value={lat} />
      <input type="hidden" name="lng" value={lng} />
    </div>
  );
}
