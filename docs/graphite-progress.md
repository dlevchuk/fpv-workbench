# Graphite / Quad implementation

The redesign is being delivered in reviewable increments. This branch provides the Android and web shell foundation; it does not complete stage 1 or migrate cabinet data.

## Implemented

- Separate Android shell with Graphite tokens and Quad vector/adaptive/monochrome icon.
- Three navigation sections and two tools: channels and weather. Useful Resources and demo remain web-only.
- Dark (default), light and system themes with persisted preference and matching native system bars.
- Existing safe-area, Android Back, storage and file behavior retained. Corrupt appearance preferences are preserved and reported rather than overwritten.
- Web IDE now shares the Graphite palette, Quad branding/favicon and persistent dark/light/system theme preference. Explorer, tabs, responsive navigation, demo isolation and Useful Resources remain available on the web. Native system-bar calls are Android-only.

![Web dark theme](design/web-graphite-dark.png)

![Web light theme](design/web-graphite-light.png)

![Android settings](design/graphite-settings.png)

## Next increments

1. Complete stage 1: centralized UA/EN/system translations, full-screen forms, dirty-form navigation guard, large-font/keyboard/landscape verification.
2. Versioned cabinet schema and pre-migration backup, persistent photos, atomic ZIP restore. Resolve old status mapping before migration.
3. Drone list/detail, notes and flights; then offline presets and mobile CLI comparison.
4. Channel preferences, interactive weather/cache, updates and complete settings.
5. Previous-release migration, full native checks and physical Pixel 7a validation before release.

No data migration, new APK release or merge is included in this increment. Existing JSON export remains available in the cabinet until ZIP support is implemented.
