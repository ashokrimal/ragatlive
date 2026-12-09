"use client";

import { MotionConfig } from "framer-motion";

/**
 * Tells framer-motion to follow the operating system's "reduce motion" setting.
 * Transform and layout animations are skipped; opacity still changes so
 * content does not pop in and out.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
