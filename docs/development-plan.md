# Development plan

Status as of 7 December 2026 and what comes next. Submission: 28 February 2027.

## Change of direction

The project is now an **informative website that everyday people can use to spot the new crescent**: where and when to look tonight, and how likely they are to see it.

- **Dropped:** the scorecard that compared predictions with sighting reports. Reports are still collected, but as new data and feedback, not as the main evaluation.
- **New focus:** a better predictor. Instead of Yallop's four zones, the site will show a calibrated percentage with the reasons behind it, for example *"Tonight here: 67% likely. The moon is high and 38 hours old, but there's some cloud in the west."*

## Done so far

| Area | What exists |
| --- | --- |
| Prediction maths (`crescent-core`) | Sunset, moonset, best time, moon age, ARCV, ARCL, DAZ, crescent width; Yallop q and Odeh V with zones; moon phase (8 phases); next new crescent; cloud along the line of sight. 22 unit tests |
| Website (redesigned in week 5) | Full-screen map with place names by zoom; likelihood colours worked out in the browser; Moon / Clouds / Both layers; satellite-style cloud layer from the Open-Meteo forecast; "Tonight here" verdict that takes the clouds into account; time and date sliders with play; whole-day view; moon phase panel; sighting guide; report form with photo; reported sightings on the map; phone layout with a menu sheet |
| API | Reports with server-side plausibility check and optional photo; public report list without personal details; in-memory or Supabase store. 4 tests |
| CI/CD | GitHub Actions: tests and build on every push; front end deployed to GitHub Pages (live at https://mhm-654.github.io/crescent-catch/) |

## The new predictor

**Two parts, multiplied together:**

1. **Chance of seeing it in a clear sky.** A model trained on past sightings (seen / not seen).
   - Inputs: moon altitude, ARCV, ARCL, DAZ, crescent width, moon age, sunset-to-moonset time, observer aid (eye / binoculars / telescope), plus Yallop's q and Odeh's V.
   - Models: logistic regression (simple, easy to explain) and gradient boosting (usually more accurate), both calibrated so that "67%" means about two in three such evenings were seen.
   - Stretch goal: Schaefer's physical model (sky brightness, haze, the eye) as an extra input. It did best of all models in the 1994 Moonwatch study.
2. **Chance the clouds allow it.** Low, mid and high cloud at points along the line of sight toward the sunset, at the best time.
   - Next ~16 days: Open-Meteo forecast (already in the site).
   - Past evenings (training and evaluation): ERA5 reanalysis, available from 1940.
   - Further ahead: no forecast, so the site shows the clear-sky percentage ("67% if the sky is clear").
   - The current cloud formula is hand-made; it will be checked against post-1940 sightings and the site's "Too cloudy" reports.

**On the website:**

- The percentage and its top two or three reasons, in plain words.
- Map colours become percentage bands (same four colours).
- A "What the classic rules say" section: Yallop, Odeh, MABIMS, Danjon limit and others, side by side for that evening.
- The model runs in the browser as a small JSON file, so the map can be coloured without a server.

## Data

| Source | What it gives | Status |
| --- | --- | --- |
| Yallop (1997), NAO Technical Note 69 | Historical sightings with outcomes | To type in |
| Odeh (2004) | Larger set of sightings, many from ICOP | To type in |
| ICOP (Islamic Crescents' Observation Project) | Recent sightings, positive and negative | Data request to send |
| Faid et al. (2024), Icarus | Assessment of criteria on 8,290 sightings | Data request to send |
| Doggett & Schaefer (1994) Moonwatch | Thousands of North American observers | Check what is published |
| ERA5 (via Open-Meteo historical API) | Cloud for each post-1940 sighting | Script to write |
| This website's reports | New labelled sightings, including "Too cloudy" | Collecting |

## Evaluation and hypotheses (proposed, to agree)

- **H1.** A model combining Yallop, Odeh and the underlying measurements predicts sightings better than Yallop alone or Odeh alone, on evenings it has not seen.
- **H2.** Adding cloud along the line of sight improves predictions on evenings where weather data exists.
- **H3.** Everyday users can work out when and where to look and how likely they are to see the crescent, without help.

How they are measured:

- Hold out whole evenings (not single reports) so that several reports of the same evening don't inflate the score.
- Brier score, log loss and a calibration chart, compared against each classic rule (Yallop, Odeh, MABIMS, Danjon, age, lag).
- Usability study: task success, time on task and SUS score; pilot in January, main study before Ramadan.

## Deployment

| Step | Status |
| --- | --- |
| Code on GitHub and School GitLab | Done |
| CI and GitHub Pages | Done, live |
| Supabase for reports | To connect this week (needs the new `photo` column) |
| Cloud VM for the API | **Proposal: no longer needed.** See below |

**Why the VM may not be needed.** With the pivot, all the heavy work runs in the browser: the maths, the trained model and the map colours. The weather comes straight from Open-Meteo. The only thing that needs a server is saving reports, and Supabase can do that on its own: the website writes directly to its database, with row-level security allowing only inserts, a check that rejects impossible reports, and Supabase Storage for photos. That removes the VM, the domain and the server maintenance, and it avoids the Azure B1s problem.

If a separate API is still wanted (for example to show deployment skills), keep the existing Fastify API and Docker deploy, and run it on Oracle Cloud's free tier or a free container host.

## Timeline

| Week | Dates | Goal | Done when |
| --- | --- | --- | --- |
| 6 | 7 – 13 Dec | Field test, data requests, Supabase | Out on Fri 11 Dec (first visible evening from Birmingham) and report through the site; Yallop's table typed in and a test reproduces q within ±0.02 for 20 rows; data requests sent to ICOP and Faid et al.; reports saved in Supabase; VM decision made |
| 7 | 14 – 20 Dec | Away 14–19 Dec | |
| 8–9 | 21 Dec – 3 Jan | Dataset and pipeline (lighter, Christmas) | Odeh's table added; ERA5 cloud added to post-1940 rows; training notebook computes all inputs and the classic rules for every row; background chapter drafted |
| 10 | 4 – 10 Jan | First model, pilot study | Logistic regression trained and calibrated; pilot usability study with 5 people; second field test on the January crescent |
| 11–12 | 11 – 24 Jan | Full predictor in the site | Gradient boosting trained; model exported to JSON; site shows percentage, reasons, percentage bands and the classic rules section; cloud formula checked |
| 13 | 25 – 31 Jan | Finish and freeze | Times shown in the chosen place's time zone; Schaefer model if time allows; feature freeze 31 Jan |
| 14 | 1 – 7 Feb | Main study and Ramadan | Main usability study; outreach for reports on the Ramadan crescent (7–8 Feb) |
| 15–17 | 8 – 28 Feb | Write-up | Evaluation and remaining chapters; submit |

## Risks

| Risk | Plan |
| --- | --- |
| Data requests answered late or not at all | Yallop's and Odeh's tables alone give enough rows for logistic regression |
| The combined model is no better than Yallop | Still a valid result; report it honestly with the comparison |
| Percentages look more certain than they are | Calibration chart; show bands rather than exact numbers if calibration is weak |
| Few historical sightings have weather data | Train the clear-sky part on all sightings, and the cloud part separately |
| Bad weather on field-test evenings | Use reports from other places; note it in the evaluation |

## Known limitations of this version

- The map colours and percentages are still Yallop's zones until the model is trained.
- Times are shown in the viewer's own time zone, not the chosen place's.
- The cloud formula is provisional.
- Yallop's ARCV is approximated from the topocentric value plus parallax; to be checked against his published table.
