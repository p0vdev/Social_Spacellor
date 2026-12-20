// Regenerate data/cases/index.json from the planet folders in planets.json order.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DATA = join(ROOT, 'data');
const CASES = join(DATA, 'cases');

const planets = JSON.parse(await readFile(join(DATA, 'planets.json'), 'utf8')).planets;
const files = [];
for (const p of planets) {
  const dir = join(CASES, p.id);
  if (!existsSync(dir)) continue;
  const entries = (await readdir(dir)).filter((f) => f.endsWith('.json')).sort();
  for (const f of entries) files.push(`${p.id}/${f}`);
}

await writeFile(join(CASES, 'index.json'), JSON.stringify({ files }, null, 2) + '\n', 'utf8');
console.log(`Wrote data/cases/index.json with ${files.length} client file(s).`);
