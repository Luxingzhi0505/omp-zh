import { readFileSync } from 'node:fs';
import { parseLocaleUpdate } from '../extensions/omp-zh.ts';

export function checkRevision(raw, baseRaw) {
  const current = parseLocaleUpdate(raw);
  if (!current) throw new Error('catalog/updates.json: invalid locale update');
  if (baseRaw === undefined) return current;
  const base = parseLocaleUpdate(baseRaw);
  if (!base) throw new Error('Base catalog/updates.json: invalid locale update');
  const changed = Object.entries(current.translations).some(([scope, entries]) => {
    const old = base.translations[scope];
    return Object.keys(old).length !== Object.keys(entries).length ||
      Object.entries(entries).some(([source, target]) => old[source] !== target);
  });
  if (current.revision < base.revision || changed && current.revision === base.revision) {
    throw new Error('catalog/updates.json: revision must increase when translations change and must not go backwards');
  }
  return current;
}

if (import.meta.main) {
  const base = process.argv[2];
  try {
    const { revision } = checkRevision(readFileSync('catalog/updates.json', 'utf8'), base && readFileSync(base, 'utf8'));
    console.log(`Locale catalog revision ${revision}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
