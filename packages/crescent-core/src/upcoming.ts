import { MakeTime, SearchMoonPhase } from "astronomy-engine";

/** The next `count` new moons (conjunctions) after `from`. */
export function upcomingNewMoons(from: Date, count = 4): Date[] {
  const out: Date[] = [];
  let t = MakeTime(from);
  for (let i = 0; i < count; i++) {
    const nm = SearchMoonPhase(0, t, 40);
    if (!nm) break;
    out.push(nm.date);
    t = nm.AddDays(1);
  }
  return out;
}

/** The two evenings worth trying after a conjunction, as YYYY-MM-DD (UTC calendar). */
export function eveningsToTry(conjunction: Date): string[] {
  const day = (offset: number) => new Date(conjunction.getTime() + offset * 86400_000).toISOString().slice(0, 10);
  return conjunction.getUTCHours() < 12 ? [day(0), day(1)] : [day(1), day(2)];
}
