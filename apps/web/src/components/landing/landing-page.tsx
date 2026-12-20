"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Logo } from "@/components/atom/logo";
import { useSmoothScroll } from "@/lib/motion/use-smooth-scroll";
import { HeroVideo } from "./hero-video";
import { HeroWave } from "./hero-wave";
import { LandingSections } from "./landing-sections";
import b from "./buttons.module.css";
import s from "./landing.module.css";

/** A demo conversation, so visitors can see ATOM at work. */
const DEMO_PATH = "/c/workshop";

/** In the glass bar that slides in after the first screen. */
const navLinks = [
  { label: "About", href: "#about" },
  { label: "How it works", href: "#how-it-works" },
  { label: "Features", href: "#features" },
  { label: "FAQs", href: "#faqs" },
];

const delay = (d: string) => ({ "--d": d }) as CSSProperties;
const cx = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(" ");

/** What visitors see first: one full screen, then more about ATOM as they scroll. */
export function LandingPage({ fontClasses }: { fontClasses: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [isPastHero, setIsPastHero] = useState(false);
  useSmoothScroll();

  // Each part stays put once it has come in. If animations don't run at all,
  // show everything at once, so the page is never empty.
  useEffect(() => {
    const parts = root.current?.querySelectorAll<HTMLElement>(`.${s.appear}, .${s["hero-photo"]}`) ?? [];
    const settle = (el: HTMLElement) => el.classList.add(s["is-in"]);
    parts.forEach((el) =>
      el.addEventListener("animationend", (e) => e.target === el && settle(el), { once: true }),
    );
    let frame = requestAnimationFrame(() => {
      frame = requestAnimationFrame(() => {
        const isMoving = [...parts].some((el) =>
          el.getAnimations().some((a) => a.playState === "running" || a.playState === "finished"),
        );
        if (!isMoving) parts.forEach(settle);
      });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  // The first screen hands over to the next: --dim runs from 0 to 1 on the few
  // parts that use it. Never on the whole page, which would restyle all of it.
  useEffect(() => {
    const parts = root.current?.querySelectorAll<HTMLElement>("[data-dim]") ?? [];
    let frame = 0;
    let shown = "";
    const update = () => {
      frame = 0;
      const dim = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.9))).toFixed(3);
      if (dim !== shown) {
        shown = dim;
        parts.forEach((el) => {
          el.style.setProperty("--dim", dim);
          // Fully dark: nothing left to draw.
          el.toggleAttribute("data-gone", dim === "1.000");
        });
      }
      setIsPastHero(window.scrollY > window.innerHeight * 0.85);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div ref={root} className={cx(s.root, fontClasses)}>
      <div className={s["hero-photo"]} data-dim aria-hidden="true">
        <HeroVideo />
        <div className={s.grain} />
        <div className={s["scroll-shade"]} />
      </div>
      <HeroWave className={s.atoms} />

      <div className={s.page} data-dim>
        <header className={s.header}>
          <Link
            href="/sign-in"
            className={cx(b.btn, b.glass, s["sign-in"], s.appear, s["appear--soft"])}
            style={delay("0.34s")}
          >
            Sign in
          </Link>
        </header>

        <main id="top" className={s.hero}>
          <div className={s["hero-copy"]}>
            <div className={cx(s["hero-logo"], s.appear, s["appear--scale"])} style={delay("0.08s")}>
              <Logo animated className="gap-[0.42em]" />
            </div>

            <h1>
              <span className={s["headline-line"]}>
                <span className={cx(s.appear, s["appear--mask"])} style={{ ...delay("0.42s"), display: "block" }}>
                  Where <em>everything</em> begins.
                </span>
              </span>
            </h1>

            <p className={cx(s.lede, s.appear, s["appear--soft"])} style={delay("0.7s")}>
              Tell ATOM what you&apos;re working towards. Its agents do the work while you keep talking.
            </p>

            <div className={s["hero-actions"]}>
              <Link
                href="/sign-up"
                className={cx(b.btn, b.solid, s.appear, s["appear--btn"])}
                style={delay("0.96s")}
              >
                Get started
              </Link>
              <Link
                href={`/sign-in?next=${encodeURIComponent(DEMO_PATH)}`}
                className={cx(b.btn, b.glass, s.appear, s["appear--btn"])}
                style={delay("1.10s")}
              >
                See it in action
              </Link>
            </div>
          </div>
        </main>

        <footer className={s.stats}>
          <p className={cx(s.stat, s.appear, s["appear--stat"])} style={delay("1.12s")}>
            <WorkflowIcon />
            Works in the background while you chat
          </p>
          <p className={cx(s.stat, s.appear, s["appear--stat"])} style={delay("1.28s")}>
            <SourcesIcon />
            Every finding shows its sources
          </p>
          <p className={cx(s.stat, s.appear, s["appear--stat"])} style={delay("1.44s")}>
            <TeamIcon />
            Change direction anytime
          </p>
        </footer>
      </div>

      <LandingSections />

      <div className={cx(s["float-bar"], "glass-panel", isPastHero && s["float-on"])} inert={!isPastHero}>
        <a href="#top" className={s["float-logo"]} aria-label="ATOM, back to top">
          <Logo className="gap-[0.42em] text-[15px]" />
        </a>
        <nav aria-label="Sections" className={s["float-nav"]}>
          {navLinks.map(({ label, href }) => (
            <a key={href} href={href}>
              {label}
            </a>
          ))}
        </nav>
        <Link href="/sign-up" className={cx(b.btn, b.solid, b.small)}>
          Get started
        </Link>
      </div>
    </div>
  );
}

function WorkflowIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={s["stat-icon"]}>
      <defs>
        <linearGradient id="pill-a" x1="3" y1="2" x2="14" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#3a3a3a" stopOpacity="0.62" />
        </linearGradient>
        <linearGradient id="pill-b" x1="3" y1="2" x2="14" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#3a3a3a" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0.62" />
        </linearGradient>
      </defs>
      <rect x="3.4" y="2.6" width="7.2" height="18.8" rx="3.6" fill="url(#pill-a)" />
      <rect x="13.4" y="2.6" width="7.2" height="18.8" rx="3.6" fill="url(#pill-b)" />
      <rect x="9.2" y="10.9" width="5.6" height="2.2" rx="1.1" fill="#4a4a4a" />
    </svg>
  );
}

function SourcesIcon() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={s["stat-icon"]}>
      <rect x="2.4" y="2.4" width="19.2" height="19.2" rx="6.2" fill="#ffffff" />
      <g fill="none" stroke="#111111" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 7.1v7.4" />
        <path d="M8.15 12.35L12 16.2l3.85-3.85" />
      </g>
    </svg>
  );
}

function TeamIcon() {
  return (
    <svg viewBox="0 0 40 22" aria-hidden="true" className={s["stat-icon-wide"]}>
      <circle cx="10.2" cy="11" r="9.2" fill="#2b2b2b" />
      <path d="M5.6 9.4 6.4 5.6l2.6 2.6ZM14.8 9.4 14 5.6l-2.6 2.6Z" fill="#f4f4f4" />
      <ellipse cx="10.2" cy="12.1" rx="4.15" ry="3.7" fill="#f4f4f4" />
      <circle cx="8.6" cy="11.6" r="0.7" fill="#1a1a1a" />
      <circle cx="11.8" cy="11.6" r="0.7" fill="#1a1a1a" />
      <circle cx="20.2" cy="11" r="9.2" fill="#ffffff" />
      <circle cx="17.4" cy="9.6" r="1.7" fill="#111111" />
      <circle cx="23" cy="9.6" r="1.7" fill="#111111" />
      <ellipse cx="20.2" cy="12.4" rx="1" ry="0.7" fill="#111111" />
      <path d="M17.2 14.4q3 2.6 6 0" fill="none" stroke="#111111" strokeWidth="1.2" strokeLinecap="round" />
      <circle cx="30.2" cy="11" r="9.2" fill="#e8e8e8" />
      <text
        x="30.2"
        y="15.1"
        fontSize="12.5"
        fontWeight="700"
        textAnchor="middle"
        fill="#111111"
        style={{ fontFamily: "var(--font-inter), sans-serif" }}
      >
        a
      </text>
    </svg>
  );
}
