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

import { buildPrompts } from './build-prompts.mjs';
import { assertAlignedPrompts, promptKey } from './prompt-alignment.mjs';
const date = '2027-01-01';
const questions = () => ({date, prompts: Array.from({length: 7}, (_, i) => ({id:'p'+i,text:'Name something '+i+'!'}))});
const popularity = () => ({date, prompts: Object.fromEntries(questions().prompts.map(p => [p.id,{Common:100, Gem:1}]))});
const firstSheet = () => ({date, scoringVersion:2, prompts:buildPrompts(date,questions(),popularity())});

test('formatting revisions preserve published prompt labels and every existing tier', () => {
  const previous = firstSheet();
  const today = questions();
  today.prompts[0].text = '  NAME  SOMETHING 0?  ';
  const unchanged = buildPrompts(date, today, popularity(), previous);
  assert.deepEqual(unchanged, previous.prompts);
  const popular = popularity();
  popular.prompts.p0 = {Common:1, Gem:1000, New:3};
  const refreshed = buildPrompts(date,today,popular,previous);
  assert.equal(refreshed[0].text, previous.prompts[0].text);
  for (const [answer,tier] of previous.prompts[0].answers) assert.equal(Object.fromEntries(refreshed[0].answers)[answer],tier);
  assert.equal(refreshed[0].answers.length,3);
  assert.deepEqual(refreshed.slice(1),previous.prompts.slice(1));
});
test('publisher refuses a substituted, expanded, swapped, or blank round before scoring', () => {
  for (const edit of [
    t=>t.prompts[6].text='Name another thing',
    t=>t.prompts[6].text+=' (including another category)',
    t=>[t.prompts[1],t.prompts[5]]=[t.prompts[5],t.prompts[1]],
    t=>t.prompts[6].text='  ',
    t=>t.prompts[6].id=t.prompts[5].id,
    t=>t.prompts.pop()
  ]) {
    const today=questions(), previous=firstSheet(), before=JSON.stringify(previous);
    edit(today);
    assert.throws(()=>buildPrompts(date,today,popularity(),previous));
    assert.equal(JSON.stringify(previous),before);
  }
});
test('confirmation catches ID drift and popularity refuses absent or wrong IDs and dates', () => {
  const first=questions(), later=questions();
  later.prompts[6].id='other';
  assert.throws(()=>assertAlignedPrompts(later.prompts,first.prompts),/round 7/);
  for (const edit of [p=>p.date='2026-12-31',p=>delete p.prompts.p6,p=>{p.prompts.other=p.prompts.p6;delete p.prompts.p6;},p=>p.prompts.p6=[]]) {
    const pop=popularity();edit(pop);
    assert.throws(()=>buildPrompts(date,questions(),pop,firstSheet()));
  }
});
test('presentation normalization does not erase meaningful punctuation or accents', () => {
  assert.equal(promptKey(' Name something that’s white? '),promptKey("name something that's white!"));
  assert.notEqual(promptKey('Name a C++ library'),promptKey('Name a C library'));
  assert.notEqual(promptKey('Name a 3+ letter word'),promptKey('Name a 3 letter word'));
  assert.notEqual(promptKey('Name a 2.5 kg item'),promptKey('Name a 25 kg item'));
  assert.notEqual(promptKey('Name café'),promptKey('Name cafe'));
});
