"use client";

import { useEffect } from "react";
import { applyPreferences } from "@/lib/preferences";

/** Applies the saved display preferences as soon as the app starts. */
export function Preferences() {
  useEffect(() => applyPreferences(), []);
  return null;
}
