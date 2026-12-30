import { readObject, readString } from "./parse.js";

// Where a figure came from, and when it was fetched (ADR-0006).
export type Source = {
  url: string;
  retrieved: string; // ISO date, e.g. "2026-12-18"
};

// Checks a source read back from a committed JSON file.
export function parseSource(value: unknown, path: string): Source {
  const object = readObject(value, path);
  return { url: readString(object, "url", path), retrieved: readString(object, "retrieved", path) };
}
