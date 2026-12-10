# Graphite / Quad implementation

The redesign is being delivered in reviewable increments. The current increment adds inventory v3, protected full-screen editors, local photos, UA/EN/system languages and transactional ZIP backup/restore. See [cabinet v3](cabinet-v3.md) for migration, limits and validation details.

## Implemented

- Separate Android shell with Graphite tokens and Quad vector/adaptive/monochrome icon.
- Three navigation sections and two tools: channels and weather. Useful Resources and demo remain web-only.
- Dark (default), light and system themes with persisted preference and matching native system bars.
- Existing safe-area, Android Back, storage and file behavior retained. Corrupt appearance preferences are preserved and reported rather than overwritten.
- Web IDE now shares the Graphite palette, Quad branding/favicon and persistent dark/light/system theme preference. Explorer, tabs, responsive navigation, demo isolation and Useful Resources remain available on the web. Native system-bar calls are Android-only.

![Web dark theme](design/web-graphite-dark.png)

![Web light theme](design/web-graphite-light.png)

![Android settings](design/graphite-settings.png)

## Implemented after the shell foundation

- Centralized UA/EN/system language preference and locale formatting on both platforms.
- Full-screen editors with keyboard focus trapping and shared discard protection.
- Drone card/list, model/frame/photo, three statuses, archive and typed permanent deletion.
- Editable/searchable commit-style notes retaining original and modified dates.
- Schema v3 migration with an exact pre-migration rollback copy; web documents move to IndexedDB transactions.
- Local photos, complete ZIP export/import preview, atomic restore and previous-state recovery.
- Durable channel settings included in backups.

## Completed product features

- Offline preset catalog with ten hardware variants, manufacturer sources and verification date. Presets create independent editable drafts; no factory CLI or unlicensed third-party photos are bundled. Android users can add a personal photo to each exact preset revision. It is resized and stored on the device, and used as a starting photo for a new card unless the photo was manually changed or removed. Photos saved to drone cards are part of ZIP backups; personal catalog thumbnails are not. Manufacturer photo pages open only on request and may display several variants; Quad is the illustration fallback.
- CLI import preview, immutable source/date, editable name/comment/verified metadata, responsive unified/side-by-side comparison, swap, search and change counts.
- Flight journal grouped by day with all/7/30/custom list filters; independent 7/30 calendar-day chart including zero-flight days.
- Interactive weather chart with a shared time axis and separate wind/cloud/rain scales, selectable layers, 6/12/24/48-hour windows, day/night shading and selected-hour details. AGL remains an estimate. Last successful forecast is cached locally; failed refresh preserves its original timestamp.
- Saved-place rename and channel-result copy/share.
- Settings with complete ZIP backup, actual native version/build, bundled release notes and manual anonymous GitHub stable/preview checks. No downgrade links or automatic requests.
- Explicit delete-all flow offers ZIP first and requires typing `ВИДАЛИТИ`. It clears app-owned local data/internal backups only; external ZIP exports remain untouched.

![Offline preset catalog (web, synthetic demo session)](design/product-presets.png)

## Verification and release gates

Local unit/browser checks and full Android CI are recorded in the accompanying PR. Physical Pixel 7a upgrade and system UI verification are separate checks; an emulator result does not substitute for them. A signed GitHub Release requires a separately reviewed tag. No merge or Release publication is included in this increment.

### Verified candidate — 2026-12-04

- Implementation commit `4019d3f`: 50 unit tests, TypeScript, web/Android bundles and 48 desktop/mobile browser scenarios passed.
- [Full Android CI](https://github.com/dlevchuk/fpv-workbench/actions/runs/47407745823): assemble/lint/JVM checks, eight native SQLite tests, stable preview signature and successful upgrade from the published 0.3.0 APK.
- Physical Pixel 7a (Android 17): matching-signature replacement of installed 0.4.0/build 5; all SQLite documents and photo files remained byte-for-byte identical. Private backup and original APK retained outside Git.
- Physical checks: native version/build, manual anonymous update check (no stable release), preset draft/cancel, keyboard and Back confirmation, portrait/landscape, 140% system font, gesture/three-button insets and channel Sharesheet cancellation. Original display settings restored. Final APK also verified the hidden-file-input fix.
- Destructive reset/restore was tested only with disposable browser/emulator fixtures, never against personal phone data. Fresh real-location weather and every OEM/device variant were not part of this physical smoke test.
- Release publication and merge remain separate review steps. Catalog photos with unverified reuse rights and automatic orphan-photo cleanup remain excluded.
