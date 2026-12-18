"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Image from "next/image";
import { Maximize2, X } from "lucide-react";
import { prefersLessMotion } from "@/lib/preferences";
import s from "./sections.module.css";

/** How long the cursor rests on a picture before it opens, in milliseconds. */
const REST = 1200;
const CLOSING = 320;

const screens = [
  {
    src: "/landing/sections/conversations.webp",
    w: 1600,
    h: 1000,
    alt: "The ATOM app with earlier conversations on the left, the chat in the middle and the work on the right",
    title: "The whole app",
    text: "Earlier conversations on the left, the chat in the middle, and the work as it happens on the right.",
  },
  {
    src: "/landing/sections/plan.webp",
    w: 1390,
    h: 1260,
    alt: "A plan of six tasks with Approve, Edit and Cancel buttons",
    title: "Approve the plan",
    text: "ATOM splits your goal into tasks. Change any of them. Nothing starts until you approve.",
  },
  {
    src: "/landing/sections/work.webp",
    w: 702,
    h: 1700,
    alt: "The Work tab, where each task is a small planet",
    title: "Watch the work",
    text: "Each task is a small planet. See what's running, what's waiting and what's done.",
  },
  {
    src: "/landing/sections/understood.webp",
    w: 702,
    h: 1460,
    alt: "The Understood tab with goal, decisions and assumptions",
    title: "Correct what it understood",
    text: "Your goal, what's decided and what's still open. Fix anything with the pencil.",
  },
];

/**
 * Pictures of the app. Rest the cursor on one for a moment, or click or tap it,
 * and it grows out of its place until it fills the screen. Moving away, a click,
 * scrolling or Escape puts it back.
 */
export function ScreenGallery() {
  const [open, setOpen] = useState<number | null>(null);
  const thumbs = useRef<(HTMLButtonElement | null)[]>([]);
  const timer = useRef(0);
  /** After closing under the cursor, that picture waits until the cursor has left it. */
  const resting = useRef<number | null>(null);

  // While the page scrolls, a picture passing under the cursor must not open.
  useEffect(() => {
    const onScroll = () => {
      window.clearTimeout(timer.current);
      timer.current = 0;
      thumbs.current.forEach((el) => el?.removeAttribute("data-resting"));
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.clearTimeout(timer.current);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const stopWaiting = () => {
    window.clearTimeout(timer.current);
    timer.current = 0;
  };

  function show(index: number) {
    stopWaiting();
    thumbs.current[index]?.removeAttribute("data-resting");
    setOpen(index);
  }

  function onClosed(x: number, y: number) {
    const box = open === null ? null : thumbs.current[open]?.getBoundingClientRect();
    const isUnder = !!box && x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    resting.current = isUnder ? open : null;
    setOpen(null);
  }

  const thumb = (index: number, sizes: string) => {
    const screen = screens[index];
    return (
      <button
        ref={(el) => {
          thumbs.current[index] = el;
        }}
        type="button"
        className={`${s.frame} glass-panel`}
        aria-label={`Enlarge: ${screen.title}`}
        data-open={open === index || undefined}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" || timer.current || resting.current === index || open !== null) return;
          event.currentTarget.setAttribute("data-resting", "");
          timer.current = window.setTimeout(() => show(index), REST);
        }}
        onPointerLeave={(event) => {
          stopWaiting();
          event.currentTarget.removeAttribute("data-resting");
          if (open === null) resting.current = null;
        }}
        onClick={() => show(index)}
      >
        {index === 0 && (
          <span className={s.bar} aria-hidden="true">
            <span />
            <span />
            <span />
          </span>
        )}
        <Image src={screen.src} width={screen.w} height={screen.h} alt={screen.alt} sizes={sizes} className={s.shot} />
        <span className={s["rest-hint"]} aria-hidden="true">
          <Maximize2 />
        </span>
        <span className={s["rest-line"]} style={{ "--rest": `${REST}ms` } as CSSProperties} aria-hidden="true" />
      </button>
    );
  };

  return (
    <>
      <div data-scene="through" className={s.tilt}>
        <div className={s.screen}>{thumb(0, "(max-width: 900px) 92vw, 1160px")}</div>
      </div>
      <div className={s.gallery}>
        {screens.slice(1).map((screen, i) => (
          <figure
            key={screen.src}
            data-reveal
            className={`${s.reveal} ${s.lift} ${s["gallery-item"]}`}
            style={{ "--i": i } as CSSProperties}
          >
            {thumb(i + 1, "(max-width: 900px) 92vw, 520px")}
            <figcaption>{screen.title}</figcaption>
          </figure>
        ))}
      </div>
      {open !== null && <BigScreen screen={screens[open]} from={() => thumbs.current[open]} onClosed={onClosed} />}
    </>
  );
}

function BigScreen({
  screen,
  from,
  onClosed,
}: {
  screen: (typeof screens)[number];
  from: () => HTMLElement | null | undefined;
  onClosed: (x: number, y: number) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const picture = useRef<HTMLDivElement>(null);
  const isClosing = useRef(false);
  const cursor = useRef({ x: -1, y: -1 });
  const start = useRef<{ x: number; y: number } | null>(null);

  /** The move that takes the big picture to where the small one is. */
  function toThumb() {
    const small = from()?.getBoundingClientRect();
    const big = picture.current?.getBoundingClientRect();
    if (!small || !big || !big.width) return "scale(0.9)";
    const x = small.left + small.width / 2 - (big.left + big.width / 2);
    // Tall pictures are cut off at the bottom in the gallery, so line up the tops.
    const ratio = small.width / big.width;
    const y = small.top - big.top - (big.height * (1 - ratio)) / 2;
    return `translate(${x}px, ${y}px) scale(${ratio})`;
  }

  useEffect(() => {
    const element = dialog.current;
    if (!element || element.open) return;
    element.showModal();
    element.focus();
    if (prefersLessMotion()) return;
    picture.current?.animate(
      [
        { transform: toThumb(), opacity: 0.4 },
        { opacity: 1, offset: 0.35 },
        { transform: "none", opacity: 1 },
      ],
      { duration: 620, easing: "cubic-bezier(0.16, 1, 0.3, 1)" },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, as it opens
  }, []);

  function close() {
    if (isClosing.current) return;
    isClosing.current = true;
    const done = () => {
      dialog.current?.close();
      onClosed(cursor.current.x, cursor.current.y);
    };
    if (prefersLessMotion() || !picture.current) return done();
    dialog.current?.setAttribute("data-closing", "");
    picture.current.animate([{ transform: "none", opacity: 1 }, { opacity: 1, offset: 0.6 }, { transform: toThumb(), opacity: 0 }], {
      duration: CLOSING,
      easing: "cubic-bezier(0.4, 0, 0.2, 1)",
      fill: "forwards",
    });
    window.setTimeout(done, CLOSING);
  }

  return (
    <dialog
      ref={dialog}
      tabIndex={-1}
      className={s.big}
      data-tall={screen.h > screen.w || undefined}
      aria-label={screen.title}
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={close}
      onWheel={close}
      onPointerMove={(event) => {
        cursor.current = { x: event.clientX, y: event.clientY };
        if (event.pointerType !== "mouse") return;
        start.current ??= { x: event.clientX, y: event.clientY };
        const box = picture.current?.getBoundingClientRect();
        if (!box) return;
        const isInside =
          event.clientX >= box.left && event.clientX <= box.right && event.clientY >= box.top && event.clientY <= box.bottom;
        // A small movement outside the picture is fine. Really moving away closes it.
        const moved = Math.hypot(event.clientX - start.current.x, event.clientY - start.current.y);
        if (isInside) start.current = { x: event.clientX, y: event.clientY };
        else if (moved > 90 && !(event.target as Element).closest("button, p")) close();
      }}
    >
      <div ref={picture} className={s["big-picture"]} style={{ "--w": screen.w, "--h": screen.h } as CSSProperties}>
        {/* The original file, so the big view is as sharp as it can be. */}
        <Image src={screen.src} width={screen.w} height={screen.h} alt={screen.alt} unoptimized loading="eager" />
      </div>
      <div className={s["big-text"]}>
        <p>{screen.title}</p>
        <p>{screen.text}</p>
      </div>
      <button type="button" className={s["big-close"]} aria-label="Close">
        <X aria-hidden="true" />
      </button>
    </dialog>
  );
}
