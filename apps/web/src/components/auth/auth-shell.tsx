import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BlackHole } from "@/components/atom/black-hole";
import { Logo } from "@/components/atom/logo";
import { SpaceScene } from "@/components/atom/space-scene";

/**
 * The frame every account page shares: deep space, the black hole and a glass
 * card in front. Pages slide in, each part a moment after the one before.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  showBlackHole = true,
}: {
  title: string;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  showBlackHole?: boolean;
}) {
  return (
    <main className="relative flex flex-1 flex-col items-center justify-center overflow-hidden px-4 pt-20 pb-10 sm:py-14">
      <SpaceScene />
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-[4] bg-[radial-gradient(ellipse_36rem_30rem_at_50%_60%,rgb(0_0_0/0.6),transparent)]"
      />
      <Link
        href="/"
        className="glass absolute top-[max(1rem,env(safe-area-inset-top))] left-4 inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm text-muted-foreground transition-colors hover:text-foreground sm:left-6"
      >
        <ArrowLeft className="size-4" aria-hidden="true" />
        Home
      </Link>
      <div className="flex w-full max-w-[25rem] flex-col items-center text-center">
        <Link href="/" aria-label="ATOM home" className="animate-rise rounded-md" style={{ ["--i" as string]: 0 }}>
          <Logo animated className="text-xl" />
        </Link>
        {showBlackHole && (
          <BlackHole sizes="(min-width: 640px) 380px, 90vw" className="pointer-events-none -my-10 w-[min(90vw,23.75rem)] opacity-90 max-sm:-my-8" />
        )}
        <div
          className="glass-panel animate-rise relative z-[2] w-full rounded-3xl p-6 text-left sm:p-7"
          style={{ ["--i" as string]: 1 }}
        >
          <h1 className="text-[1.375rem] font-semibold tracking-tight text-balance">{title}</h1>
          {subtitle && <p className="mt-1.5 text-sm text-muted-foreground text-pretty">{subtitle}</p>}
          <div className="mt-6">{children}</div>
        </div>
        {footer && (
          <div className="animate-rise mt-5 text-sm text-muted-foreground" style={{ ["--i" as string]: 2 }}>
            {footer}
          </div>
        )}
      </div>
    </main>
  );
}

/** A note under a form, saying plainly that nothing real happens yet. */
export function DemoNote({ children }: { children?: React.ReactNode }) {
  return (
    <p className="mt-5 rounded-xl border border-dashed border-foreground/15 px-3 py-2.5 text-xs leading-relaxed text-muted-foreground">
      <span className="font-medium text-foreground/80">Demo mode.</span>{" "}
      {children ?? "Accounts are saved only in this browser and no email is sent. A real sign-in service plugs in later."}
    </p>
  );
}

/** Where a real service would send an email, the demo shows it here instead. */
export function DemoInbox({ code, what, onUse }: { code: string; what: string; onUse?: () => void }) {
  return (
    <div role="status" className="animate-rise mt-4 rounded-2xl border border-chart-2/30 bg-chart-2/8 p-3.5 text-sm">
      <p className="text-xs font-medium tracking-wide text-chart-2 uppercase">Demo inbox, not a real email</p>
      <p className="mt-1 text-muted-foreground">
        {what}: <span className="font-mono text-base tracking-[0.2em] text-foreground">{code}</span>
      </p>
      {onUse && (
        <button type="button" onClick={onUse} className="mt-2 text-xs font-medium text-chart-2 underline-offset-4 hover:underline">
          Fill it in for me
        </button>
      )}
    </div>
  );
}
