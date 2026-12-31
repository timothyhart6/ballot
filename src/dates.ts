// Dates are calendar days as "YYYY-MM-DD" text, the FEC's format (see web/format.ts for display).

// The later of two dates. In "YYYY-MM-DD" form, comparing the text compares the dates.
export function later(a: string, b: string): string {
  return a > b ? a : b;
}
