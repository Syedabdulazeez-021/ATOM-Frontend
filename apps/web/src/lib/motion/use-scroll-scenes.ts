"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { prefersLessMotion } from "@/lib/preferences";

/**
 * Scroll-driven motion without a library.
 *
 * Inside `root`, every element with a `data-scene` attribute gets a CSS
 * variable `--p` that runs from 0 to 1 as the page scrolls past it. CSS then
 * turns that number into movement: a pen line that draws itself, words that
 * light up one by one, a light that grows brighter.
 *
 * - `data-scene="through"`: 0 when the top of the element enters at the
 *   bottom of the screen, 1 when its bottom leaves at the top.
 * - `data-scene="enter"`: 0 when it enters at the bottom, 1 when its top
 *   reaches 35% from the top. Good for things that should finish early.
 * - `data-scene="pin"`: for a tall box with a sticky child. 0 when its top
 *   reaches the top of the screen, 1 when its bottom reaches the bottom.
 *
 * `--p` glides to its place instead of jumping with every notch of the mouse
 * wheel, so scroll-driven movement looks fluid.
 *
 * Every element with `data-play` gets `data-playing` while it is in view, for
 * movement that runs by itself, like a short film. It starts over each time the
 * element comes back.
 *
 * Every element with `data-reveal` gets `data-shown` the first time it comes
 * into view, so CSS can slide it in. Give it `style={{ "--i": n }}` to delay
 * it after its neighbours.
 *
 * People who ask for less motion get every scene finished and every part shown.
 */
export function useScrollScenes(root: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const reduced = { matches: prefersLessMotion() };
    const scenes = [...host.querySelectorAll<HTMLElement>("[data-scene]")];
    const reveals = [...host.querySelectorAll<HTMLElement>("[data-reveal]")];
    const films = [...host.querySelectorAll<HTMLElement>("[data-play]")];

    if (reduced.matches) {
      scenes.forEach((el) => el.style.setProperty("--p", "1"));
      reveals.forEach((el) => el.setAttribute("data-shown", ""));
      films.forEach((el) => el.setAttribute("data-playing", ""));
      host.setAttribute("data-still", "");
      return;
    }

    const watcher = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          entry.target.setAttribute("data-shown", "");
          watcher.unobserve(entry.target);
        }
      },
      { rootMargin: "0px 0px -4% 0px", threshold: 0.05 },
    );
    reveals.forEach((el) => watcher.observe(el));

    const projector = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.intersectionRatio >= 0.4) entry.target.setAttribute("data-playing", "");
          else if (!entry.isIntersecting) entry.target.removeAttribute("data-playing");
        }
      },
      { threshold: [0, 0.4] },
    );
    films.forEach((el) => projector.observe(el));

    const now = scenes.map(() => -1);
    let frame = 0;
    let last = 0;
    const update = (time: number) => {
      const vh = window.innerHeight;
      // After a rest, start from one normal picture's worth of time.
      const dt = last ? Math.min((time - last) / 1000, 0.05) : 1 / 60;
      const glide = 1 - Math.exp(-dt * 16);
      // Read every place first, then write, so the browser measures only once.
      const targets = scenes.map((el) => {
        const box = el.getBoundingClientRect();
        const mode = el.dataset.scene;
        let p: number;
        if (mode === "pin") {
          const room = box.height - vh;
          p = room > 0 ? -box.top / room : box.top <= 0 ? 1 : 0;
        } else if (mode === "enter") {
          p = (vh - box.top) / (vh * 0.65);
        } else {
          p = (vh - box.top) / (vh + box.height);
        }
        return Math.min(1, Math.max(0, p));
      });
      let isMoving = false;
      targets.forEach((target, i) => {
        if (now[i] === target) return;
        const gap = target - now[i];
        const isThere = now[i] < 0 || Math.abs(gap) < 0.0005;
        now[i] = isThere ? target : now[i] + gap * glide;
        if (!isThere) isMoving = true;
        scenes[i].style.setProperty("--p", now[i].toFixed(4));
      });
      last = isMoving ? time : 0;
      frame = isMoving ? requestAnimationFrame(update) : 0;
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
      projector.disconnect();
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [root]);
}

/**
 * Which of `count` equal steps a pinned scene is on, from 0. Changes only when
 * the step changes, so React redraws rarely.
 */
export function usePinnedStep(scene: RefObject<HTMLElement | null>, count: number) {
  const [step, setStep] = useState(0);
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const room = box.height - window.innerHeight;
      const p = room > 0 ? Math.min(1, Math.max(0, -box.top / room)) : 0;
      setStep(Math.min(count - 1, Math.floor(p * count)));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scene, count]);

  /** Scrolls so the scene shows step `index`, in its middle. */
  function goTo(index: number) {
    const el = scene.current;
    if (!el) return;
    const top = el.getBoundingClientRect().top + window.scrollY;
    const room = el.offsetHeight - window.innerHeight;
    const smooth = !prefersLessMotion();
    window.scrollTo({ top: top + (room * (index + 0.5)) / count, behavior: smooth ? "smooth" : "auto" });
  }

  return { step, goTo };
}

/**
 * Plays `count` steps by itself, like a video: forward while the scene fills
 * the screen, and quickly backward when the page scrolls on, in either
 * direction. Coming back plays it again.
 */
export function usePlayedSteps(
  scene: RefObject<HTMLElement | null>,
  count: number,
  { forward = 850, backward = 130 } = {},
) {
  const [step, setStep] = useState(0);
  const at = useRef(0);
  useEffect(() => {
    const el = scene.current;
    if (!el) return;
    const show = (next: number) => {
      at.current = next;
      setStep(next);
    };
    if (prefersLessMotion()) {
      show(count - 1);
      return;
    }
    let isOn = false;
    let frame = 0;
    let timer = 0;
    const tick = () => {
      const next = at.current + (isOn ? 1 : -1);
      if (next < 0 || next > count - 1) return;
      show(next);
      timer = window.setTimeout(tick, isOn ? forward : backward);
    };
    const check = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      const vh = window.innerHeight;
      // Where the scene doesn't hold still (phones), its end stays readable for longer.
      const isHeld = box.height > vh * 1.6;
      const fills = box.top < vh * 0.3 && box.bottom > vh * (isHeld ? 0.78 : 0.35);
      if (fills === isOn) return;
      isOn = fills;
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, isOn ? 500 : 0);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(check);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(timer);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [scene, count, forward, backward]);
  return step;
}

/** Splits a sentence into words for the "light up word by word" effect. */
export function words(text: string) {
  return text.split(/(\s+)/).filter((part) => part.trim().length > 0);
}
