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

- Offline preset catalog with ten hardware variants, manufacturer sources and verification date. Presets create independent editable drafts; no factory CLI or third-party photos are bundled. Quad is explicitly labeled as an illustration.
- CLI import preview, immutable source/date, editable name/comment/verified metadata, responsive unified/side-by-side comparison, swap, search and change counts.
- Flight journal grouped by day with all/7/30/custom list filters; independent 7/30 calendar-day chart including zero-flight days.
- Interactive weather chart with a shared time axis and separate wind/cloud/rain scales, selectable layers, 6/12/24/48-hour windows, day/night shading and selected-hour details. AGL remains an estimate. Last successful forecast is cached locally; failed refresh preserves its original timestamp.
- Saved-place rename and channel-result copy/share.
- Settings with complete ZIP backup, actual native version/build, bundled release notes and manual anonymous GitHub stable/preview checks. No downgrade links or automatic requests.
- Explicit delete-all flow offers ZIP first and requires typing `ВИДАЛИТИ`. It clears app-owned local data/internal backups only; external ZIP exports remain untouched.

![Offline preset catalog (web, synthetic demo session)](design/product-presets.png)

## Verification and release gates

Local unit/browser checks and full Android CI are recorded in the accompanying PR. Physical Pixel 7a upgrade and system UI verification are separate checks; an emulator result does not substitute for them. A signed GitHub Release requires a separately reviewed tag. No merge or Release publication is included in this increment.
