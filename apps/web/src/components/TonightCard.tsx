import { chanceOfSeeing, ODEH_MEANING, YALLOP_MEANING, type Assessment, type CrescentGeometry } from "@crescent/core";
import { fmtTime, pct } from "../lib/format";
import type { LineOfSightCloud } from "../lib/weather";

interface Props {
  placeName: string;
  dateLabel: string;
  g: CrescentGeometry | null;
  a: Assessment | null;
  cloud: LineOfSightCloud | null;
  cloudLoading: boolean;
}

export function TonightCard({ placeName, dateLabel, g, a, cloud, cloudLoading }: Props) {
  if (!g || !a) {
    return (
      <section className="card">
        <h2>Tonight</h2>
        <p>The sun does not set here on this date.</p>
      </section>
    );
  }
  const chance = chanceOfSeeing(a.yallop, cloud?.worst ?? null);

  return (
    <section className="card">
      <p className="eyebrow">1 · Tonight</p>
      <h2>
        {placeName} · {dateLabel}
      </h2>
      <div className={`verdict zone-${a.yallop}`}>
        <strong>{a.verdict}</strong>
        <span>
          Chance of seeing it: <b>{pct(chance.overall)}</b>
          {cloud ? ` (sky clear: ${pct(chance.lineOfSight)})` : cloudLoading ? " (checking the weather…)" : " (no weather forecast for this date)"}
        </span>
      </div>
      <dl className="facts">
        <dt>Sunset</dt>
        <dd>{fmtTime(g.sunset)}</dd>
        <dt>Moonset</dt>
        <dd>{fmtTime(g.moonset)}</dd>
        <dt>Lag</dt>
        <dd>{g.lagMinutes !== null ? `${Math.round(g.lagMinutes)} min` : "—"}</dd>
        <dt>Moon age</dt>
        <dd>{g.moonAgeHours.toFixed(1)} h</dd>
        <dt>Best time</dt>
        <dd>{fmtTime(g.bestTime)}</dd>
        <dt>Yallop</dt>
        <dd title={YALLOP_MEANING[a.yallop]}>
          zone {a.yallop} (q = {a.q.toFixed(3)}) — {YALLOP_MEANING[a.yallop]}
        </dd>
        <dt>Odeh</dt>
        <dd title={ODEH_MEANING[a.odeh]}>
          zone {a.odeh} (V = {a.v.toFixed(2)}) — {ODEH_MEANING[a.odeh]}
        </dd>
        {cloud && (
          <>
            <dt>Cloud (worst on line of sight)</dt>
            <dd>
              low {cloud.worst.low}% · mid {cloud.worst.mid}% · high {cloud.worst.high}%
            </dd>
          </>
        )}
      </dl>
      <p className="small muted">
        Probabilities are provisional until the model in notebooks/ is trained. Weather: Open-Meteo (CC BY 4.0).
      </p>
    </section>
  );
}
