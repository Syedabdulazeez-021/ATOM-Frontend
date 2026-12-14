import { cn } from "@/lib/utils";

/**
 * Colours the logo uses, placed once in the layout. Pages that Next.js hides
 * can't supply them reliably.
 */
export function LogoGradient() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <defs>
        <linearGradient id="atom-silver" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.45" stopColor="#e2e2e2" />
          <stop offset="1" stopColor="#8c8c8c" />
        </linearGradient>
        <linearGradient id="atom-word" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#cfcfcf" />
          <stop offset="1" stopColor="#8d8d8d" />
        </linearGradient>
        <filter id="atom-glow" x="-50%" y="-50%" width="200%" height="200%">
          <feGaussianBlur stdDeviation="3" />
        </filter>
      </defs>
    </svg>
  );
}

/**
 * ATOM's logo: the "Eclipse" mark and the name. Other options are saved in
 * `design/logo-options`; to switch, change only this file and `app/icon.svg`.
 * Set `animated` to make the light around the edge breathe. Otherwise it
 * brightens on hover.
 */
export function Logo({ className, animated = false }: { className?: string; animated?: boolean }) {
  return (
    <span className={cn("group/logo inline-flex items-center gap-2.5", className)}>
      <LogoMark animated={animated} className="size-[1.7em]" />
      <span className="bg-linear-to-b from-white via-[#cfcfcf] via-55% to-[#8d8d8d] bg-clip-text font-wordmark tracking-[0.18em] text-transparent">
        ATOM
      </span>
    </span>
  );
}

/** A dark disc over a silver one, leaving a thin crescent of light. */
function LogoMark({ className, animated }: { className?: string; animated: boolean }) {
  return (
    <svg viewBox="0 0 64 64" className={cn("shrink-0 overflow-visible", className)} aria-hidden="true">
      <circle
        cx="32"
        cy="32"
        r="22"
        fill="url(#atom-silver)"
        filter="url(#atom-glow)"
        className={cn(
          "opacity-55 transition-opacity duration-700",
          animated ? "motion-safe:animate-pulse" : "group-hover/logo:opacity-90",
        )}
      />
      <circle cx="32" cy="32" r="22" fill="url(#atom-silver)" />
      <circle cx="29.4" cy="34.6" r="21.3" fill="#000" />
    </svg>
  );
}
