"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useState, useTransition } from "react";
import { Search, Loader2 } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export function InicioSearchBar({
  defaultQ = "",
  className,
  basePath = "/admin/inicio",
  placeholder = "Teléfono, tienda, chofer…",
}: {
  defaultQ?: string;
  className?: string;
  basePath?: string;
  placeholder?: string;
}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [q, setQ] = useState(defaultQ);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    setQ(searchParams.get("q") ?? "");
  }, [searchParams]);

  function submit(value: string) {
    const term = value.trim();
    startTransition(() => {
      if (term) router.push(`${basePath}?q=${encodeURIComponent(term)}`);
      else router.push(basePath);
    });
  }

  return (
    <form
      className={cn("relative", className)}
      onSubmit={(e) => {
        e.preventDefault();
        submit(q);
      }}
    >
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground sm:left-4 sm:size-5" />
      <Input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className="h-12 rounded-2xl border-border/80 bg-card pl-11 pr-11 text-base shadow-sm sm:h-14 sm:pl-12 sm:pr-12"
        autoComplete="off"
        name="q"
        enterKeyHint="search"
        inputMode="search"
      />
      {pending ? (
        <Loader2 className="absolute right-4 top-1/2 size-5 -translate-y-1/2 animate-spin text-muted-foreground" />
      ) : null}
    </form>
  );
}
