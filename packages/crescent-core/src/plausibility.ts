import { altitudesAt, crescentGeometry, type Location } from "./geometry.js";
import { yallopQ, yallopZone } from "./criteria.js";

export type Outcome = "seen" | "not_seen" | "clouded_out";
export type OpticalAid = "eye" | "binoculars" | "telescope" | "camera";
export type SkyClarity = "clear" | "hazy" | "partly_cloudy" | "cloudy";

export interface SightingReport {
  location: Location;
  /** Local calendar date of the evening, YYYY-MM-DD. */
  eveningDate: string;
  outcome: Outcome;
  opticalAid: OpticalAid;
  /** Time first seen (for "seen"), otherwise when the observer looked. */
  observedAt: Date;
  gpsAccuracyM?: number;
  skyClarity?: SkyClarity;
}

export type PlausibilityLabel = "consistent" | "surprising" | "impossible";

export interface PlausibilityResult {
  label: PlausibilityLabel;
  reasons: string[];
}

/** Thresholds live in one place so they can be tuned and reported. */
export const PLAUSIBILITY_CONFIG = {
  maxGpsAccuracyM: 5000,
  /** Allow a little clock error either side of sunset/moonset. */
  timeToleranceMin: 5,
};

/**
 * Label a report as consistent, surprising or impossible by recomputing the geometry
 * for its place and time. Rules follow the project plan (Algorithms section).
 */
export function checkPlausibility(r: SightingReport, now: Date = new Date()): PlausibilityResult {
  const impossible: string[] = [];
  const surprising: string[] = [];
  const cfg = PLAUSIBILITY_CONFIG;

  if (r.observedAt.getTime() > now.getTime() + cfg.timeToleranceMin * 60_000) {
    impossible.push("Report time is in the future");
  }
  if (r.gpsAccuracyM !== undefined && r.gpsAccuracyM > cfg.maxGpsAccuracyM) {
    impossible.push(`Location accuracy worse than ${cfg.maxGpsAccuracyM / 1000} km`);
  }

  const g = crescentGeometry(r.eveningDate, r.location);
  if (!g) {
    impossible.push("The sun does not set at this place on this date");
    return { label: "impossible", reasons: impossible };
  }

  if (r.outcome === "seen") {
    const tol = cfg.timeToleranceMin * 60_000;
    const t = r.observedAt.getTime();
    if (t < g.sunset.getTime() - tol) impossible.push("Seen before local sunset");
    if (g.moonset && t > g.moonset.getTime() + tol) impossible.push("Seen after local moonset");
    if (t < g.conjunction.getTime()) impossible.push("Seen before the new moon");
    const alt = altitudesAt(r.observedAt, r.location);
    if (alt.moonAltitude < -1) impossible.push("Moon was below the horizon at the reported time");

    const zone = yallopZone(yallopQ(g));
    if (r.opticalAid === "eye" && ["D", "E", "F"].includes(zone)) {
      surprising.push(`Naked-eye sighting in Yallop zone ${zone}`);
    }
    if (["E", "F"].includes(zone)) surprising.push(`Any sighting in Yallop zone ${zone} is very unlikely`);
  }

  if (r.outcome === "not_seen" && r.skyClarity === "clear") {
    const zone = yallopZone(yallopQ(g));
    if (zone === "A") surprising.push("Not seen under a clear sky in Yallop zone A");
  }

  if (impossible.length) return { label: "impossible", reasons: [...impossible, ...surprising] };
  if (surprising.length) return { label: "surprising", reasons: surprising };
  return { label: "consistent", reasons: [] };
}
