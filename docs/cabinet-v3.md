# Drone inventory v3

Graphite is shared by Android and web. The cabinet now has compact searchable drone rows, model/preset text, free-text frame, FC/RX/VTX/camera, numeric KV and optional serial last. A drone has one local photo or Quad fallback. The card shows flight time, flight count and config count, then Overview / Configs / Notes / Flights. Active fleet totals exclude archived drones and are independent of search filters. Recently used means the most recent opening of a selected drone; opening updates `lastOpenedAt` without changing historical dates.

Statuses are Ready, Maintenance and Archived. Archive is reversible. Permanent deletion requires the exact drone name. Editing metadata preserves snapshots, notes and flights added since the form opened. Notes support search, edit and confirmed deletion; edits retain the original timestamp and add `modifiedAt`.

## Existing data

Cabinet schema 3 uses the existing `betaflight-vault:v1` document key. Startup accepts v2 and legacy arrays. The original cabinet and other workspace documents are backed up **in the same transaction** before migration is committed. If backup/write fails, the previous state stays intact and unsafe writes remain blocked.

- `ready` stays ready; `unknown`, `building` and `repair` become maintenance; `retired` becomes archived.
- Old inventory number, ESC, motor model, battery, numeric frame diameter and changed status are preserved in a migration history note. Its historical date is unknown (`null`), not invented.
- Existing frame text stays unchanged: `65 mm` and `5″` are not converted into each other.
- IDs, raw CLI strings (including BOM/CRLF), snapshot dates, existing notes and flight journals are preserved.
- Android keeps SQLite CAS writes. Web documents now use IndexedDB transactions, falling back to the original localStorage source until a document is committed. The source is not deleted. Transactional backups avoid doubling large JSON histories inside localStorage's smaller quota.

## Photos and editors

Photo input accepts JPEG/PNG up to 2 MiB and 24 megapixels (maximum side 8192 px). Photos are decoded and resized to at most 1024 px, then stored as JPEG. Android uses private persistent `files/photos` files; web uses IndexedDB blobs. Cabinet JSON contains only ID/MIME references. Display object URLs are revoked when no longer used. Demo photo edits stay in memory and never write personal media.

All editors have full-screen presentation, focus trapping, an inert background and Escape/Cancel/Android Back protection. Section navigation consults the same discard guard. Saving failures keep drafts; success follows durable commit.

## ZIP backup and restore

`Export ZIP` includes cabinet, original CLI, notes, flights, actual photo files, saved places and persisted channel settings. Forecast cache and appearance/language preferences are excluded. Demo exports contain only demo data; private places/settings are not read.

Format: `manifest.json`, `cabinet.json`, `places.json`, `channels.json`, `photos/<uuid>`. Version 1 uses standard uncompressed ZIP (STORE). Other compression methods and arbitrary third-party archive layouts are rejected rather than unpacked implicitly. Limits: 25 MiB per ZIP, 1000 entries, 10 MiB per JSON document, 512 KiB per CLI, 2 MiB per photo.

Import validates version, required entries, UTF-8, paths, sizes, duplicate entries, local/central headers, CRCs, references and image headers. Preview shows the backup date and record/photo counts. Confirmation stages and decodes photos under new IDs, then atomically commits cabinet/places/channels with a backup of the old state. Staging or commit failure leaves current documents and referenced photos unchanged. Staged or superseded photo files are retained; automatic media garbage collection is not included in this increment, so failed/cancelled edits may consume extra storage.

Old JSON remains importable (cabinet only); it does not replace places/channel settings. JSON claiming photo references without files is rejected. `Previous state` previews and restores the most recent internal pre-migration/restore copy. This is one rollback point, replaced by the next migration/restore; exported files remain independent.

## Languages

Ukrainian is the initial choice, preserving the existing interface. English and system language are available on both platforms; system uses English for an English device language and Ukrainian otherwise. A language change checks dirty editors and reloads the bundled application so all static labels and date/number formatters agree. User names, notes, model names and original CLI are never translated. Themes stay independent.

## Validation

Node tests cover legacy migration, history preservation, note edits, malformed ZIP/path/CRC/size checks and language interpolation. Browser desktop/mobile scenarios cover photo ZIP roundtrips, native bridge restore failures, focus/Escape/navigation guards, demo isolation, language switching and existing file/weather flows. Full Android CI adds a transaction rollback test and updates from the SHA-256-pinned published v0.3.0 APK, verifying the exact pre-migration backup and preserved history. Physical Pixel 7a/SAF/sharesheet validation remains a release check.
