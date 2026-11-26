// MONITORING CONDITION EVALUATOR (Phase 6) — pure, testable, no side effects.

import { createHash } from "crypto";
import { MonitoringCondition } from "@/services/scheduling/shared/types/types.scheduling";

const valueAt = (result: unknown, path?: string): unknown => {
  if (!path) return result;
  return path.split(".").reduce<unknown>((value, key) => {
    if (value && typeof value === "object") {
      return (value as Record<string, unknown>)[key];
    }
    return undefined;
  }, result);
};

const stableStringify = (value: unknown): string => {
  if (value === null || typeof value !== "object") return JSON.stringify(value ?? null);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => `${JSON.stringify(key)}:${stableStringify(val)}`);
  return `{${entries.join(",")}}`;
};

export const resultHash = (result: unknown): string =>
  createHash("sha256").update(stableStringify(result)).digest("hex");

/**
 * Decides whether a monitoring condition triggered. A missing previous result
 * never triggers "changed" — the first successful run establishes the baseline.
 */
export const evaluateCondition = (
  condition: MonitoringCondition | null | undefined,
  current: unknown,
  previous: unknown,
): boolean => {
  if (!condition) return false;
  const currentValue = valueAt(current, condition.field);
  const previousValue = valueAt(previous, condition.field);

  switch (condition.operator) {
    case "changed":
      return previous !== null && previous !== undefined
        && stableStringify(currentValue) !== stableStringify(previousValue);
    case "equals":
      return stableStringify(currentValue) === stableStringify(condition.value);
    case "not_equals":
      return stableStringify(currentValue) !== stableStringify(condition.value);
    case "gt":
      return Number(currentValue) > Number(condition.value);
    case "lt":
      return Number(currentValue) < Number(condition.value);
    case "contains":
      return String(currentValue ?? "").includes(String(condition.value ?? ""));
    default:
      return false;
  }
};
