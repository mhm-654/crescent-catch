import type { CrescentGeometry } from "@crescent/core";
import { compass, fmtTime } from "../lib/format";

/** A simple western-horizon drawing: sunset point, crescent position and tilt at best time. */
export function HorizonView({ g }: { g: CrescentGeometry | null }) {
  if (!g || !g.bestTime || g.moonAltitude <= 0) {
    return (
      <section className="card">
        <p className="eyebrow">2 · Where to look</p>
        <p>The moon is below the horizon at the best time, so there is nothing to look for.</p>
      </section>
    );
  }
  const W = 320,
    H = 180,
    horizonY = 140,
    pxPerDeg = 12;
  const dx = g.moonAzimuth - g.sunsetAzimuth; // + means to the right (north of the sunset point in the west)
  const mx = W / 2 + dx * pxPerDeg;
  const my = horizonY - g.moonAltitude * pxPerDeg;
  // The lit side faces the sun, which is below the horizon: tilt from the sun-moon direction.
  const sunX = W / 2 + (g.sunAzimuth - g.sunsetAzimuth) * pxPerDeg;
  const sunY = horizonY - g.sunAltitude * pxPerDeg;
  const tilt = (Math.atan2(sunY - my, sunX - mx) * 180) / Math.PI;
  const side = dx < -0.5 ? `${Math.abs(dx).toFixed(0)}° left of` : dx > 0.5 ? `${dx.toFixed(0)}° right of` : "straight above";

  return (
    <section className="card">
      <p className="eyebrow">2 · Where to look</p>
      <h2>
        Look {compass(g.moonAzimuth)} at {fmtTime(g.bestTime).split(" (")[0]}
      </h2>
      <svg viewBox={`0 0 ${W} ${H}`} className="horizon" role="img" aria-label="Western horizon with the crescent position">
        <rect x="0" y="0" width={W} height={horizonY} className="sky" />
        <line x1="0" x2={W} y1={horizonY} y2={horizonY} className="ground-line" />
        <circle cx={W / 2} cy={horizonY + 6} r="6" className="sun" />
        <text x={W / 2} y={H - 12} textAnchor="middle" className="label">
          sunset point · {compass(g.sunsetAzimuth)} {Math.round(g.sunsetAzimuth)}°
        </text>
        <line x1={mx} x2={mx} y1={horizonY} y2={my + 8} className="guide" />
        <g transform={`translate(${mx} ${my}) rotate(${tilt})`}>
          <path d="M 0 -9 A 9 9 0 0 1 0 9 A 5 9 0 0 0 0 -9 Z" className="moon" />
        </g>
        <text x={mx + 14} y={my + 4} className="label">
          {g.moonAltitude.toFixed(1)}° up
        </text>
      </svg>
      <p>
        The crescent is {side} the sunset point, about {g.moonAltitude.toFixed(0)}° above the horizon
        {g.moonAltitude < 10 ? ` (roughly ${Math.max(1, Math.round(g.moonAltitude / 2))} finger-widths at arm's length)` : ""}.
      </p>
    </section>
  );
}
