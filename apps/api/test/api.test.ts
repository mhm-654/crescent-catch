import { describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { MemoryStore } from "../src/store.js";

// Pretend it is the morning after the Ramadan evening, so the test reports are in the past.
const app = buildApp(new MemoryStore(), { now: () => new Date("2027-02-08T09:00:00Z") });

describe("API", () => {
  it("reports health", async () => {
    const res = await app.inject({ method: "GET", url: "/health" });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({ ok: true, store: "memory" });
  });

  it("predicts the Ramadan evening in Birmingham", async () => {
    const res = await app.inject({ method: "GET", url: "/predict?date=2027-02-07&lat=52.4862&lon=-1.8904" });
    expect(res.statusCode).toBe(200);
    expect(["B", "C"]).toContain(res.json().assessment.yallop);
  });

  it("stores a report with its plausibility check and scores it", async () => {
    const ok = await app.inject({
      method: "POST",
      url: "/reports",
      payload: {
        eveningDate: "2027-02-07",
        lat: 52.4862,
        lon: -1.8904,
        gpsAccuracyM: 15,
        outcome: "seen",
        opticalAid: "binoculars",
        observedAt: "2027-02-07T17:36:00Z",
        skyClarity: "clear",
        // 1x1 transparent PNG
        photo: "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
      },
    });
    expect(ok.statusCode).toBe(201);
    expect(ok.json().hasPhoto).toBe(true);
    const photo = await app.inject({ method: "GET", url: `/reports/${ok.json().id}/photo` });
    expect(photo.statusCode).toBe(200);
    expect(photo.headers["content-type"]).toBe("image/png");

    const early = await app.inject({
      method: "POST",
      url: "/reports",
      payload: {
        eveningDate: "2027-02-07",
        lat: 52.4862,
        lon: -1.8904,
        outcome: "seen",
        opticalAid: "eye",
        observedAt: "2027-02-07T15:00:00Z",
      },
    });
    expect(early.json().check.plausibility).toBe("impossible");

    const list = await app.inject({ method: "GET", url: "/reports?date=2027-02-07" });
    expect(list.json()).toHaveLength(2);
    expect(list.json()[0].lat).toBe(52.5); // rounded for public display

    const score = await app.inject({ method: "GET", url: "/scorecard" });
    expect(score.json().usable).toBe(1);
  });

  it("rejects malformed reports", async () => {
    const res = await app.inject({ method: "POST", url: "/reports", payload: { outcome: "maybe" } });
    expect(res.statusCode).toBe(400);
  });
});
