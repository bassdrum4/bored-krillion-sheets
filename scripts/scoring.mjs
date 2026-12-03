/**
 * Approximate the original game's fixed rarity tiers from observed popularity.
 * Counts are not official tiers. Use relative familiarity as a proxy, never
 * divide the tail of submissions into thousands of 100-point answers.
 */
export const SCORING_VERSION = 2;
const ORDER = { krillion: 100, deepcut: 85, rare: 60, schooler: 30, tooclever: 15, plankton: 10 };
const compare = (a, b) => a < b ? -1 : a > b ? 1 : 0;
const normalize = answer => answer.normalize('NFKC').trim().toLowerCase();
const estimate = ratio => ratio >= .30 ? 'plankton' : ratio >= .08 ? 'schooler' : ratio >= .01 ? 'rare' : 'deepcut';

export function scorePrompt(counts, previous = []) {
  const observed = new Map();
  for (const [raw, count] of Object.entries(counts ?? {})) {
    const answer = raw.trim(), n = Number(count);
    if (!answer || !Number.isSafeInteger(n) || n <= 0) continue;
    const key = normalize(answer);
    const existing = observed.get(key);
    if (!existing || n > existing.count || (n === existing.count && compare(answer, existing.answer) < 0)) {
      observed.set(key, { answer, count: n });
    }
  }
  const rows = [...observed.values()].sort((a, b) => b.count - a.count || compare(a.answer, b.answer));
  if (!rows.length) throw new Error('No observed answers');
  const max = rows[0].count;
  // Preserve published answers and their assigned tiers for the entire dive.
  const saved = new Map(previous.map(([answer, tier]) => [normalize(answer), [answer, tier]]));
  if (previous.length && (saved.size !== previous.length || previous.some(([, tier]) => !Object.hasOwn(ORDER, tier)) ||
      previous.filter(([, tier]) => tier === 'krillion').length !== 1)) {
    throw new Error('Previous sheet contains invalid or duplicate tiers');
  }
  // A gem should be attainable, not the last alphabetic one-off. Select a
  // low-frequency answer near 1% of the most familiar answer, or the rarest
  // observed answer if none is that obscure. Resolve ties deterministically.
  // There is no public data for the official editorial Too Clever or gem pick.
  const gem = previous.length ? null : [...rows].sort((a, b) =>
    Math.abs(Math.log(a.count / max) - Math.log(.01)) - Math.abs(Math.log(b.count / max) - Math.log(.01)) ||
    a.count - b.count || compare(a.answer, b.answer))[0];
  for (const row of rows) {
    const key = normalize(row.answer);
    if (!saved.has(key)) {
      saved.set(key, [row.answer, row === gem ? 'krillion' : estimate(row.count / max)]);
    }
  }
  return [...saved.values()].sort((a, b) => ORDER[b[1]] - ORDER[a[1]] || compare(a[0], b[0]));
}
