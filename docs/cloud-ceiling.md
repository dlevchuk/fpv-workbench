# DWD ICON-EU cloud ceiling

Quadlog shows the modelled base of the lowest widespread cloud layer in metres above model terrain. It is not a direct observation, an estimate from surface dew point, or a forecast for scattered clouds. NOAA or airport observations are not substituted. The available grid covers Ukraine and nearby areas. The existing Open-Meteo forecast, offline cache, and separately labelled LCL estimate remain available.

The optional request fetches one static JSON file identical for every saved place. No accounts, keys or coordinates go to the ceiling feed. Only the existing Open-Meteo request uses location coordinates. On mobile, both sources refresh after explicitly choosing a location or tapping Refresh, never on screen open. The desktop secondary button remains explicit. Source data: [Deutscher Wetterdienst (DWD), ICON-EU CEILING](https://opendata.dwd.de/weather/nwp/v1/m/icon-eu/p/CEILING/).

## Generate and serve

With Python 3.12+, install the decoder in a virtual environment:

```sh
python -m pip install eccodes numpy scipy
python scripts/icon-eu-ceiling.py \
  --run "$ICON_RUN_UTC" --work /tmp/quadlog-grib \
  --output /path/to/static/weather/ceiling-ua.json
```

Pass a fully available UTC run at a 3-hour boundary (e.g. `2026-12-11T06:00:00Z`). The script downloads model terrain and cell coordinates with the same grid identifier as the ceiling data. It computes metres above the model's surface, samples the grid to 0.1°, and emits hours 0–54 by default. Partial download or decode failure leaves the previous feed in place. Run the generator periodically against a recent complete run; no feed is generated in regular app builds. Keep raw GRIB working files out of the app and public distribution. `--local` and `--hours` support validation from public GRIB samples.

For local web tests place the resulting file at `public/weather/ceiling-ua.json` temporarily (do not commit it). For shared Android/iOS/web builds set `VITE_QUADLOG_CEILING_FEED` to the static HTTPS JSON URL **before** building or syncing Capacitor. Serve the file with CORS allowing the app origin (or `Access-Control-Allow-Origin: *` for this public, credential-free file) and JSON compression. The app rejects runs older than 12 hours at fetch time; no layer or missing data is never rendered as an invented zero. A fresh explicit retry replaces a previously loaded tile. Set up the static host and scheduled generator before distributing builds with this feature.

## Optional GitHub Pages distribution

The isolated **DWD cloud ceiling** workflow publishes just this static public
forecast, not the app or APK. With no repository variables set, it does not run.
If this repository has no existing Pages site to preserve, select GitHub Actions
as its Pages source and set repository variable `QUADLOG_CEILING_FEED_ENABLED`
to `true`. Dispatch **DWD cloud ceiling** from main and verify the public
`weather/ceiling-ua.json` path. Then set `QUADLOG_CEILING_FEED_URL` to that
verified HTTPS URL. Both build workflows pass it to Vite; local Xcode packaging
still requires setting `VITE_QUADLOG_CEILING_FEED` before `npm run ios:sync`.
Scheduled refreshes do not require a release or a weather API account.

Production feed: [weather/ceiling-ua.json](https://dlevchuk.github.io/quadlog/weather/ceiling-ua.json).
Preview builds made before the repository rename refer to the old Pages URL;
update to a build made with the new feed URL. GitHub repository redirects are
not GitHub Pages redirects.
