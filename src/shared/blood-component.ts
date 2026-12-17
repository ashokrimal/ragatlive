import { BLOOD_COMPONENTS } from "./types";
import type { BloodComponent } from "./types";

export const DEFAULT_BLOOD_COMPONENT: BloodComponent = "WHOLE_BLOOD";

export function isBloodComponent(value: unknown): value is BloodComponent {
  return (
    typeof value === "string" &&
    (BLOOD_COMPONENTS as readonly string[]).includes(value)
  );
}

export function normalizeBloodComponent(value: unknown): BloodComponent {
  return isBloodComponent(value) ? value : DEFAULT_BLOOD_COMPONENT;
}

/** Lower-case English word for alerts and shared messages. */
export function bloodComponentWord(
  component?: BloodComponent | string | null,
): string {
  if (component === "PLATELETS") return "platelets";
  if (component === "PLASMA") return "plasma";
  return "whole blood";
}
