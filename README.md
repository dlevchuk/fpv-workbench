# FPV Workbench

A workspace for FPV drone configuration, calculations and diagnostics.

The first module, **Betaflight Config Vault**, manages drone models and immutable CLI snapshots. Calculators, wiring tools and log analysis are planned; they are not implemented yet.

## Start

Node.js 22.18+ required (Node 24 recommended).

```sh
npm ci
npm run dev
```

Open the URL printed by Vite. `npm test` runs parser tests; `npm run build` checks TypeScript and builds `dist/`.

## Included

- Dark IDE-style React + TypeScript workspace: activity bar, collapsible explorer, file tabs, breadcrumbs and status bar.
- Working Config Vault with multiple drone models.
- Clearly labelled design concepts for calculators, wiring and flight logs (illustrative data only).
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
