import type { Location } from "@crescent/core";

export interface Place extends Location {
  name: string;
}

/** Place search with the free Open-Meteo geocoding API (no key needed). */
export async function searchPlaces(query: string): Promise<Place[]> {
  const q = query.trim();
  if (q.length < 2) return [];
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", q);
  url.searchParams.set("count", "6");
  url.searchParams.set("language", "en");
  try {
    const res = await fetch(url);
    if (!res.ok) return [];
    const body = await res.json();
    return (body.results ?? []).map((r: any) => ({
      name: [r.name, r.admin1, r.country].filter(Boolean).filter((v: string, i: number, a: string[]) => a.indexOf(v) === i).join(", "),
      lat: r.latitude,
      lon: r.longitude,
      heightM: r.elevation ?? 0,
    }));
  } catch {
    return [];
  }
}

/** A short name for a point the user clicked on the map. */
export function pointName(lat: number, lon: number): string {
  const ns = lat >= 0 ? "N" : "S";
  const ew = lon >= 0 ? "E" : "W";
  return `${Math.abs(lat).toFixed(2)}°${ns}, ${Math.abs(lon).toFixed(2)}°${ew}`;
}
