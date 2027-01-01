import { assertAlignedPrompts, assertReferencePrompts } from './prompt-alignment.mjs';
import { scorePrompt } from './scoring.mjs';
import { validateSheet } from './validate.mjs';

// Pure build: existing labels and tiers are immutable. A formatting-only
// revision may add observations, but never relabel the published questions.
export function buildPrompts(date, today, popular, previous = null) {
  if (today?.date !== date || popular?.date !== date) throw new Error('Reference or popularity date mismatch');
  assertReferencePrompts(today.prompts);
  if (previous) {
    validateSheet(previous, date);
    assertAlignedPrompts(today.prompts, previous.prompts);
  }
  const countsById = popular.prompts;
  if (!countsById || typeof countsById !== 'object' || Array.isArray(countsById) ||
      Object.keys(countsById).length !== 7) throw new Error('Popularity must cover seven prompt IDs');
  return today.prompts.map((prompt, index) => {
    const counts = Object.hasOwn(countsById, prompt.id) && countsById[prompt.id];
    if (!counts || typeof counts !== 'object' || Array.isArray(counts)) throw new Error('No popularity for ' + prompt.id);
    return {
      text: previous?.prompts[index].text ?? prompt.text,
      answers: scorePrompt(counts, previous?.prompts[index].answers)
    };
  });
}
