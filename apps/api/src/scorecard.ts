import { PROVISIONAL_CLEAR_SKY_P, type YallopZone } from "@crescent/core";
import type { StoredReport } from "./store.js";

export interface CriterionScore {
  criterion: string;
  n: number;
  correct: number;
  accuracy: number | null;
  /** Mean squared error of the predicted probability (only where a probability exists). */
  brier: number | null;
}

/** Does a criterion predict a sighting for this report's optical aid? */
const predictors: Record<string, (r: StoredReport) => boolean> = {
  // Naked eye: Yallop A-B. Optical aid: A-D (C and D need optical aid).
  Yallop: (r) => (r.opticalAid === "eye" ? ["A", "B"] : ["A", "B", "C", "D"]).includes(r.check.yallopZone),
  // Naked eye: Odeh A (B "may" be seen by eye, counted as not predicted). Optical aid: A-C.
  Odeh: (r) => (r.opticalAid === "eye" ? ["A"] : ["A", "B", "C"]).includes(r.check.odehZone),
  "Moon age over 24 h": (r) => r.check.moonAgeHours > 24,
};

/**
 * Score each criterion on reports that can test a prediction: clear-sky "seen" and
 * "not seen" reports that passed the plausibility check.
 */
export function scorecard(reports: StoredReport[]): { usable: number; scores: CriterionScore[] } {
  const usable = reports.filter(
    (r) => r.outcome !== "clouded_out" && r.check.plausibility !== "impossible" && r.skyClarity !== "cloudy",
  );
  const scores = Object.entries(predictors).map(([criterion, predict]) => {
    const correct = usable.filter((r) => predict(r) === (r.outcome === "seen")).length;
    const brier =
      criterion === "Yallop" && usable.length
        ? usable.reduce((s, r) => {
            const p = PROVISIONAL_CLEAR_SKY_P[r.check.yallopZone as YallopZone] ?? 0;
            const y = r.outcome === "seen" ? 1 : 0;
            return s + (p - y) ** 2;
          }, 0) / usable.length
        : null;
    return { criterion, n: usable.length, correct, accuracy: usable.length ? correct / usable.length : null, brier };
  });
  return { usable: usable.length, scores };
}
