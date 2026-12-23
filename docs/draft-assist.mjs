/**
 * @param {readonly number[]} candidates
 * @param {readonly [number|null, number|null, number|null]} slots
 * @param {Readonly<Record<number, number>>} confidence
 * @param {'lead'|'anchor'} emphasis
 * @returns {[number|null, number|null, number|null]}
 */
export function suggestDraft(candidates, slots, confidence, emphasis) {
  const ranked = [...new Set(candidates)]
    .filter(fighter => !slots.includes(fighter))
    .sort((left, right) => (confidence[right] ?? 0) - (confidence[left] ?? 0));
  const slotOrder = emphasis === 'lead' ? [0, 2, 1] : [2, 0, 1];
  /** @type {[number|null, number|null, number|null]} */
  const suggested = [...slots];
  const vacancies = slotOrder.filter(index => slots[index] === null);
  vacancies.forEach((index, rank) => {
    suggested[index] = ranked[rank] ?? null;
  });
  return suggested;
}
