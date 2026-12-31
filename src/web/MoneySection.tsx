import type { ReactNode } from "react";
import type { Cutoff } from "../ranking.js";
import { formatDollars } from "./format.js";

type MoneySectionProps<T> = {
  label: string; // "Raised", "Spent for", "Spent against"
  totalCents: number;
  top: Cutoff<T>; // the entries to list, already ranked and cut
  donorHeading: string; // the second column's heading: "Donor" or "Spender"
  verb: string; // for the tie line: "and 26 others also gave $10,000.00"
  donor: (item: T) => ReactNode; // what to show in the second column
};

// One money figure that opens to its top entries: a total in the summary, then a table of
// amount and donor. With nothing to list, just the label and "none reported".
export function MoneySection<T extends { amountCents: number }>({
  label,
  totalCents,
  top,
  donorHeading,
  verb,
  donor,
}: MoneySectionProps<T>) {
  if (top.shown.length === 0) {
    return <p className="money-none">{label}: none reported</p>;
  }

  return (
    <details className="money">
      <summary>
        {label} <span className="money-total">{formatDollars(totalCents)}</span>
      </summary>
      <table>
        <thead>
          <tr>
            <th scope="col">Amount</th>
            <th scope="col">{donorHeading}</th>
          </tr>
        </thead>
        <tbody>
          {/* The list is never reordered, so each entry's position is a stable key. */}
          {top.shown.map((item, index) => (
            <tr key={index}>
              <td className="amount">{formatDollars(item.amountCents)}</td>
              <td>{donor(item)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {top.leftOut && (
        <p className="money-left-out">
          and {top.leftOut.count} {top.leftOut.count === 1 ? "other" : "others"} also {verb}{" "}
          {formatDollars(top.leftOut.amountCents)}.
        </p>
      )}
    </details>
  );
}
