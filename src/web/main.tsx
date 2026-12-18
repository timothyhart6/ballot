import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { attachFinance, attachIds, buildBallot } from "../ballot.js";
import { parseCampaignFinanceFile } from "../campaign-finance.js";
import { idsByName } from "../data/candidate-ids.js";
import financeJson from "../data/fetched/campaign-finance.json" with { type: "json" };
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { App } from "./App.js";

const container = document.getElementById("root");
if (!container) {
  throw new Error('index.html is missing <div id="root">');
}

// The data merge happens here, at startup; components only ever see the finished ballot.
const finance = parseCampaignFinanceFile(financeJson);
const withData = attachFinance(attachIds(candidates, idsByName), finance);
const ballot = buildBallot(withData, issues);

createRoot(container).render(
  <StrictMode>
    <App ballot={ballot} />
  </StrictMode>,
);
