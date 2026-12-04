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

## Next increments

1. Verified offline preset catalog.
2. Mobile unified CLI comparison and complete snapshot metadata editing.
3. Interactive multi-layer weather chart, local forecast cache and remaining flight journal refinements.
4. Complete settings/update checks and destructive reset.
5. Physical Pixel 7a checks and a separately authorized signed Release.

No merge or new GitHub Release is included in this increment.
