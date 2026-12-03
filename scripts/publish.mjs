#!/usr/bin/env node
// Build one day's Krillion answer sheet from the reference site's public
// answer-popularity aggregate and write it as data/YYYY-MM-DD.json.
//
// The publisher retired the official reveal list on 2026-11-30. Since then the
// only public record of a day's answers is the popularity aggregate: every
// answer players submitted to the real game, with how many players said it.
// Official tier values are no longer supplied by the public aggregate.
// Estimate fixed tiers conservatively; the original editorial scores are unknown.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { SCORING_VERSION, scorePrompt } from './scoring.mjs';
import { validateSheet } from './validate.mjs';

const API = 'https://krillion.io/api/';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROUNDS = 7;
const day = process.env.SHEET_DATE ||
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/New_York' }).format(new Date());

async function get(path) {
  const response = await fetch(API + path, {
    headers: { 'user-agent': 'bored-krillion-sheets' },
    signal: AbortSignal.timeout(30000)
  });
  if (!response.ok) throw new Error(`${path} HTTP ${response.status}`);
  return response.json();
}

const today = await get('today');
if (today?.date !== day) throw new Error(`Reference serves ${today?.date}, not ${day}`);
if (!Array.isArray(today.prompts) || today.prompts.length !== ROUNDS) throw new Error('The reference did not serve seven prompts');

const popular = await get('answer-popularity?date=' + encodeURIComponent(day));
if (popular?.date !== day) throw new Error('The popularity aggregate is for another day');

const path = join(ROOT, 'data', day + '.json');
let previous = null;
try {
  previous = JSON.parse(await readFile(path, 'utf8'));
} catch (error) {
  if (error.code !== 'ENOENT') throw error;
}
// Do not silently change points on a dive that players may have completed.
if (previous && previous.scoringVersion !== SCORING_VERSION && day < '2026-12-03') {
  console.log('Keeping already-published legacy dive; new scoring starts with the next dive.');
  process.exit(0);
}
if (previous) validateSheet(previous, day);
if (previous && (previous.date !== day || previous.prompts?.length !== ROUNDS ||
    previous.prompts.some((prompt, index) => prompt.text !== String(today.prompts[index].text)))) {
  throw new Error('Previous sheet does not match this dive');
}
const prompts = today.prompts.map((prompt, index) => {
  const counts = popular.prompts?.[prompt.id];
  if (!counts || typeof counts !== 'object') throw new Error('No popularity for ' + prompt.id);
  return {
    text: String(prompt.text),
    answers: scorePrompt(counts, previous?.prompts[index]?.answers)
  };
});
if (previous && JSON.stringify(previous.prompts) === JSON.stringify(prompts)) {
  console.log('No new answers; published scoring is unchanged.');
  process.exit(0);
}
const sheet = {
  date: day, generatedAt: new Date().toISOString(), source: 'answer-popularity-estimate',
  scoringVersion: SCORING_VERSION, prompts
};
validateSheet(sheet, day);
await mkdir(dirname(path), { recursive: true });
await writeFile(path, JSON.stringify(sheet) + '\n');
console.log(`Wrote ${path}: ${prompts.reduce((n, p) => n + p.answers.length, 0)} answers`);
