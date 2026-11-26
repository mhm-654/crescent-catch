/** Times are shown in UTC and in the viewer's own time zone. */
export function fmtTime(d: Date | null | undefined): string {
  if (!d) return "—";
  const utc = d.toISOString().slice(11, 16);
  const local = d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
  return utc === local ? `${utc} UTC` : `${utc} UTC (${local} your time)`;
}

export function fmtDate(d: Date): string {
  return d.toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
}

export const pct = (x: number) => `${Math.round(x * 100)}%`;

export function todayIso(): string {
  const d = new Date();
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}

export function compass(az: number): string {
  const names = ["N", "NNE", "NE", "ENE", "E", "ESE", "SE", "SSE", "S", "SSW", "SW", "WSW", "W", "WNW", "NW", "NNW"];
  return names[Math.round((((az % 360) + 360) % 360) / 22.5) % 16];
}
