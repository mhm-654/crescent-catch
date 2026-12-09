import { useEffect, useMemo, useRef, useState } from "react";
import {
  crescentGeometry,
  eveningLikelihood,
  LIKELIHOOD_COLOUR,
  LIKELIHOOD_TEXT,
  upcomingNewMoons,
  type Likelihood,
  type Location,
} from "@crescent/core";
import { addDays, dayLabel, todayIso } from "../lib/time";

const WEEKDAYS = ["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"];

function CalendarIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <line x1="3" y1="10" x2="21" y2="10" />
      <line x1="8" y1="3" x2="8" y2="7" />
      <line x1="16" y1="3" x2="16" y2="7" />
    </svg>
  );
}

/** Monday-first grid of ISO dates covering the month, padded with the days around it. */
function monthGrid(year: number, month: number): string[] {
  const first = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const lead = (new Date(`${first}T12:00:00`).getDay() + 6) % 7;
  const start = addDays(first, -lead);
  return Array.from({ length: 42 }, (_, i) => addDays(start, i));
}

/** How likely the new crescent is on each evening of the grid, at this place (clear sky). */
function useCrescentEvenings(days: string[], location: Location): Map<string, Likelihood> {
  return useMemo(() => {
    const known = upcomingNewMoons(new Date(Date.parse(`${days[0]}T12:00:00`) - 40 * 86400_000), 4);
    const out = new Map<string, Likelihood>();
    for (const d of days) {
      const l = eveningLikelihood(crescentGeometry(d, location, known));
      if (l !== "none") out.set(d, l);
    }
    return out;
  }, [days[0], location.lat, location.lon]);
}

export function DatePicker({
  date,
  onDate,
  location,
  openUp = false,
}: {
  date: string;
  onDate: (iso: string) => void;
  location: Location;
  openUp?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [view, setView] = useState(() => ({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 }));
  const box = useRef<HTMLDivElement>(null);

  // Show the chosen date's month each time the calendar opens.
  useEffect(() => {
    if (open) setView({ y: Number(date.slice(0, 4)), m: Number(date.slice(5, 7)) - 1 });
  }, [open, date]);

  // Close on a click outside or on Escape.
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => box.current && !box.current.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const days = useMemo(() => monthGrid(view.y, view.m), [view.y, view.m]);
  const evenings = useCrescentEvenings(days, location);
  const today = todayIso();
  const monthName = new Date(view.y, view.m, 15).toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const step = (n: number) => setView((v) => ({ y: v.y + Math.floor((v.m + n) / 12), m: (((v.m + n) % 12) + 12) % 12 }));
  const pick = (iso: string) => {
    onDate(iso);
    setOpen(false);
  };

  return (
    <div className="date-picker" ref={box}>
      <button type="button" className="date-btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        <CalendarIcon />
        <span>{dayLabel(date)}</span>
      </button>
      {open && (
        <div className={openUp ? "calendar up" : "calendar"} role="dialog" aria-label="Choose a date">
          <div className="cal-head">
            <button type="button" className="icon-btn" aria-label="Previous month" onClick={() => step(-1)}>‹</button>
            <span className="strong">{monthName}</span>
            <button type="button" className="icon-btn" aria-label="Next month" onClick={() => step(1)}>›</button>
          </div>
          <div className="cal-grid">
            {WEEKDAYS.map((w) => (
              <span key={w} className="cal-wd">{w}</span>
            ))}
            {days.map((d) => {
              const level = evenings.get(d);
              const cls = ["cal-day"];
              if (Number(d.slice(5, 7)) - 1 !== view.m) cls.push("other");
              if (d === today) cls.push("today");
              if (d === date) cls.push("on");
              return (
                <button
                  key={d}
                  type="button"
                  className={cls.join(" ")}
                  aria-pressed={d === date}
                  aria-label={`${dayLabel(d, true)}${level ? `, new crescent: ${LIKELIHOOD_TEXT[level].short}` : ""}`}
                  onClick={() => pick(d)}
                >
                  {Number(d.slice(8))}
                  {level && <i className="cal-dot" style={{ background: LIKELIHOOD_COLOUR[level]! }} />}
                </button>
              );
            })}
          </div>
          <div className="cal-foot">
            <button type="button" className="link-btn" onClick={() => pick(today)}>Today</button>
            <span className="muted"><i className="cal-dot inline" /> new crescent here</span>
          </div>
        </div>
      )}
    </div>
  );
}
