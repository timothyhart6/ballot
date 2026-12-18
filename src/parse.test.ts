import { describe, expect, test } from "vitest";
import { readNumber, readObject, readStringOrNull } from "./parse.js";

describe("parse helpers", () => {
  test("readStringOrNull accepts text or null, and rejects anything else", () => {
    expect(readStringOrNull({ a: "x" }, "a", "row")).toBe("x");
    expect(readStringOrNull({ a: null }, "a", "row")).toBeNull();
    expect(() => readStringOrNull({ a: 3 }, "a", "row")).toThrow("row.a should be text or null");
    expect(() => readStringOrNull({}, "a", "row")).toThrow("row.a should be text or null");
  });

  test("readNumber accepts decimals and rejects text", () => {
    expect(readNumber({ a: 12.5 }, "a", "row")).toBe(12.5);
    expect(() => readNumber({ a: "12.5" }, "a", "row")).toThrow("row.a should be a number");
  });

  test("readObject rejects lists and null, which JavaScript also calls objects", () => {
    expect(() => readObject([], "row")).toThrow("row should be an object");
    expect(() => readObject(null, "row")).toThrow("row should be an object");
  });
});
