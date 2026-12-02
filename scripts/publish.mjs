#!/usr/bin/env node
// Build one day's Krillion answer sheet from the reference site's public
// answer-popularity aggregate and write it as data/YYYY-MM-DD.json.
//
// The publisher retired the official reveal list on 2026-11-30. Since then the
// only public record of a day's answers is the popularity aggregate: every
// answer players submitted to the real game, with how many players said it.
// Tiers are derived from where an answer sits in the day's plays -- the more
// players said it, the lower the tier -- because the publisher no longer
// publishes tier values.
import { mkdir, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const API = 'https://krillion.io/api/';
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const ROUNDS = 7;
// Cumulative share of the day's submissions: the most-played 10% are Plankton,
// the next 20% Too Clever, then Schooler, Rare, Deep Cut, and the rarest 2% are
// One in a Krillion.
const BANDS = [
  [0.10, 'plankton'],
  [0.30, 'tooclever'],
  [0.60, 'schooler'],
  [0.85, 'rare'],
  [0.98, 'deepcut'],
  [1, 'krillion']
];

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

const tierFor = position => BANDS.find(([edge]) => position <= edge)[1];

const prompts = today.prompts.map(prompt => {
  const counts = popular.prompts?.[prompt.id];
  if (!counts || typeof counts !== 'object') throw new Error(`No popularity for ${prompt.id}`);
  const rows = Object.entries(counts)
    .map(([answer, count]) => [String(answer).trim(), Number(count)])
    .filter(([answer, count]) => answer && Number.isFinite(count) && count > 0)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const total = rows.reduce((sum, [, count]) => sum + count, 0);
  if (!rows.length || !total) throw new Error(`Empty popularity for ${prompt.id}`);
  let seen = 0;
  const scored = rows.map(([answer, count]) => {
    const middle = (seen + count / 2) / total;
    seen += count;
    return { answer, tier: tierFor(middle) };
  });
  // This game reads the sheet deepest-first, so the rarest answer comes first.
  // Compact [answer, tier] pairs: the sheet is a megabyte even this way.
  return { text: String(prompt.text), answers: scored.reverse().map(({ answer, tier }) => [answer, tier]) };
});

const sheet = { date: day, generatedAt: new Date().toISOString(), source: 'answer-popularity', prompts };
const path = join(ROOT, 'data', day + '.json');
await mkdir(dirname(path), { recursive: true });
await writeFile(path, JSON.stringify(sheet) + '\n');
console.log(`Wrote ${path}: ${prompts.reduce((n, p) => n + p.answers.length, 0)} answers`);
