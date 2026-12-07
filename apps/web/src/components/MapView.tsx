import L from "leaflet";
import { useEffect, useMemo, useRef, useState } from "react";
import { CircleMarker, ImageOverlay, MapContainer, Marker, Popup, TileLayer, useMap, useMapEvents, ZoomControl } from "react-leaflet";
import { LIKELIHOOD_COLOUR, type Location } from "@crescent/core";
import { api, type PublicReport } from "../lib/api";
import { drawCloudImage, fetchCloudGrid, type CloudGrid } from "../lib/clouds";
import { drawCells, type Cell } from "../lib/overlay";
import type { GridReply } from "../lib/visibility.worker";

export type Layer = "moon" | "clouds" | "both";

interface Props {
  date: string;
  location: Location;
  onPick: (lat: number, lon: number) => void;
  layer: Layer;
  /** The moment the time slider points at (used for the cloud layer). */
  when: Date;
  sightings: PublicReport[] | null;
  onStatus: (s: string) => void;
}

const pin = L.divIcon({
  className: "pin-icon",
  html: '<svg width="26" height="34" viewBox="0 0 26 34" aria-hidden="true"><path d="M13 33s11-11.5 11-20A11 11 0 0 0 2 13c0 8.5 11 20 11 20z" fill="#232a38" stroke="#fff" stroke-width="2"/><circle cx="13" cy="13" r="4.5" fill="#8b7cf6"/></svg>',
  iconSize: [26, 34],
  iconAnchor: [13, 33],
});

function ClickToPick({ onPick }: { onPick: (lat: number, lon: number) => void }) {
  useMapEvents({ click: (e) => onPick(e.latlng.lat, ((e.latlng.lng + 540) % 360) - 180) });
  return null;
}

function FollowLocation({ location }: { location: Location }) {
  const map = useMap();
  const first = useRef(true);
  useEffect(() => {
    if (first.current) {
      first.current = false;
      return;
    }
    map.flyTo([location.lat, location.lon], Math.max(map.getZoom(), 5), { duration: 0.8 });
  }, [location.lat, location.lon, map]);
  return null;
}

/** The likelihood colours for the chosen evening, computed in a Web Worker. */
function useVisibilityOverlay(date: string, onStatus: (s: string) => void) {
  const [overlay, setOverlay] = useState<ReturnType<typeof drawCells> | null>(null);
  useEffect(() => {
    const worker = new Worker(new URL("../lib/visibility.worker.ts", import.meta.url), { type: "module" });
    onStatus("Working out the map…");
    worker.onmessage = (e: MessageEvent<GridReply>) => {
      const { cells, stepDeg } = e.data;
      const drawn: Cell[] = cells.map((c) => ({
        lat: c.lat,
        lon: c.lon,
        half: stepDeg / 2,
        colour: LIKELIHOOD_COLOUR[c.likelihood] ?? "transparent",
        alpha: 1,
      }));
      setOverlay(drawCells(drawn, undefined, 1800, 7));
      if (stepDeg <= 2) {
        onStatus("");
        worker.terminate();
      }
    };
    // A quick coarse map first, then a finer one.
    worker.postMessage({ date, stepDeg: 6 });
    worker.postMessage({ date, stepDeg: 2 });
    return () => worker.terminate();
  }, [date, onStatus]);
  return overlay;
}

/** Cloud cover over the current view for the chosen day, redrawn for the chosen hour. */
function CloudLayer({ date, when, onStatus }: { date: string; when: Date; onStatus: (s: string) => void }) {
  const map = useMap();
  const [grid, setGrid] = useState<CloudGrid | null>(null);
  const [viewKey, setViewKey] = useState(0);
  useMapEvents({ moveend: () => setViewKey((k) => k + 1) });

  useEffect(() => {
    const b = map.getBounds();
    let cancelled = false;
    const t = setTimeout(() => {
      onStatus("Loading clouds…");
      fetchCloudGrid(date, { south: b.getSouth(), north: b.getNorth(), west: b.getWest(), east: b.getEast() }).then((g) => {
        if (cancelled) return;
        setGrid(g);
        onStatus(g ? "" : "No cloud forecast for this date yet (forecasts go about two weeks ahead).");
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [date, viewKey, map, onStatus]);

  const hour = Math.min(23, when.getUTCHours() + (when.getUTCMinutes() >= 30 ? 1 : 0));
  const image = useMemo(() => (grid ? drawCloudImage(grid, hour) : null), [grid, hour]);

  return image ? <ImageOverlay url={image.url} bounds={image.bounds} opacity={1} /> : null;
}

const SIGHTING_STYLE = {
  seen: { fillColor: "#2fa84f", label: "Seen" },
  not_seen: { fillColor: "#ffffff", label: "Looked, not seen" },
  clouded_out: { fillColor: "#9aa3ad", label: "Too cloudy" },
} as const;

export function MapView({ date, location, onPick, layer, when, sightings, onStatus }: Props) {
  const visibility = useVisibilityOverlay(date, onStatus);

  return (
    <MapContainer
      center={[location.lat, location.lon]}
      zoom={5}
      minZoom={2}
      maxZoom={12}
      zoomControl={false}
      worldCopyJump
      className="map"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · weather <a href="https://open-meteo.com">Open-Meteo</a>'
        url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
        subdomains="abcd"
      />
      {layer !== "clouds" && visibility && <ImageOverlay url={visibility.url} bounds={visibility.bounds} opacity={0.5} />}
      {layer !== "moon" && <CloudLayer date={date} when={when} onStatus={onStatus} />}
      {sightings?.map((r) => (
        <CircleMarker
          key={r.id}
          center={[r.lat, r.lon]}
          radius={7}
          pathOptions={{ color: "#1d222c", weight: 2, fillColor: SIGHTING_STYLE[r.outcome].fillColor, fillOpacity: 1 }}
        >
          <Popup>
            <strong>{SIGHTING_STYLE[r.outcome].label}</strong>
            <br />
            {new Date(r.observedAt).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })} · {r.opticalAid === "eye" ? "with eyes" : `with ${r.opticalAid}`}
            {r.hasPhoto && <img src={api.photoUrl(r.id)} alt="Photo sent with this report" className="popup-photo" />}
          </Popup>
        </CircleMarker>
      ))}
      <Marker position={[location.lat, location.lon]} icon={pin} />
      <ClickToPick onPick={onPick} />
      <FollowLocation location={location} />
      <ZoomControl position="topright" />
    </MapContainer>
  );
}
