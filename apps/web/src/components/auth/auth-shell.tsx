import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { BlackHole } from "@/components/atom/black-hole";
import { Logo } from "@/components/atom/logo";
import { SpaceScene } from "@/components/atom/space-scene";
import b from "@/components/landing/buttons.module.css";
import { landingFonts } from "@/components/landing/fonts";
import { HeroWave } from "@/components/landing/hero-wave";
import { cn } from "@/lib/utils";
import s from "./auth.module.css";

const order = (i: number) => ({ ["--i" as string]: i });

/**
 * The frame every account page shares: the landing page's atoms on black,
 * asteroids and shooting stars, and a softly lit glass card in front. The atoms keep still until someone clicks. Pages slide
 * in, each part a moment after the one before.
 */
export function AuthShell({
  title,
  subtitle,
  children,
  footer,
  showBlackHole = false,
}: {
  /** Put the words that should be in italics in an `<em>`. */
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  showBlackHole?: boolean;
}) {
  return (
    <main className={cn(s.shell, landingFonts)}>
      <SpaceScene hasStars={false} />
      <div data-space-layer aria-hidden="true">
        <HeroWave className={s.atoms} reactTo="click" />
      </div>
      <Link href="/" className={cn(b.btn, b.glass, b.small, s.home)}>
        <ArrowLeft aria-hidden="true" />
        Home
      </Link>
      <div className={s.column}>
        <Link href="/" aria-label="ATOM home" className={cn(s.logo, "animate-rise")} style={order(0)}>
          <Logo animated />
        </Link>
        {showBlackHole && <BlackHole isFull sizes="430px" className={s.hole} />}
        <div className={cn(s.card, "animate-rise")} style={order(1)}>
          <h1>{title}</h1>
          {subtitle && <p className={s.subtitle}>{subtitle}</p>}
          <div className={s.body}>{children}</div>
        </div>
        {footer && (
          <div className={cn(s.footer, "animate-rise")} style={order(2)}>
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
    <p className={s.demo}>
      <span>Demo mode.</span>{" "}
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
