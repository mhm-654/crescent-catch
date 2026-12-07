import { useState } from "react";
import { LIKELIHOOD_COLOUR, LIKELIHOOD_TEXT, PHASES, type Likelihood, type PhaseName } from "@crescent/core";
import { searchPlaces, type Place } from "../lib/geocode";
import type { Verdict } from "../lib/weather";
import { addDays, daysBetween, dayLabel, hhmmFromMinutes, shortDay, todayIso } from "../lib/time";
import { MoonIcon } from "./MoonIcon";

const PILL_TEXT: Record<Likelihood, string> = {
  very_likely: "#0b2e16",
  likely: "#3d3000",
  possible: "#3a1d00",
  unlikely: "#ffffff",
  none: "#c3c9d4",
};

export function LikelihoodPill({ value, text, suffix = "" }: { value: Likelihood; text?: string; suffix?: string }) {
  return (
    <span
      className="pill"
      style={{ background: LIKELIHOOD_COLOUR[value] ?? "rgba(255,255,255,0.1)", color: PILL_TEXT[value] }}
    >
      {text ?? LIKELIHOOD_TEXT[value].short}
      {suffix}
    </span>
  );
}

/** "Tonight here: [Less likely] due to heavy clouds" */
export function VerdictRow({ date, verdict }: { date: string; verdict: Verdict }) {
  return (
    <div className="row verdict">
      <span>{date === todayIso() ? "Tonight here:" : `${dayLabel(date)} here:`}</span>
      <LikelihoodPill value={verdict.level} text={verdict.pill} />
      {verdict.note && <span className="muted">{verdict.note}</span>}
    </div>
  );
}

/* ---------- Location ---------- */

export function LocationSearch({ placeName, onPick, onLocate }: { placeName: string; onPick: (p: Place) => void; onLocate: () => void }) {
  const [text, setText] = useState<string | null>(null);
  const [results, setResults] = useState<Place[]>([]);
  const [busy, setBusy] = useState(false);

  async function search(e: React.FormEvent) {
    e.preventDefault();
    if (!text) return;
    setBusy(true);
    setResults(await searchPlaces(text));
    setBusy(false);
  }

  return (
    <div className="search">
      <form className="search-row" onSubmit={search} role="search">
        <label className="field">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <line x1="16.5" y1="16.5" x2="21" y2="21" />
          </svg>
          <span className="sr-only">Location</span>
          <input
            type="text"
            value={text ?? placeName}
            onChange={(e) => setText(e.target.value)}
            onFocus={(e) => e.target.select()}
            placeholder="Search for a town or city"
          />
        </label>
        <button type="button" className="icon-btn primary" aria-label="Use my location" onClick={onLocate}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
            <polygon points="3 11 22 2 13 21 11 13 3 11" />
          </svg>
        </button>
      </form>
      {(busy || results.length > 0) && (
        <ul className="results">
          {busy && <li className="muted">Searching…</li>}
          {results.map((r) => (
            <li key={`${r.lat},${r.lon}`}>
              <button
                type="button"
                onClick={() => {
                  onPick(r);
                  setResults([]);
                  setText(null);
                }}
              >
                {r.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function LocationPanel(props: {
  placeName: string;
  onPick: (p: Place) => void;
  onLocate: () => void;
  verdict: Verdict;
  date: string;
}) {
  return (
    <section className="panel">
      <div className="brand">
        <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M15 3a9 9 0 1 0 6 15.7A7 7 0 0 1 15 3z" fill="#8b7cf6" />
        </svg>
        <span>Crescent Catch</span>
      </div>
      <LocationSearch placeName={props.placeName} onPick={props.onPick} onLocate={props.onLocate} />
      <VerdictRow date={props.date} verdict={props.verdict} />
    </section>
  );
}

/* ---------- Time & date ---------- */

export const DATE_RANGE = { before: 60, after: 180 };

export function TimeDateControls(props: {
  date: string;
  minutes: number;
  onMinutes: (m: number) => void;
  onDate: (iso: string) => void;
  playing: boolean;
  onPlay: () => void;
}) {
  const today = todayIso();
  const offset = daysBetween(today, props.date);
  return (
    <>
      <div className="slider-row">
        <label htmlFor="time-slider" className="slider-label">Time</label>
        <input
          id="time-slider"
          type="range"
          min={0}
          max={1425}
          step={15}
          value={props.minutes}
          onChange={(e) => props.onMinutes(Number(e.target.value))}
          style={{ ["--fill" as string]: `${(props.minutes / 1425) * 100}%` }}
        />
        <span className="slider-value">{hhmmFromMinutes(props.minutes)}</span>
        <button type="button" className="icon-btn" aria-label={props.playing ? "Pause" : "Play through the day"} onClick={props.onPlay}>
          {props.playing ? (
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="4" width="5" height="16" fill="currentColor" /><rect x="14" y="4" width="5" height="16" fill="currentColor" /></svg>
          ) : (
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true"><polygon points="5 3 21 12 5 21" fill="currentColor" /></svg>
          )}
        </button>
      </div>
      <div className="slider-row">
        <label htmlFor="date-slider" className="slider-label">Date</label>
        <input
          id="date-slider"
          type="range"
          min={-DATE_RANGE.before}
          max={DATE_RANGE.after}
          step={1}
          value={Math.max(-DATE_RANGE.before, Math.min(DATE_RANGE.after, offset))}
          onChange={(e) => props.onDate(addDays(today, Number(e.target.value)))}
          style={{ ["--fill" as string]: `${((offset + DATE_RANGE.before) / (DATE_RANGE.before + DATE_RANGE.after)) * 100}%` }}
        />
        <span className="slider-value">{shortDay(props.date)}</span>
        <div className="pair">
          <button type="button" className="icon-btn" aria-label="Previous day" onClick={() => props.onDate(addDays(props.date, -1))}>‹</button>
          <button type="button" className="icon-btn" aria-label="Next day" onClick={() => props.onDate(addDays(props.date, 1))}>›</button>
        </div>
      </div>
    </>
  );
}

export function TimeDatePanel(props: Parameters<typeof TimeDateControls>[0] & { onOpenDay: () => void }) {
  return (
    <section className="panel">
      <TimeDateControls {...props} />
      <button type="button" className="link-btn" onClick={props.onOpenDay}>See the whole day</button>
    </section>
  );
}

/* ---------- Moon phase ---------- */

export function MoonPanel({ phase, phaseIndex, nextCrescent, onJump }: { phase: PhaseName; phaseIndex: number; nextCrescent: string; onJump: () => void }) {
  return (
    <section className="panel">
      <div className="moon-row">
        <div className="moon-text">
          <div><span className="muted">Moon phase:</span> <b>{phase}</b></div>
          <div>
            <span className="muted">Next new crescent:</span>{" "}
            <button type="button" className="link-btn inline" onClick={onJump}>{shortDay(nextCrescent)}</button>
          </div>
        </div>
        <MoonIcon index={phaseIndex} size={36} label={phase} />
      </div>
      <div className="phases" role="img" aria-label={`The eight moon phases, with ${phase} highlighted`}>
        {PHASES.map((p, i) => (
          <span key={p} className={i === phaseIndex ? "phase on" : "phase"} title={p}>
            <MoonIcon index={i} size={18} />
          </span>
        ))}
      </div>
    </section>
  );
}

/* ---------- Report ---------- */

export function ReportPanel({ onReport, showing, onToggle, count }: { onReport: () => void; showing: boolean; onToggle: () => void; count: number | null }) {
  return (
    <section className="panel">
      <h2>Report</h2>
      <div className="stack report-btns">
        <button type="button" className="btn primary" onClick={onReport}>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
            <circle cx="12" cy="13" r="4" />
          </svg>
          Tell us what you saw
        </button>
        <button type="button" className={showing ? "btn light" : "btn outline"} aria-pressed={showing} onClick={onToggle}>
          {showing ? `Hide sightings${count !== null ? ` (${count})` : ""}` : "Reported sightings"}
        </button>
      </div>
    </section>
  );
}

/* ---------- Weather & guide ---------- */

export function WeatherPanel({ text }: { text: string }) {
  return (
    <section className="panel">
      <h2 className="with-icon">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M17.5 19H7a5 5 0 1 1 1.2-9.86A6 6 0 0 1 19.5 11 4 4 0 0 1 17.5 19z" />
        </svg>
        Weather
      </h2>
      <p>{text}</p>
    </section>
  );
}

export function GuidePanel({ text, onOpen }: { text: string; onOpen: () => void }) {
  return (
    <section className="panel">
      <h2>Moon sighting guide</h2>
      <p>
        {text}{" "}
        <button type="button" className="link-btn inline-link" onClick={onOpen}>Read the guide</button>
      </p>
    </section>
  );
}

/* ---------- Legend ---------- */

function CloudKey() {
  return (
    <>
      <div className="legend-title">Clouds</div>
      <div className="cloud-bar" />
      <div className="cloud-scale"><span>Clear</span><span>Some</span><span>Thick</span></div>
    </>
  );
}

export function Legend({ layer, sightings, compact = false }: { layer: "moon" | "clouds" | "both"; sightings: boolean; compact?: boolean }) {
  if (layer === "clouds") {
    return (
      <div className={compact ? "legend compact" : "legend"}>
        <CloudKey />
      </div>
    );
  }
  const levels: Likelihood[] = ["very_likely", "likely", "possible", "unlikely"];
  return (
    <div className={compact ? "legend compact" : "legend"}>
      {levels.map((l) => (
        <div key={l} className="legend-row">
          <span className="swatch" style={{ background: LIKELIHOOD_COLOUR[l]! }} />
          {compact ? LIKELIHOOD_TEXT[l].short : LIKELIHOOD_TEXT[l].long}
        </div>
      ))}
      {layer === "both" && (
        <>
          <div className="rule" />
          {compact ? <div className="legend-row"><span className="swatch cloud-swatch" />Clouds</div> : <CloudKey />}
        </>
      )}
      {sightings && !compact && (
        <>
          <div className="rule" />
          <div className="dots-key"><span><i className="dot seen" /> seen</span><span><i className="dot not" /> not seen</span><span><i className="dot cloud" /> too cloudy</span></div>
        </>
      )}
    </div>
  );
}
