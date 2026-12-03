import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

type TukitLogoProps = {
  className?: string;
  markClassName?: string;
  /** Show wordmark next to mark */
  wordmark?: boolean;
  compact?: boolean;
  /** mark | horizontal (mark+word) | wordmark-only */
  variant?: "mark" | "horizontal" | "wordmark";
  /** Default `/` — home */
  href?: string;
  /** Accessible name — must match destination */
  ariaLabel?: string;
};

export function TukitLogo({
  className,
  markClassName,
  wordmark = true,
  compact = false,
  variant,
  href = "/",
  ariaLabel,
}: TukitLogoProps) {
  const mode =
    variant ?? (wordmark === false ? "mark" : "horizontal");
  const markSize = compact ? 36 : 44;
  const label =
    ariaLabel ?? (href === "/" ? "tukit.app — inicio" : "tukit.app");

  return (
    <Link
      href={href}
      className={cn(
        "inline-flex items-center gap-2.5 text-white transition-opacity hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#05ba75]/70 focus-visible:ring-offset-2 focus-visible:ring-offset-[#0b1220]",
        className,
      )}
      aria-label={label}
    >
      {mode !== "wordmark" ? (
        <Image
          src="/brand/tukit-mark.png"
          alt=""
          width={markSize}
          height={markSize}
          className={cn("shrink-0", markClassName)}
          priority
        />
      ) : null}
      {mode !== "mark" ? (
        <span
          className={cn(
            "relative inline-flex items-baseline font-bold tracking-tight",
            compact ? "text-[1.35rem] leading-none" : "text-[1.65rem] leading-none",
          )}
        >
          tukit
          <span
            className={cn(
              "ml-0.5 font-medium text-white/40",
              compact ? "text-[0.65rem]" : "text-[0.75rem]",
            )}
          >
            .app
          </span>
        </span>
      ) : null}
    </Link>
  );
}
