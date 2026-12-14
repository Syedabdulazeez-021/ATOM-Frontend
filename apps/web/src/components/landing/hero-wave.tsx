"use client";

import { useEffect, useRef } from "react";

/**
 * An interactive wave of light particles over the hero. It flows on its own as a
 * travelling wave, brightens and parts around the cursor, and scatters outward
 * as the page scrolls, then settles back when it stops. Purely decorative, and
 * it never takes pointer events. People who ask for less motion get one still
 * frame of the wave at rest.
 *
 * It layers over the video sand-wave: silver dots, kept soft so they read as the
 * crest of the same wave rather than fighting it.
 */
export function HeroWave() {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    return startWave(element);
  }, []);

  return (
    <canvas
      ref={canvas}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 size-full"
    />
  );
}

type Dot = {
  /** Home position, as fractions of the band (0..1 across, -1..1 up the crest). */
  hx: number;
  hy: number;
  /** Phase along the travelling wave, and how tall this dot rides it. */
  phase: number;
  amp: number;
  size: number;
  light: number;
  /** Live position and velocity, in pixels. */
  x: number;
  y: number;
  vx: number;
  vy: number;
};

function startWave(canvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;

  const lessMotion =
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isSmall = window.matchMedia("(max-width: 640px)").matches;
  const random = seeded(19);

  let width = 0;
  let height = 0;
  let density = 1;
  let dots: Dot[] = [];

  // The wave band: a ribbon across the screen, a little below the middle,
  // where the video's crest sits.
  const band = () => ({
    cx: width / 2,
    cy: height * (isSmall ? 0.52 : 0.6),
    halfW: width * 0.62,
    halfH: Math.min(height * 0.26, 220),
  });

  const pointer = { x: 0, y: 0, active: false, strength: 0 };
  let scrollSpread = 0; // 0 at rest; rises with scroll speed, eases back.
  let lastScroll = typeof window !== "undefined" ? window.scrollY : 0;
  let hidden = false;
  let frame = 0;
  let last = performance.now();

  function resize() {
    density = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    if (!dots.length) populate();
    placeHomes();
  }

  function populate() {
    const count = Math.round((isSmall ? 70 : 150) * (isSmall ? 6 : 8));
    const columns = isSmall ? 70 : 150;
    const rows = Math.ceil(count / columns);
    dots = [];
    for (let c = 0; c < columns; c++) {
      for (let r = 0; r < rows; r++) {
        const across = (c + (r % 2) * 0.5) / columns; // 0..1, offset alternate rows
        const up = rows > 1 ? (r / (rows - 1)) * 2 - 1 : 0; // -1..1 across the crest
        const jitter = (random() - 0.5) * 0.04;
        dots.push({
          hx: across,
          hy: up * (0.35 + random() * 0.65),
          phase: across * Math.PI * 4 + jitter * 20,
          amp: 0.45 + random() * 0.55,
          size: (0.6 + random() * 1.5) * (isSmall ? 0.8 : 1),
          light: 0.12 + random() * 0.5 * (1 - Math.abs(up) * 0.5),
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
        });
      }
    }
  }

  /** Puts every dot at its home, used on first fill and on resize. */
  function placeHomes() {
    const b = band();
    for (const d of dots) {
      const [hx, hy] = home(d, b, 0);
      d.x = hx;
      d.y = hy;
      d.vx = 0;
      d.vy = 0;
    }
  }

  /** Where a dot's home is right now: its spot on the travelling wave. */
  function home(d: Dot, b: ReturnType<typeof band>, time: number): [number, number] {
    const x = b.cx + (d.hx - 0.5) * 2 * b.halfW;
    const wave = Math.sin(d.phase + time * 1.1) * b.halfH * 0.5 * d.amp;
    const y = b.cy + d.hy * b.halfH + wave;
    return [x, y];
  }

  function draw(now: number) {
    const seconds = Math.min((now - last) / 1000, 0.05);
    last = now;
    const time = now / 1000;
    ctx.clearRect(0, 0, width, height);
    const b = band();

    // Scroll spread eases back to zero between scroll events.
    scrollSpread *= 0.9;
    // Pointer influence fades when the cursor leaves.
    if (!pointer.active) pointer.strength *= 0.9;

    for (const d of dots) {
      const [hx, hy] = home(d, b, time);

      // Spring back toward the moving home.
      d.vx += (hx - d.x) * 6 * seconds;
      d.vy += (hy - d.y) * 6 * seconds;

      // The cursor parts the wave: dots nearby are pushed away and brighten.
      let glow = 0;
      if (pointer.strength > 0.01) {
        const dx = d.x - pointer.x;
        const dy = d.y - pointer.y;
        const dist2 = dx * dx + dy * dy;
        const reach = 150;
        if (dist2 < reach * reach) {
          const dist = Math.sqrt(dist2) || 1;
          const force = (1 - dist / reach) * pointer.strength;
          d.vx += (dx / dist) * force * 900 * seconds;
          d.vy += (dy / dist) * force * 900 * seconds;
          glow = force;
        }
      }

      // Scrolling scatters the band outward from its crest line, then it returns.
      if (scrollSpread > 0.01) {
        const dy = d.y - b.cy;
        d.vy += Math.sign(dy || d.hy || 1) * scrollSpread * 120 * seconds;
        d.vx += (d.hx - 0.5) * scrollSpread * 90 * seconds;
      }

      // Damping, then integrate.
      d.vx *= 0.9;
      d.vy *= 0.9;
      d.x += d.vx * seconds;
      d.y += d.vy * seconds;

      const light = Math.min(1, d.light + glow * 0.9);
      const size = d.size * (1 + glow * 1.4);
      ctx.beginPath();
      ctx.arc(d.x, d.y, size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(226, 232, 244, ${light})`;
      ctx.fill();
      if (glow > 0.15 || d.size > 1.6) {
        const halo = size * 5;
        const g = ctx.createRadialGradient(d.x, d.y, 0, d.x, d.y, halo);
        g.addColorStop(0, `rgba(210, 222, 248, ${0.18 * light})`);
        g.addColorStop(1, "rgba(210, 222, 248, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(d.x - halo, d.y - halo, halo * 2, halo * 2);
      }
    }
  }

  function loop(now: number) {
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function onScroll() {
    const y = window.scrollY;
    const delta = Math.abs(y - lastScroll);
    lastScroll = y;
    scrollSpread = Math.min(1.4, scrollSpread + delta / 180);
    // Stop drawing once the hero is well out of sight.
    const shouldHide = y > window.innerHeight * 1.25;
    if (shouldHide !== hidden) {
      hidden = shouldHide;
      if (hidden) cancelAnimationFrame(frame);
      else if (!document.hidden && !lessMotion) {
        last = performance.now();
        frame = requestAnimationFrame(loop);
      }
    }
  }

  function onMove(event: PointerEvent) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
    pointer.strength = 1;
  }
  function onLeave() {
    pointer.active = false;
  }

  function onVisibility() {
    cancelAnimationFrame(frame);
    if (!document.hidden && !hidden && !lessMotion) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  resize();
  window.addEventListener("resize", resize);
  window.addEventListener("scroll", onScroll, { passive: true });
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerout", onLeave);
  document.addEventListener("visibilitychange", onVisibility);

  if (lessMotion) draw(performance.now());
  else frame = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
    window.removeEventListener("scroll", onScroll);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerout", onLeave);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

/** Numbers that look random but are the same on every visit. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
