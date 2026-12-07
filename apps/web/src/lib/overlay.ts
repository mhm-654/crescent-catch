/**
 * Helpers for drawing data onto a canvas laid out in Web Mercator, so that a Leaflet
 * image overlay stretched between its corner points lines up with the map.
 */

export const OVERLAY_BOUNDS = { south: -60, north: 72, west: -180, east: 180 };

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

export interface Cell {
  lat: number;
  lon: number;
  /** Half the cell size in degrees. */
  half: number;
  colour: string;
  alpha: number;
}

/**
 * Draw cells on a canvas covering `bounds` and soften the edges with a blur.
 * Returns a data URL for an L.imageOverlay.
 */
export function drawCells(
  cells: Cell[],
  bounds = OVERLAY_BOUNDS,
  width = 1440,
  blurPx = 8,
): { url: string; bounds: [[number, number], [number, number]] } {
  const top = mercY(bounds.north);
  const bottom = mercY(bounds.south);
  const height = Math.round((width * (top - bottom)) / (((bounds.east - bounds.west) * Math.PI) / 180));
  const x = (lon: number) => ((lon - bounds.west) / (bounds.east - bounds.west)) * width;
  const y = (lat: number) => ((top - mercY(Math.max(Math.min(lat, 85), -85))) / (top - bottom)) * height;

  const raw = document.createElement("canvas");
  raw.width = width;
  raw.height = height;
  const ctx = raw.getContext("2d")!;
  for (const c of cells) {
    ctx.globalAlpha = c.alpha;
    ctx.fillStyle = c.colour;
    const x0 = x(c.lon - c.half);
    const y0 = y(c.lat + c.half);
    ctx.fillRect(x0, y0, x(c.lon + c.half) - x0 + 0.5, y(c.lat - c.half) - y0 + 0.5);
  }

  const out = document.createElement("canvas");
  out.width = width;
  out.height = height;
  const octx = out.getContext("2d")!;
  octx.filter = `blur(${blurPx}px)`;
  octx.drawImage(raw, 0, 0);
  return {
    url: out.toDataURL("image/png"),
    bounds: [
      [bounds.south, bounds.west],
      [bounds.north, bounds.east],
    ],
  };
}
