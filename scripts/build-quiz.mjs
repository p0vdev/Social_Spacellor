// Merge data/quiz_parts/*.json into data/quiz.json.
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));
const DATA = join(ROOT, 'data');
const PARTS = join(DATA, 'quiz_parts');

const CATEGORIES = [
  'Biopsychosocial model',
  'Prevention levels',
  'Client-centred work',
  'Empowerment',
  'Ethics and values',
  'Crisis work',
  'Intervention methods',
  'Service systems',
  'Recording & documentation',
  'Key terms'
];

const planets = JSON.parse(await readFile(join(DATA, 'planets.json'), 'utf8')).planets;
const partNames = [];
if (existsSync(PARTS)) {
  const names = (await readdir(PARTS)).filter((f) => f.endsWith('.json')).sort();
  // planet order first, any extra parts alphabetically afterwards
  for (const p of planets) {
    if (names.includes(`${p.id}.json`)) partNames.push(`${p.id}.json`);
  }
  for (const n of names) if (!partNames.includes(n)) partNames.push(n);
}

const questions = [];
const seenIds = new Set();
for (const name of partNames) {
  const part = JSON.parse(await readFile(join(PARTS, name), 'utf8'));
  for (const q of part.questions || []) {
    if (!q.id) throw new Error(`${name}: question without id`);
    if (seenIds.has(q.id)) throw new Error(`Duplicate question id ${q.id}`);
    seenIds.add(q.id);
    questions.push(q);
  }
}

const out = { version: 1, categories: CATEGORIES, questions };
await writeFile(join(DATA, 'quiz.json'), JSON.stringify(out, null, 2) + '\n', 'utf8');
console.log(`Merged ${questions.length} questions from ${partNames.length} part file(s) into data/quiz.json.`);
