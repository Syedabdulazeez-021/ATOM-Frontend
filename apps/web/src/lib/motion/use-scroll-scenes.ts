"use client";

import { useEffect, useState, type RefObject } from "react";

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
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const scenes = [...host.querySelectorAll<HTMLElement>("[data-scene]")];
    const reveals = [...host.querySelectorAll<HTMLElement>("[data-reveal]")];

    if (reduced.matches) {
      scenes.forEach((el) => el.style.setProperty("--p", "1"));
      reveals.forEach((el) => el.setAttribute("data-shown", ""));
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
      { rootMargin: "0px 0px -10% 0px", threshold: 0.12 },
    );
    reveals.forEach((el) => watcher.observe(el));

    let frame = 0;
    const update = () => {
      frame = 0;
      const vh = window.innerHeight;
      for (const el of scenes) {
        const box = el.getBoundingClientRect();
        if (box.bottom < -vh || box.top > vh * 2) continue;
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
        el.style.setProperty("--p", Math.min(1, Math.max(0, p)).toFixed(4));
      }
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(frame);
      watcher.disconnect();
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
    const smooth = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    window.scrollTo({ top: top + (room * (index + 0.5)) / count, behavior: smooth ? "smooth" : "auto" });
  }

  return { step, goTo };
}

/** Splits a sentence into words for the "light up word by word" effect. */
export function words(text: string) {
  return text.split(/(\s+)/).filter((part) => part.trim().length > 0);
}
