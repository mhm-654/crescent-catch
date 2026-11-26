import {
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
  if (days < -1 || days > 15) return null;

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
