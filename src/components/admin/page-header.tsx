import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";
import {
  brandingAccentClass,
  type LogisticaBranding,
} from "@/lib/logistica-branding";

export function PageHeader({
  title,
  description,
  children,
  className,
  actionsAlign = "default",
}: {
  title: string;
  description?: string;
  children?: React.ReactNode;
  className?: string;
  /** Misma fila que el título (útil mobile: botón bajo Salir) */
  actionsAlign?: "default" | "title";
}) {
  if (actionsAlign === "title") {
    return (
      <div className={cn("space-y-1.5", className)}>
        <div className="flex items-center justify-between gap-3">
          <h1 className="min-w-0 text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
            {title}
          </h1>
          {children ? (
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              {children}
            </div>
          ) : null}
        </div>
        {description ? (
          <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between",
        className,
      )}
    >
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold tracking-tight text-foreground sm:text-[1.75rem]">
          {title}
        </h1>
        {description ? (
          <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            {description}
          </p>
        ) : null}
      </div>
      {children ? (
        <div className="flex shrink-0 flex-wrap gap-2">{children}</div>
      ) : null}
    </div>
  );
}

export function BrandMark({
  compact,
  branding,
}: {
  compact?: boolean;
  branding?: LogisticaBranding | null;
}) {
  const title = branding?.nombre ?? "tukit";
  const subtitle = branding?.nombre ? "Panel de operación" : "tukit.app";
  const accent = brandingAccentClass(branding?.colorPrimary);
  const href = branding?.logoUrl ? "/admin/inicio" : "/";

  return (
    <Link
      href={href}
      className="flex items-center gap-3 transition-opacity hover:opacity-90"
      aria-label={`${title} — inicio`}
    >
      <div
        className={cn(
          "flex size-10 items-center justify-center overflow-hidden rounded-xl shadow-sm",
          branding?.logoUrl
            ? cn("bg-[var(--logistica-primary)] text-white", accent)
            : "bg-transparent p-0 shadow-none",
        )}
      >
        {branding?.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={branding.logoUrl}
            alt=""
            className="size-full object-cover"
          />
        ) : (
          <Image
            src="/brand/tukit-mark.png"
            alt=""
            width={40}
            height={40}
            className="size-10 rounded-full"
            priority
          />
        )}
      </div>
      {!compact ? (
        <div className="min-w-0">
          <p className="truncate text-[15px] font-semibold leading-none tracking-tight text-sidebar-foreground">
            {title}
            {!branding?.nombre ? (
              <span className="ml-0.5 text-[11px] font-medium text-sidebar-foreground/40">
                .app
              </span>
            ) : null}
          </p>
          <p className="mt-1 truncate text-[11px] text-sidebar-foreground/50">
            {subtitle}
          </p>
        </div>
      ) : null}
    </Link>
  );
}
