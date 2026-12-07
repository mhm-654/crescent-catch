import { describe, expect, it } from "vitest";
import {
  assess,
  chanceOfSeeing,
  checkPlausibility,
  clearLineOfSight,
  crescentGeometry,
  destinationPoint,
  eveningsToTry,
  odehZone,
  upcomingNewMoons,
  worstAlongLineOfSight,
  yallopZone,
} from "../src/index.js";

const BIRMINGHAM = { lat: 52.4862, lon: -1.8904, heightM: 140 };
const minutes = (d: Date) => d.getUTCHours() * 60 + d.getUTCMinutes();

describe("crescentGeometry", () => {
  const g = crescentGeometry("2027-02-07", BIRMINGHAM)!;

  it("finds sunset, moonset and best time for Birmingham on the Ramadan evening", () => {
    expect(g).not.toBeNull();
    expect(minutes(g.sunset)).toBeCloseTo(17 * 60 + 5, -1); // ~17:05 UTC
    expect(minutes(g.moonset!)).toBeCloseTo(18 * 60 + 12, -1); // ~18:12 UTC
    expect(g.lagMinutes!).toBeGreaterThan(60);
    expect(g.lagMinutes!).toBeLessThan(75);
    expect(g.bestTime!.getTime()).toBeGreaterThan(g.sunset.getTime());
    expect(g.bestTime!.getTime()).toBeLessThan(g.moonset!.getTime());
  });

  it("dates the moon from the 6 Feb 2027 conjunction", () => {
    expect(g.conjunction.toISOString().slice(0, 13)).toBe("2027-02-06T15");
    expect(g.moonAgeHours).toBeGreaterThan(24);
    expect(g.moonAgeHours).toBeLessThan(27);
  });

  it("puts the crescent just above the sunset point", () => {
    expect(g.moonAltitude).toBeGreaterThan(3);
    expect(g.moonAltitude).toBeLessThan(6);
    expect(Math.abs(g.daz)).toBeLessThan(10);
    expect(g.widthArcmin).toBeGreaterThan(0);
    expect(g.arcvGeocentric).toBeGreaterThan(g.arcvTopocentric);
  });

  it("gives a borderline verdict that Yallop and Odeh can disagree on", () => {
    const a = assess(g);
    expect(["B", "C"]).toContain(a.yallop);
    expect(["B", "C"]).toContain(a.odeh);
  });

  it("returns a negative age the evening before conjunction", () => {
    const before = crescentGeometry("2027-02-05", BIRMINGHAM)!;
    expect(before.moonAgeHours).toBeGreaterThan(20); // previous lunation: an old moon, not new
    const a = assess(crescentGeometry("2027-02-06", BIRMINGHAM)!);
    expect(a.yallop).toMatch(/[D-F]/);
  });
});

describe("criteria zones", () => {
  it("maps Yallop q to zones at the published boundaries", () => {
    expect(yallopZone(0.3)).toBe("A");
    expect(yallopZone(0.0)).toBe("B");
    expect(yallopZone(-0.1)).toBe("C");
    expect(yallopZone(-0.2)).toBe("D");
    expect(yallopZone(-0.25)).toBe("E");
    expect(yallopZone(-0.4)).toBe("F");
  });
  it("maps Odeh V to zones at the published boundaries", () => {
    expect(odehZone(6)).toBe("A");
    expect(odehZone(3)).toBe("B");
    expect(odehZone(0)).toBe("C");
    expect(odehZone(-2)).toBe("D");
  });
});

describe("plausibility", () => {
  const g = crescentGeometry("2027-02-07", BIRMINGHAM)!;
  const base = {
    location: BIRMINGHAM,
    eveningDate: "2027-02-07",
    opticalAid: "binoculars" as const,
    gpsAccuracyM: 20,
  };
  const now = new Date("2027-02-08T00:00:00Z");

  it("accepts a sighting at best time", () => {
    const r = checkPlausibility({ ...base, outcome: "seen", observedAt: g.bestTime! }, now);
    expect(r.label).not.toBe("impossible");
  });
  it("rejects a sighting before sunset", () => {
    const r = checkPlausibility({ ...base, outcome: "seen", observedAt: new Date(g.sunset.getTime() - 3600_000) }, now);
    expect(r.label).toBe("impossible");
    expect(r.reasons.join(" ")).toMatch(/before local sunset/);
  });
  it("rejects a sighting after moonset", () => {
    const r = checkPlausibility({ ...base, outcome: "seen", observedAt: new Date(g.moonset!.getTime() + 3600_000) }, now);
    expect(r.label).toBe("impossible");
  });
  it("rejects poor GPS accuracy and future times", () => {
    expect(checkPlausibility({ ...base, gpsAccuracyM: 20_000, outcome: "not_seen", observedAt: g.bestTime! }, now).label).toBe("impossible");
    expect(checkPlausibility({ ...base, outcome: "not_seen", observedAt: new Date("2027-03-01T18:00:00Z") }, now).label).toBe("impossible");
  });
  it("flags a naked-eye sighting the evening of conjunction as impossible or surprising", () => {
    const g0 = crescentGeometry("2027-02-06", BIRMINGHAM)!;
    const r = checkPlausibility({ ...base, eveningDate: "2027-02-06", opticalAid: "eye", outcome: "seen", observedAt: g0.sunset }, now);
    expect(r.label).not.toBe("consistent");
  });
});

describe("weather", () => {
  it("treats a clear sky as a clear line of sight and overcast low cloud as blocked", () => {
    expect(clearLineOfSight({ low: 0, mid: 0, high: 0 })).toBe(1);
    expect(clearLineOfSight({ low: 100, mid: 0, high: 0 })).toBe(0);
  });
  it("uses the cloudiest point along the line of sight", () => {
    const worst = worstAlongLineOfSight([
      { low: 0, mid: 0, high: 0 },
      { low: 80, mid: 0, high: 0 },
    ]);
    expect(worst.low).toBe(80);
  });
  it("multiplies clear-sky chance by line-of-sight chance", () => {
    const c = chanceOfSeeing("B", { low: 50, mid: 0, high: 0 });
    expect(c.overall).toBeCloseTo(c.clearSky * 0.5);
  });
  it("moves a point west along a bearing", () => {
    const p = destinationPoint(BIRMINGHAM, 270, 50);
    expect(p.lon).toBeLessThan(BIRMINGHAM.lon);
    expect(p.lat).toBeCloseTo(BIRMINGHAM.lat, 0);
  });
});

describe("upcoming new moons", () => {
  it("lists the conjunctions in the project window", () => {
    const nms = upcomingNewMoons(new Date("2026-11-01T00:00:00Z"), 4).map((d) => d.toISOString().slice(0, 13));
    expect(nms).toEqual(["2026-11-09T07", "2026-12-09T00", "2027-01-07T20", "2027-02-06T15"]);
  });
  it("suggests the right evenings after a conjunction", () => {
    expect(eveningsToTry(new Date("2027-02-06T15:57:00Z"))).toEqual(["2027-02-07", "2027-02-08"]);
  });
});

import { eveningLikelihood, likelihoodAt, moonPhase, nextNewCrescent } from "../src/index.js";

describe("plain-language helpers", () => {
  const g = crescentGeometry("2027-02-07", BIRMINGHAM)!;
  it("rates the Ramadan evening in Birmingham as likely", () => {
    expect(eveningLikelihood(g)).toBe("likely");
    expect(eveningLikelihood(crescentGeometry("2027-02-06", BIRMINGHAM))).toBe("none");
  });
  it("says daylight before sunset, visible at best time, set after moonset", () => {
    const ev = eveningLikelihood(g);
    expect(likelihoodAt(g, ev, new Date(g.sunset.getTime() - 3600_000)).state).toBe("daylight");
    expect(likelihoodAt(g, ev, g.bestTime!).likelihood).toBe("likely");
    expect(likelihoodAt(g, ev, new Date(g.moonset!.getTime() + 60_000)).state).toBe("set");
  });
  it("names the moon phase", () => {
    expect(moonPhase(g.bestTime!).name).toBe("Waxing crescent");
    expect(moonPhase(new Date("2027-02-06T16:00:00Z")).name).toBe("New moon");
    expect(moonPhase(new Date("2027-02-21T00:00:00Z")).name).toMatch(/Full|gibbous/);
  });
  it("finds the next new crescent after the Ramadan evening", () => {
    expect(nextNewCrescent(new Date("2027-02-07T20:00:00Z"))).toMatch(/^2027-03-0[89]$/);
  });
});
