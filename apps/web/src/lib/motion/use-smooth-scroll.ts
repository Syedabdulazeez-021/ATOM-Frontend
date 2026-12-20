"use client";

import { useEffect } from "react";
import { prefersLessMotion } from "@/lib/preferences";

/** How quickly the page catches up with the wheel. Lower floats longer. */
const CATCH_UP = 7.5;

/**
 * Makes the mouse wheel glide: each notch moves a goal, and the page eases
 * towards it, so it speeds up softly and comes to rest softly.
 *
 * Only the wheel is changed. Touch, the keyboard, the scroll bar and links keep
 * the browser's own scrolling, and take over at once when they are used. People
 * who ask for less motion get normal scrolling.
 */
export function useSmoothScroll() {
  useEffect(() => {
    if (prefersLessMotion()) return;
    let goal = 0;
    let at = 0;
    let frame = 0;
    let last = 0;

    const stop = () => {
      cancelAnimationFrame(frame);
      frame = 0;
    };
    const end = () => document.documentElement.scrollHeight - window.innerHeight;

    const move = (now: number) => {
      // Something else moved the page, like the scroll bar: let it.
      if (Math.abs(window.scrollY - at) > 3) return stop();
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      at += (goal - at) * (1 - Math.exp(-CATCH_UP * dt));
      const isThere = Math.abs(goal - at) < 0.4;
      if (isThere) at = goal;
      window.scrollTo({ top: at, behavior: "instant" });
      frame = isThere ? 0 : requestAnimationFrame(move);
    };

    const onWheel = (event: WheelEvent) => {
      // Leave zooming, sideways scrolling, pop-ups and inner scroll areas alone.
      if (event.defaultPrevented || event.ctrlKey || event.shiftKey) return;
      if (Math.abs(event.deltaX) > Math.abs(event.deltaY)) return;
      if (document.querySelector("dialog[open]") || scrollsInside(event)) return;
      event.preventDefault();
      const unit = event.deltaMode === 1 ? 32 : event.deltaMode === 2 ? window.innerHeight : 1;
      if (!frame) {
        at = goal = window.scrollY;
        last = performance.now();
        frame = requestAnimationFrame(move);
      }
      goal = Math.min(end(), Math.max(0, goal + event.deltaY * unit));
    };

    window.addEventListener("wheel", onWheel, { passive: false });
    window.addEventListener("pointerdown", stop);
    window.addEventListener("keydown", stop);
    return () => {
      stop();
      window.removeEventListener("wheel", onWheel);
      window.removeEventListener("pointerdown", stop);
      window.removeEventListener("keydown", stop);
    };
  }, []);
}

/** Whether something under the cursor can still scroll by itself in this direction. */
function scrollsInside(event: WheelEvent) {
  for (const el of event.composedPath()) {
    if (el === document.body) return false;
    if (!(el instanceof HTMLElement) || el.scrollHeight <= el.clientHeight + 1) continue;
    if (!/auto|scroll/.test(getComputedStyle(el).overflowY)) continue;
    const room = event.deltaY > 0 ? el.scrollHeight - el.clientHeight - el.scrollTop : el.scrollTop;
    if (room > 1) return true;
  }
  return false;
}
