import type { CrescentGeometry } from "./geometry.js";

export type YallopZone = "A" | "B" | "C" | "D" | "E" | "F";
export type OdehZone = "A" | "B" | "C" | "D";

/** Polynomial shared by Yallop and Odeh: the minimum ARCV for a given crescent width. */
const widthPolynomial = (w: number) => -6.3226 * w + 0.7319 * w ** 2 - 0.1018 * w ** 3;

/** Yallop (1997), NAO Technical Note 69. Uses geocentric ARCV and topocentric width W'. */
export function yallopQ(g: Pick<CrescentGeometry, "arcvGeocentric" | "widthArcmin">): number {
  return (g.arcvGeocentric - (11.8371 + widthPolynomial(g.widthArcmin))) / 10;
}

export function yallopZone(q: number): YallopZone {
  if (q > 0.216) return "A";
  if (q > -0.014) return "B";
  if (q > -0.16) return "C";
  if (q > -0.232) return "D";
  if (q > -0.293) return "E";
  return "F";
}

export const YALLOP_MEANING: Record<YallopZone, string> = {
  A: "Easily visible to the naked eye",
  B: "Visible to the naked eye in perfect conditions",
  C: "May need optical aid to find, then visible to the naked eye",
  D: "Needs optical aid to see",
  E: "Not visible even with a telescope",
  F: "Not visible: below the Danjon limit",
};

/** Odeh (2004), Experimental Astronomy 18. Uses topocentric ARCV and width. */
export function odehV(g: Pick<CrescentGeometry, "arcvTopocentric" | "widthArcmin">): number {
  return g.arcvTopocentric - (7.1651 + widthPolynomial(g.widthArcmin));
}

export function odehZone(v: number): OdehZone {
  if (v >= 5.65) return "A";
  if (v >= 2) return "B";
  if (v >= -0.96) return "C";
  return "D";
}

export const ODEH_MEANING: Record<OdehZone, string> = {
  A: "Visible to the naked eye",
  B: "Visible with optical aid, may be seen by naked eye",
  C: "Visible with optical aid only",
  D: "Not visible even with optical aid",
};

export interface Assessment {
  q: number;
  yallop: YallopZone;
  v: number;
  odeh: OdehZone;
  verdict: string;
}

/** One-line plain-English verdict, driven by Yallop's zone. */
export function verdict(zone: YallopZone): string {
  switch (zone) {
    case "A":
      return "Easy to see by eye if the sky is clear";
    case "B":
      return "Visible by eye in a clear sky";
    case "C":
      return "Likely with binoculars, possible by eye in a clear sky";
    case "D":
      return "Binoculars or a telescope needed";
    default:
      return "Not visible tonight";
  }
}

export function assess(g: CrescentGeometry): Assessment {
  const q = yallopQ(g);
  const v = odehV(g);
  const yallop = yallopZone(q);
  return { q, yallop, v, odeh: odehZone(v), verdict: g.moonAgeHours < 0 ? "Before the new moon: nothing to see" : verdict(yallop) };
}
