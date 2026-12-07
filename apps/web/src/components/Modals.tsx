import { useMemo, useState, type ReactNode } from "react";
import {
  crescentGeometry,
  eveningLikelihood,
  LIKELIHOOD_COLOUR,
  likelihoodAt,
  type CrescentGeometry,
  type Likelihood,
  type Location,
} from "@crescent/core";
import { api, API_URL, downscalePhoto, type OpticalAid, type Outcome } from "../lib/api";
import { addDays, atMinutes, compassWord, dayLabel, hhmm, minutesOf } from "../lib/time";
import { LikelihoodPill } from "./Panels";

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: ReactNode }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal panel" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h1>{title}</h1>
          <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
              <line x1="6" y1="6" x2="18" y2="18" />
              <line x1="18" y1="6" x2="6" y2="18" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

/* ---------- The whole day ---------- */

export function DayModal(props: {
  date: string;
  location: Location;
  g: CrescentGeometry | null;
  evening: Likelihood;
  onPickDate: (iso: string) => void;
  onClose: () => void;
}) {
  const { date, location, g, evening } = props;
  const hours = useMemo(
    () => Array.from({ length: 24 }, (_, h) => likelihoodAt(g, evening, atMinutes(date, h * 60 + 30)).likelihood),
    [g, evening, date],
  );
  const evenings = useMemo(
    () =>
      [-2, -1, 0, 1, 2].map((n) => {
        const iso = addDays(date, n);
        const eg = crescentGeometry(iso, location);
        const l = eveningLikelihood(eg);
        let note = l === "none" ? "can't be seen" : `look at ${hhmm(eg?.bestTime)}`;
        if (l === "none" && eg && eg.moonAgeHours > 24 * 4) note = "not a new-moon evening";
        return { iso, l, note };
      }),
    [date, location],
  );

  return (
    <Modal title="Time & date" onClose={props.onClose}>
      <div className="stack">
        <b>{dayLabel(date)}, through the day</b>
        <div className="hours" aria-hidden="true">
          {hours.map((l, i) => (
            <span key={i} style={{ background: LIKELIHOOD_COLOUR[l] ?? "rgba(255,255,255,0.1)" }} />
          ))}
        </div>
        <div className="hour-scale"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
        {g && evening !== "none" ? (
          <ul className="plain">
            <li>Too bright until sunset at <b>{hhmm(g.sunset)}</b></li>
            <li>Best time to look: <b className="accent">{hhmm(g.bestTime)}</b></li>
            <li>Gone after <b>{hhmm(g.moonset)}</b>, when the moon sets</li>
          </ul>
        ) : (
          <p>The new moon can't be seen on this evening.</p>
        )}
      </div>
      <div className="rule" />
      <div className="stack">
        <b>Other evenings</b>
        {evenings.map((e) => (
          <button
            key={e.iso}
            type="button"
            className={e.iso === date ? "evening on" : "evening"}
            onClick={() => {
              props.onPickDate(e.iso);
              props.onClose();
            }}
          >
            <span className="evening-day">{dayLabel(e.iso)}</span>
            <LikelihoodPill value={e.l} />
            <span className="muted evening-note">{e.note}</span>
          </button>
        ))}
      </div>
    </Modal>
  );
}

/* ---------- Report ---------- */

function Choice<T extends string>({ value, current, onPick, children }: { value: T; current: T; onPick: (v: T) => void; children: ReactNode }) {
  return (
    <button type="button" className={value === current ? "btn primary" : "btn outline"} aria-pressed={value === current} onClick={() => onPick(value)}>
      {children}
    </button>
  );
}

export function ReportModal(props: { date: string; location: Location; placeName: string; g: CrescentGeometry | null; onClose: () => void; onSent: () => void }) {
  const [outcome, setOutcome] = useState<Outcome>("seen");
  const [aid, setAid] = useState<OpticalAid>("eye");
  const [time, setTime] = useState(() => {
    const t = props.g?.bestTime ?? new Date();
    const m = minutesOf(t);
    return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
  });
  const [where, setWhere] = useState<{ loc: Location; name: string; accuracy?: number }>({ loc: props.location, name: props.placeName });
  const [photo, setPhoto] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState<{ kind: "idle" | "busy" | "done" | "error"; text?: string }>({ kind: "idle" });

  const useGps = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => setWhere({ loc: { lat: p.coords.latitude, lon: p.coords.longitude }, name: "My location", accuracy: p.coords.accuracy }),
      () => setStatus({ kind: "error", text: "We couldn't get your location. The place on the map will be used." }),
      { enableHighAccuracy: true },
    );

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    try {
      setPhoto(await downscalePhoto(file));
    } catch {
      setStatus({ kind: "error", text: "That photo couldn't be read. Try a JPEG or PNG." });
    }
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    setStatus({ kind: "busy" });
    try {
      const [h, m] = time.split(":").map(Number);
      const saved = await api.submitReport({
        eveningDate: props.date,
        lat: where.loc.lat,
        lon: where.loc.lon,
        gpsAccuracyM: where.accuracy,
        outcome,
        opticalAid: aid,
        observedAt: atMinutes(props.date, h * 60 + m).toISOString(),
        skyClarity: outcome === "clouded_out" ? "cloudy" : undefined,
        notes: notes || undefined,
        photo: photo ?? undefined,
      });
      const p = saved.check.plausibility;
      setStatus({
        kind: "done",
        text:
          p === "consistent"
            ? "Thank you! Your report is now on the map."
            : p === "surprising"
              ? "Thank you! This one is unusual for tonight's conditions, so we'll double-check it before it counts."
              : `Thank you. We couldn't match this to where the moon was (${saved.check.reasons[0]?.toLowerCase() ?? "time or place"}), so it won't count in the results.`,
      });
      props.onSent();
    } catch (err) {
      setStatus({ kind: "error", text: (err as Error).message });
    }
  }

  return (
    <Modal title="Tell us what you saw" onClose={props.onClose}>
      {status.kind === "done" ? (
        <div className="stack">
          <p>{status.text}</p>
          <button type="button" className="btn primary" onClick={props.onClose}>Back to the map</button>
        </div>
      ) : (
        <form className="stack gap16" onSubmit={send}>
          {!API_URL && <p className="warn">Reports aren't switched on for this copy of the site yet.</p>}
          <fieldset>
            <legend>Did you see the moon?</legend>
            <div className="grid3">
              <Choice value="seen" current={outcome} onPick={setOutcome}>Yes</Choice>
              <Choice value="not_seen" current={outcome} onPick={setOutcome}>No</Choice>
              <Choice value="clouded_out" current={outcome} onPick={setOutcome}>Too cloudy</Choice>
            </div>
          </fieldset>
          <fieldset>
            <legend>How did you look?</legend>
            <div className="grid3">
              <Choice value="eye" current={aid} onPick={setAid}>My eyes</Choice>
              <Choice value="binoculars" current={aid} onPick={setAid}>Binoculars</Choice>
              <Choice value="telescope" current={aid} onPick={setAid}>Telescope</Choice>
            </div>
          </fieldset>
          <div className="grid2">
            <label className="labelled">
              {outcome === "seen" ? "What time?" : "When did you look?"}
              <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
            </label>
            <div className="labelled">
              Where?
              <div className="where">
                <span title={where.name}>{where.name}</span>
                <button type="button" className="icon-btn" aria-label="Use my GPS location" onClick={useGps}>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="3 11 22 2 13 21 11 13 3 11" /></svg>
                </button>
              </div>
            </div>
          </div>
          <label className="photo-drop">
            {photo ? (
              <img src={photo} alt="Your photo" />
            ) : (
              <>
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#a99cff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                <span>Add a photo</span>
              </>
            )}
            <input type="file" accept="image/*" className="sr-only" onChange={(e) => pickPhoto(e.target.files?.[0])} />
          </label>
          <label className="labelled">
            Tell us more
            <textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} placeholder="For example: very thin, just above the rooftops" />
          </label>
          {status.kind === "error" && <p className="warn">{status.text}</p>}
          <button type="submit" className="btn primary big" disabled={!API_URL || status.kind === "busy"}>
            {status.kind === "busy" ? "Sending…" : "Send"}
          </button>
        </form>
      )}
    </Modal>
  );
}

/* ---------- Guide ---------- */

export function GuideModal({ g, evening, nextCrescent, onClose }: { g: CrescentGeometry | null; evening: Likelihood; nextCrescent: string; onClose: () => void }) {
  const fingers = g ? Math.max(1, Math.round(g.moonAltitude / 2)) : 2;
  const direction = g ? compassWord(g.sunsetAzimuth) : "west";
  const visible = evening !== "none" && g?.bestTime;
  return (
    <Modal title="Moon sighting guide" onClose={onClose}>
      <svg viewBox="0 0 366 120" className="guide-art" role="img" aria-label={`The thin moon sits about ${fingers} fingers above where the sun went down`}>
        <rect width="366" height="120" fill="#2b3a5c" />
        <rect y="92" width="366" height="28" fill="#161c28" />
        <line x1="0" y1="92" x2="366" y2="92" stroke="#7d8fb3" />
        <circle cx="183" cy="100" r="9" fill="#e89a42" />
        <path d="M172 46 A12 12 0 0 0 196 46 A12 6 0 0 1 172 46 Z" fill="#f1e6c8" />
        <rect x="138" y="58" width="12" height="34" rx="6" fill="#c9a98a" />
        <rect x="126" y="62" width="12" height="30" rx="6" fill="#d6b899" />
        <line x1="212" y1="50" x2="212" y2="90" stroke="#fff" strokeWidth="1.5" strokeDasharray="3 3" />
        <text x="220" y="74" fill="#fff" fontSize="12">{fingers} {fingers === 1 ? "finger" : "fingers"} up</text>
        <text x="183" y="114" fill="#fff" fontSize="11" textAnchor="middle">where the sun went down</text>
      </svg>
      {!visible && <p className="warn">There's no new crescent to see on this evening. The next chance is {dayLabel(nextCrescent)}.</p>}
      <ol className="steps">
        <li><b>Go out just after sunset.</b> {visible ? <>The best time is {hhmm(g!.bestTime)}.</> : <>Around half an hour after sunset is best.</>}</li>
        <li><b>Face {direction},</b> where the sun went down. Find a spot with nothing blocking the view, like a hill or a field.</li>
        <li><b>Look low.</b> Hold your arm out. The moon is about {fingers} {fingers === 1 ? "finger" : "fingers"} above the ground and looks like a thin smile.</li>
        <li><b>Got binoculars?</b> Use them to find it first, then try with your eyes.</li>
      </ol>
      <p className="caution">Never look at the sun. Wait until it has fully set before using binoculars.</p>
    </Modal>
  );
}
