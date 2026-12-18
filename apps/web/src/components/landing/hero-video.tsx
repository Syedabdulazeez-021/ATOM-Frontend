"use client";

import { useEffect, useRef, useState } from "react";
import { prefersLessMotion } from "@/lib/preferences";
import s from "./landing.module.css";

/** The original, used only when the copies in `public/landing` are missing. */
const HERO_VIDEO_FALLBACK =
  "https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260818_072341_50851634-bbc3-4c33-9acc-7647d4db44aa.mp4";

/** How long one round of the video melts into the next, in seconds. Matches the CSS. */
const MELT = 1.6;

/**
 * The moving background. The still picture shows at once, and the video fades
 * in over it once it can play. The small copies on this website come first;
 * the original link is the last resort, for when they aren't here yet.
 *
 * The video's last picture doesn't match its first, so a plain loop jumps every
 * ten seconds. Two players take turns instead: shortly before one ends, the
 * other starts and fades in on top.
 */
export function HeroVideo() {
  const players = useRef<(HTMLVideoElement | null)[]>([null, null]);
  const [canMove, setCanMove] = useState(false);

  // Only the picture for people who asked for less motion or to save data.
  useEffect(() => {
    const saveData = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection
      ?.saveData;
    if (prefersLessMotion() || saveData) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- only known in the browser
    setCanMove(true);
  }, []);

  useEffect(() => {
    const [a, b] = players.current;
    if (!canMove || !a || !b) return;
    let now = a;
    let next = b;
    let isMelting = false;
    let timer = 0;

    const isOutOfSight = () => document.hidden || window.scrollY > window.innerHeight * 1.1;
    const play = (video: HTMLVideoElement) => void video.play().catch(() => {});

    const finish = () => {
      // The old one is fully covered: put it away, ready for its next turn.
      now.pause();
      now.currentTime = 0;
      delete now.dataset.on;
      delete next.dataset.top;
      [now, next] = [next, now];
      isMelting = false;
    };
    const onTime = (event: Event) => {
      if (event.target !== now || isMelting || !now.duration) return;
      if (now.duration - now.currentTime > MELT + 0.3 || next.readyState < 3) return;
      isMelting = true;
      next.currentTime = 0;
      next.dataset.top = "";
      next.dataset.on = "";
      play(next);
      timer = window.setTimeout(finish, MELT * 1000 + 60);
    };
    // Only if the second player wasn't ready in time: start over, as a plain loop would.
    const onEnded = (event: Event) => {
      if (event.target !== now || isMelting) return;
      now.currentTime = 0;
      play(now);
    };
    const onPlaying = () => {
      now.dataset.on = "";
    };
    // Rest while the tab is hidden, or once the page has scrolled past the video.
    const onSight = () => {
      if (isOutOfSight()) {
        if (!now.paused) now.pause();
      } else if (now.paused && !isMelting) play(now);
    };
    // If the browser held back autoplay, start on the first click or key press.
    const onFirstTouch = () => {
      if (!isOutOfSight() && now.paused) play(now);
    };

    for (const video of [a, b]) {
      video.addEventListener("timeupdate", onTime);
      video.addEventListener("ended", onEnded);
    }
    a.addEventListener("playing", onPlaying);
    window.addEventListener("scroll", onSight, { passive: true });
    document.addEventListener("visibilitychange", onSight);
    window.addEventListener("pointerdown", onFirstTouch, { once: true });
    window.addEventListener("keydown", onFirstTouch, { once: true });
    onSight();
    return () => {
      window.clearTimeout(timer);
      for (const video of [a, b]) {
        video.pause();
        video.removeEventListener("timeupdate", onTime);
        video.removeEventListener("ended", onEnded);
      }
      a.removeEventListener("playing", onPlaying);
      window.removeEventListener("scroll", onSight);
      document.removeEventListener("visibilitychange", onSight);
      window.removeEventListener("pointerdown", onFirstTouch);
      window.removeEventListener("keydown", onFirstTouch);
    };
  }, [canMove]);

  return (
    <>
      <div className={s.poster} />
      {canMove &&
        [0, 1].map((i) => (
          <video
            key={i}
            ref={(video) => {
              players.current[i] = video;
            }}
            muted
            playsInline
            preload="auto"
            className={s.video}
          >
            {/* 60 pictures a second (the in-between ones filled in) at full size, so
                the motion looks smooth on modern screens. H.264 comes first, as
                every browser plays it. The original (hero.mp4) is HEVC, which some
                can't, so on its own it would leave only the still picture. */}
            <source src="/landing/hero-60.mp4" type='video/mp4; codecs="avc1.64002a"' />
            <source src="/landing/hero-hq.mp4" type='video/mp4; codecs="avc1.640029"' />
            <source src="/landing/hero.mp4" type='video/mp4; codecs="hvc1.1.6.L120.90"' />
            <source src={HERO_VIDEO_FALLBACK} type="video/mp4" />
          </video>
        ))}
    </>
  );
}
