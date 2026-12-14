"use client";

import { useSyncExternalStore } from "react";
import type { Account } from "./types";
import { auth } from ".";

/**
 * The signed-in account, shared across the app. The pretend service keeps it in
 * this browser, so this reads it once and refreshes when `refreshAccount` is
 * called (after editing the profile, for example).
 */
let cached: Account | null | undefined;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

function ensureLoaded() {
  if (cached !== undefined || loading) return;
  loading = auth.currentAccount().then((account) => {
    cached = account;
    loading = null;
    emit();
  });
}

/** Re-reads the account, for example after a change in Settings. */
export async function refreshAccount() {
  cached = await auth.currentAccount();
  emit();
}

export function useAccount(): { account: Account | null; loading: boolean } {
  const value = useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      ensureLoaded();
      return () => listeners.delete(listener);
    },
    () => cached,
    () => undefined,
  );
  return { account: value ?? null, loading: value === undefined };
}
