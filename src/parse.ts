// Helpers for checking data whose shape TypeScript can't know: a JSON file, or an API
// response. Each takes the value as `unknown`, checks it, and returns it typed, or throws
// naming the field that was wrong, e.g. "campaign-finance.json[0].totals[1].raisedCents".

export function fail(path: string, expected: string): never {
  throw new Error(`${path} should be ${expected}`);
}

export function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readObject(value: unknown, path: string): Record<string, unknown> {
  if (!isObject(value)) fail(path, "an object");
  return value;
}

export function readString(object: Record<string, unknown>, key: string, path: string): string {
  const value = object[key];
  if (typeof value !== "string") fail(`${path}.${key}`, "text");
  return value;
}

export function readStringOrNull(object: Record<string, unknown>, key: string, path: string): string | null {
  const value = object[key];
  if (value !== null && typeof value !== "string") fail(`${path}.${key}`, "text or null");
  return value;
}

export function readBoolean(object: Record<string, unknown>, key: string, path: string): boolean {
  const value = object[key];
  if (typeof value !== "boolean") fail(`${path}.${key}`, "true or false");
  return value;
}

export function readNumber(object: Record<string, unknown>, key: string, path: string): number {
  const value = object[key];
  if (typeof value !== "number" || !Number.isFinite(value)) fail(`${path}.${key}`, "a number");
  return value;
}

export function readWholeNumber(object: Record<string, unknown>, key: string, path: string): number {
  const value = object[key];
  if (typeof value !== "number" || !Number.isInteger(value)) fail(`${path}.${key}`, "a whole number");
  return value;
}

export function readList<T>(
  object: Record<string, unknown>,
  key: string,
  path: string,
  parseItem: (item: unknown, itemPath: string) => T,
): T[] {
  const value = object[key];
  if (!Array.isArray(value)) fail(`${path}.${key}`, "a list");
  return value.map((item, index) => parseItem(item, `${path}.${key}[${index}]`));
}
