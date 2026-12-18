// Display formatting. Data stays in plain cents and ISO dates; only the page formats them.

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

// 145625627 -> "$1,456,256.27"
export function formatDollars(cents: number): string {
  return dollars.format(cents / 100);
}

// Our dates are calendar days with no time zone. Read and print them both as UTC, or a
// visitor west of Greenwich would see the day before ("2026-09-30" is 8pm Sep 29 in Ohio).
const dates = new Intl.DateTimeFormat("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });

// "2026-09-30" -> "Sep 30, 2026"
export function formatDate(isoDate: string): string {
  return dates.format(new Date(`${isoDate}T00:00:00Z`));
}
