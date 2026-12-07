import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { OpticalAid, Outcome, PlausibilityLabel, SkyClarity } from "@crescent/core";

/** A report as stored, with the server's own check attached. */
export interface StoredReport {
  id: string;
  createdAt: string;
  eveningDate: string;
  lat: number;
  lon: number;
  gpsAccuracyM: number | null;
  outcome: Outcome;
  opticalAid: OpticalAid;
  observedAt: string;
  skyClarity: SkyClarity | null;
  notes: string | null;
  /** Optional photo as a data URL (downscaled JPEG from the browser). */
  photo: string | null;
  check: {
    q: number;
    yallopZone: string;
    v: number;
    odehZone: string;
    moonAgeHours: number;
    lagMinutes: number | null;
    plausibility: PlausibilityLabel;
    reasons: string[];
  };
}

export interface ReportStore {
  add(r: Omit<StoredReport, "id" | "createdAt">): Promise<StoredReport>;
  list(filter?: { eveningDate?: string }): Promise<StoredReport[]>;
  get(id: string): Promise<StoredReport | null>;
  readonly kind: string;
}

/** Default store for local development and the first demo: data is lost on restart. */
export class MemoryStore implements ReportStore {
  readonly kind = "memory";
  private rows: StoredReport[] = [];
  async add(r: Omit<StoredReport, "id" | "createdAt">) {
    const row = { ...r, id: crypto.randomUUID(), createdAt: new Date().toISOString() };
    this.rows.push(row);
    return row;
  }
  async list(filter?: { eveningDate?: string }) {
    return this.rows.filter((r) => !filter?.eveningDate || r.eveningDate === filter.eveningDate);
  }
  async get(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
}

/** Supabase (Postgres) store. Table definition: apps/api/db/schema.sql. */
export class SupabaseStore implements ReportStore {
  readonly kind = "supabase";
  constructor(private db: SupabaseClient) {}

  async add(r: Omit<StoredReport, "id" | "createdAt">) {
    const { data, error } = await this.db
      .from("reports")
      .insert({
        evening_date: r.eveningDate,
        lat: r.lat,
        lon: r.lon,
        gps_accuracy_m: r.gpsAccuracyM,
        outcome: r.outcome,
        optical_aid: r.opticalAid,
        observed_at: r.observedAt,
        sky_clarity: r.skyClarity,
        notes: r.notes,
        photo: r.photo,
        check_result: r.check,
      })
      .select()
      .single();
    if (error) throw error;
    return fromRow(data);
  }

  async list(filter?: { eveningDate?: string }) {
    let q = this.db.from("reports").select("*").order("observed_at", { ascending: true });
    if (filter?.eveningDate) q = q.eq("evening_date", filter.eveningDate);
    const { data, error } = await q;
    if (error) throw error;
    return (data ?? []).map(fromRow);
  }

  async get(id: string) {
    const { data, error } = await this.db.from("reports").select("*").eq("id", id).maybeSingle();
    if (error) throw error;
    return data ? fromRow(data) : null;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function fromRow(d: any): StoredReport {
  return {
    id: d.id,
    createdAt: d.created_at,
    eveningDate: d.evening_date,
    lat: d.lat,
    lon: d.lon,
    gpsAccuracyM: d.gps_accuracy_m,
    outcome: d.outcome,
    opticalAid: d.optical_aid,
    observedAt: d.observed_at,
    skyClarity: d.sky_clarity,
    notes: d.notes,
    photo: d.photo ?? null,
    check: d.check_result,
  };
}

export function storeFromEnv(env = process.env): ReportStore {
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return new SupabaseStore(createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } }));
  }
  return new MemoryStore();
}
