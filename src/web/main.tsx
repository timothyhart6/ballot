import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { attachFinance, attachIds, attachOutsideSpending, buildBallot } from "../ballot.js";
import { parseCampaignFinanceFile } from "../campaign-finance.js";
import { committeesById, parseCommitteesFile } from "../committees.js";
import { idsByName } from "../data/candidate-ids.js";
import financeJson from "../data/fetched/campaign-finance.json" with { type: "json" };
import committeesJson from "../data/fetched/committees.json" with { type: "json" };
import outsideSpendingJson from "../data/fetched/outside-spending.json" with { type: "json" };
import { candidates, issues } from "../data/oh/franklin/2026-11-03.js";
import { parseOutsideSpendingFile } from "../outside-spending.js";
import { App } from "./App.js";
import "./styles.css";

const container = document.getElementById("root");
if (!container) {
  throw new Error('index.html is missing <div id="root">');
}

// The data merge happens here, at startup; components only ever see the finished ballot.
const finance = parseCampaignFinanceFile(financeJson);
const outsideSpending = parseOutsideSpendingFile(outsideSpendingJson);
const withIds = attachIds(candidates, idsByName);
const withData = attachOutsideSpending(attachFinance(withIds, finance), outsideSpending);
const ballot = buildBallot(withData, issues);
const committees = parseCommitteesFile(committeesJson);

createRoot(container).render(
  <StrictMode>
    <App ballot={ballot} committees={committeesById(committees.committees)} committeesSource={committees.source} />
  </StrictMode>,
);
