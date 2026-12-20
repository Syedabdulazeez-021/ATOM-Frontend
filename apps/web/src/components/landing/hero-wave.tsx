"use client";

import { useEffect, useRef } from "react";
import { prefersLessMotion } from "@/lib/preferences";
import s from "./hero-wave.module.css";

/**
 * The small atoms behind the whole landing page.
 *
 * They fill the full screen and drift like one slow wave. The cursor pushes
 * them apart, and they spring back. They stay behind the page all the way
 * down, a little dimmer, and drift past at different speeds so the page has
 * depth. At an element marked `data-gather` they come together into a ring of
 * light: ATOM's own mark.
 *
 * Drawn with WebGL in a single call, so thousands of atoms stay smooth. Purely
 * decorative, and it never takes pointer events. People who ask for less motion
 * get one still picture.
 *
 * `reactTo="click"` leaves them alone until someone clicks or taps: then those
 * nearby pop outward once, light up and settle back.
 *
 * The space behind is black. A soft light shows only around atoms that are being
 * moved or popped, and fades once they are left alone.
 */
export function HeroWave({ className, reactTo = "move" }: { className?: string; reactTo?: "move" | "click" }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const light = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const element = canvas.current;
    if (!element || !light.current) return;
    return startAtoms(element, light.current, reactTo);
  }, [reactTo]);

  return (
    <div aria-hidden="true" className={className}>
      <div ref={light} className={s.light} />
      <canvas ref={canvas} className={s.canvas} />
    </div>
  );
}

/** Numbers kept for each atom, side by side in one array. */
const STRIDE = 12;
const HX = 0; // home, 0..1 across
const HY = 1; // home, 0..1 down
const DEPTH = 2; // 0 far, 1 near
const PHASE = 3;
const SIZE = 4;
const LIGHT = 5;
const OX = 6; // how far it is from home right now, and how fast it moves
const OY = 7;
const VX = 8;
const VY = 9;
const ANGLE = 10; // its place in the ring
const RING = 11; // how far from the ring's line, or OUT when it stays outside
const OUT = 9;

/** How the cursor and the springs feel. */
const REACH = 200;
const PUSH = 6200;
const SPRING = 34;
const DAMPING = 6.4;

/** How a click feels: how far it reaches, how hard it throws, how long it glows. */
const POP_REACH = 260;
const POP = 1500;
const POP_SECONDS = 0.9;

/** The share of atoms lit on the landing page's first screen. The video there has
    white dots of its own, so the rest come in while scrolling past it. */
const FIRST_SCREEN = 0.16;

const VERTEX = `
attribute vec4 a;
uniform vec2 u;
uniform float d;
varying float v;
void main() {
  gl_Position = vec4(a.x / u.x * 2.0 - 1.0, 1.0 - a.y / u.y * 2.0, 0.0, 1.0);
  gl_PointSize = a.z * d * 6.0;
  v = a.w;
}`;

const FRAGMENT = `
precision mediump float;
varying float v;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = 1.0 - smoothstep(0.22, 0.40, r);
  float halo = max(0.0, 1.0 - r);
  float light = v * (core + halo * halo * 0.22);
  gl_FragColor = vec4(vec3(0.89, 0.92, 0.98) * light, light);
}`;

function startAtoms(canvas: HTMLCanvasElement, light: HTMLDivElement, reactTo: "move" | "click") {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return;

  const lessMotion = prefersLessMotion();
  const isSmall = window.matchMedia("(max-width: 640px)").matches;
  // About a third fewer on the account pages, where they share the sky with asteroids.
  const count = reactTo === "click" ? (isSmall ? 620 : 1800) : isSmall ? 950 : 2800;
  const atoms = createAtoms(count, isSmall);
  const vertices = new Float32Array(count * 4);

  let width = 1;
  let height = 1;
  let density = 1;
  let frame = 0;
  let last = 0;
  let lastScroll = window.scrollY;
  let gather = 0;
  const ring = { x: 0, y: 0, r: 1 };
  const pop = { x: 0, y: 0, age: POP_SECONDS, isNew: false };
  const pointer = { x: 0, y: 0, strength: 0, isOver: false };
  /** The light around moved atoms: `energy` grows with movement and fades at rest. */
  const glow = { x: 0, y: 0, energy: 0 };
  // Only on the landing page itself. It can still be in the document, hidden, behind others.
  const gatherAt = canvas.parentElement?.parentElement?.querySelector<HTMLElement>("[data-gather]") ?? null;

  let uSize: WebGLUniformLocation | null = null;
  let uDensity: WebGLUniformLocation | null = null;

  function setUp() {
    const program = gl!.createProgram()!;
    for (const [type, source] of [
      [gl!.VERTEX_SHADER, VERTEX],
      [gl!.FRAGMENT_SHADER, FRAGMENT],
    ] as const) {
      const shader = gl!.createShader(type)!;
      gl!.shaderSource(shader, source);
      gl!.compileShader(shader);
      gl!.attachShader(program, shader);
    }
    gl!.bindAttribLocation(program, 0, "a");
    gl!.linkProgram(program);
    gl!.useProgram(program);
    uSize = gl!.getUniformLocation(program, "u");
    uDensity = gl!.getUniformLocation(program, "d");
    gl!.bindBuffer(gl!.ARRAY_BUFFER, gl!.createBuffer());
    gl!.bufferData(gl!.ARRAY_BUFFER, vertices.byteLength, gl!.DYNAMIC_DRAW);
    gl!.enableVertexAttribArray(0);
    gl!.vertexAttribPointer(0, 4, gl!.FLOAT, false, 0, 0);
    gl!.enable(gl!.BLEND);
    gl!.blendFunc(gl!.ONE, gl!.ONE_MINUS_SRC_ALPHA);
    gl!.clearColor(0, 0, 0, 0);
  }

  function resize() {
    density = Math.min(window.devicePixelRatio || 1, 2);
    width = canvas.clientWidth || 1;
    height = canvas.clientHeight || 1;
    canvas.width = Math.round(width * density);
    canvas.height = Math.round(height * density);
    gl!.viewport(0, 0, canvas.width, canvas.height);
    if (lessMotion) draw(0, 0);
  }

  function draw(time: number, dt: number) {
    const scroll = window.scrollY;
    const moved = scroll - lastScroll;
    lastScroll = scroll;

    // Full light on the first screen, calmer behind the words further down.
    const past = clamp(scroll / (height * 0.9));
    const strength = 1 - past * 0.5;
    const lit = reactTo === "click" ? 2 : FIRST_SCREEN + past * (1.1 - FIRST_SCREEN);

    // How much the atoms have come together into the ring.
    let target = 0;
    if (gatherAt && !lessMotion) {
      const box = gatherAt.getBoundingClientRect();
      target = clamp((height * 0.95 - box.top) / (height * 0.45));
      ring.x = box.left + box.width / 2;
      ring.y = box.top + box.height / 2;
      ring.r = Math.min(width * 0.44, Math.max(box.height * 0.62, height * 0.32));
    }
    gather += (target - gather) * (1 - Math.exp(-dt * 3.2));
    const pull = gather * gather * (3 - 2 * gather);

    if (!pointer.isOver) pointer.strength *= Math.exp(-dt * 5);
    const isPushing = pointer.strength > 0.01;
    pop.age = pop.isNew ? 0 : pop.age + dt;
    const isPopping = pop.age < POP_SECONDS;
    const popLight = isPopping ? (1 - pop.age / POP_SECONDS) ** 2 : 0;
    glow.energy *= Math.exp(-dt * 1.9);
    if (reactTo === "click" ? isPopping : glow.energy > 0.005) {
      const isClick = reactTo === "click";
      const ease = isClick ? 1 : 1 - Math.exp(-dt * 11);
      glow.x += ((isClick ? pop.x : pointer.x) - glow.x) * ease;
      glow.y += ((isClick ? pop.y : pointer.y) - glow.y) * ease;
      const size = isClick ? 0.55 + 0.6 * (1 - popLight) : 1;
      light.style.transform = `translate3d(${glow.x}px, ${glow.y}px, 0) scale(${size})`;
      light.style.opacity = String(isClick ? popLight : glow.energy);
    } else light.style.opacity = "0";
    // Scrolling tugs at the atoms; near ones feel it more.
    const tug = Math.max(-90, Math.min(90, moved)) * 2.2;
    const damping = Math.exp(-DAMPING * dt);
    const tall = height * 1.16;

    for (let i = 0; i < count; i++) {
      const at = i * STRIDE;
      const depth = atoms[at + DEPTH];
      const phase = atoms[at + PHASE];

      // Home: a place on a slow wave that covers the whole screen.
      const u = atoms[at + HX];
      const swell = Math.sin(u * 7.5 + time * 0.55 + atoms[at + HY] * 2.4);
      let hx = u * width * 1.08 - width * 0.04 + Math.sin(time * 0.32 + phase) * 16 * depth;
      // Near atoms pass by faster than far ones. They come back in at the other edge.
      let down = atoms[at + HY] * tall - scroll * (0.05 + depth * 0.16);
      down -= Math.floor(down / tall) * tall;
      let hy = down - height * 0.08 + swell * (16 + depth * 34) + Math.sin(time * 0.7 + phase) * 7;
      let shine = atoms[at + LIGHT] * (0.62 + 0.38 * swell) * strength;

      if (pull > 0.001) {
        const off = atoms[at + RING];
        if (off === OUT) {
          shine *= 1 - pull * 0.35;
        } else {
          const angle = atoms[at + ANGLE] + time * 0.05;
          const radius = ring.r * (1 + off);
          hx += (ring.x + Math.cos(angle) * radius - hx) * pull;
          hy += (ring.y + Math.sin(angle) * radius - hy) * pull;
          // Brightest at the top right, like the light in the logo.
          const bright = 0.28 + 0.72 * Math.pow(0.5 + 0.5 * Math.cos(angle + Math.PI / 4), 2);
          shine += (bright * (0.35 + depth * 0.65) - shine) * pull;
        }
      }

      let ox = atoms[at + OX];
      let oy = atoms[at + OY];
      let vx = atoms[at + VX];
      let vy = atoms[at + VY];
      let near = 0;
      if (isPushing) {
        const dx = hx + ox - pointer.x;
        const dy = hy + oy - pointer.y;
        const far = dx * dx + dy * dy;
        if (far < REACH * REACH) {
          const distance = Math.sqrt(far) || 1;
          near = (1 - distance / REACH) * pointer.strength;
          const force = near * PUSH * (0.55 + depth * 0.6) * dt;
          vx += (dx / distance) * force;
          vy += (dy / distance) * force;
        }
      }
      if (isPopping) {
        const dx = hx + ox - pop.x;
        const dy = hy + oy - pop.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < POP_REACH) {
          const close = 1 - distance / POP_REACH;
          near = Math.max(near, close * popLight * 1.3);
          if (pop.isNew) {
            const throwBy = close * POP * (0.6 + depth * 0.6);
            vx += (dx / distance) * throwBy;
            vy += (dy / distance) * throwBy;
          }
        }
      }
      vy -= tug * depth;
      vx = (vx - ox * SPRING * dt) * damping;
      vy = (vy - oy * SPRING * dt) * damping;
      ox += vx * dt;
      oy += vy * dt;
      atoms[at + OX] = ox;
      atoms[at + OY] = oy;
      atoms[at + VX] = vx;
      atoms[at + VY] = vy;

      const shown = clamp((lit - i / count) * 12);
      const out = i * 4;
      vertices[out] = hx + ox;
      vertices[out + 1] = hy + oy;
      vertices[out + 2] = atoms[at + SIZE] * (1 + near * 0.9);
      vertices[out + 3] = Math.min(1, shine + near * 0.6) * shown;
    }

    pop.isNew = false;

    gl!.uniform2f(uSize, width, height);
    gl!.uniform1f(uDensity, density);
    gl!.bufferSubData(gl!.ARRAY_BUFFER, 0, vertices);
    gl!.clear(gl!.COLOR_BUFFER_BIT);
    gl!.drawArrays(gl!.POINTS, 0, count);
  }

  function loop(now: number) {
    // The same speed on every screen, and no jump after a pause.
    const dt = Math.min((now - last) / 1000, 0.04);
    last = now;
    draw(now / 1000, dt);
    frame = requestAnimationFrame(loop);
  }

  function start() {
    cancelAnimationFrame(frame);
    if (lessMotion || document.hidden || gl!.isContextLost()) return;
    last = performance.now();
    frame = requestAnimationFrame(loop);
  }

  function onMove(event: PointerEvent) {
    if (event.pointerType === "touch") return;
    if (glow.energy < 0.02) {
      glow.x = event.clientX;
      glow.y = event.clientY;
    }
    if (pointer.isOver) {
      const distance = Math.hypot(event.clientX - pointer.x, event.clientY - pointer.y);
      glow.energy = Math.min(1, glow.energy + distance / 420);
    }
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.isOver = true;
    pointer.strength = 1;
  }
  function onClick(event: PointerEvent) {
    pop.x = event.clientX;
    pop.y = event.clientY;
    pop.isNew = true;
  }
  const onLeave = () => {
    pointer.isOver = false;
  };
  const onLost = (event: Event) => {
    event.preventDefault();
    cancelAnimationFrame(frame);
  };
  const onRestored = () => {
    setUp();
    resize();
    start();
  };

  setUp();
  resize();
  start();

  const sizes = new ResizeObserver(resize);
  sizes.observe(canvas);
  const page = document.documentElement;
  if (reactTo === "click") window.addEventListener("pointerdown", onClick, { passive: true });
  else window.addEventListener("pointermove", onMove, { passive: true });
  page.addEventListener("pointerleave", onLeave);
  document.addEventListener("visibilitychange", start);
  canvas.addEventListener("webglcontextlost", onLost);
  canvas.addEventListener("webglcontextrestored", onRestored);

  return () => {
    cancelAnimationFrame(frame);
    sizes.disconnect();
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerdown", onClick);
    page.removeEventListener("pointerleave", onLeave);
    document.removeEventListener("visibilitychange", start);
    canvas.removeEventListener("webglcontextlost", onLost);
    canvas.removeEventListener("webglcontextrestored", onRestored);
  };
}

/** Spreads the atoms evenly over the whole screen, without rows or clumps. */
function createAtoms(count: number, isSmall: boolean) {
  const random = seeded(19);
  const atoms = new Float32Array(count * STRIDE);
  for (let i = 0; i < count; i++) {
    const at = i * STRIDE;
    // Mostly far and small, a few near and bright.
    const depth = Math.pow(random(), 2.2);
    atoms[at + HX] = (0.5 + i * 0.7548776662466927) % 1;
    atoms[at + HY] = (0.5 + i * 0.5698402909980532) % 1;
    atoms[at + DEPTH] = depth;
    atoms[at + PHASE] = random() * Math.PI * 2;
    atoms[at + SIZE] = (0.75 + depth * 1.75) * (isSmall ? 0.85 : 1);
    atoms[at + LIGHT] = 0.2 + random() * 0.32 + depth * 0.38;
    atoms[at + ANGLE] = random() * Math.PI * 2;
    // Two out of three join the ring, most of them close to its line.
    const spread = random() + random() + random() - 1.5;
    atoms[at + RING] = random() < 0.66 ? spread * Math.abs(spread) * 0.16 : OUT;
  }
  return atoms;
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/** Numbers that look random but are the same on every visit. */
function seeded(seed: number) {
  let value = seed;
  return () => {
    value = (Math.imul(value, 1664525) + 1013904223) >>> 0;
    return value / 4294967296;
  };
}
