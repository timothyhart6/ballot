import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { buildBallot } from "../ballot.js";
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { App } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error('index.html is missing <div id="root">');
}

const ballot = buildBallot(candidates, issues);

createRoot(container).render(
  <StrictMode>
    <App ballot={ballot} />
  </StrictMode>,
);
