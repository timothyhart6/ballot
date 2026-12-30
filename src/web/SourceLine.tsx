import type { Source } from "../source.js";
import { formatDate } from "./format.js";

// "Source: <label>, retrieved <date>", linking to the source. Renders nothing without one.
export function SourceLine({ source, label }: { source: Source | undefined; label: string }) {
  if (source === undefined) return null;
  return (
    <p>
      Source: <a href={source.url}>{label}</a>, retrieved {formatDate(source.retrieved)}
    </p>
  );
}
