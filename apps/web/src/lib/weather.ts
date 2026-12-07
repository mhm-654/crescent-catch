import {
  clearLineOfSight,
  LIKELIHOOD_ORDER,
  LIKELIHOOD_TEXT,
  type Likelihood,
  destinationPoint,
  LINE_OF_SIGHT_SAMPLES_KM,
  worstAlongLineOfSight,
  type CloudLayers,
  type Location,
} from "@crescent/core";

export interface LineOfSightCloud {
  worst: CloudLayers;
  samples: { km: number; cloud: CloudLayers }[];
}

/**
 * Cloud forecast from Open-Meteo (https://open-meteo.com, CC BY 4.0) at points along the
 * sunset bearing, for the hour nearest the best viewing time. Returns null when the date
 * is outside the forecast range (about 16 days) or the request fails.
 */
export async function fetchLineOfSightCloud(
  loc: Location,
  bearingDeg: number,
  at: Date,
): Promise<LineOfSightCloud | null> {
  const days = (at.getTime() - Date.now()) / 86400_000;
  if (days < -90 || days > 15) return null;

  const points = LINE_OF_SIGHT_SAMPLES_KM.map((km) => ({ km, p: destinationPoint(loc, bearingDeg, km) }));
  const date = at.toISOString().slice(0, 10);
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", points.map((x) => x.p.lat.toFixed(3)).join(","));
  url.searchParams.set("longitude", points.map((x) => x.p.lon.toFixed(3)).join(","));
  url.searchParams.set("hourly", "cloud_cover_low,cloud_cover_mid,cloud_cover_high");
  url.searchParams.set("timezone", "UTC");
  url.searchParams.set("start_date", date);
  url.searchParams.set("end_date", date);

  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = await res.json();
    const list = Array.isArray(body) ? body : [body];
    const hour = at.getUTCHours() + (at.getUTCMinutes() >= 30 ? 1 : 0);
    const samples = list.map((b: any, i: number) => {
      const idx = Math.min(hour, b.hourly.time.length - 1);
      return {
        km: points[i].km,
        cloud: {
          low: b.hourly.cloud_cover_low[idx] ?? 0,
          mid: b.hourly.cloud_cover_mid[idx] ?? 0,
          high: b.hourly.cloud_cover_high[idx] ?? 0,
        },
      };
    });
    return { worst: worstAlongLineOfSight(samples.map((s) => s.cloud)), samples };
  } catch {
    return null;
  }
}

/** One or two plain sentences about how the weather affects the chance tonight. */
export function weatherSentence(
  cloud: LineOfSightCloud | null,
  moonVisible: boolean,
  forecastPossible: boolean,
  loading = false,
): string {
  if (!moonVisible) return "The new moon can't be seen this evening, so the weather won't make a difference.";
  if (!cloud) {
    if (!forecastPossible) return "There's no forecast for this date yet. Check again in the two weeks before.";
    return loading ? "Checking the forecast…" : "We couldn't get the forecast just now. Try again in a moment.";
  }
  const clear = clearLineOfSight(cloud.worst);
  if (clear >= 0.8) return "Clear skies in the west at sunset. Good conditions for spotting the moon.";
  if (clear >= 0.5) return "A few clouds in the west at sunset. They might hide the moon, so find a spot with a wide view.";
  if (clear >= 0.2) return "Heavy clouds in the west at sunset. You'll need a lucky gap in them.";
  return "Thick cloud in the west at sunset. The moon will almost certainly be hidden.";
}

export interface Verdict {
  /** The level used for the colour of the pill. */
  level: Likelihood;
  /** Short words in the pill, e.g. "Less likely". */
  pill: string;
  /** Words after the pill, e.g. "due to heavy clouds". */
  note: string;
}

/**
 * The chance at one place once the weather is taken into account. The map colours show the
 * moon alone; this is the answer for "can I see it from here tonight?".
 */
export function verdictWithWeather(
  evening: Likelihood,
  cloud: LineOfSightCloud | null,
  forecastPossible: boolean,
  loading = false,
): Verdict {
  const plain = { level: evening, pill: LIKELIHOOD_TEXT[evening].short };
  if (evening === "none") return { ...plain, note: "" };
  if (!cloud) {
    if (loading) return { ...plain, note: "· checking clouds…" };
    return { ...plain, note: forecastPossible ? "· no cloud forecast" : "if the sky is clear" };
  }
  const clear = clearLineOfSight(cloud.worst);
  if (clear >= 0.8) return { ...plain, note: "with clear skies" };
  const [drop, why] = clear >= 0.5 ? [1, "some clouds"] : clear >= 0.2 ? [2, "heavy clouds"] : [3, "thick cloud"];
  const level = LIKELIHOOD_ORDER[Math.min(LIKELIHOOD_ORDER.indexOf(evening) + drop, 3)];
  return { level, pill: level === "unlikely" ? "Unlikely" : "Less likely", note: `due to ${why}` };
}
