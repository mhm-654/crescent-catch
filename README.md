# Crescent Catch

Final year project, University of Birmingham (mhm499).

Crescent Catch predicts whether the new crescent moon can be seen from a given place and evening, shows where to look, collects reports from people who went out to look (including "looked but didn't see it"), and compares the predictions with what people actually saw.

## What works in this first version

- **Tonight card**: sunset, moonset, lag, moon age, best time, Yallop zone and q, Odeh zone and V, a plain-English verdict, and a chance of seeing it that includes the cloud forecast.
- **Where to look**: a horizon drawing showing the crescent's position and tilt relative to the sunset point.
- **Visibility map**: a world map of Yallop zones for any evening, computed in a Web Worker; click to choose a place.
- **Report form** and **API**: reports are validated, rechecked on the server with the same maths, labelled consistent / surprising / impossible, and stored.
- **Scorecard**: accuracy of Yallop, Odeh and a "moon older than 24 h" baseline against usable reports.

The chance-of-seeing numbers are provisional placeholders until the model in `notebooks/` is trained.

## Repository layout

```
packages/crescent-core   Shared TypeScript maths (Astronomy Engine, Yallop, Odeh, plausibility, weather)
apps/web                 React + Vite front end (GitHub Pages)
apps/api                 Fastify API (Docker on a cloud VM), Supabase schema in apps/api/db
notebooks                Dataset building and model training (Python), CSV templates
deploy                   docker-compose + Caddy (HTTPS) for the VM
docs                     Architecture diagram, deployment guide, development plan
.github/workflows        CI, Pages deploy, API deploy
```

## Run it locally

Requires Node.js 20 or later.

```bash
npm install
npm test                       # crescent-core and API unit tests
npm run dev:api                # API on http://localhost:8080 (in-memory store)
VITE_API_URL=http://localhost:8080 npm run dev:web   # web on http://localhost:5173
```

Without `VITE_API_URL` the web app still works; only the report form and scorecard are disabled.

## Deployment

- Front end: GitHub Pages, deployed by `.github/workflows/deploy-web.yml` on every push to `main`.
- API: Docker image built by `.github/workflows/deploy-api.yml`, pushed to GitHub Container Registry, and started on the VM behind Caddy for HTTPS.
- Database: Supabase (optional; the API falls back to an in-memory store).

Step-by-step instructions: [docs/deployment.md](docs/deployment.md).

## Architecture

![Architecture](docs/architecture.png)

## Credits

Astronomy Engine (Don Cross, MIT). Weather data from Open-Meteo (CC BY 4.0). Map data © OpenStreetMap contributors. Criteria: Yallop (1997) NAO Technical Note 69; Odeh (2004) Experimental Astronomy 18.

This app predicts visibility and records reports. It does not announce the start of any month.
