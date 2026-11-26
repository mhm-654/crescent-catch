"""Add ERA5 weather at the best viewing time to each observation row.

Usage:  python add_weather.py data/with_geometry.csv data/with_weather.csv

Expects a `best_time_utc` column (ISO time) from the geometry step. Uses the free
Open-Meteo Historical API (https://open-meteo.com, CC BY 4.0). Rows before 1940 are skipped.
"""
import csv
import json
import sys
import time
import urllib.parse
import urllib.request

API = "https://archive-api.open-meteo.com/v1/archive"
VARS = ["cloud_cover_low", "cloud_cover_mid", "cloud_cover_high", "relative_humidity_2m"]


def weather_at(lat: float, lon: float, iso_time: str) -> dict:
    date = iso_time[:10]
    hour = int(iso_time[11:13]) + (1 if int(iso_time[14:16]) >= 30 else 0)
    q = urllib.parse.urlencode(
        {"latitude": lat, "longitude": lon, "start_date": date, "end_date": date,
         "hourly": ",".join(VARS), "timezone": "UTC"}
    )
    with urllib.request.urlopen(f"{API}?{q}", timeout=30) as r:
        body = json.load(r)
    h = min(hour, len(body["hourly"]["time"]) - 1)
    return {v: body["hourly"][v][h] for v in VARS}


def main(src: str, dst: str) -> None:
    with open(src, newline="") as f:
        rows = list(csv.DictReader(f))
    for row in rows:
        if row.get("best_time_utc") and int(row["date"][:4]) >= 1940:
            row.update(weather_at(float(row["lat"]), float(row["lon"]), row["best_time_utc"]))
            time.sleep(0.2)  # stay well inside the free-use limits
    fields = list(rows[0].keys()) + [v for v in VARS if v not in rows[0]] if rows else VARS
    with open(dst, "w", newline="") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(rows)


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
