"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { Logo } from "@/components/atom/logo";
import { LandingSections } from "./landing-sections";
import { HeroWave } from "./hero-wave";
import s from "./landing.module.css";

/** The original, used only when the copies in `public/landing` are missing. */
const HERO_VIDEO_FALLBACK =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260818_072341_50851634-bbc3-4c33-9acc-7647d4db44aa.mp4";

/** A demo conversation, so visitors can see ATOM at work. */
const DEMO_PATH = "/c/workshop";

const navLinks = [
  { label: "How it works", href: "#how-it-works", motion: s["appear--scale"], delay: "0.16s" },
  { label: "Features", href: "#features", motion: s["appear--soft"], delay: "0.28s" },
  { label: "FAQs", href: "#faqs", motion: s["appear--scale"], delay: "0.40s" },
  { label: "About", href: "#about", motion: s["appear--soft"], delay: "0.52s" },
];

const delay = (d: string) => ({ "--d": d }) as CSSProperties;
const cx = (...names: (string | undefined | false)[]) => names.filter(Boolean).join(" ");

/** What visitors see first: one full screen, then more about ATOM as they scroll. */
export function LandingPage({ fontClasses }: { fontClasses: string }) {
  const root = useRef<HTMLDivElement>(null);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [isPastHero, setIsPastHero] = useState(false);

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

  // The video darkens as the page scrolls past the first screen.
  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const dim = Math.min(1, Math.max(0, window.scrollY / (window.innerHeight * 0.9)));
      root.current?.style.setProperty("--dim", dim.toFixed(3));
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

  // The phone menu closes on Escape, and when the screen gets wide.
  useEffect(() => {
    if (!isMenuOpen) return;
    document.body.style.overflow = "hidden";
    const wide = window.matchMedia("(min-width: 901px)");
    const close = () => setIsMenuOpen(false);
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && close();
    const onWide = (event: MediaQueryListEvent) => event.matches && close();
    window.addEventListener("keydown", onKey);
    wide.addEventListener("change", onWide);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
      wide.removeEventListener("change", onWide);
    };
  }, [isMenuOpen]);

  return (
    <div
      ref={root}
      className={cx(s.root, fontClasses, isMenuOpen && s["menu-open"])}
    >
      <div className={s.grain} aria-hidden="true">
        <svg>
          <filter id="landing-grain">
            <feTurbulence type="fractalNoise" baseFrequency="0.8" numOctaves="3" stitchTiles="stitch" />
          </filter>
          <rect width="100%" height="100%" filter="url(#landing-grain)" />
        </svg>
      </div>

      <div className={s["hero-photo"]} aria-hidden="true">
        <HeroVideo />
        <HeroWave />
      </div>
      <div className={s["scroll-shade"]} aria-hidden="true" />

      <div className={s.page}>
        <div className={s["menu-backdrop"]} aria-hidden="true" onClick={() => setIsMenuOpen(false)} />

        <header className={s.header}>
          <nav id="site-nav" aria-label="Primary" className={s.nav}>
            {navLinks.map(({ label, href, motion, delay: d }) => (
              <a
                key={href}
                href={href}
                className={cx(s.appear, motion)}
                style={delay(d)}
                onClick={() => setIsMenuOpen(false)}
              >
                {label}
              </a>
            ))}
          </nav>

          <div className={cx(s["header-end"], s.appear, s["appear--scale"])} style={delay("0.34s")}>
            <Link href="/sign-in" className={cx(s.btn, s["btn-solid"])}>
              Sign in
            </Link>
            <button
              type="button"
              className={s.burger}
              aria-controls="site-nav"
              aria-expanded={isMenuOpen}
              aria-label={isMenuOpen ? "Close menu" : "Open menu"}
              onClick={() => setIsMenuOpen(!isMenuOpen)}
            >
              <span />
              <span />
              <span />
            </button>
          </div>
        </header>

        <div className={cx(s["float-bar"], "glass-panel", isPastHero && s["float-on"])} aria-hidden={!isPastHero}>
          <a href="#top" className={s["float-logo"]} tabIndex={isPastHero ? 0 : -1} aria-label="ATOM, back to top">
            <Logo className="gap-[0.42em] text-[15px]" />
          </a>
          <nav aria-label="Sections" className={s["float-nav"]}>
            {navLinks.map(({ label, href }) => (
              <a key={href} href={href} tabIndex={isPastHero ? 0 : -1}>
                {label}
              </a>
            ))}
          </nav>
          <Link href="/sign-up" className={cx(s.btn, s["btn-solid"])} tabIndex={isPastHero ? 0 : -1}>
            Get started
          </Link>
        </div>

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


            <div className={s["hero-actions"]}>
              <Link
                href="/sign-up"
                className={cx(s.btn, s["btn-solid"], s.appear, s["appear--btn"])}
                style={delay("0.96s")}
              >
                Get started
              </Link>
              <Link
                href={`/sign-in?next=${encodeURIComponent(DEMO_PATH)}`}
                className={cx(s.btn, s["btn-ghost"], s.appear, s["appear--side"])}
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
    </div>
  );
}

/**
 * The moving background. The still picture shows at once, and the video fades
 * in over it once it can play. The small copies on this website come first;
 * the original link is the last resort, for when they aren't here yet.
 */
function HeroVideo() {
  const video = useRef<HTMLVideoElement>(null);
  const [canMove, setCanMove] = useState(false);
  const [isPlaying, setIsPlaying] = useState(false);

  // Only the picture for people who asked for less motion or to save data.
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || saveData) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
    setCanMove(true);
  }, []);

  // Rest while the tab is hidden.
  useEffect(() => {
    if (!canMove) return;
    // Rest while the tab is hidden, or once the page has scrolled past the video.
    const onVisibility = () => {
      const v = video.current;
      if (!v) return;
      const isOutOfSight = document.hidden || window.scrollY > window.innerHeight * 1.1;
      if (isOutOfSight) {
        if (!v.paused) v.pause();
      } else if (v.paused) void v.play().catch(() => {});
    };
    window.addEventListener("scroll", onVisibility, { passive: true });
    // If the browser held back autoplay, start on the first click or key press.
    const onFirstTouch = () => void video.current?.play().catch(() => {});
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pointerdown", onFirstTouch, { once: true });
    window.addEventListener("keydown", onFirstTouch, { once: true });
    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("scroll", onVisibility);
      window.removeEventListener("pointerdown", onFirstTouch);
      window.removeEventListener("keydown", onFirstTouch);
    };
  }, [canMove]);

  return (
    <>
      <div className={s.poster} />
      {canMove && (
        <video
          ref={video}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
          className={cx(s.video, isPlaying && s["video-on"])}
          onCanPlay={() => void video.current?.play().catch(() => {})}
          onPlaying={() => setIsPlaying(true)}
        >
          {/* Phones use the same wide video as computers; CSS fits it to tall screens. */}
          {/* H.264 first on computers: every browser and graphics card plays it.
              The original (hero.mp4) is HEVC, which some browsers can't play, so
              it showed only the still picture. */}
          {/* 60 pictures a second (the in-between ones filled in), so the motion
              looks smooth on modern screens. */}
          <source src="/landing/hero-60.mp4" type='video/mp4; codecs="avc1.64002a"' />
          <source src="/landing/hero-hq.mp4" type='video/mp4; codecs="avc1.640029"' />
          <source src="/landing/hero.mp4" type='video/mp4; codecs="hvc1.1.6.L120.90"' />
          <source src={HERO_VIDEO_FALLBACK} type="video/mp4" />
        </video>
      )}
    </>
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
