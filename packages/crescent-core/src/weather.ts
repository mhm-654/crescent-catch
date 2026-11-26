import type { YallopZone } from "./criteria.js";

/**
 * PROVISIONAL probabilities of seeing the crescent in a clear sky, by Yallop zone.
 * These are placeholders so the UI can show a number end to end. They will be replaced
 * by the logistic regression fitted in notebooks/ (exported as calibration.json).
 */
export const PROVISIONAL_CLEAR_SKY_P: Record<YallopZone, number> = {
  A: 0.95,
  B: 0.8,
  C: 0.5,
  D: 0.2,
  E: 0.03,
  F: 0,
};

/** Cloud cover in percent (0-100) for the three layers Open-Meteo reports. */
export interface CloudLayers {
  low: number;
  mid: number;
  high: number;
}

/**
 * PROVISIONAL chance of a clear line of sight to a crescent a few degrees above the
 * horizon. Low cloud blocks most, high cloud least. Weights to be fitted (hypothesis H4).
 */
export function clearLineOfSight(c: CloudLayers): number {
  const f = (x: number) => Math.min(Math.max(x, 0), 100) / 100;
  return (1 - f(c.low)) * (1 - 0.6 * f(c.mid)) * (1 - 0.25 * f(c.high));
}

/**
 * The crescent sits low in the west, so the line of sight passes over air tens of km away.
 * Given cloud at several points along that line, take the worst (cloudiest) one.
 */
export function worstAlongLineOfSight(samples: CloudLayers[]): CloudLayers {
  if (samples.length === 0) return { low: 0, mid: 0, high: 0 };
  return samples.reduce((a, b) => (clearLineOfSight(b) < clearLineOfSight(a) ? b : a));
}

export interface SeeingChance {
  clearSky: number;
  lineOfSight: number;
  overall: number;
}

/** P(see) = P(visible if clear) x P(clear line of sight). */
export function chanceOfSeeing(zone: YallopZone, cloud: CloudLayers | null): SeeingChance {
  const clearSky = PROVISIONAL_CLEAR_SKY_P[zone];
  const lineOfSight = cloud ? clearLineOfSight(cloud) : 1;
  return { clearSky, lineOfSight, overall: clearSky * lineOfSight };
}

/** Distances (km) along the sunset bearing at which to sample the cloud forecast. */
export const LINE_OF_SIGHT_SAMPLES_KM = [0, 10, 25, 50];
