/** Dates are YYYY-MM-DD in the viewer's own calendar; times are minutes after the viewer's local midnight. */

export function todayIso(): string {
  return isoOf(new Date());
}

export function isoOf(d: Date): string {
  const off = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - off).toISOString().slice(0, 10);
}

export function addDays(iso: string, n: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + n);
  return isoOf(d);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / 86400_000);
}

/** The moment `minutes` after local midnight on `iso`. */
export function atMinutes(iso: string, minutes: number): Date {
  const d = new Date(`${iso}T00:00:00`);
  d.setMinutes(minutes);
  return d;
}

export function minutesOf(d: Date): number {
  return d.getHours() * 60 + d.getMinutes();
}

export function hhmm(d: Date | null | undefined): string {
  if (!d) return "—";
  return d.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hour12: false });
}

export function hhmmFromMinutes(m: number): string {
  return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** "Sun 7 Feb" (or with the year). */
export function dayLabel(iso: string, withYear = false): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    ...(withYear ? { year: "numeric" } : {}),
  });
}

/** "7 Feb" */
export function shortDay(iso: string): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

export function compassWord(az: number): string {
  const names = ["north", "north-east", "east", "south-east", "south", "south-west", "west", "north-west"];
  return names[Math.round((((az % 360) + 360) % 360) / 45) % 8];
}
