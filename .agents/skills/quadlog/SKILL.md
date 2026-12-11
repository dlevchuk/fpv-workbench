---
name: quadlog
description: Maintain Quadlog (formerly FPV Workbench) in this repository. Use for changes to its shared interface, Android or iOS behavior, presets, local records and backups, or release validation.
---

# Quadlog

## Orient before editing

- Read [AGENTS.md](../../../AGENTS.md) and [CONTRIBUTING.md](../../../CONTRIBUTING.md). Check the current branch, working tree and relevant PRs before starting: don't overwrite a parallel draft, duplicate an open PR or treat a green earlier commit as proof for the current one.
- **Quadlog** is the user-facing name; the Ukrainian subtitle is **FPV журнал**. The canonical repository is `dlevchuk/quadlog` (formerly `dlevchuk/fpv-workbench`). Keep app/bundle IDs (`com.dlevchuk.fpvworkbench`), release artifact contracts and existing storage keys stable unless migration is explicitly requested. Install upgrades over the existing app to preserve local data.
- The React/Vite UI and domain logic live in `src/`; both native apps use Capacitor. Share layout, translations, validation and data behavior where possible, even when existing components have an `Android` prefix. Gate native capabilities on the actual platform, not on whether a shared mobile shell is rendering. Read [architecture](../../../docs/architecture.md), [Android](../../../docs/android.md) or [iOS](../../../docs/ios.md) as relevant.

## Design and interaction

- Use one control system for height, typography, radius, padding, gaps and focus/selected states. Give equivalent actions matching geometry; keep a readable hierarchy and contrast in light and dark themes. Align settings rows, cards, tabs and menus to the same grid; stack long setting values underneath labels rather than squeezing or clipping either.
- Check Ukrainian labels, narrow phones and enlarged text. Labels and actions must not overlap, force horizontal page scrolling or disappear below bottom navigation. Keep vertical spacing around chips, card edges and actions. In history/filter rows, use intentional wrapping or a picker, not one orphan button.
- Use app-styled pickers for app-owned choices (e.g. theme, language, sorting and status). Keep OS permissions, document selection and sharing native. Follow iOS conventions for navigation and feedback, without making both platforms imitate iOS. On iOS, extend the themed background into system safe areas while keeping content inset; reserve any floating translucent capsule treatment for navigation and keep content surfaces readable. Share FPV-themed navigation icons across mobile platforms.
- Omit helper text that repeats a clear label. Keep short guidance where it affects what someone should do, and preserve context before an overwrite, permission request, discarded draft, or reliance on a stale forecast.
- Use one Back/discard flow whether invoked by a button, platform back action or native edge swipe. On iOS preserve interactive cancellation: a cancelled gesture changes neither the route nor the form. Dirty forms confirm discard; clean ones go back immediately. Keep focused fields and actions reachable above the keyboard. Use compact, expandable notes where appropriate; never clear a hidden note. Shortcuts and quick-entry flows open or prefill a draft, never save a record automatically.

- Keep the drone card to Overview, Configurations and Notes. Flight time links to per-drone flights; History is in ⋯. Put component editing alongside the Components heading. History search is local and never indexes raw CLI. Menu choices share the mobile picker, not separate full-screen dialogs.

## Product and data invariants

- Drone creation needs only a name. Presets fill the exact variant's defaults without overwriting user edits or user-selected artwork; keep fallback icons and bundle only authorized, size-optimized illustrations. Show the whole aircraft in preset previews without inflating the APK.
- Keep civilian flight and simulator time separate, including in widgets and statistics; widget content is for quick actions and recent activity, not backup status. Simulator sessions are manual, and the empty state should allow entering prior hours with a simulator choice. Keep achievements in Settings and derive them from confirmed records. Monthly summaries use dated records only; imported prior simulator totals never become dated sessions. Battery cycle tracking is intentionally out of scope. See [achievements and simulator](../../../docs/achievements-and-simulator.md).
- Distinguish local configuration snapshots by content, not how they arrived: a validated full snapshot imported with **+ Конфіг** also counts as a baseline for that board. Retain per-board history and show changed values as before → after; absence from a partial snapshot does not mean deletion.
- Weather opens on saved places or place selection before fetching a forecast; never request location automatically. Use one hourly strip for all traces. DWD CEILING is modelled metres above ground; the Open-Meteo LCL estimate stays separately labelled and dashed. The Pages feed URL is injected during the build and must be verified after a repository rename. Distinguish missing data from zero and preserve an offline fallback without presenting it as current.
- Keep storage local-first. Native Files/share and the Android document flow must preserve the agreed cross-platform ZIP format. Preview and validate before restore, require explicit confirmation before replacement, and never write to personal storage from a demo or test. Use synthetic fixtures; do not commit or publish real records, configs, locations, backups, secrets or signing details.

## Verify and ship

- Exercise the changed behavior at the right layer: unit tests for data rules, Playwright for shared desktop/mobile flows, Android checks for Android bridges, and the unsigned iOS Simulator job for iOS native changes. Test the actual changed device behavior when available; an unsigned compile or browser emulation cannot prove native Files/share, physical gestures, keyboard, shortcuts or in-place installation on a phone.
- For current status, inspect GitHub checks for the exact head SHA, Releases for published artifacts, and explicit device-test results. Report local, CI, merged, published and device-verified separately. Leave GitHub merges, tags and releases for explicit authorization; check whether a version bump will trigger an automatic Android release before merging.
- CI must not use personal Apple signing credentials or distribute an iPhone build. Follow the documented Android signing/release workflow. Verify the public APK, checksum, and in-place upgrade. A repo rename must update strict APK asset paths while preserving the APK name and signing identity; validate the new Pages URL separately.
