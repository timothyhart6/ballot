// Money is stored as whole cents: JavaScript numbers are floating point, and summing dollar
// amounts like 188855.85 drifts by fractions of a cent.

// The FEC sends dollars; we store whole cents. Rounding removes floating point error
// (188855.85 * 100 is 18885584.999999998).
export function toCents(dollars: number): number {
  return Math.round(dollars * 100);
}
