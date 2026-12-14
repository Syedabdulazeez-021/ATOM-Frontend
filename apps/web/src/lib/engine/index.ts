/**
 * The one place that decides which backend the app talks to.
 *
 * Set NEXT_PUBLIC_USE_MOCKS=false to use the real engine and Supabase. Anything
 * else, or nothing at all, uses the pretend engine, which works on its own.
 */
import { mockEngine } from "@/mocks/engine";
import { liveEngine } from "./live";
import type { Engine } from "./types";

export const usesMocks = process.env.NEXT_PUBLIC_USE_MOCKS !== "false";

export const engine: Engine = usesMocks ? mockEngine : liveEngine;
