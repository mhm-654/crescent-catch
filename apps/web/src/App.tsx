import { useEffect, useMemo, useState } from "react";
import { assess, crescentGeometry, eveningsToTry, upcomingNewMoons, type Location } from "@crescent/core";
import { HorizonView } from "./components/HorizonView";
import { MapView } from "./components/MapView";
import { ReportForm } from "./components/ReportForm";
import { Scorecard } from "./components/Scorecard";
import { TonightCard } from "./components/TonightCard";
import { api, API_URL } from "./lib/api";
import { fmtDate, todayIso } from "./lib/format";
import { fetchLineOfSightCloud, type LineOfSightCloud } from "./lib/weather";

const BIRMINGHAM: Location = { lat: 52.4862, lon: -1.8904, heightM: 140 };

export default function App() {
  const [location, setLocation] = useState<Location>(BIRMINGHAM);
  const [placeName, setPlaceName] = useState("Birmingham");
  const [date, setDate] = useState(todayIso());
  const [cloud, setCloud] = useState<LineOfSightCloud | null>(null);
  const [cloudLoading, setCloudLoading] = useState(false);
  const [reports, setReports] = useState<{ lat: number; lon: number; outcome: string }[]>([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [apiStatus, setApiStatus] = useState(API_URL ? "checking…" : "not configured");

  const g = useMemo(() => crescentGeometry(date, location), [date, location]);
  const a = useMemo(() => (g ? assess(g) : null), [g]);
  const upcoming = useMemo(() => upcomingNewMoons(new Date(Date.now() - 3 * 86400_000), 4), []);

  useEffect(() => {
    setCloud(null);
    if (!g?.bestTime) return;
    setCloudLoading(true);
    fetchLineOfSightCloud(location, g.sunsetAzimuth, g.bestTime)
      .then(setCloud)
      .finally(() => setCloudLoading(false));
  }, [g, location]);

  useEffect(() => {
    if (!API_URL) return;
    api.health().then((h) => setApiStatus(`online (${h.store} store)`)).catch(() => setApiStatus("offline"));
  }, []);

  useEffect(() => {
    if (!API_URL) return;
    api.reports(date).then(setReports).catch(() => setReports([]));
  }, [date, refreshKey]);

  const pick = (l: Location) => {
    setLocation(l);
    setPlaceName(`${l.lat.toFixed(2)}°, ${l.lon.toFixed(2)}°`);
  };

  return (
    <div className="page">
      <header>
        <h1>Crescent Loop</h1>
        <p className="muted">Can you see the new crescent moon tonight, and where should you look?</p>
        <div className="controls">
          <label>
            Evening of <input type="date" value={date} onChange={(e) => e.target.value && setDate(e.target.value)} />
          </label>
          <button
            type="button"
            onClick={() =>
              navigator.geolocation.getCurrentPosition((p) => {
                setLocation({ lat: p.coords.latitude, lon: p.coords.longitude });
                setPlaceName("Your location");
              })
            }
          >
            Use my location
          </button>
          <span className="small muted">API: {apiStatus}</span>
        </div>
        <p className="small upcoming">
          Next crescents:{" "}
          {upcoming.map((nm) => {
            const [first] = eveningsToTry(nm);
            return (
              <button key={first} type="button" className="link" onClick={() => setDate(first)}>
                {fmtDate(new Date(`${first}T12:00:00Z`))}
              </button>
            );
          })}
        </p>
      </header>

      <main className="grid">
        <div className="col">
          <TonightCard
            placeName={placeName}
            dateLabel={fmtDate(new Date(`${date}T12:00:00Z`))}
            g={g}
            a={a}
            cloud={cloud}
            cloudLoading={cloudLoading}
          />
          <HorizonView g={g} />
        </div>
        <div className="col">
          <MapView date={date} location={location} onPick={pick} reports={reports} />
          <ReportForm date={date} location={location} onSubmitted={() => setRefreshKey((k) => k + 1)} />
          <Scorecard refreshKey={refreshKey} />
        </div>
      </main>

      <footer className="small muted">
        Final year project, University of Birmingham. Astronomy: Astronomy Engine. Weather: Open-Meteo. Map: © OpenStreetMap
        contributors. This app predicts visibility and records reports; it does not announce the start of any month.
      </footer>
    </div>
  );
}
