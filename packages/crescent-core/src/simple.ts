import { MakeTime, MoonPhase } from "astronomy-engine";
import { assess, type YallopZone } from "./criteria.js";
import type { CrescentGeometry } from "./geometry.js";
import { eveningsToTry, upcomingNewMoons } from "./upcoming.js";

/** The four levels shown to everyday users, plus "can't be seen". */
export type Likelihood = "very_likely" | "likely" | "possible" | "unlikely" | "none";

export const LIKELIHOOD_ORDER: Likelihood[] = ["very_likely", "likely", "possible", "unlikely", "none"];

export const LIKELIHOOD_TEXT: Record<Likelihood, { short: string; long: string }> = {
  very_likely: { short: "Very likely", long: "Very likely · easy to spot" },
  likely: { short: "Likely", long: "Likely · needs a clear sky" },
  possible: { short: "With binoculars", long: "Possible with binoculars" },
  unlikely: { short: "Unlikely", long: "Unlikely · telescope only" },
  none: { short: "Not visible", long: "Can't be seen" },
};

/** Map colours: green → yellow → orange → red. No colour when it can't be seen. */
export const LIKELIHOOD_COLOUR: Record<Likelihood, string | null> = {
  very_likely: "#2fa84f",
  likely: "#f2d14b",
  possible: "#f08c2e",
  unlikely: "#d9433a",
  none: null,
};

export function likelihoodFromZone(zone: YallopZone): Likelihood {
  switch (zone) {
    case "A":
      return "very_likely";
    case "B":
      return "likely";
    case "C":
      return "possible";
    case "D":
      return "unlikely";
    default:
      return "none";
  }
}

/**
 * The chance for the whole evening, judged at the best time (Yallop zone).
 * "none" when the moon sets before the sun, or the new moon hasn't happened yet.
 */
export function eveningLikelihood(g: CrescentGeometry | null): Likelihood {
  if (!g || !g.bestTime || g.moonAltitude <= 0) return "none";
  // Only the first few evenings after a new moon are "new crescent" evenings.
  if (g.moonAgeHours > 24 * 4) return "none";
  return likelihoodFromZone(assess(g).yallop);
}

export type MomentState = "daylight" | "visible" | "set" | "none";

/** The chance at one moment of that evening, for the time slider and the hour-by-hour strip. */
export function likelihoodAt(g: CrescentGeometry | null, evening: Likelihood, when: Date): { state: MomentState; likelihood: Likelihood } {
  if (!g || evening === "none") return { state: "none", likelihood: "none" };
  const t = when.getTime();
  if (t < g.sunset.getTime()) return { state: "daylight", likelihood: "none" };
  if (!g.moonset || t > g.moonset.getTime()) return { state: "set", likelihood: "none" };
  const best = g.bestTime!.getTime();
  const window = Math.max(15, (g.lagMinutes ?? 0) / 3) * 60_000;
  if (Math.abs(t - best) <= window) return { state: "visible", likelihood: evening };
  // Away from the best time: too bright early on, too low later on, so one level lower.
  const i = LIKELIHOOD_ORDER.indexOf(evening);
  return { state: "visible", likelihood: LIKELIHOOD_ORDER[Math.min(i + 1, 3)] };
}

export type PhaseName =
  | "New moon"
  | "Waxing crescent"
  | "First quarter"
  | "Waxing gibbous"
  | "Full moon"
  | "Waning gibbous"
  | "Last quarter"
  | "Waning crescent";

export const PHASES: PhaseName[] = [
  "New moon",
  "Waxing crescent",
  "First quarter",
  "Waxing gibbous",
  "Full moon",
  "Waning gibbous",
  "Last quarter",
  "Waning crescent",
];

/**
 * One of the eight named phases. The "new moon" band is kept narrow (about 14 hours either
 * side of conjunction) so the first evening crescent is called a waxing crescent.
 */
export function moonPhase(when: Date): { name: PhaseName; index: number; angle: number } {
  const angle = MoonPhase(MakeTime(when)); // 0 new, 90 first quarter, 180 full, 270 last quarter
  const bands: [number, number][] = [
    [7, 0], [80, 1], [100, 2], [170, 3], [190, 4], [260, 5], [280, 6], [353, 7], [360, 0],
  ];
  const index = bands.find(([max]) => angle < max)![1];
  return { name: PHASES[index], index, angle };
}

/** First evening worth trying after the next new moon that falls after `from`. */
export function nextNewCrescent(from: Date): string {
  const [nm] = upcomingNewMoons(from, 1);
  return eveningsToTry(nm)[0];
}
