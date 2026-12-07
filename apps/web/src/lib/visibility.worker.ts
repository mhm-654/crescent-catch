/// <reference lib="webworker" />
import { crescentGeometry, eveningLikelihood, upcomingNewMoons, type Likelihood } from "@crescent/core";

export interface GridRequest {
  date: string;
  stepDeg: number;
}
export interface GridCell {
  lat: number;
  lon: number;
  likelihood: Likelihood;
}
export interface GridReply {
  date: string;
  stepDeg: number;
  cells: GridCell[];
}

// Runs off the main thread so the page stays responsive while thousands of cells are computed.
self.onmessage = (e: MessageEvent<GridRequest>) => {
  const { date, stepDeg } = e.data;
  // Find the new moons once for the whole map rather than once per cell.
  const newMoons = upcomingNewMoons(new Date(Date.parse(`${date}T00:00:00Z`) - 40 * 86400_000), 3);
  const cells: GridCell[] = [];
  for (let lat = -60 + stepDeg / 2; lat < 70; lat += stepDeg) {
    for (let lon = -180 + stepDeg / 2; lon < 180; lon += stepDeg) {
      const likelihood = eveningLikelihood(crescentGeometry(date, { lat, lon }, newMoons));
      if (likelihood !== "none") cells.push({ lat, lon, likelihood });
    }
  }
  (self as unknown as Worker).postMessage({ date, stepDeg, cells } satisfies GridReply);
};
