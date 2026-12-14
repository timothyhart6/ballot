// @vitest-environment jsdom
import { render, screen } from "@testing-library/react";
import { expect, test } from "vitest";
import { App } from "./App.js";

test("renders the page heading", () => {
  render(<App />);

  expect(screen.getByRole("heading", { name: "Ballot" })).toBeInTheDocument();
});
