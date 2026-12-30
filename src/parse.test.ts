import { describe, expect, test } from "vitest";
import { readBoolean, readNumber, readObject, readStringOrNull } from "./parse.js";

describe("parse helpers", () => {
  test("readBoolean accepts true and false, and rejects text, numbers, and null", () => {
    expect(readBoolean({ a: true }, "a", "row")).toBe(true);
    expect(readBoolean({ a: false }, "a", "row")).toBe(false);
    expect(() => readBoolean({ a: "false" }, "a", "row")).toThrow("row.a should be true or false");
    expect(() => readBoolean({ a: 0 }, "a", "row")).toThrow("row.a should be true or false");
    expect(() => readBoolean({ a: null }, "a", "row")).toThrow("row.a should be true or false");
  });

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
