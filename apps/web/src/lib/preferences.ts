"use client";

import { useSyncExternalStore } from "react";

/**
 * Display preferences, saved in this browser only. They change how this app
 * looks and behaves on this device, so they don't need a backend.
 */
export type Preferences = {
  /** "reduce" turns off scroll scenes and most movement, whatever the device says. */
  motion: "system" | "reduce";
  /** How a message is sent from the message box. */
  sendWith: "enter" | "mod-enter";
  textSize: "default" | "large";
  /** The moving space behind the app. */
  space: "on" | "off";
};

const KEY = "atom-preferences-v1";
export const defaultPreferences: Preferences = { motion: "system", sendWith: "enter", textSize: "default", space: "on" };

let current: Preferences | null = null;
const listeners = new Set<() => void>();

function read(): Preferences {
  if (current) return current;
  try {
    current = { ...defaultPreferences, ...(JSON.parse(localStorage.getItem(KEY) ?? "{}") as Partial<Preferences>) };
  } catch {
    current = defaultPreferences;
  }
  return current;
}

export function setPreferences(change: Partial<Preferences>) {
  current = { ...read(), ...change };
  try {
    localStorage.setItem(KEY, JSON.stringify(current));
  } catch {
    // Kept until the page reloads.
  }
  applyPreferences(current);
  listeners.forEach((listener) => listener());
}

export function resetPreferences() {
  setPreferences(defaultPreferences);
}

/** Puts the preferences on <html>, where CSS can see them. */
export function applyPreferences(preferences = read()) {
  const html = document.documentElement;
  html.dataset.motion = preferences.motion;
  html.dataset.textSize = preferences.textSize;
  html.dataset.space = preferences.space;
}

export function usePreferences(): Preferences {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    read,
    () => defaultPreferences,
  );
}

/** True when the device or the app's own setting asks for less motion. */
export function prefersLessMotion(): boolean {
  if (typeof window === "undefined") return false;
  return read().motion === "reduce" || window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
