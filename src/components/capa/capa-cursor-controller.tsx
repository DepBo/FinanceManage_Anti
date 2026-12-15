"use client";

import { useEffect } from "react";
import { capaCursorEngine } from "@/lib/capa-cursor-engine";

/**
 * Mounts the imperative Capa Cursor V3 engine once at the root layout.
 * Renders nothing and never triggers React re-renders on mouse activity.
 */
export function CapaCursorController() {
  useEffect(() => {
    return capaCursorEngine.init();
  }, []);

  return null;
}
