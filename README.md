# Quadlog

**FPV журнал**

A local workspace for FPV drone inventory, configuration history, notes and analog video channel allocation.

**My Cabinet** maintains a personal drone inventory with component details and notes. **Betaflight Config Vault** manages immutable CLI snapshots for the same drones. **Channel Allocator** distributes analog video channels (4.99–5.945 GHz) between 2–8 pilots.

## Android download

[**Download the signed Android APK**](https://github.com/dlevchuk/quadlog/releases)

Open a release and download `fpv-workbench-<version>-android.apk` under **Assets**. `SHA256SUMS` provides its checksum. Android 8.0+; preview builds use a stable test signature and contain no demo mode. The repository is public; APK downloads do not require signing in. New versions merged into `main` are automatically verified, signed and published with checksums by GitHub Actions.

The repository is now **dlevchuk/quadlog**. APK filenames, application/bundle IDs and local storage identifiers stay unchanged. On an older Android build, download the first post-rename APK here and install it over the existing app; the old in-app updater does not follow repository redirects.

## Mobile app at a glance

- **Drone card:** Overview, Configurations and Notes. Tap flight time to see that drone’s flights; open History from the ⋯ menu. The compact Components section has its own edit button.
- **Flight journal:** real flights and simulator training stay separate. Monthly activity is based on dated records. Prior simulator hours can be entered per simulator without creating fake sessions.
- **Weather:** pick a saved place or refresh explicitly. The hourly strip shows wind, precipitation and, where available, the DWD cloud ceiling. The Open-Meteo LCL estimate is labelled separately.
- **iPhone:** the [local Xcode build](docs/ios.md) uses the same workspace and ZIP format. A signed iPhone build is not distributed in GitHub Releases.

## Start

Node.js 24 is the development and CI version (`.nvmrc`).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. `npm run check` runs unit tests, TypeScript and the production build. `npm run test:e2e` runs desktop/mobile browser smoke tests against `dist/` (install Chromium first with `npx playwright install chromium`).

All changes go through a branch and pull request. See [CONTRIBUTING.md](CONTRIBUTING.md) for the workflow, CI checks and review process.

## Included

- Dark IDE-style React + TypeScript workspace: activity bar, collapsible explorer, file tabs, breadcrumbs and status bar.
- Local personal cabinet with owner profile, inventory numbers, serial numbers, lifecycle statuses and component records.
- Search and status filters, append-only commit-style drone notes, and per-drone configuration history.
- Full JSON cabinet export and restore, including CLI snapshots and comments.
- Working Config Vault sharing the cabinet’s drone records.
- Working analog A/B/E/F/R/L/X video channel allocator with fixed first-pilot channel, band selection and channel exclusion.
- Exact maximum-minimum frequency spacing; identical-frequency aliases cannot be assigned twice.
- Snapshot import from UTF-8 file or pasted CLI, names, dates and notes.
- Browser-local storage; rename and delete models/snapshots.
- Side-by-side semantic comparison with original line numbers, search and firmware warnings.
- Original CLI export, preserving submitted text and line endings.
- D1 schema and API design in `migrations/` and `docs/architecture.md`.
- GitHub Actions for tests and production build.

Snapshot configuration, creation date and notes cannot be edited through the UI; create a new snapshot instead. Only display names can change. Local storage is not an account or backup: export important files before clearing browser data. Invalid or full local storage is not overwritten.

## Current limits

This is a local MVP, not a deployed cloud service. GitHub OAuth, Hono API, D1 integration, Monaco, Tailwind and deployment automation are not connected yet. The current UI uses plain scoped CSS and an accessible read-only comparison table to keep setup small.

The parser understands explicit settings and several command families; unsupported commands remain in the original text. Missing settings in `diff all` do not necessarily mean removal: they can use firmware defaults. Different versions or targets cannot be treated as equivalent effective configurations. Never use this comparison as an automatic firmware migration or restoration tool.

The schema uses BLOB for exact uploaded bytes in the future API. The current local UI accepts UTF-8 only and exports submitted text; no CLI is executed.

## Channel allocator

Choose the pilot count, the first pilot’s channel, and the bands/channels supported by everyone’s equipment. Raceband alone is enabled initially. Results update immediately. The first channel is fixed; the algorithm maximizes the smallest pairwise separation in MHz using binary search and an exact earliest-fit feasibility check on each side of the fixed frequency. Duplicate frequencies (e.g. F8 and R7) count as one. Ties are deterministic; total distance is not a secondary optimization objective.

The standard analog A/B/E/F/R frequency table is from [Betaflight CLI reference](https://betaflight.com/docs/wiki/guides/archive/Betaflight-4.0-CLI-commands). L (5362–5621 MHz) and X (4990–5200 MHz) follow the [SKYZONE TX2501 manual](https://flymod.net/download/skyzone_tx2501_cnc_58g_25w_l_x_band_vtx_manual). These bands are opt-in; Raceband remains the default. This is central-frequency spacing only, not an RF interference simulation: bandwidth, power and intermodulation are not modeled. Digital video systems are outside this calculator’s scope.

Tests compare the allocator against exhaustive combinations on irregular candidate sets for every anchor and group size, and cover aliases, Raceband and invalid inputs.

## Local personal cabinet

Open **Мої дрони** in Explorer (or **Мій кабінет** in the title bar). Add a drone with optional inventory/serial numbers, lifecycle status, frame diameter in inches, motor KV, FC, receiver, VTX model and camera, with a separate commit-style note history. Frame diameter supports positive fractional inches; motor KV is a positive integer. Empty numeric fields are stored as null, including when migrating older records. Editing the card preserves snapshots and the complete note history. Inventory numbers entered through the UI are checked for duplicates. Each drone card has Inventory, Configurations and Notes history views; configuration import, comparison, renaming and deletion stay in Config Vault. Snapshot CLI, creation date and historical comment remain immutable.

The owner profile is a local display name, not authentication. There is one cabinet per browser origin, with no login, cloud upload or cross-device synchronization. Vite preview and a future hosted URL have separate browser storage.

Existing `betaflight-vault:v1` drone arrays are validated and migrated in memory to the version-2 cabinet format; the next explicit save writes the new format under the same key. IDs, CLI text/line endings, comments and dates are preserved. New inventory fields start empty and the old drone status is “not specified”; historical creation dates are not invented.

**Export cabinet** saves a versioned JSON file. **Restore** validates the complete file before asking to replace the current cabinet. It replaces rather than merges, so export current records first. Legacy array backups are also accepted. Snapshot text is limited to 512 KiB; notes to 8,000 characters; backup imports to 10 MiB. Browser quota failures leave in-memory records and saved data unchanged. Conflicting writes from another tab are rejected until refresh. Unreadable existing storage blocks normal writes and can be downloaded for recovery; validated backup restore requires explicit confirmation.

Migration `migrations/0002_inventory.sql` extends the planned D1 schema. No D1 database or OAuth service is connected by this local-only feature.

## Commit-style notes

The drone’s Notes tab is an append-only timeline, newest entries first, grouped by local calendar date. A record has a required title (up to 120 characters), optional details (up to 8,000), a fixed copy of the owner’s display name, an automatic timestamp and a short display ID. The short ID is a record identifier, not a Git commit hash; these notes are not pushed to Git as individual commits.

Existing plain-text notes migrate once into an imported entry with the exact original text. Their date remains unknown instead of inventing history. The old `notes` field is retained only as a compatibility archive; new notes use `noteCommits`. Cabinet backup/restore includes the timeline and accepts earlier backups without it. Existing records cannot be edited or deleted individually in the UI; corrections are new entries. Snapshot comments are unchanged. Planned D1 migration `0003_note_history.sql` adds the matching history table.

Frame model, ESC, motor model and battery are no longer shown or edited in the inventory UI. Existing values remain in the data format and cabinet backups for compatibility; the UI search uses only current component fields.

## Flight time tracking

On mobile, tap **Наліт** on the Overview card to open the manual flight journal. Record the local calendar date, whole minutes and seconds, and an optional flight note. The UI shows per-drone total time, flight count, last flight date, and newest flights first. Flights can be corrected or deleted with confirmation; totals are derived from records rather than separately editable counters. The inventory list shows each drone’s accumulated time and the cabinet summarizes the fleet total. Time is displayed as hours:minutes:seconds, including totals above 24 hours.

A single flight must last 1 second to 24 hours. Dates are stored as calendar strings, without UTC date shifts; creation timestamps are separate. This is manual tracking, not an automatic timer or telemetry import. General commit-style notes remain immutable, while flight comments are editable with their corresponding flight.

The `flights` array is included in JSON backup/restore. Older records without it start with an empty journal; no historical time is assumed. Metadata and note edits preserve the latest flights. Planned D1 migration `0004_drone_flights.sql` adds the backend table but no cloud service is connected.

## Workspace navigation

**Мої дрони** is a single top-level Explorer entry combining inventory, flight time, configuration history/CLI comparison and notes. CLI comparison opens from a drone card or its configuration history, with the same workspace tab active and `Мої дрони / Конфігурації` breadcrumbs. Config Vault is an internal view, not a separate tool or sidebar entry. `tools` contains only the channel allocator.

## Contextual infographics

- **Channels:** a common MHz axis aligns each assigned pilot with the other frequencies. The first pilot is distinguished as fixed. Expand neighboring intervals to see proportionally scaled gaps; minimum gaps are labelled and highlighted. This shows center-frequency spacing, not occupied bandwidth or interference predictions.
- **Flight time:** a step chart groups recorded flights by calendar day and accumulates exact seconds across all history. Calendar spacing is proportional. The most recent 30 flight days are shown, with earlier time retained in cumulative totals. Select a day for its recorded duration, flight count and all-time total. Empty journals show no fabricated graph.
- **CLI comparison:** a stacked distribution and counts summarize explicitly exported added/removed/changed/unchanged parameters. Click a count to filter rows; “All” resets the filter. Counts describe the full comparison, while text search additionally filters rows. Missing exported parameters are not interpreted as disabled firmware settings.

Graphs use native SVG/CSS, keyboard-accessible controls and screen-reader summaries. No chart service or additional dependency is required; graphs derive from the same local records as the tables.

## Demo workspace

Click **Демо** in the title bar, or open `/?demo=1` on the running app. The same query parameter works on a deployed instance. This is a separate, in-memory workspace: personal records and their browser storage are never replaced by demo edits, imports or resets. Exit using **Вийти з демо**. The URL follows the mode so it can be copied for a presentation.

The fictional FPV Demo Team has four models: Freestyle 5″, Explorer 7″, Cinewhoop 3.5″ and Micro 2.5″. They include 8 CLI snapshots, 26 flights totalling 2h 50m, and 8 immutable note entries. Statuses cover ready, repair and building. Freestyle demonstrates added/removed/changed/unchanged parameters and PID profile scoping; Explorer demonstrates different firmware versions; Micro demonstrates empty configuration/flight states. The demo channel calculator starts with six pilots and R/L/X bands enabled.

Demo dates are relative to the browser’s current calendar day; IDs and values are reproducible for a fixed day. **Скинути демо** restores the seed after confirmation. Changes are kept only until reload, though switching out and back during the same page session retains demo edits. Use **Експорт кабінету** to download a `fpv-workbench-demo-*.json` backup if needed. Reloading a demo URL starts a fresh seed; nothing is automatically seeded into a personal cabinet. CLI fragments are marked as illustrative demo content, not configurations to apply to hardware.

## Flight weather

`tools / weather.ts` fetches up to 48 upcoming hourly forecast slots directly from [Open-Meteo](https://open-meteo.com/en/docs), without an API key. Browser geolocation runs only after clicking **Визначити моє місце**; permission denial has a manual latitude/longitude fallback. Geolocation needs HTTPS in production (localhost is supported). Coordinates are sent to the weather provider. Explicitly saved flight locations are kept separately in browser storage; they are not included in cabinet backups. Weather is live even in the demo workspace.

The view includes temperature, 10 m wind/gusts in m/s, precipitation probability/amount, visibility and cloud cover. Missing values remain unknown. Interface attention thresholds are stated in the UI; they are not aircraft operating limits. Cloud graphics show the approximate convective condensation level `125 × (T − Td)` metres AGL, not an observed cloud ceiling or cloud thickness; the estimate assumes well-mixed air and can exist even when the forecast is clear. An optional [DWD ICON-EU feed](docs/cloud-ceiling.md) adds modelled cloud ceiling separately, without a key. Sources and method references are linked in the screen.

The hosted free API is for [non-commercial use](https://open-meteo.com/en/terms), subject to provider limits; data requires CC BY 4.0 attribution. Internet is required. There is no backend proxy, background location tracking or automatic polling.


## Configuration and flight shortcuts

Every snapshot history entry summarizes explicit added, removed-from-export and changed parameters relative to its predecessor. **Порівняти з попереднім** selects adjacent snapshots, clears search/status filters and preserves firmware/target warnings. The first snapshot has no predecessor. **Перевірена** is an optional owner-controlled boolean label, not automatic flight approval; CLI bytes, snapshot date and notes stay unchanged. The flag survives existing cabinet exports/imports, and old data without the field remains valid.

The inventory register provides **Додати політ** per drone without leaving the register. Its compact form shares the same validation as the flight journal and can repeat the last flight's duration. Per-drone journals show current calendar week (Monday through today) and current month totals in exact seconds; future dates are excluded from those period totals. The all-time journal remains unchanged.

Explorer uses readable tool names while editor tabs retain filenames. In demo mode, a three-step guide opens a sample drone, its snapshot history and the comparison of its last two snapshots. Guide actions can be repeated and hints hidden. The seeded Freestyle's last snapshot demonstrates the owner-controlled verified label.

## Flight locations and wind graph

Weather supports explicit city search using [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api), based on GeoNames, with Ukrainian result names when available. Choosing a result or a saved location fetches a new forecast. Up to 50 named places may be saved locally with **Зберегти місце** and individually removed. Reopening the tool never automatically requests geolocation or a forecast. In demo mode places stay in memory and do not read or write the personal location store. Invalid or concurrently changed location storage is not overwritten.

The responsive wind/gust graph uses the same hourly values as the table, shows gaps for missing values, and shares the selected hour with the forecast selector through its range control. No additional libraries or backend services are required.

## Android preview

The same React application can be bundled as an Android app with Capacitor. Android has touch navigation and native Back handling while the browser retains its IDE layout. Build with `npm run android:debug`, or download the signed APK from [GitHub Releases](https://github.com/dlevchuk/quadlog/releases). Android now stores the cabinet and flight locations in SQLite, imports/exports through the system file picker, shares files through Android Sharesheet, and requests approximate native location only on a button tap. Preview data is migrated without deleting the original WebView copy. Android has no demo mode or bundled demo records. Preview APKs use a stable test signature; CI verifies native persistence and signed APK replacement without losing cabinet data. Production release signing and real-device acceptance checks remain separate. See [Android development and limitations](docs/android.md).
