/// <reference lib="webworker" />
import { assess, crescentGeometry } from "@crescent/core";

export interface GridRequest {
  date: string;
  stepDeg: number;
}
export interface GridCell {
  lat: number;
  lon: number;
  zone: string;
}

// Runs off the main thread so the page stays responsive while ~1000 cells are computed.
self.onmessage = (e: MessageEvent<GridRequest>) => {
  const { date, stepDeg } = e.data;
  const cells: GridCell[] = [];
  for (let lat = -60 + stepDeg / 2; lat < 64; lat += stepDeg) {
    for (let lon = -180 + stepDeg / 2; lon < 180; lon += stepDeg) {
      const g = crescentGeometry(date, { lat, lon });
      if (!g) continue;
      cells.push({ lat, lon, zone: assess(g).yallop });
    }
  }
  (self as unknown as Worker).postMessage(cells);
};
