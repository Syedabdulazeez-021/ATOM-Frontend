/**
 * What the space scene should feel like right now. The chat and the live tasks
 * write to it, and the black hole reads it for every frame it draws.
 * CSS can react as well, through `data-mood` on the <html> element.
 */
export type Mood = "idle" | "working" | "thinking";

const FLASH_MS = 1400;

let working = false;
let thinking = false;
let flashedAt = -Infinity;

/** ATOM has tasks running. */
export function setWorking(value: boolean) {
  working = value;
  update();
}

/** ATOM is writing a reply. */
export function setThinking(value: boolean) {
  thinking = value;
  update();
}

/** Makes the black hole flare up once. */
export function flare() {
  flashedAt = performance.now();
}

/** `energy` and `flash` both go from 0 (calm) to 1. */
export function readSpace(now: number): { energy: number; flash: number } {
  const age = (now - flashedAt) / FLASH_MS;
  const isFlashing = age > 0 && age < 1;
  return {
    energy: thinking ? 1 : working ? 0.35 : 0,
    flash: isFlashing ? Math.min(age / 0.15, 1) * (1 - age) : 0,
  };
}

/** For effects started from code. CSS has `motion-safe:` for this. */
export function prefersLessMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function update() {
  const mood: Mood = thinking ? "thinking" : working ? "working" : "idle";
  document.documentElement.dataset.mood = mood;
}
