import { cn } from "@/lib/utils";

type Star = { x: string; y: string; radius: string; opacity: string; twinkles: boolean };

/** Near stars are bigger, brighter and faster, which gives the sky some depth. */
const layers = [
  { stars: createStars(60, 1, 0.55, 0.35), loopSeconds: 420 },
  { stars: createStars(34, 2, 0.8, 0.55), loopSeconds: 240 },
  { stars: createStars(12, 3, 1.25, 0.8), loopSeconds: 130 },
];

/** The moving night sky behind every page. */
export function Starfield() {
  return (
    <div aria-hidden="true" data-space-layer className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-nebula">
      {layers.map(({ stars, loopSeconds }, index) => (
        // Two copies side by side: when the first has left, the loop restarts unseen.
        <div
          key={index}
          className="absolute inset-y-0 left-0 flex w-[200%] motion-safe:animate-drift"
          style={{ animationDuration: `${loopSeconds}s` }}
        >
          <StarLayer stars={stars} />
          <StarLayer stars={stars} />
        </div>
      ))}
      <div className="absolute top-[12%] left-[70%] hidden h-px w-32 -rotate-30 motion-safe:block">
        <div className="size-full animate-shooting-star bg-linear-to-r from-foreground to-transparent opacity-0" />
      </div>
    </div>
  );
}

function StarLayer({ stars }: { stars: Star[] }) {
  return (
    <svg className="h-full w-1/2 fill-foreground">
      {stars.map((star, index) => (
        <circle
          key={index}
          cx={star.x}
          cy={star.y}
          r={star.radius}
          opacity={star.opacity}
          className={cn(
            star.twinkles && "motion-safe:animate-twinkle",
            // Small screens are mostly text, so show only a third of the stars.
            index % 3 !== 0 && "max-sm:hidden",
          )}
          style={star.twinkles ? { animationDelay: `${-(index % 7)}s` } : undefined}
        />
      ))}
    </svg>
  );
}

/** The same stars on every visit. Placed by a fixed formula, not at random. */
function createStars(count: number, layer: number, radius: number, opacity: number): Star[] {
  return Array.from({ length: count }, (_, index) => {
    const size = 0.6 + 0.4 * spread(index, layer * 10 + 3);
    return {
      x: `${(spread(index, layer * 10 + 1) * 100).toFixed(2)}%`,
      y: `${(spread(index, layer * 10 + 2) * 100).toFixed(2)}%`,
      radius: (radius * size).toFixed(2),
      opacity: (opacity * size).toFixed(2),
      twinkles: index % 5 === 0,
    };
  });
}

/** A number from 0 to 1 that looks random but never changes. */
function spread(index: number, salt: number): number {
  let value = Math.imul(index + 1, 374761393) + Math.imul(salt, 668265263);
  value = Math.imul(value ^ (value >>> 13), 1274126177);
  return ((value ^ (value >>> 16)) >>> 0) / 4294967296;
}
