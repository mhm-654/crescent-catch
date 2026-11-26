# Dataset and model

This folder will hold the dataset of past crescent observations and the code that trains the visibility model.

Plan:

1. `data/yallop_observations.csv` and `data/odeh_observations.csv`: observations typed in from Yallop (1997) and Odeh (2004), one row per attempt.
2. `add_weather.py`: adds ERA5 cloud cover (low, mid, high) and humidity at the best viewing time from the Open-Meteo Historical API, for rows after 1940.
3. Geometry for each row is computed with `@crescent/core` so it matches the app exactly:
   `npx tsx notebooks/add_geometry.ts data/yallop_observations.csv` (to be written).
4. `train.ipynb`: logistic regression, then gradient boosting; split by lunar month; compare with Yallop and Odeh on AUC and Brier score; export `calibration.json`.

Columns for the observation CSVs:

| column | meaning |
| --- | --- |
| source | yallop1997, odeh2004, icop, crescent-loop |
| date | local calendar date of the evening, YYYY-MM-DD |
| lat, lon | degrees, north and east positive |
| height_m | observer height above sea level, if known |
| outcome | seen or not_seen |
| optical_aid | eye, binoculars, telescope or camera |
| published_q | Yallop's own q value where given, used to validate crescent-core |
| notes | anything else from the source |
