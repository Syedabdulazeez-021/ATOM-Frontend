import { expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

// Vercel builds from the repo root, so the root config must point it at the Next.js app.
const root = join(import.meta.dir, "..");
const read = (path: string) => JSON.parse(readFileSync(join(root, path), "utf8"));

test("vercel.json builds the Next.js app in apps/web", () => {
  expect(existsSync(join(root, "vercel.json"))).toBe(true);
  const config = read("vercel.json");
  expect(config.framework).toBe("nextjs");
  expect(config.buildCommand).toBe("cd apps/web && bun run build");
  expect(config.outputDirectory).toBe("apps/web/.next");
  expect(read("apps/web/package.json").scripts.build).toBe("next build");
});

test("root package.json declares the same next version as the app", () => {
  // Vercel reads this to detect Next.js; a drifted version would pick the wrong builder.
  const version = read("apps/web/package.json").dependencies.next;
  expect(read("package.json").devDependencies?.next).toBe(version);
});
