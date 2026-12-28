// Ranking helpers shared by every kind of money list (contributors, outside spenders, ...).

// The `count` largest items, plus anyone tied with the last of them. Works on anything with
// an amount in cents and returns the same type back.
export function topWithTies<T extends { amountCents: number }>(items: T[], count: number): T[] {
  if (count <= 0) return [];
  const sorted = [...items].sort((a, b) => b.amountCents - a.amountCents);
  if (sorted.length <= count) return sorted;
  const cutoff = sorted[count - 1].amountCents;
  return sorted.filter((item, index) => index < count || item.amountCents === cutoff);
}
