import { useEffect, useState } from "react";
import { CircleMarker, MapContainer, Rectangle, TileLayer, Tooltip, useMapEvents } from "react-leaflet";
import type { Location } from "@crescent/core";
import type { GridCell } from "../lib/visibility.worker";

const ZONE_COLOURS: Record<string, string> = {
  A: "#2e9d5b",
  B: "#7cc36b",
  C: "#f0c64a",
  D: "#f08a3e",
  E: "#c94f4f",
  F: "transparent",
};
const STEP = 6;

function ClickToSet({ onPick }: { onPick: (l: Location) => void }) {
  useMapEvents({ click: (e) => onPick({ lat: e.latlng.lat, lon: e.latlng.lng }) });
  return null;
}

interface Props {
  date: string;
  location: Location;
  onPick: (l: Location) => void;
  reports: { lat: number; lon: number; outcome: string }[];
}

export function MapView({ date, location, onPick, reports }: Props) {
  const [cells, setCells] = useState<GridCell[]>([]);
  const [computing, setComputing] = useState(false);
  const [showGrid, setShowGrid] = useState(true);

  useEffect(() => {
    if (!showGrid) return;
    const worker = new Worker(new URL("../lib/visibility.worker.ts", import.meta.url), { type: "module" });
    setComputing(true);
    worker.onmessage = (e: MessageEvent<GridCell[]>) => {
      setCells(e.data);
      setComputing(false);
      worker.terminate();
    };
    worker.postMessage({ date, stepDeg: STEP });
    return () => worker.terminate();
  }, [date, showGrid]);

  return (
    <section className="card map-card">
      <div className="map-head">
        <p className="eyebrow">Visibility map (Yallop) · click to choose a place</p>
        <label className="small">
          <input type="checkbox" checked={showGrid} onChange={(e) => setShowGrid(e.target.checked)} /> zones
          {computing && " · computing…"}
        </label>
      </div>
      <MapContainer center={[location.lat, location.lon]} zoom={3} className="map" worldCopyJump>
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <ClickToSet onPick={onPick} />
        {showGrid &&
          cells
            .filter((c) => c.zone !== "F")
            .map((c) => (
              <Rectangle
                key={`${c.lat},${c.lon}`}
                bounds={[
                  [c.lat - STEP / 2, c.lon - STEP / 2],
                  [c.lat + STEP / 2, c.lon + STEP / 2],
                ]}
                pathOptions={{ stroke: false, fillColor: ZONE_COLOURS[c.zone], fillOpacity: 0.35 }}
                interactive={false}
              />
            ))}
        {reports.map((r, i) => (
          <CircleMarker
            key={i}
            center={[r.lat, r.lon]}
            radius={6}
            pathOptions={{
              color: "#111",
              weight: 1.5,
              fillColor: r.outcome === "seen" ? "#111" : r.outcome === "clouded_out" ? "#aaa" : "#fff",
              fillOpacity: 1,
            }}
          >
            <Tooltip>{r.outcome.replace("_", " ")}</Tooltip>
          </CircleMarker>
        ))}
        <CircleMarker center={[location.lat, location.lon]} radius={8} pathOptions={{ color: "#3b6fd8", weight: 3 }} />
      </MapContainer>
      <p className="small muted legend">
        {(["A", "B", "C", "D", "E"] as const).map((z) => (
          <span key={z}>
            <i style={{ background: ZONE_COLOURS[z] }} /> {z}
          </span>
        ))}
        &nbsp;● seen ○ not seen ◍ clouded out
      </p>
    </section>
  );
}
