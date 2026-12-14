"use client";

import { useEffect, useRef } from "react";
import { flare } from "@/lib/space";
import { prefersLessMotion } from "@/lib/preferences";

/**
 * Deep space behind the sign-in page, drawn on one canvas: three layers of
 * drifting stars, faint dust clouds, fine dust, a few tumbling asteroids and
 * now and then a shooting star. Stars and dust that pass near the black hole
 * bend around it, the way its gravity bends light, and some dust is pulled in.
 *
 * The black hole is found by `[data-black-hole]`. Everything rests while the
 * tab is hidden; people who asked for less motion get one still picture.
 *
 * Space is calm (dimmer, fewer rocks and shooting stars, nothing swallowed) unless
 * the page has an element marked `[data-space-full]`, such as the big black hole
 * on sign-in or on an empty chat. That keeps it quiet behind a conversation.
 */
export function SpaceScene() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const front = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const element = canvas.current;
    const frontElement = front.current;
    if (!element || !frontElement) return;
    return startSpace(element, frontElement);
  }, []);

  return (
    <>
      <canvas
        ref={canvas}
        aria-hidden="true"
        data-space-layer
        className="pointer-events-none fixed inset-0 -z-[5] size-full"
      />
      {/* Rocks being swallowed are drawn in front of the black hole, so you can
          see them fall in over its bright disk. Never over the words below it. */}
      <canvas
        ref={front}
        aria-hidden="true"
        data-space-layer
        className="pointer-events-none fixed top-0 left-0 z-[1]"
      />
    </>
  );
}

type Star = { x: number; y: number; size: number; light: number; twinkle: number; layer: number };
type Mote = { x: number; y: number; vx: number; vy: number; size: number; light: number; falling: boolean };
type Rock = {
  x: number; y: number; vx: number; vy: number; size: number;
  angle: number; spin: number; shape: number[]; depth: number;
  craters: [number, number, number][];
  /** Caught by the black hole: it will be pulled in and swallowed. */
  doomed: boolean;
  /** Shrinks towards 0 as a doomed rock falls in. */
  scale: number;
  /** Where a doomed rock is on its spiral into the black hole. */
  orbit: { angle: number; distance: number; inward: number; turn: number } | null;
  /** Its recent places, for the glowing streak it leaves as it falls. */
  trail: [number, number][];
};
type Streak = {
  x: number; y: number; vx: number; vy: number; age: number; life: number; length: number;
  /** A dying star: brighter, and it collapses at the end of its path. */
  dying: boolean;
};
/** What's left for a moment after a rock is swallowed: a flash and crumbs circling in. */
type Swallow = { x: number; y: number; age: number; crumbs: [number, number, number][]; turn: number };

/** The black hole's disk is tilted, so circles round it look squashed this much. */
const FLAT = 0.55;

/** How long a swallowed rock's flash and crumbs last, in seconds. */
const SWALLOW_SECONDS = 1.4;

type Collapse = { x: number; y: number; age: number; sparks: [number, number][] };

/** How long a dying star takes to flare, shrink to a point and fade, in seconds. */
const COLLAPSE_SECONDS = 1.3;

/** Each star layer's drift speed, in screen widths per minute. Fast enough
 * that the movement shows within a second, the near layer fastest. */
const LAYERS = [
  { count: 260, speed: 0.22, size: [0.35, 0.8], light: [0.25, 0.55] },
  { count: 120, speed: 0.45, size: [0.6, 1.1], light: [0.4, 0.75] },
  { count: 40, speed: 0.9, size: [0.9, 1.6], light: [0.6, 1] },
] as const;

function startSpace(canvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ctx = context;
  const frontContext = frontCanvas.getContext("2d");
  if (!frontContext) return;
  const fx = frontContext;
  /** The canvas `drawRock` draws on. */
  let pen = ctx;
  const isStill = prefersLessMotion();
  const isSmall = window.matchMedia("(max-width: 640px)").matches;
  const amount = isSmall ? 0.45 : 1;
  const random = seeded(7);

  let width = 0;
  let height = 0;
  let density = 1;
  let hole = { x: 0, y: 0, radius: 0, bottom: 0 };
  let stars: Star[] = [];
  let motes: Mote[] = [];
  let rocks: Rock[] = [];
  let streaks: Streak[] = [];
  let collapses: Collapse[] = [];
  let swallows: Swallow[] = [];
  let clouds: { canvas: HTMLCanvasElement; x: number; y: number; vx: number; size: number }[] = [];
  let nextStreak = 2.5;
  // A rock is sent into the black hole every few seconds, so one is always
  // about to be swallowed. Add ?swallow=1 to the address to see it every 2 seconds.
  const swallowEvery = new URLSearchParams(window.location.search).has("swallow") ? 2 : 6;
  let nextSwallow = 1.5;
  /** Quieter behind a conversation; see the note at the top. */
  let isCalm = false;
  function checkCalm() {
    const wasCalm = isCalm;
    isCalm = !document.querySelector("[data-space-full]");
    if (isCalm !== wasCalm) canvas.style.opacity = isCalm ? "0.55" : "";
  }
  let frame = 0;
  let last = performance.now();

  function resize() {
    density = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    ctx.setTransform(density, 0, 0, density, 0, 0);
    ctx.imageSmoothingQuality = "high";
    placeFront();
    findHole();
    if (!stars.length) populate();
  }

  /** The front canvas only covers the black hole and a little around it, so it costs little. */
  let front = { left: 0, top: 0, width: 0, height: 0 };
  let frontDirty = false;
  function placeFront() {
    const R = hole.radius;
    const left = Math.max(0, Math.floor(hole.x - R * 7));
    const top = Math.max(0, Math.floor(hole.y - R * 6));
    const right = Math.min(width, Math.ceil(hole.x + R * 7));
    const bottom = Math.max(top + 1, Math.ceil(hole.bottom - 10));
    if (left === front.left && top === front.top && right - left === front.width && bottom - top === front.height) return;
    front = { left, top, width: right - left, height: bottom - top };
    frontCanvas.style.transform = `translate(${left}px, ${top}px)`;
    frontCanvas.style.width = `${front.width}px`;
    frontCanvas.style.height = `${front.height}px`;
    frontCanvas.width = Math.max(1, Math.round(front.width * density));
    frontCanvas.height = Math.max(1, Math.round(front.height * density));
    fx.setTransform(density, 0, 0, density, -left * density, -top * density);
  }

  function findHole() {
    const box = document.querySelector("[data-black-hole]")?.getBoundingClientRect();
    if (!box) return;
    // The hole's shadow, measured on the picture: centred, about a ninth as wide.
    hole = {
      x: box.left + box.width / 2,
      y: box.top + box.height * 0.5,
      radius: box.width * 0.11,
      bottom: box.bottom,
    };
    placeFront();
  }

  function populate() {
    stars = LAYERS.flatMap((layer, index) =>
      Array.from({ length: Math.round(layer.count * amount) }, () => ({
        x: random(),
        y: random(),
        size: between(layer.size, random()),
        light: between(layer.light, random()),
        twinkle: random() < 0.25 ? random() * Math.PI * 2 : -1,
        layer: index,
      })),
    );
    motes = Array.from({ length: Math.round(90 * amount) }, () => newMote(true));
    rocks = Array.from({ length: isSmall ? 3 : 8 }, (_, index) => newRock(index, true));
    clouds = Array.from({ length: 4 }, (_, index) => ({
      canvas: cloud(index),
      x: random(),
      y: 0.15 + random() * 0.7,
      vx: (random() - 0.5) * 0.004,
      size: 0.5 + random() * 0.5,
    }));
  }

  function newMote(anywhere: boolean): Mote {
    const falling = random() < 0.35;
    return {
      x: anywhere ? random() * width : -10,
      y: random() * height,
      vx: 3 + random() * 6,
      vy: (random() - 0.5) * 2,
      size: 0.4 + random() * 1.1,
      light: 0.08 + random() * 0.25,
      falling,
    };
  }

  function newRock(index: number, anywhere: boolean, nearHole = anywhere && index < 3): Rock {
    const depth = 0.35 + random() * 0.65;
    const speed = (10 + random() * 22) * depth;
    let x: number;
    let y: number;
    if (nearHole && hole.radius > 0) {
      // A few start out close to the black hole, above or beside it.
      const angle = -Math.PI * (0.05 + random() * 0.9);
      const distance = hole.radius * (3.5 + random() * 2);
      x = hole.x + Math.cos(angle) * distance;
      y = hole.y + Math.sin(angle) * distance * 0.8;
    } else {
      // Everything else comes in from any side of the screen, or is already on it.
      const side = Math.floor(random() * 4);
      x = anywhere ? random() * width : side === 0 ? -80 : side === 1 ? width + 80 : random() * width;
      y = anywhere ? random() * height : side === 2 ? -80 : side === 3 ? height + 80 : random() * height;
    }
    const aim = Math.atan2(height * (0.1 + random() * 0.8) - y, width * (0.1 + random() * 0.8) - x);
    return {
      x, y,
      vx: Math.cos(aim) * speed,
      vy: Math.sin(aim) * speed,
      // Radius in pixels: the biggest are about 60 pixels across.
      size: (isSmall ? 0.6 : 1) * (9 + random() * 16) * (0.5 + 0.5 * depth) * (index % 3 === 0 ? 1.3 : 1),
      angle: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.8,
      shape: Array.from({ length: 14 }, () => 0.72 + random() * 0.38),
      depth,
      craters: Array.from({ length: 2 + Math.floor(random() * 3) }, () => [
        (random() - 0.5) * 0.9, (random() - 0.5) * 0.7, 0.12 + random() * 0.18,
      ] as [number, number, number]),
      doomed: false,
      scale: 1,
      orbit: null,
      trail: [],
    };
  }

  /** The black hole catches a rock: from here it spirals in over about three seconds. */
  function capture(rock: Rock) {
    const dx = rock.x - hole.x;
    const dy = (rock.y - hole.y) / FLAT;
    const distance = Math.hypot(dx, dy);
    // Keep turning the way it was already going round the hole.
    const turn = dx * rock.vy - (rock.y - hole.y) * rock.vx >= 0 ? 1 : -1;
    rock.doomed = true;
    rock.orbit = { angle: Math.atan2(dy, dx), distance, inward: (distance - hole.radius) / 3, turn };
    rock.trail = [];
  }

  /** How visible a rock is: it fades out over the words and the form. */
  function clearOfForm(x: number, y: number) {
    const dx = Math.max(0, Math.abs(x - width / 2) - 260) / 120;
    const top = height * 0.44;
    const bottom = height * 0.9;
    const dy = y < top ? (top - y) / 80 : y > bottom ? (y - bottom) / 80 : 0;
    return Math.min(1, Math.max(dx, dy));
  }

  /** A soft cloud of dust, drawn once and reused. */
  function cloud(index: number) {
    const size = 512;
    const piece = document.createElement("canvas");
    piece.width = piece.height = size;
    const c = piece.getContext("2d")!;
    for (let i = 0; i < 14; i++) {
      const x = size / 2 + (random() - 0.5) * size * 0.55;
      const y = size / 2 + (random() - 0.5) * size * 0.35;
      const r = size * (0.08 + random() * 0.2);
      const shade = index % 2 ? "205, 210, 222" : "190, 190, 196";
      const g = c.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${shade}, ${0.006 + random() * 0.008})`);
      g.addColorStop(1, `rgba(${shade}, 0)`);
      c.fillStyle = g;
      c.fillRect(0, 0, size, size);
    }
    return piece;
  }

  /** Where something at (x, y) appears: light passing the hole bends outwards. */
  function lensed(x: number, y: number): [number, number, number] {
    const dx = x - hole.x;
    const dy = (y - hole.y) * 1.6;
    const r = Math.hypot(dx, dy);
    if (!hole.radius || r < 1) return [x, y, 1];
    const ring = hole.radius * 1.35;
    const push = (ring * ring) / r;
    const scale = (r + push) / r;
    // Brighter close to the ring, hidden behind the shadow.
    const near = Math.exp(-Math.pow((r + push - ring * 1.6) / (ring * 0.5), 2));
    return [hole.x + dx * scale, hole.y + (dy * scale) / 1.6, 1 + near * 1.5];
  }

  function draw(now: number) {
    const seconds = Math.min((now - last) / 1000, 0.1);
    last = now;
    const time = now / 1000;
    ctx.clearRect(0, 0, width, height);

    // Dust clouds, very slow.
    for (const c of clouds) {
      c.x += c.vx * seconds;
      if (c.x > 1.3) c.x = -0.3;
      if (c.x < -0.3) c.x = 1.3;
      const size = Math.max(width, height) * c.size * 0.8;
      ctx.drawImage(c.canvas, c.x * width - size / 2, c.y * height - size / 2, size, size);
    }

    // Stars, the nearer layers drifting faster.
    for (const star of stars) {
      star.x = (star.x + (LAYERS[star.layer].speed / 60) * seconds) % 1;
      const [x, y, boost] = lensed(star.x * width, star.y * height);
      if (Math.hypot(x - hole.x, (y - hole.y) * 1.6) < hole.radius) continue;
      let light = star.light * boost;
      if (star.twinkle >= 0) light *= 0.6 + 0.4 * Math.sin(time * 1.3 + star.twinkle);
      ctx.fillStyle = `rgba(235, 238, 245, ${Math.min(1, light)})`;
      ctx.beginPath();
      ctx.arc(x, y, star.size, 0, Math.PI * 2);
      ctx.fill();
      if (star.layer === 2 && star.size > 1.3) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, star.size * 6);
        g.addColorStop(0, `rgba(230, 235, 250, ${0.18 * light})`);
        g.addColorStop(1, "rgba(230, 235, 250, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(x - star.size * 6, y - star.size * 6, star.size * 12, star.size * 12);
      }
    }

    // Fine dust. Some is caught and spirals into the hole.
    for (let i = 0; i < motes.length; i++) {
      const m = motes[i];
      const dx = hole.x - m.x;
      const dy = hole.y - m.y;
      const r = Math.hypot(dx, dy) || 1;
      if (m.falling && hole.radius && r < hole.radius * 9) {
        const pull = (hole.radius * hole.radius * 40) / (r * r);
        m.vx += ((dx / r) * pull + (-dy / r) * pull * 0.9) * seconds;
        m.vy += ((dy / r) * pull + (dx / r) * pull * 0.9) * seconds * 0.6;
      }
      m.x += m.vx * seconds;
      m.y += m.vy * seconds;
      if (m.x > width + 10 || m.y < -10 || m.y > height + 10 || (m.falling && r < hole.radius * 0.9)) {
        motes[i] = newMote(false);
        continue;
      }
      const speed = Math.hypot(m.vx, m.vy);
      const fade = m.falling ? Math.min(1, r / (hole.radius * 1.5)) : 1;
      ctx.strokeStyle = `rgba(220, 224, 232, ${m.light * fade})`;
      ctx.lineWidth = m.size;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(m.x, m.y);
      // Fast dust leaves a short trail.
      const trail = Math.min(18, speed * 0.08);
      ctx.lineTo(m.x - (m.vx / speed) * trail - 0.01, m.y - (m.vy / speed) * trail);
      ctx.stroke();
    }

    // Asteroids, lit from the hole's glowing disk.
    for (let i = 0; i < rocks.length; i++) {
      // Calm space keeps only a few rocks, and none are pulled in.
      if (isCalm && i >= 3 && !rocks[i].orbit) continue;
      const rock = rocks[i];
      if (rock.orbit && hole.radius) {
        const o = rock.orbit;
        const R = hole.radius;
        o.distance -= o.inward * seconds * (0.5 + (1.4 * R) / Math.max(o.distance, R));
        o.angle += o.turn * seconds * Math.min(7, 1.1 * ((3 * R) / Math.max(o.distance, R)) ** 1.5);
        const x = hole.x + Math.cos(o.angle) * o.distance;
        const y = hole.y + Math.sin(o.angle) * o.distance * FLAT;
        rock.vx = (x - rock.x) / Math.max(seconds, 0.001);
        rock.vy = (y - rock.y) / Math.max(seconds, 0.001);
        rock.x = x;
        rock.y = y;
        rock.spin += Math.sign(rock.spin || 1) * 2 * seconds;
        rock.angle += rock.spin * seconds;
        rock.trail.push([x, y]);
        if (rock.trail.length > 22) rock.trail.shift();
        rock.scale = Math.min(1, Math.max(0, (o.distance - R * 1.15) / (R * 2.2)));
        // Gone as it reaches the edge of the dark shadow.
        if (o.distance <= R * 1.2 || Math.hypot(x - hole.x, y - hole.y) <= R * 1.15) {
          // Swallowed: the black hole's ring flashes, and the rock's crumbs
          // circle in after it.
          flare();
          swallows.push({
            x, y, age: 0, turn: o.turn,
            crumbs: Array.from({ length: 16 }, () => [
              o.angle - o.turn * random() * 1.4, R * (1.25 + random() * 0.9), 1.2 + random() * 2,
            ]),
          });
          rocks[i] = newRock(i, false);
        }
        continue;
      } else if (hole.radius) {
        // Rocks passing by only bend their path a little and fly on.
        const dx = hole.x - rock.x;
        const dy = hole.y - rock.y;
        const r2 = Math.max(dx * dx + dy * dy, hole.radius * hole.radius * 9);
        const pull = (hole.radius * hole.radius * 25) / r2;
        const r = Math.sqrt(r2);
        rock.vx += (dx / r) * pull * seconds;
        rock.vy += (dy / r) * pull * seconds;
      }
      rock.x += rock.vx * seconds;
      rock.y += rock.vy * seconds;
      rock.angle += rock.spin * seconds;
      if (rock.x < -120 || rock.x > width + 120 || rock.y < -120 || rock.y > height + 120) {
        rocks[i] = newRock(i, false);
        continue;
      }
      drawRock(rock);
    }

    drawSwallowing(seconds);

    // Now and then a shooting star.
    nextSwallow -= seconds;
    if (nextSwallow <= 0 && hole.radius && !isCalm) {
      nextSwallow = swallowEvery * (0.85 + random() * 0.3);
      // Catch the rock drifting nearest the black hole, if it's on screen;
      // otherwise bring one in close first.
      let nearest = -1;
      let best = Infinity;
      rocks.forEach((rock, index) => {
        const onScreen = rock.x > 0 && rock.x < width && rock.y > 0 && rock.y < hole.bottom;
        const distance = Math.hypot(rock.x - hole.x, rock.y - hole.y);
        if (!rock.doomed && onScreen && distance < best) {
          best = distance;
          nearest = index;
        }
      });
      if (nearest < 0 || best > hole.radius * 9) {
        nearest = rocks.findIndex((rock) => !rock.doomed);
        if (nearest >= 0) rocks[nearest] = newRock(nearest, false, true);
      }
      if (nearest >= 0) capture(rocks[nearest]);
    }

    nextStreak -= seconds;
    if (nextStreak <= 0) {
      nextStreak = isCalm ? 6 + random() * 6 : 2 + random() * 2;
      // Sometimes two at once.
      const count = random() < 0.25 ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const angle = (0.12 + random() * 0.6) * Math.PI * (random() < 0.5 ? 1 : -1) + Math.PI / 2;
        // About one in four is a dying star: slower, so it can be followed.
        const dying = random() < 0.25;
        const speed = (dying ? 420 : 800) + random() * 700 * (dying ? 0.5 : 1);
        const streak = {
          x: random() * width,
          y: random() * height * 0.55,
          vx: Math.sin(angle) * speed,
          vy: Math.abs(Math.cos(angle)) * speed * 0.6,
          age: -i * 0.25,
          life: 0.8 + random() * 0.7,
          length: 140 + random() * 220,
          dying,
        };
        // A dying star must never end over the words or the form.
        while (dying && streak.life > 0.4 && clearOfForm(
          streak.x + streak.vx * streak.life, streak.y + streak.vy * streak.life) < 1) {
          streak.life -= 0.1;
        }
        streaks.push(streak);
      }
    }
    streaks = streaks.filter((s) => {
      s.age += seconds;
      if (s.age < s.life) return true;
      if (s.dying) {
        collapses.push({
          x: s.x, y: s.y, age: 0,
          sparks: Array.from({ length: 7 }, () => [random() * Math.PI * 2, 10 + random() * 24]),
        });
      }
      return false;
    });
    for (const s of streaks) {
      if (s.age < 0) continue;
      s.x += s.vx * seconds;
      s.y += s.vy * seconds;
      const progress = s.age / s.life;
      // A dying star stays bright to the end and flares just before it collapses.
      const fade = s.dying ? Math.min(1, progress * 6) : Math.sin(progress * Math.PI);
      if (s.dying) drawDyingHead(s.x, s.y, 1 + 1.6 * Math.max(0, (progress - 0.7) / 0.3) ** 2, fade);
      const speed = Math.hypot(s.vx, s.vy);
      const tx = s.x - (s.vx / speed) * s.length;
      const ty = s.y - (s.vy / speed) * s.length;
      const g = ctx.createLinearGradient(s.x, s.y, tx, ty);
      g.addColorStop(0, `rgba(255, 255, 255, ${fade})`);
      g.addColorStop(0.25, `rgba(225, 232, 245, ${0.45 * fade})`);
      g.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.8;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      // A small glowing head.
      const head = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, 7);
      head.addColorStop(0, `rgba(255, 255, 255, ${0.8 * fade})`);
      head.addColorStop(1, "rgba(255, 255, 255, 0)");
      ctx.fillStyle = head;
      ctx.fillRect(s.x - 7, s.y - 7, 14, 14);
    }

    // Dying stars: a flash, then the glow shrinks to a point, a faint ring
    // ripples out, and a few sparks drift and fade.
    collapses = collapses.filter((c) => (c.age += seconds) < COLLAPSE_SECONDS);
    for (const c of collapses) {
      const t = c.age / COLLAPSE_SECONDS;
      if (t < 0.12) drawDyingHead(c.x, c.y, 2.6 + 4 * t, 1);
      else if (t < 0.45) drawDyingHead(c.x, c.y, Math.max(0.15, 3 * (1 - (t - 0.12) / 0.33) ** 2), 1);
      else {
        const point = 1 - (t - 0.45) / 0.55;
        ctx.fillStyle = `rgba(255, 255, 255, ${point})`;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 1.4, 0, Math.PI * 2);
        ctx.fill();
      }
      if (t > 0.12) {
        const ring = (t - 0.12) / 0.88;
        ctx.strokeStyle = `rgba(230, 235, 245, ${0.5 * (1 - ring) ** 2})`;
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(c.x, c.y, 6 + ring * 60, 0, Math.PI * 2);
        ctx.stroke();
        for (const [angle, reach] of c.sparks) {
          const d = reach * Math.sqrt(ring);
          ctx.fillStyle = `rgba(240, 242, 250, ${0.7 * (1 - ring)})`;
          ctx.fillRect(c.x + Math.cos(angle) * d - 0.75, c.y + Math.sin(angle) * d - 0.75, 1.5, 1.5);
        }
      }
    }
  }

  /** The bright head of a dying star: a glow, a halo and a small cross of light. */
  function drawDyingHead(x: number, y: number, scale: number, light: number) {
    const halo = 22 * scale;
    const g = ctx.createRadialGradient(x, y, 0, x, y, halo);
    g.addColorStop(0, `rgba(255, 255, 255, ${light})`);
    g.addColorStop(0.15, `rgba(240, 244, 255, ${0.75 * light})`);
    g.addColorStop(0.45, `rgba(220, 228, 245, ${0.18 * light})`);
    g.addColorStop(1, "rgba(220, 228, 245, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x - halo, y - halo, halo * 2, halo * 2);
    const glint = 16 * scale;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.55 * light})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x - glint, y);
    ctx.lineTo(x + glint, y);
    ctx.moveTo(x, y - glint);
    ctx.lineTo(x, y + glint);
    ctx.stroke();
  }

  /** Rocks falling in, the streaks they leave and the swallow itself, drawn
   * in front of the black hole but never over the words under it. */
  function drawSwallowing(seconds: number) {
    swallows = swallows.filter((w) => (w.age += seconds) < SWALLOW_SECONDS);
    const falling = rocks.filter((rock) => rock.orbit);
    if (frontDirty) fx.clearRect(front.left, front.top, front.width, front.height);
    frontDirty = falling.length > 0 || swallows.length > 0;
    if (!frontDirty) return;
    fx.save();
    pen = fx;
    const R = hole.radius;

    for (const rock of falling) {
      // A glowing streak along its path, with a dark edge so it shows over the white disk.
      const t = rock.trail;
      for (let k = 1; k < t.length; k++) {
        const fade = k / t.length;
        const width2 = (1 + 3 * fade) * (0.4 + 0.6 * rock.scale) + 1.5;
        fx.strokeStyle = `rgba(0, 0, 0, ${0.35 * fade})`;
        fx.lineWidth = width2 + 2.5;
        fx.beginPath();
        fx.moveTo(t[k - 1][0], t[k - 1][1]);
        fx.lineTo(t[k][0], t[k][1]);
        fx.stroke();
        fx.strokeStyle = `rgba(250, 252, 255, ${0.75 * fade})`;
        fx.lineWidth = width2;
        fx.stroke();
      }
      // Out past the front layer's edges it's drawn behind, with the other rocks.
      const m = rock.size * 2;
      const inside = rock.x > front.left + m && rock.x < front.left + front.width - m
        && rock.y > front.top + m && rock.y < front.top + front.height - m;
      pen = inside ? fx : ctx;
      drawRock(rock);
      pen = fx;
    }

    for (const w of swallows) {
      const t = w.age / SWALLOW_SECONDS;
      // 1. A bright flash where it went in.
      if (t < 0.3) {
        const flash = 1 - t / 0.3;
        const size = R * (0.3 + 0.55 * (t / 0.3));
        const g = fx.createRadialGradient(w.x, w.y, 0, w.x, w.y, size);
        g.addColorStop(0, `rgba(255, 255, 255, ${flash})`);
        g.addColorStop(0.35, `rgba(245, 248, 255, ${0.55 * flash})`);
        g.addColorStop(1, "rgba(240, 244, 255, 0)");
        fx.fillStyle = g;
        fx.fillRect(w.x - size, w.y - size, size * 2, size * 2);
      }
      // 2. A shockwave ring spreading out from the black hole, well past its glow.
      const ring = R * (1.4 + 4.2 * t ** 0.7);
      const ringLight = (1 - t) ** 1.5;
      fx.lineWidth = 4;
      fx.strokeStyle = `rgba(0, 0, 0, ${0.4 * ringLight})`;
      fx.beginPath();
      fx.ellipse(hole.x, hole.y, ring, ring * 0.8, 0, 0, Math.PI * 2);
      fx.stroke();
      fx.lineWidth = 1.6;
      fx.strokeStyle = `rgba(250, 252, 255, ${0.9 * ringLight})`;
      fx.stroke();
      // 3. Crumbs of the rock, each with a short trail, whirling round the disk and fading.
      for (const [angle, distance, size] of w.crumbs) {
        const d = distance * (1 - 0.6 * t);
        const spin = (w.turn * t * 5 * (2 * R)) / distance;
        const a = angle + spin;
        const x = hole.x + Math.cos(a) * d;
        const y = hole.y + Math.sin(a) * d * FLAT;
        // Never over the dark shadow itself: it's a hole, nothing shows in front of it.
        if (Math.hypot(x - hole.x, y - hole.y) < R * 1.15) continue;
        const tail = a - w.turn * 0.12;
        const light = 1 - t;
        fx.lineCap = "round";
        fx.lineWidth = size + 2;
        fx.strokeStyle = `rgba(0, 0, 0, ${0.35 * light})`;
        fx.beginPath();
        fx.moveTo(hole.x + Math.cos(tail) * d, hole.y + Math.sin(tail) * d * FLAT);
        fx.lineTo(x, y);
        fx.stroke();
        fx.lineWidth = size;
        fx.strokeStyle = `rgba(255, 255, 255, ${light})`;
        fx.stroke();
      }
    }
    pen = ctx;
    fx.restore();
  }

  function drawRock(rock: Rock) {
    const seen = clearOfForm(rock.x, rock.y);
    if (seen <= 0) return;
    const toLight = Math.atan2(hole.y - rock.y, hole.x - rock.x) - rock.angle;
    const lx = Math.cos(toLight);
    const ly = Math.sin(toLight);
    const r = rock.size * rock.scale;
    if (r < 0.5) return;
    pen.save();
    pen.translate(rock.x, rock.y);
    if (rock.doomed && rock.scale < 1) {
      // Falling in: it glows from the disk's light and stretches along its path.
      const falling = 1 - rock.scale;
      const glow = r * (2.5 + 2 * falling);
      const g = pen.createRadialGradient(0, 0, 0, 0, 0, glow);
      g.addColorStop(0, `rgba(235, 240, 255, ${0.35 * falling * seen})`);
      g.addColorStop(1, "rgba(235, 240, 255, 0)");
      pen.fillStyle = g;
      pen.fillRect(-glow, -glow, glow * 2, glow * 2);
      const along = Math.atan2(rock.vy, rock.vx);
      pen.rotate(along);
      pen.scale(1 + falling * 1.4, 1 - falling * 0.45);
      pen.rotate(-along);
    }
    pen.rotate(rock.angle);
    pen.globalAlpha = seen * (0.6 + 0.4 * rock.depth);
    pen.beginPath();
    rock.shape.forEach((reach, index) => {
      const a = (index / rock.shape.length) * Math.PI * 2;
      const x = Math.cos(a) * r * reach;
      const y = Math.sin(a) * r * reach * 0.82;
      if (index) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    });
    pen.closePath();
    // Lit on the side facing the black hole's glow, dark on the far side.
    const body = pen.createRadialGradient(lx * r * 0.45, ly * r * 0.45, r * 0.05, 0, 0, r * 1.15);
    const lit = Math.round(120 + 70 * rock.depth);
    body.addColorStop(0, `rgb(${lit}, ${lit}, ${lit + 6})`);
    body.addColorStop(0.5, "rgb(52, 52, 58)");
    body.addColorStop(1, "rgb(10, 10, 12)");
    pen.fillStyle = body;
    pen.fill();
    pen.save();
    pen.clip();
    for (const [cx, cy, size] of rock.craters) {
      const x = cx * r;
      const y = cy * r;
      const cr = size * r;
      pen.fillStyle = "rgba(0, 0, 0, 0.35)";
      pen.beginPath();
      pen.arc(x, y, cr, 0, Math.PI * 2);
      pen.fill();
      // The crater's far rim catches the light.
      pen.strokeStyle = "rgba(220, 222, 230, 0.22)";
      pen.lineWidth = Math.max(0.6, cr * 0.25);
      pen.beginPath();
      pen.arc(x, y, cr, toLight + Math.PI - 1.1, toLight + Math.PI + 1.1);
      pen.stroke();
    }
    pen.restore();
    // A bright rim along the lit edge.
    pen.beginPath();
    rock.shape.forEach((reach, index) => {
      const a = (index / rock.shape.length) * Math.PI * 2;
      const x = Math.cos(a) * r * reach;
      const y = Math.sin(a) * r * reach * 0.82;
      if (index) pen.lineTo(x, y);
      else pen.moveTo(x, y);
    });
    pen.closePath();
    const rim = pen.createLinearGradient(lx * r, ly * r, -lx * r, -ly * r);
    rim.addColorStop(0, "rgba(240, 242, 248, 0.7)");
    rim.addColorStop(0.45, "rgba(240, 242, 248, 0)");
    pen.strokeStyle = rim;
    pen.lineWidth = Math.max(0.8, r * 0.07);
    pen.stroke();
    pen.restore();
  }

  function loop(now: number) {
    draw(now);
    frame = requestAnimationFrame(loop);
  }

  function onVisibility() {
    cancelAnimationFrame(frame);
    if (!document.hidden && !isStill) {
      last = performance.now();
      frame = requestAnimationFrame(loop);
    }
  }

  resize();
  // The black hole's place can settle after fonts and pictures load.
  checkCalm();

  /** Starts (or restarts) the animation if it should be running but isn't. */
  function ensureRunning() {
    if (isStill || document.hidden) return;
    cancelAnimationFrame(frame);
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  const settle = setInterval(() => {
    findHole();
    checkCalm();
  }, 500);
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", onVisibility);
  if (isStill) draw(performance.now());
  else frame = requestAnimationFrame(loop);

  // Reaching this page by a client-side route change can paint the canvas a
  // frame before the layout has settled, which left the scene blank until a
  // manual refresh. Re-measure and make sure the loop is alive a few times just
  // after mount, and once the window's own load finishes.
  const kicks = [50, 200, 600, 1200].map((ms) =>
    window.setTimeout(() => {
      resize();
      ensureRunning();
      if (isStill) draw(performance.now());
    }, ms),
  );
  const onLoad = () => {
    resize();
    ensureRunning();
  };
  if (document.readyState !== "complete") window.addEventListener("load", onLoad, { once: true });

  return () => {
    cancelAnimationFrame(frame);
    clearInterval(settle);
    kicks.forEach((id) => clearTimeout(id));
    window.removeEventListener("load", onLoad);
    window.removeEventListener("resize", resize);
    document.removeEventListener("visibilitychange", onVisibility);
  };
}

function between([low, high]: readonly [number, number], t: number) {
  return low + (high - low) * t;
}

/** Numbers that look random but are the same on every visit. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
