import test from 'node:test';
import assert from 'node:assert/strict';
import { scorePrompt } from './scoring.mjs';

test('one gem, fixed tiers, deep cut not multiplied into gems', () => {
  const counts = { Common: 10000, Familiar: 1000, Unusual: 300, Gem: 100, ...Object.fromEntries(Array.from({ length: 5000 }, (_, i) => ['Obscure ' + i, 1])) };
  const result = scorePrompt(counts);
  const tiers = Object.fromEntries(result);
  assert.equal(result.filter(([, tier]) => tier === 'krillion').length, 1);
  assert.equal(tiers.Gem, 'krillion');
  assert.equal(tiers.Common, 'plankton');
  assert.equal(tiers.Familiar, 'schooler');
  assert.equal(tiers.Unusual, 'rare');
  assert.equal(tiers['Obscure 1'], 'deepcut');
  assert.equal(result[0][0], 'Gem');
  assert.ok(!result.some(([, tier]) => tier === 'tooclever'));
});

test('refresh appends new answers without changing any existing tiers', () => {
  const first = scorePrompt({ Common: 100, Rare: 10, Gem: 1 });
  const next = scorePrompt({ Common: 100, Rare: 10000, New: 1 }, first);
  for (const [answer, tier] of first) assert.equal(Object.fromEntries(next)[answer], tier);
  assert.equal(next.filter(([, tier]) => tier === 'krillion').length, 1);
  assert.equal(next.length, 4);
});

test('ties deterministic, duplicate casing not a second answer, invalid counts ignored', () => {
  const a = scorePrompt({ Common: 1000, A: 10, B: 10, common: 1000, '': 5, Bad: -1, Fraction: 1.5 });
  const b = scorePrompt({ B: 10, A: 10, common: 1000, Common: 1000 });
  assert.deepEqual(a, b);
  assert.equal(a.length, 3);
  assert.equal(a[0][0], 'A');
  assert.throws(() => scorePrompt({ Empty: 0 }), /No observed/);
  assert.throws(() => scorePrompt({ Valid: 10 }, [['X', 'krillion'], ['Y', 'krillion']]), /invalid/);
});

import { validateSheet } from './validate.mjs';
test('publisher rejects incomplete, inflated, zero-gem, or legacy future sheets', () => {
  const date = '2026-12-04';
  const valid = () => ({ date, scoringVersion: 2, prompts: Array.from({length:7}, (_,i) => ({
    text: 'Prompt ' + i, answers: [['Gem', 'krillion'], ['Other', 'deepcut']]
  })) });
  assert.doesNotThrow(() => validateSheet(valid(), date));
  for (const bad of [
    s => s.prompts[0].answers.push(['Another', 'krillion']),
    s => s.prompts[2].answers[0][1] = 'deepcut',
    s => s.prompts.pop(),
    s => s.scoringVersion = 1,
    s => s.prompts[3].answers.push(['gem', 'rare']),
    s => s.prompts[3].answers.push(['Invalid', 'unknown'])
  ]) {
    const s = valid(); bad(s); assert.throws(() => validateSheet(s, date));
  }
});
