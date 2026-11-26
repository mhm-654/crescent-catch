import { useState } from "react";
import type { Location } from "@crescent/core";
import { api, API_URL, type ReportPayload } from "../lib/api";

interface Props {
  date: string;
  location: Location;
  onSubmitted: () => void;
}

const nowLocalTime = () => new Date().toTimeString().slice(0, 5);

export function ReportForm({ date, location, onSubmitted }: Props) {
  const [outcome, setOutcome] = useState<ReportPayload["outcome"]>("seen");
  const [aid, setAid] = useState<ReportPayload["opticalAid"]>("eye");
  const [time, setTime] = useState(nowLocalTime());
  const [sky, setSky] = useState<NonNullable<ReportPayload["skyClarity"]>>("clear");
  const [notes, setNotes] = useState("");
  const [gps, setGps] = useState<{ loc: Location; accuracy: number } | null>(null);
  const [status, setStatus] = useState<string>("");

  const useMyLocation = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => setGps({ loc: { lat: p.coords.latitude, lon: p.coords.longitude }, accuracy: p.coords.accuracy }),
      () => setStatus("Could not get your location; the map point will be used."),
      { enableHighAccuracy: true },
    );

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const where = gps?.loc ?? location;
    // The time is entered in the observer's local clock time on the chosen evening.
    const observedAt = new Date(`${date}T${time}:00`).toISOString();
    setStatus("Sending…");
    try {
      const saved = await api.submitReport({
        eveningDate: date,
        lat: where.lat,
        lon: where.lon,
        gpsAccuracyM: gps?.accuracy,
        outcome,
        opticalAid: aid,
        observedAt,
        skyClarity: sky,
        notes: notes || undefined,
      });
      const c = saved.check;
      setStatus(
        `Saved. Server check: ${c.plausibility}${c.reasons.length ? ` (${c.reasons.join("; ")})` : ""}. Yallop ${c.yallopZone}, Odeh ${c.odehZone}.`,
      );
      onSubmitted();
    } catch (err) {
      setStatus(`Not saved: ${(err as Error).message}`);
    }
  }

  const choice = <T extends string>(value: T, current: T, set: (v: T) => void, label: string) => (
    <button type="button" className={`pill ${value === current ? "on" : ""}`} onClick={() => set(value)}>
      {label}
    </button>
  );

  return (
    <section className="card">
      <p className="eyebrow">3 · Report</p>
      <h2>Did you see the crescent?</h2>
      {!API_URL && <p className="warn small">No back end is configured for this build, so reports cannot be sent.</p>}
      <form onSubmit={submit}>
        <div className="pills">
          {choice("seen", outcome, setOutcome, "Seen")}
          {choice("not_seen", outcome, setOutcome, "Not seen")}
          {choice("clouded_out", outcome, setOutcome, "Clouded out")}
        </div>
        <p className="small muted">Optical aid</p>
        <div className="pills">
          {choice("eye", aid, setAid, "Eye")}
          {choice("binoculars", aid, setAid, "Binoculars")}
          {choice("telescope", aid, setAid, "Telescope")}
          {choice("camera", aid, setAid, "Camera")}
        </div>
        <label>
          {outcome === "seen" ? "Time first seen" : "Time you looked"} (your clock)
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} required />
        </label>
        <label>
          Sky
          <select value={sky} onChange={(e) => setSky(e.target.value as typeof sky)}>
            <option value="clear">Clear</option>
            <option value="hazy">Hazy</option>
            <option value="partly_cloudy">Partly cloudy</option>
            <option value="cloudy">Cloudy</option>
          </select>
        </label>
        <label>
          Notes (optional)
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} maxLength={1000} />
        </label>
        <p className="small">
          Location:{" "}
          {gps
            ? `GPS ${gps.loc.lat.toFixed(4)}, ${gps.loc.lon.toFixed(4)} (±${Math.round(gps.accuracy)} m)`
            : `map point ${location.lat.toFixed(3)}, ${location.lon.toFixed(3)}`}{" "}
          <button type="button" className="link" onClick={useMyLocation}>
            use my GPS
          </button>
        </p>
        <button type="submit" className="primary" disabled={!API_URL}>
          Submit report
        </button>
      </form>
      {status && <p className="small status">{status}</p>}
    </section>
  );
}
