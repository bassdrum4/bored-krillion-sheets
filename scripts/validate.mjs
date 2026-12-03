import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { SCORING_VERSION } from './scoring.mjs';

const tiers = new Set(['krillion', 'deepcut', 'rare', 'schooler', 'tooclever', 'plankton']);
export function validateSheet(sheet, date) {
  if (sheet?.date !== date || sheet.scoringVersion !== SCORING_VERSION ||
      !Array.isArray(sheet.prompts) || sheet.prompts.length !== 7)
    throw new Error('Invalid date, scoring version, or prompt count');
  for (const [i, prompt] of sheet.prompts.entries()) {
    if (typeof prompt?.text !== 'string' || !prompt.text.trim() || !Array.isArray(prompt.answers) || !prompt.answers.length)
      throw new Error('Incomplete round ' + (i + 1));
    const keys = new Set();
    let gems = 0;
    for (const row of prompt.answers) {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' ||
          !row[0].trim() || !tiers.has(row[1])) throw new Error('Invalid answer in round ' + (i + 1));
      const key = row[0].normalize('NFKC').trim().toLowerCase();
      if (keys.has(key)) throw new Error('Duplicate answer in round ' + (i + 1));
      keys.add(key);
      if (row[1] === 'krillion') gems++;
    }
    if (gems !== 1) throw new Error('Round ' + (i + 1) + ' must have exactly one Krillion; found ' + gems);
  }
  return sheet;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const date = process.argv[2] || new Intl.DateTimeFormat('en-CA', {timeZone:'America/New_York'}).format(new Date());
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Invalid date');
  validateSheet(JSON.parse(await readFile(new URL('../data/' + date + '.json', import.meta.url), 'utf8')), date);
  console.log('Verified seven rounds and exactly seven Krillions for ' + date);
}
