# Development plan

Status as of 26 November 2026 and what comes next. Submission: 28 February 2027.

## Done (bare-bones version)

| Area | What exists |
| --- | --- |
| crescent-core | Sunset, moonset, best time, moon age, ARCV, ARCL, DAZ, crescent width; Yallop q and Odeh V with zones; plausibility rules; weather combination; upcoming new moons. 18 unit tests |
| Web app | Tonight card with cloud forecast along the line of sight, horizon view, world zone map in a Web Worker, report form, scorecard |
| API | `/health`, `/predict`, `POST /reports` with server-side check, `/reports`, `/scorecard`; in-memory or Supabase store. 4 tests |
| CI/CD | GitHub Actions: CI on every push, Pages deploy for the web app, Docker + SSH deploy for the API |

## Next weeks

| Weeks | Dates | Goal | Done when |
| --- | --- | --- | --- |
| 5 | 30 Nov – 6 Dec | Validate the maths | Yallop's published table typed into `notebooks/data/yallop_observations.csv`; a test reproduces q within ±0.02 for at least 20 rows; geocentric/topocentric convention documented |
| 5–6 | 30 Nov – 13 Dec | Dataset | Odeh's observations added; ERA5 cloud and humidity added to each post-1940 row with `notebooks/add_weather.py`; data requests to ICOP and paper authors sent |
| 6 | 7 – 13 Dec | Supabase and live API | Supabase connected, API live on the VM with HTTPS, reports persist |
| 6 | 9 – 10 Dec | First field test | Go out on the December crescent with the app; log what I see |
| 7 | 14 – 20 Dec | Prediction UI polish | Odeh/Yallop map toggle, finer map grid on zoom, local time zone for the chosen place, PWA offline support |
| 8–9 | 21 Dec – 3 Jan | Christmas (lighter) | Background and requirements chapters drafted |
| 10 | 4 – 10 Jan | Pilot usability study | 5 participants; fixes listed |
| 10–13 | 4 – 31 Jan | Models | Logistic regression and gradient boosting trained with and without weather; `calibration.json` replaces the provisional probabilities; H1 and H4 results |
| 13–14 | 25 Jan – 7 Feb | Main study and Ramadan | Main usability study; feature freeze 31 Jan; outreach for reports on 7–8 Feb |
| 14–17 | 1 – 28 Feb | Write-up | Evaluation and remaining chapters; submit |

## Known limitations of this version

- Chance-of-seeing numbers are provisional placeholders until the model is trained.
- Times are shown in UTC and the viewer's own time zone, not the chosen place's.
- The map grid is coarse (6°) and only shows Yallop.
- Yallop's ARCV is approximated from the topocentric value plus parallax; to be checked against his published table.
