export type Entry = { key: string; value: string; line: number; raw: string };
export type Parsed = {
  original: string; version: string | null; target: string | null;
  entries: Map<string, Entry>; unsupported: { line: number; raw: string }[];
};

/** Parse explicit assignments only; no firmware defaults are inferred. */
export function parseCli(original: string): Parsed {
  if (new TextEncoder().encode(original).length > 524288) throw new Error('CLI exceeds 512 KiB');
  const result: Parsed = { original, version: null, target: null, entries: new Map(), unsupported: [] };
  let scope = 'master';
  original.split(/\r?\n/).forEach((raw, index) => {
    const line = raw.trim();
    const header = line.match(/^#\s*Betaflight\s*\/\s*(.+?)\s+(\d+\.\d+(?:\.\d+)?(?:-[\w.-]+)?)(?:\s|$)/i);
    if (header) { result.target = header[1]; result.version = header[2]; }
    if (!line || line.startsWith('#')) return;
    const selector = line.match(/^(profile|rateprofile)\s+(\d+)$/);
    if (selector) { scope = `${selector[1]}:${selector[2]}`; return; }
    if (/^defaults(?:\s+nosave)?$/.test(line)) { result.entries.clear(); scope = 'master'; return; }
    if (/^(?:batch (?:start|end)|save|dump(?:\s+.*)?|diff(?:\s+.*)?)$/.test(line)) return;
    const setting = line.match(/^set\s+(\w+)\s*=\s*(.*)$/);
    const resource = line.match(/^resource\s+(\w+)\s+(\d+)\s+(\S+)$/);
    const feature = line.match(/^feature\s+(-?)(\w+)$/);
    const indexed = line.match(/^(serial|aux|adjrange|rxfail|servo|vtx)\s+(\d+)\s+(.+)$/);
    let key: string, value: string;
    if (setting) { key = `${scope}/set/${setting[1]}`; value = setting[2].trim(); }
    else if (resource) { key = `master/resource/${resource[1]}/${resource[2]}`; value = resource[3]; }
    else if (feature) { key = `master/feature/${feature[2]}`; value = feature[1] ? 'OFF' : 'ON'; }
    else if (indexed) { key = `master/${indexed[1]}/${indexed[2]}`; value = indexed[3].trim().replace(/\s+/g, ' '); }
    else { result.unsupported.push({ line: index + 1, raw }); return; }
    result.entries.set(key, { key, value, line: index + 1, raw });
  });
  return result;
}

export function compareCli(base: Parsed, next: Parsed, search = '') {
  const warnings: string[] = [];
  if (!base.version || !next.version) warnings.push('Firmware version unknown; defaults cannot be compared.');
  else if (base.version !== next.version) warnings.push('Different firmware versions: explicit values only; defaults and parameter meanings may differ.');
  if (!base.target || !next.target || base.target !== next.target) warnings.push('Target missing or different: hardware defaults may differ.');
  if (base.unsupported.length || next.unsupported.length) warnings.push('Unsupported commands remain available in the original text; semantic comparison is partial.');
  warnings.push('Absent means not present in this export, not disabled or deleted from firmware.');
  const keys = [...new Set([...base.entries.keys(), ...next.entries.keys()])].sort();
  const changes = keys.map(key => {
    const before = base.entries.get(key), after = next.entries.get(key);
    const status = !before ? 'added' : !after ? 'removed' : before.value === after.value ? 'unchanged' : 'changed';
    return { key, before, after, status };
  }).filter(row => `${row.key} ${row.before?.value ?? ''} ${row.after?.value ?? ''}`.toLowerCase().includes(search.toLowerCase()));
  return { changes, warnings };
}
