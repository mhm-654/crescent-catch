import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  crescentGeometry,
  eveningLikelihood,
  eveningsToTry,
  moonPhase,
  nextNewCrescent,
  upcomingNewMoons,
  type Location,
} from "@crescent/core";
import { DayModal, GuideModal, ReportModal } from "./components/Modals";
import { MapView, type Layer } from "./components/MapView";
import {
  GuidePanel,
  Legend,
  LikelihoodPill,
  LocationPanel,
  LocationSearch,
  VerdictRow,
  MoonPanel,
  ReportPanel,
  TimeDateControls,
  TimeDatePanel,
  WeatherPanel,
} from "./components/Panels";
import { api, API_URL, type PublicReport } from "./lib/api";
import { forecastAvailable } from "./lib/clouds";
import { pointName, type Place } from "./lib/geocode";
import { addDays, atMinutes, compassWord, dayLabel, hhmm, minutesOf, todayIso } from "./lib/time";
import { fetchLineOfSightCloud, verdictWithWeather, weatherSentence, type LineOfSightCloud } from "./lib/weather";

const BIRMINGHAM: Place = { name: "Birmingham, UK", lat: 52.4862, lon: -1.8904, heightM: 140 };

function useIsMobile() {
  const query = "(max-width: 720px)";
  const [mobile, setMobile] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const m = window.matchMedia(query);
    const on = () => setMobile(m.matches);
    m.addEventListener("change", on);
    return () => m.removeEventListener("change", on);
  }, []);
  return mobile;
}

type ModalName = "day" | "report" | "guide" | null;

export default function App() {
  const mobile = useIsMobile();
  const [place, setPlace] = useState<Place>(BIRMINGHAM);
  const [date, setDate] = useState(todayIso());
  const [minutes, setMinutes] = useState<number | null>(null);
  const [layer, setLayer] = useState<Layer>("moon");
  const [panelsOpen, setPanelsOpen] = useState(true);
  const [menuOpen, setMenuOpen] = useState(false);
  const [modal, setModal] = useState<ModalName>(null);
  const [playing, setPlaying] = useState(false);
  const [showSightings, setShowSightings] = useState(false);
  const [sightings, setSightings] = useState<PublicReport[] | null>(null);
  const [cloud, setCloud] = useState<LineOfSightCloud | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [refresh, setRefresh] = useState(0);

  const location: Location = place;
  const g = useMemo(() => crescentGeometry(date, location), [date, location]);
  const evening = useMemo(() => eveningLikelihood(g), [g]);

  // Unless the user moved the time slider, point it at the best time (or 18:00).
  const shownMinutes = minutes ?? (g?.bestTime && evening !== "none" ? Math.round(minutesOf(g.bestTime) / 15) * 15 : 18 * 60);
  const when = atMinutes(date, shownMinutes);
  const phase = moonPhase(when);
  // The first evening after the next new moon when the crescent can be seen from here.
  const nextCrescent = useMemo(() => {
    const [nm] = upcomingNewMoons(new Date(Date.parse(`${date}T12:00:00`)), 1);
    const first = eveningsToTry(nm)[0];
    for (let d = 0; d <= 3; d++) {
      const iso = addDays(first, d);
      if (eveningLikelihood(crescentGeometry(iso, location)) !== "none") return iso;
    }
    return nextNewCrescent(new Date(Date.parse(`${date}T12:00:00`)));
  }, [date, location]);

  // Greet people with the map where they are, if they allow it.
  useEffect(() => {
    navigator.geolocation?.getCurrentPosition(
      (p) => setPlace({ name: "My location", lat: p.coords.latitude, lon: p.coords.longitude }),
      () => undefined,
      { timeout: 8000 },
    );
  }, []);

  // Weather along the line of sight at the best time.
  useEffect(() => {
    setCloud(null);
    if (!g?.bestTime || evening === "none") return;
    let cancelled = false;
    setCloudLoading(true);
    fetchLineOfSightCloud(location, g.sunsetAzimuth, g.bestTime)
      .then((c) => !cancelled && setCloud(c))
      .finally(() => !cancelled && setCloudLoading(false));
    return () => {
      cancelled = true;
    };
  }, [g, evening, location]);

  // Reported sightings for the chosen evening.
  useEffect(() => {
    if (!showSightings || !API_URL) {
      setSightings(null);
      return;
    }
    api.reports(date).then(setSightings).catch(() => setStatus("Couldn't load reported sightings."));
  }, [showSightings, date, refresh]);

  // Play through the day, 15 minutes per step.
  const minutesRef = useRef(shownMinutes);
  minutesRef.current = shownMinutes;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setMinutes((minutesRef.current + 15) % 1440), 350);
    return () => clearInterval(id);
  }, [playing]);

  const pickDate = (iso: string) => {
    setDate(iso);
    setMinutes(null);
  };
  const pickPlace = (p: Place) => {
    setPlace(p);
    setMinutes(null);
  };
  const locate = () =>
    navigator.geolocation.getCurrentPosition(
      (p) => pickPlace({ name: "My location", lat: p.coords.latitude, lon: p.coords.longitude }),
      () => setStatus("We couldn't get your location. Search for a place instead."),
    );
  const onPickMap = useCallback((lat: number, lon: number) => pickPlace({ name: pointName(lat, lon), lat, lon }), []);
  const onStatus = useCallback((s: string) => setStatus(s), []);

  const visible = evening !== "none" && Boolean(g?.bestTime);
  const weatherText = weatherSentence(cloud, visible, forecastAvailable(date), cloudLoading);
  const verdict = verdictWithWeather(evening, cloud, forecastAvailable(date), cloudLoading);
  const guideText = visible
    ? `Look ${compassWord(g!.sunsetAzimuth)}, where the sun went down, around ${hhmm(g!.bestTime)}. The moon will be low and very thin.`
    : `There's no new crescent to see on this evening. The next chance is ${dayLabel(nextCrescent)}.`;

  const timeProps = {
    date,
    minutes: shownMinutes,
    onMinutes: (m: number) => setMinutes(m),
    onDate: pickDate,
    playing,
    onPlay: () => setPlaying((p) => !p),
    location,
  };

  const layerSwitch = (
    <div className="segmented" role="group" aria-label="Map layer">
      <button type="button" className={layer === "moon" ? "on" : ""} aria-pressed={layer === "moon"} onClick={() => setLayer("moon")}>Moon</button>
      <button type="button" className={layer === "clouds" ? "on" : ""} aria-pressed={layer === "clouds"} onClick={() => setLayer("clouds")}>Clouds</button>
      <button type="button" className={layer === "both" ? "on" : ""} aria-pressed={layer === "both"} onClick={() => setLayer("both")}>Both</button>
    </div>
  );

  const sharedPanels = (
    <>
      <MoonPanel phase={phase.name} phaseIndex={phase.index} nextCrescent={nextCrescent} onJump={() => pickDate(nextCrescent)} />
      <ReportPanel
        onReport={() => setModal("report")}
        showing={showSightings}
        onToggle={() => setShowSightings((s) => !s)}
        count={sightings?.length ?? null}
      />
      <WeatherPanel text={weatherText} />
      <GuidePanel text={guideText} onOpen={() => setModal("guide")} />
    </>
  );

  return (
    <div className={mobile ? "app mobile" : "app"}>
      <MapView
        date={date}
        location={location}
        onPick={onPickMap}
        layer={layer}
        when={when}
        sightings={showSightings ? sightings : null}
        onStatus={onStatus}
      />

      {status && <div className="toast" role="status">{status}</div>}

      {!mobile && (
        <>
          {panelsOpen && (
            <aside className="panels" aria-label="Moon sighting panels">
              <LocationPanel placeName={place.name} onPick={pickPlace} onLocate={locate} verdict={verdict} date={date} />
              <TimeDatePanel {...timeProps} onOpenDay={() => setModal("day")} />
              {sharedPanels}
            </aside>
          )}
          <div className="top-right">
            {layerSwitch}
            <button
              type="button"
              className="icon-btn square"
              aria-label={panelsOpen ? "Hide panels" : "Show panels"}
              aria-pressed={!panelsOpen}
              onClick={() => setPanelsOpen((o) => !o)}
            >
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z" />
              </svg>
            </button>
          </div>
          {!panelsOpen && (
            <div className="time-bar panel">
              <span className="strong">{dayLabel(date)}</span>
              <TimeDateControls {...timeProps} openUp />
            </div>
          )}
          <div className="legend-corner">
            <Legend layer={layer} sightings={showSightings} />
          </div>
        </>
      )}

      {mobile && (
        <>
          <div className="m-top">
            <div className="m-search panel">
              <LocationSearch placeName={place.name} onPick={pickPlace} onLocate={locate} />
            </div>
            <button type="button" className="icon-btn square panel" aria-label="Open menu" aria-expanded={menuOpen} onClick={() => setMenuOpen(true)}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            </button>
          </div>
          <div className="m-legend">
            <Legend layer={layer} sightings={showSightings} compact />
          </div>
          <div className="m-bottom panel">
            <span className="strong">{dayLabel(date)} · {hhmm(when)}</span>
            <LikelihoodPill value={verdict.level} text={verdict.pill} suffix=" here" />
            <button type="button" className="btn ghost" onClick={() => setMenuOpen(true)}>Change</button>
          </div>
          {menuOpen && (
            <>
              <div className="sheet-backdrop" onClick={() => setMenuOpen(false)} />
              <div className="sheet" role="dialog" aria-modal="true" aria-label="Menu">
                <div className="sheet-handle" />
                <div className="sheet-head">
                  {layerSwitch}
                  <button type="button" className="icon-btn" aria-label="Close menu" onClick={() => setMenuOpen(false)}>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" aria-hidden="true">
                      <line x1="6" y1="6" x2="18" y2="18" />
                      <line x1="18" y1="6" x2="6" y2="18" />
                    </svg>
                  </button>
                </div>
                <div className="sheet-body">
                  <section className="panel">
                    <VerdictRow date={date} verdict={verdict} />
                  </section>
                  <TimeDatePanel {...timeProps} onOpenDay={() => setModal("day")} />
                  {sharedPanels}
                </div>
              </div>
            </>
          )}
        </>
      )}

      {modal === "day" && <DayModal date={date} location={location} g={g} evening={evening} onPickDate={pickDate} onClose={() => setModal(null)} />}
      {modal === "report" && (
        <ReportModal
          date={date}
          location={location}
          placeName={place.name}
          g={g}
          onClose={() => setModal(null)}
          onSent={() => {
            setShowSightings(true);
            setRefresh((r) => r + 1);
          }}
        />
      )}
      {modal === "guide" && <GuideModal g={g} evening={evening} nextCrescent={nextCrescent} onClose={() => setModal(null)} />}
    </div>
  );
}
