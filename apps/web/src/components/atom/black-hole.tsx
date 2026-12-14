"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { showBlackHole } from "@/components/atom/black-hole-renderer";
import { cn } from "@/lib/utils";
import glow from "../../../public/black-hole-glow.webp";
import picture from "../../../public/black-hole.webp";

/**
 * Decoration only. Shows a still picture first, then swaps in the moving one.
 * If the device can't draw the moving one, the picture stays and its glow pulses.
 * If the user asked their device for less motion, the picture stays still.
 */
export function BlackHole({
  className,
  sizes,
  isFull = false,
}: {
  className?: string;
  sizes: string;
  /** The page's main black hole: space around it is at its liveliest. */
  isFull?: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [moving, setMoving] = useState(false);

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let stop: (() => void) | null = null;

    function turnOff() {
      stop?.();
      stop = null;
      setMoving(false);
    }
    function update() {
      turnOff();
      if (reducedMotion.matches || !container.current) return;
      stop = showBlackHole(container.current, () => setMoving(true), turnOff);
    }

    update();
    reducedMotion.addEventListener("change", update);
    return () => {
      reducedMotion.removeEventListener("change", update);
      turnOff();
    };
  }, []);

  return (
    <div
      ref={container}
      aria-hidden="true"
      data-black-hole=""
      data-space-full={isFull ? "" : undefined}
      className={cn("pointer-events-none relative max-w-none select-none", className)}
    >
      {/* A picture that is already blurred. Blurring it live makes zooming stutter. */}
      <Image
        src={glow}
        alt=""
        unoptimized
        loading="eager"
        draggable={false}
        className={cn(
          "absolute inset-0 size-full transition-opacity duration-1000",
          moving ? "opacity-45" : "opacity-0",
        )}
      />
      <Image
        src={picture}
        alt=""
        sizes={sizes}
        loading="eager"
        draggable={false}
        className={cn(
          "h-auto w-full transition-opacity duration-1000",
          moving ? "opacity-0" : "[animation-delay:4s] motion-safe:animate-glow",
        )}
      />
    </div>
  );
}
