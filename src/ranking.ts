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

// The top of a ranked list, cut to exactly `count`, and what the cut left out.
export type Cutoff<T> = {
  shown: T[];
  // Items tied with the last one shown that didn't fit, e.g. "and 26 others also gave
  // $10,000"; null when the cut split no tie.
  leftOut: { count: number; amountCents: number } | null;
};

// The `count` largest items, largest first. Ties go to the most recent, by the date
// `latestDate` gives for each item; an item with no date goes after dated ones it ties with.
export function topWithCutoff<T extends { amountCents: number }>(
  items: T[],
  count: number,
  latestDate: (item: T) => string | undefined,
): Cutoff<T> {
  const sorted = [...items].sort(
    (a, b) => b.amountCents - a.amountCents || newestFirst(latestDate(a), latestDate(b)),
  );
  const shown = sorted.slice(0, Math.max(count, 0));
  const last = shown.at(-1);
  if (last === undefined) return { shown, leftOut: null };

  const tiedAndCut = sorted.slice(shown.length).filter((item) => item.amountCents === last.amountCents).length;
  return { shown, leftOut: tiedAndCut > 0 ? { count: tiedAndCut, amountCents: last.amountCents } : null };
}

// A sort comparator for "YYYY-MM-DD" dates, newest first, with missing dates last.
function newestFirst(a: string | undefined, b: string | undefined): number {
  if (a === b) return 0;
  if (a === undefined) return 1;
  if (b === undefined) return -1;
  return a > b ? -1 : 1;
}
