"use client";

import Image from "next/image";
import { cn } from "@/lib/utils";
import picture from "../../../public/black-hole.webp";

export type Planet = {
  id: string;
  title: string;
  /** In words, such as "Running". */
  status: string;
  className: string;
  /** Cancelled tasks drift out to the edge and fade. */
  isLeaving: boolean;
};

const WIDTH = 280;
const HEIGHT = 164;
const INNER_RING = 58;
const OUTER_RING = 118;
const LEAVING_RING = 132;
/** How round the rings look. They are seen from the side. */
const FLATNESS = 0.54;

/**
 * Every task is a planet that circles the black hole. It's an extra way to see
 * the task list, which always stays below it.
 */
export function TaskOrbit({
  planets,
  activeId,
  onActiveChange,
  onSelect,
}: {
  planets: Planet[];
  /** The planet to highlight, because the user points at it or at its task. */
  activeId: string | null;
  onActiveChange: (id: string | null) => void;
  onSelect: (id: string) => void;
}) {
  const active = planets.find((planet) => planet.id === activeId);

  return (
    <section aria-label="Tasks as planets">
      {/* Pointing at it pauses the planets, so they are easy to catch. */}
      <div className="group/orbit relative mx-auto" style={{ width: WIDTH, height: HEIGHT }}>
        <Image
          src={picture}
          alt=""
          sizes="112px"
          draggable={false}
          className="pointer-events-none absolute top-1/2 left-1/2 w-28 -translate-1/2 transition-[filter,scale] duration-1000 select-none in-data-[mood=thinking]:scale-115 in-data-[mood=thinking]:brightness-160 in-data-[mood=working]:brightness-125"
        />
        <svg aria-hidden="true" className="absolute inset-0 size-full overflow-visible fill-none">
          {planets.map((planet, index) => {
            const radius = ringRadius(planets, index);
            return (
              <ellipse
                key={planet.id}
                cx={WIDTH / 2}
                cy={HEIGHT / 2}
                className={cn(
                  "stroke-foreground/12 transition-all duration-1500",
                  planet.id === activeId && "stroke-foreground/45",
                  planet.isLeaving && "opacity-0",
                )}
                style={{ rx: radius, ry: radius * FLATNESS }}
              />
            );
          })}
        </svg>
        {planets.map((planet, index) => {
          // Spreads the planets out. Depends on the index only, so a new task
          // never makes the others jump.
          const start = (index * 0.381966 + 0.1) % 1;
          const seconds = 46 + index * 13;
          return (
            <button
              key={planet.id}
              type="button"
              aria-label={`${planet.title}: ${planet.status}. Show this task`}
              onClick={() => onSelect(planet.id)}
              onPointerEnter={() => onActiveChange(planet.id)}
              onPointerLeave={() => onActiveChange(null)}
              onFocus={() => onActiveChange(planet.id)}
              onBlur={() => onActiveChange(null)}
              className="absolute top-0 left-0 flex size-9 cursor-pointer items-center justify-center rounded-full outline-none transition-[offset-path] duration-1500 motion-safe:animate-planet group-hover/orbit:paused group-focus-within/orbit:paused focus-visible:ring-2 focus-visible:ring-ring"
              style={{
                offsetPath: `path("${ringPath(ringRadius(planets, index))}")`,
                offsetRotate: "0deg",
                offsetDistance: `${start * 100}%`,
                animationDuration: `${seconds}s`,
                animationDelay: `${-start * seconds}s`,
              }}
            >
              <span className="animate-in duration-1000 fade-in zoom-in-0 motion-reduce:animate-none">
                <span
                  className={cn(
                    "block size-3.5 rounded-full bg-current transition-all duration-700",
                    planet.className,
                    planet.id === activeId && "scale-150 opacity-100",
                  )}
                />
              </span>
            </button>
          );
        })}
      </div>
      <p aria-hidden="true" className="mt-1 truncate text-center text-xs text-muted-foreground">
        {active ? (
          <>
            <span className="text-foreground">{active.title}</span> · {active.status}
          </>
        ) : (
          "Each planet is a task. Choose one to find it below."
        )}
      </p>
    </section>
  );
}

function ringRadius(planets: Planet[], index: number): number {
  if (planets[index].isLeaving) return LEAVING_RING;
  const staying = planets.filter((planet) => !planet.isLeaving);
  if (staying.length === 1) return (INNER_RING + OUTER_RING) / 2;
  const position = staying.indexOf(planets[index]) / (staying.length - 1);
  return INNER_RING + position * (OUTER_RING - INNER_RING);
}

/** One full ellipse, starting on the left. */
function ringPath(radius: number): string {
  const height = radius * FLATNESS;
  const left = `M${WIDTH / 2 - radius} ${HEIGHT / 2}`;
  return `${left}a${radius} ${height} 0 0 0 ${radius * 2} 0a${radius} ${height} 0 0 0 ${-radius * 2} 0`;
}
