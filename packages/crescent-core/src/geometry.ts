import {
  AngleBetween,
  AstroTime,
  Body,
  Equator,
  Horizon,
  KM_PER_AU,
  MakeTime,
  Observer,
  SearchMoonPhase,
  SearchRiseSet,
} from "astronomy-engine";

/** Where the observer stands. Latitude/longitude in degrees, height in metres. */
export interface Location {
  lat: number;
  lon: number;
  heightM?: number;
}

/** Everything the criteria need about one evening at one place. */
export interface CrescentGeometry {
  /** Local sunset, as a UTC Date. */
  sunset: Date;
  /** Moonset after that sunset, or null if the moon does not set within a day. */
  moonset: Date | null;
  /** Minutes from sunset to moonset (negative if the moon sets first). */
  lagMinutes: number | null;
  /** Yallop's best time: sunset + 4/9 of the lag. */
  bestTime: Date | null;
  /** Most recent new moon (conjunction) before the best time (or sunset if no best time). */
  conjunction: Date;
  /** Hours from conjunction to best time (negative means the moon is not new yet). */
  moonAgeHours: number;
  /** Compass bearing of the sunset point, degrees. */
  sunsetAzimuth: number;
  /** Sun and moon positions at best time, in degrees (airless, topocentric). */
  sunAltitude: number;
  sunAzimuth: number;
  moonAltitude: number;
  moonAzimuth: number;
  /** Arc of light: sun-moon elongation, degrees (topocentric). */
  arcl: number;
  /** Arc of vision, degrees: topocentric (Odeh) and approximately geocentric (Yallop). */
  arcvTopocentric: number;
  arcvGeocentric: number;
  /** Relative azimuth, sun minus moon, degrees. */
  daz: number;
  /** Topocentric crescent width, arcminutes. */
  widthArcmin: number;
  /** Moon's horizontal parallax, degrees. */
  parallax: number;
}

const EARTH_RADIUS_KM = 6378.14;

const toRad = (d: number) => (d * Math.PI) / 180;
const toDeg = (r: number) => (r * 180) / Math.PI;

/**
 * Start searching for sunset from roughly local noon on the given calendar date,
 * so we always get the sunset of that evening and not the previous one.
 */
function localNoon(dateIso: string, lon: number): AstroTime {
  const utcMidnight = Date.parse(`${dateIso}T00:00:00Z`);
  const noonUtc = utcMidnight + (12 - lon / 15) * 3600_000;
  return MakeTime(new Date(noonUtc));
}

/** The most recent new moon at or before time t. */
export function previousNewMoon(t: AstroTime): AstroTime {
  let found: AstroTime | null = null;
  let start = t.AddDays(-31);
  // Walk forward through new moons in the last 31 days and keep the latest one before t.
  for (let i = 0; i < 3; i++) {
    const nm = SearchMoonPhase(0, start, 32);
    if (!nm || nm.ut > t.ut) break;
    found = nm;
    start = nm.AddDays(1);
  }
  if (!found) throw new Error("No new moon found in the 31 days before the given time");
  return found;
}

function topocentric(body: Body, t: AstroTime, obs: Observer) {
  const eq = Equator(body, t, obs, true, true);
  const hor = Horizon(t, obs, eq.ra, eq.dec); // no refraction: Yallop and Odeh use airless values
  return { eq, hor };
}

/**
 * Compute the crescent geometry for the evening of `dateIso` (YYYY-MM-DD, the local
 * calendar date) at `loc`. Returns null when the sun does not set (polar day/night).
 */
export function crescentGeometry(
  dateIso: string,
  loc: Location,
  /** Optional list of known new-moon times; saves a search per call when computing a whole map. */
  knownNewMoons?: Date[],
): CrescentGeometry | null {
  const obs = new Observer(loc.lat, loc.lon, loc.heightM ?? 0);
  const sunset = SearchRiseSet(Body.Sun, obs, -1, localNoon(dateIso, loc.lon), 1);
  if (!sunset) return null;

  const moonset = SearchRiseSet(Body.Moon, obs, -1, sunset, 1);
  const lagMinutes = moonset ? (moonset.ut - sunset.ut) * 1440 : null;
  const best =
    moonset && lagMinutes !== null && lagMinutes > 0
      ? sunset.AddDays(((moonset.ut - sunset.ut) * 4) / 9)
      : null;
  // When there is no positive lag the moon is already down at sunset; measure at sunset.
  const t = best ?? sunset;

  const sunsetAzimuth = topocentric(Body.Sun, sunset, obs).hor.azimuth;
  const sun = topocentric(Body.Sun, t, obs);
  const moon = topocentric(Body.Moon, t, obs);

  const arcl = AngleBetween(sun.eq.vec, moon.eq.vec);
  const arcvTopocentric = moon.hor.altitude - sun.hor.altitude;

  const moonDistKm = moon.eq.dist * KM_PER_AU;
  const parallax = toDeg(Math.asin(EARTH_RADIUS_KM / moonDistKm));
  // Geocentric moon altitude is higher than topocentric by about P*cos(alt).
  // TODO(validation): confirm against Yallop's published table which ARCV convention he used.
  const moonAltGeo = moon.hor.altitude + parallax * Math.cos(toRad(moon.hor.altitude));
  const arcvGeocentric = moonAltGeo - sun.hor.altitude;

  // Semi-diameter from distance, augmented for topocentric viewing (Yallop 1997, eq. for SD').
  const sdArcmin = 0.27245 * parallax * 60;
  const sdTopo = sdArcmin * (1 + Math.sin(toRad(moon.hor.altitude)) * Math.sin(toRad(parallax)));
  const widthArcmin = sdTopo * (1 - Math.cos(toRad(arcl)));

  const known = knownNewMoons?.filter((d) => d.getTime() <= t.date.getTime()).pop();
  const conj = known ? MakeTime(known) : previousNewMoon(t);

  return {
    sunset: sunset.date,
    moonset: moonset?.date ?? null,
    lagMinutes,
    bestTime: best?.date ?? null,
    conjunction: conj.date,
    moonAgeHours: (t.ut - conj.ut) * 24,
    sunsetAzimuth,
    sunAltitude: sun.hor.altitude,
    sunAzimuth: sun.hor.azimuth,
    moonAltitude: moon.hor.altitude,
    moonAzimuth: moon.hor.azimuth,
    arcl,
    arcvTopocentric,
    arcvGeocentric,
    daz: sun.hor.azimuth - moon.hor.azimuth,
    widthArcmin,
    parallax,
  };
}

/** Sun and moon altitude at an arbitrary instant, used by the plausibility check. */
export function altitudesAt(when: Date, loc: Location) {
  const obs = new Observer(loc.lat, loc.lon, loc.heightM ?? 0);
  const t = MakeTime(when);
  return {
    sunAltitude: topocentric(Body.Sun, t, obs).hor.altitude,
    moonAltitude: topocentric(Body.Moon, t, obs).hor.altitude,
  };
}

/** A point `distanceKm` away from `loc` along compass bearing `bearingDeg`. */
export function destinationPoint(loc: Location, bearingDeg: number, distanceKm: number): Location {
  const R = 6371;
  const d = distanceKm / R;
  const b = toRad(bearingDeg);
  const lat1 = toRad(loc.lat);
  const lon1 = toRad(loc.lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(d) + Math.cos(lat1) * Math.sin(d) * Math.cos(b));
  const lon2 =
    lon1 + Math.atan2(Math.sin(b) * Math.sin(d) * Math.cos(lat1), Math.cos(d) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: toDeg(lat2), lon: ((toDeg(lon2) + 540) % 360) - 180 };
}
