import cors from "@fastify/cors";
import Fastify from "fastify";
import { z } from "zod";
import { assess, checkPlausibility, crescentGeometry } from "@crescent/core";
import { scorecard } from "./scorecard.js";
import type { ReportStore } from "./store.js";

const ReportInput = z.object({
  eveningDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
  gpsAccuracyM: z.number().nonnegative().optional(),
  outcome: z.enum(["seen", "not_seen", "clouded_out"]),
  opticalAid: z.enum(["eye", "binoculars", "telescope", "camera"]),
  observedAt: z.string().datetime({ offset: true }),
  skyClarity: z.enum(["clear", "hazy", "partly_cloudy", "cloudy"]).optional(),
  notes: z.string().max(1000).optional(),
  /** Optional photo, downscaled in the browser, sent as a data URL (max ~2 MB). */
  photo: z
    .string()
    .max(2_800_000)
    .regex(/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/)
    .optional(),
});

export function buildApp(store: ReportStore, opts: { corsOrigins?: string[]; logger?: boolean; now?: () => Date } = {}) {
  const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 3 * 1024 * 1024 });
  app.register(cors, { origin: opts.corsOrigins?.length ? opts.corsOrigins : true });

  app.get("/health", async () => ({ ok: true, store: store.kind, time: new Date().toISOString() }));

  /** Prediction for any place and evening, computed with the same code the browser uses. */
  app.get("/predict", async (req, reply) => {
    const q = z
      .object({ date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/), lat: z.coerce.number(), lon: z.coerce.number() })
      .safeParse(req.query);
    if (!q.success) return reply.code(400).send({ error: q.error.flatten() });
    const g = crescentGeometry(q.data.date, { lat: q.data.lat, lon: q.data.lon });
    if (!g) return reply.code(422).send({ error: "The sun does not set here on this date" });
    return { geometry: g, assessment: assess(g) };
  });

  app.post("/reports", async (req, reply) => {
    const parsed = ReportInput.safeParse(req.body);
    if (!parsed.success) return reply.code(400).send({ error: parsed.error.flatten() });
    const r = parsed.data;
    const location = { lat: r.lat, lon: r.lon };

    const g = crescentGeometry(r.eveningDate, location);
    const plaus = checkPlausibility({
      location,
      eveningDate: r.eveningDate,
      outcome: r.outcome,
      opticalAid: r.opticalAid,
      observedAt: new Date(r.observedAt),
      gpsAccuracyM: r.gpsAccuracyM,
      skyClarity: r.skyClarity,
    }, (opts.now ?? (() => new Date()))());
    const a = g ? assess(g) : null;

    const saved = await store.add({
      eveningDate: r.eveningDate,
      lat: r.lat,
      lon: r.lon,
      gpsAccuracyM: r.gpsAccuracyM ?? null,
      outcome: r.outcome,
      opticalAid: r.opticalAid,
      observedAt: r.observedAt,
      skyClarity: r.skyClarity ?? null,
      notes: r.notes ?? null,
      photo: r.photo ?? null,
      check: {
        q: a?.q ?? NaN,
        yallopZone: a?.yallop ?? "F",
        v: a?.v ?? NaN,
        odehZone: a?.odeh ?? "D",
        moonAgeHours: g?.moonAgeHours ?? NaN,
        lagMinutes: g?.lagMinutes ?? null,
        plausibility: plaus.label,
        reasons: plaus.reasons,
      },
    });
    const { photo: _p, ...rest } = saved;
    return reply.code(201).send({ ...rest, hasPhoto: Boolean(saved.photo) });
  });

  /** Reports for one evening. Coordinates are rounded to ~0.1 degree for public display. */
  app.get("/reports", async (req) => {
    const { date } = z.object({ date: z.string().optional() }).parse(req.query);
    const rows = await store.list({ eveningDate: date });
    return rows.map(({ notes: _notes, gpsAccuracyM: _acc, photo, ...r }) => ({
      ...r,
      hasPhoto: Boolean(photo),
      lat: Math.round(r.lat * 10) / 10,
      lon: Math.round(r.lon * 10) / 10,
    }));
  });

  /** The photo attached to one report, if any. */
  app.get<{ Params: { id: string } }>("/reports/:id/photo", async (req, reply) => {
    const row = await store.get(req.params.id);
    const m = row?.photo?.match(/^data:(image\/[a-z]+);base64,(.+)$/);
    if (!m) return reply.code(404).send({ error: "No photo" });
    return reply.type(m[1]).send(Buffer.from(m[2], "base64"));
  });

  app.get("/scorecard", async () => scorecard(await store.list()));

  return app;
}
