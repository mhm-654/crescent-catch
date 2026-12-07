# Crescent Catch

Final year project, University of Birmingham (mhm499).

Crescent Catch predicts whether the new crescent moon can be seen from a given place and evening, shows where to look, collects reports from people who went out to look (including "looked but didn't see it"), and compares the predictions with what people actually saw.

## What the website does

The site opens on a full-screen map (OpenStreetMap tiles, more place names as you zoom in) coloured by how likely the new moon is to be seen on the chosen evening: green very likely, yellow likely, orange with binoculars, red unlikely. The colours are worked out in the browser, in a Web Worker, with the same maths the server uses.

Panels down the left (a menu sheet on phones):

- **Location**: search for a place, use your location, or click the map. Shows the chance for that evening.
- **Time & date**: sliders for the time and the date, a play button, and "See the whole day" (hour-by-hour chance and nearby evenings).
- **Moon phase**: which of the eight phases it is, and the next new-crescent evening for that place.
- **Report**: "Tell us what you saw" (with an optional photo) and "Reported sightings" (dots on the map).
- **Weather**: a plain sentence about cloud along the line of sight at the best time (Open-Meteo).
- **Moon sighting guide**: where and when to look, with a step-by-step guide.

The gear button hides the panels, and the Moon/Clouds/Both switch shows the moon colours, the cloud forecast for the chosen hour, or both together. The "Tonight here" verdict combines the moon and the cloud forecast along the line of sight (e.g. "Less likely due to heavy clouds").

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
