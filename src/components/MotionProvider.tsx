"use client";

import { MotionConfig } from "framer-motion";
import { useA11y } from "./AccessibilityProvider";

/**
 * Tells framer-motion to follow the operating system's "reduce motion" setting,
 * or to always reduce motion when the user asks for it in the accessibility
 * settings.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  const { prefs } = useA11y();
  return (
    <MotionConfig reducedMotion={prefs.reduceMotion ? "always" : "user"}>
      {children}
    </MotionConfig>
  );
}
