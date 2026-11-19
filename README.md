# FPV Workbench

A local workspace for FPV drone configuration and analog video channel allocation.

**Betaflight Config Vault** manages drone models and immutable CLI snapshots. **Channel Allocator** distributes analog video channels (4.99–5.945 GHz) between 2–8 pilots.

## Start

Node.js 22.18+ required (Node 24 recommended).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. `npm test` runs parser and channel allocation tests; `npm run build` checks TypeScript and builds `dist/`.

## Included

- Dark IDE-style React + TypeScript workspace: activity bar, collapsible explorer, file tabs, breadcrumbs and status bar.
- Working Config Vault with multiple drone models.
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
