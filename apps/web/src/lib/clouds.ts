/**
 * Cloud forecasts from Open-Meteo (https://open-meteo.com, CC BY 4.0), no key needed.
 * The forecast covers roughly the past 3 months and the next 16 days.
 */

export interface CloudGrid {
  date: string;
  stepDeg: number;
  /** The grid is rows of latitude (south first), each with nx longitudes (west first). */
  south: number;
  west: number;
  nx: number;
  ny: number;
  points: { lat: number; lon: number }[];
  /** Total cloud cover in percent, [hourUtc][pointIndex]. */
  cover: number[][];
}

export function forecastAvailable(dateIso: string): boolean {
  const days = (Date.parse(`${dateIso}T12:00:00`) - Date.now()) / 86400_000;
  return days > -90 && days < 15.5;
}

/** A coarse grid of cloud cover over a map view, for one day. One request. */
export async function fetchCloudGrid(
  dateIso: string,
  view: { south: number; north: number; west: number; east: number },
): Promise<CloudGrid | null> {
  if (!forecastAvailable(dateIso)) return null;
  // A fine grid (about 22 points across) so the clouds have shape. At most 400 points.
  const span = Math.max(view.east - view.west, (view.north - view.south) * 1.4);
  let stepDeg = Math.max(0.25, Math.round((span / 22) * 4) / 4);
  let s = 0, w = 0, nx = 0, ny = 0;
  for (;;) {
    s = Math.max(-80, Math.floor(view.south / stepDeg) * stepDeg);
    const n = Math.min(80, Math.ceil(view.north / stepDeg) * stepDeg);
    w = Math.floor(view.west / stepDeg) * stepDeg;
    const e = Math.ceil(view.east / stepDeg) * stepDeg;
    ny = Math.round((n - s) / stepDeg) + 1;
    nx = Math.round((e - w) / stepDeg) + 1;
    if (nx * ny <= 400) break;
    stepDeg += 0.25;
  }
  const points: { lat: number; lon: number }[] = [];
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) points.push({ lat: s + j * stepDeg, lon: ((w + i * stepDeg + 540) % 360) - 180 });
  }

  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", points.map((p) => p.lat.toFixed(2)).join(","));
  url.searchParams.set("longitude", points.map((p) => p.lon.toFixed(2)).join(","));
  url.searchParams.set("hourly", "cloud_cover");
  url.searchParams.set("timezone", "UTC");
  url.searchParams.set("start_date", dateIso);
  url.searchParams.set("end_date", dateIso);
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    const body = await res.json();
    const list = Array.isArray(body) ? body : [body];
    const cover: number[][] = Array.from({ length: 24 }, (_, h) => list.map((b: any) => b.hourly?.cloud_cover?.[h] ?? 0));
    return { date: dateIso, stepDeg, south: s, west: w, nx, ny, points, cover };
  } catch {
    return null;
  }
}

/* ---------- Drawing ---------- */

function hash(x: number, y: number): number {
  const h = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return h - Math.floor(h);
}

function valueNoise(x: number, y: number): number {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi), b = hash(xi + 1, yi), c = hash(xi, yi + 1), d = hash(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

/** Cloud-like texture, fixed to the ground so it doesn't swim when the map moves. */
function texture(lon: number, lat: number): number {
  let sum = 0, amp = 0.5, f = 0.7;
  for (let o = 0; o < 4; o++) {
    sum += amp * valueNoise(lon * f, lat * f * 1.4);
    amp /= 2;
    f *= 2.1;
  }
  return sum / 0.9375;
}

const mercY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));

/**
 * Draws the cloud cover for one hour like a satellite picture: clear sky is see-through,
 * thin cloud is a faint white veil and thick cloud a soft grey, so the map stays readable.
 */
export function drawCloudImage(grid: CloudGrid, hour: number, width = 420) {
  const { south, west, nx, ny, stepDeg } = grid;
  const north = south + (ny - 1) * stepDeg;
  const east = west + (nx - 1) * stepDeg;
  const yTop = mercY(Math.min(north, 85)), yBottom = mercY(Math.max(south, -85));
  const height = Math.max(8, Math.round((width * (yTop - yBottom)) / (((east - west) * Math.PI) / 180)));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d")!;
  const img = ctx.createImageData(width, height);
  const cover = grid.cover[hour];
  const at = (i: number, j: number) => cover[Math.min(ny - 1, Math.max(0, j)) * nx + Math.min(nx - 1, Math.max(0, i))] / 100;

  for (let py = 0; py < height; py++) {
    const my = yTop - ((py + 0.5) / height) * (yTop - yBottom);
    const lat = (Math.atan(Math.exp(my)) * 360) / Math.PI - 90;
    const gy = (lat - south) / stepDeg;
    const j = Math.floor(gy), ty = gy - j;
    for (let px = 0; px < width; px++) {
      const lon = west + ((px + 0.5) / width) * (east - west);
      const gx = (lon - west) / stepDeg;
      const i = Math.floor(gx), tx = gx - i;
      const c =
        (at(i, j) * (1 - tx) + at(i + 1, j) * tx) * (1 - ty) + (at(i, j + 1) * (1 - tx) + at(i + 1, j + 1) * tx) * ty;
      // Break the cover up with texture: patchy at medium cover, solid near 100%.
      const d = Math.min(1, Math.max(0, (c - 0.22 + (texture(lon, lat) - 0.5) * 0.7 * (1 - c * 0.6)) / 0.62));
      const k = (py * width + px) * 4;
      const shade = 248 - d * 90;
      img.data[k] = shade;
      img.data[k + 1] = shade + 2;
      img.data[k + 2] = Math.min(255, shade + 6);
      img.data[k + 3] = Math.round(Math.pow(d, 1.3) * 0.7 * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return { url: canvas.toDataURL(), bounds: [[south, west], [north, east]] as [[number, number], [number, number]] };
}
