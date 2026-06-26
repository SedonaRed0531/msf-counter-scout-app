import { findRecommendations, formatPower, normalize, unique } from "./services/recommendationService.js";
import { loadBattleReports, loadRoster, saveRoster } from "./storage/localStorageService.js";
import { submitBattleReport } from "./services/battleReportService.js";

const counters = await loadCounters();
const enemyTeamInput = document.querySelector("#enemyTeam");
const enemyPowerInput = document.querySelector("#enemyPower");
const modeInput = document.querySelector("#mode");
const rosterList = document.querySelector("#rosterList");
const results = document.querySelector("#results");
const resultCount = document.querySelector("#resultCount");
const usedCounter = document.querySelector("#usedCounter");

let roster = loadRoster();

async function loadCounters() {
  const response = await fetch("./src/data/counters.json");
  if (!response.ok) {
    throw new Error("Could not load counter data.");
  }
  return response.json();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function renderRoster() {
  rosterList.innerHTML = "";
  roster.forEach((item, index) => {
    const row = document.createElement("div");
    row.className = "roster-row";
    row.innerHTML = `
      <input aria-label="Team name" value="${escapeHtml(item.team)}">
      <input aria-label="Team power" type="number" min="0" step="10000" value="${Number(item.power) || 0}">
      <button class="icon-button" type="button" aria-label="Remove team">x</button>
    `;
    const [teamInput, powerInput, removeButton] = row.children;
    teamInput.addEventListener("input", () => {
      roster[index].team = teamInput.value;
      saveRoster(roster);
      populateLists();
    });
    powerInput.addEventListener("input", () => {
      roster[index].power = Number(powerInput.value);
      saveRoster(roster);
    });
    removeButton.addEventListener("click", () => {
      roster.splice(index, 1);
      saveRoster(roster);
      renderRoster();
      populateLists();
    });
    rosterList.appendChild(row);
  });
}

function populateLists() {
  document.querySelector("#enemyTeams").innerHTML = unique(counters.map((item) => item.enemyTeam))
    .map((team) => `<option value="${escapeHtml(team)}"></option>`)
    .join("");
  document.querySelector("#counterTeams").innerHTML = unique([...counters.map((item) => item.counterTeam), ...roster.map((item) => item.team)])
    .map((team) => `<option value="${escapeHtml(team)}"></option>`)
    .join("");
}

function runSearch() {
  const enemy = enemyTeamInput.value;
  const enemyPower = Number(enemyPowerInput.value);
  const mode = modeInput.value;
  const context = document.querySelector("#battleContext").value;
  const recommendations = findRecommendations({
    counters,
    roster,
    reports: loadBattleReports(),
    enemy,
    enemyPower,
    mode,
    context
  });

  renderResults(recommendations, enemyPower);
}

function renderResults(recommendations, enemyPower) {
  if (!recommendations.length) {
    results.className = "results-empty";
    results.textContent = "No seeded counter found yet. Add a battle result below or expand the dataset in src/data/counters.json.";
    resultCount.textContent = "0 counters";
    return;
  }

  results.className = "";
  resultCount.textContent = `${recommendations.length} counter${recommendations.length === 1 ? "" : "s"}`;
  usedCounter.value = recommendations[0].counterTeam;
  results.innerHTML = recommendations.map((item) => {
    const punch = item.userPower - enemyPower;
    const punchLabel = punch >= 0 ? `${formatPower(punch)} punch down` : `${formatPower(Math.abs(punch))} punch up`;
    const riskClass = item.rate < 55 ? "avoid" : "";
    const killOrder = item.killOrder === "TBD" ? [] : item.killOrder.split(/\s*(?:>|,|;)\s*/).filter(Boolean);
    return `
      <article class="result-card">
        <div class="score" style="--score: ${item.rate}%"><span>${item.rate}%</span></div>
        <div>
          <h3>${escapeHtml(item.counterTeam)}</h3>
          <div class="meta">
            <span class="tag">${item.owned ? "In your roster" : "Not entered"}</span>
            <span class="tag">Your power: ${formatPower(item.userPower)}</span>
            <span class="tag">${punchLabel}</span>
            <span class="tag">Confidence: ${escapeHtml(item.confidence)}</span>
            <span class="tag">Rank: ${escapeHtml(item.rank)}</span>
            ${item.room !== "" ? `<span class="tag">Room ${escapeHtml(item.room)}</span>` : ""}
            <span class="tag">${escapeHtml(item.source)} ${escapeHtml(item.lastUpdated)}</span>
            ${item.learnedCount ? `<span class="tag">${item.learnedCount} saved local result${item.learnedCount === 1 ? "" : "s"}</span>` : ""}
          </div>
          <p class="notes ${riskClass}">${escapeHtml(item.notes)}</p>
        </div>
        <div>
          <strong>Suggested kill order</strong>
          ${killOrder.length ? `<ol class="mini-list">${killOrder.map((target) => `<li>${escapeHtml(target)}</li>`).join("")}</ol>` : `<p class="notes">TBD</p>`}
        </div>
      </article>
    `;
  }).join("");
}

document.querySelector("#addTeam").addEventListener("click", () => {
  roster.push({ team: "", power: 0 });
  saveRoster(roster);
  renderRoster();
});

document.querySelector("#loadExample").addEventListener("click", () => {
  enemyTeamInput.value = "Absolute A Force";
  enemyPowerInput.value = 3200000;
  modeInput.value = "Cosmic Crucible";
  document.querySelector("#battleContext").value = "Room 3, no sack";
  runSearch();
});

document.querySelector("#matchupForm").addEventListener("submit", (event) => {
  event.preventDefault();
  runSearch();
});

document.querySelector("#screenshotInput").addEventListener("change", (event) => {
  const files = [...event.target.files];
  document.querySelector("#uploadSummary").textContent = files.length
    ? `${files.length} screenshot${files.length === 1 ? "" : "s"} selected. OCR can be connected in the backend version.`
    : "";
});

document.querySelector("#feedbackForm").addEventListener("submit", async (event) => {
  event.preventDefault();
  const record = {
    enemy: enemyTeamInput.value || "Unknown",
    enemyPower: Number(enemyPowerInput.value) || null,
    counter: usedCounter.value,
    counterPower: roster.find((item) => normalize(item.team) === normalize(usedCounter.value))?.power || null,
    result: document.querySelector("#battleResult").value,
    notes: document.querySelector("#battleNotes").value,
    mode: modeInput.value,
    at: new Date().toISOString()
  };
  const all = await submitBattleReport(record);
  document.querySelector("#feedbackSaved").textContent = `Saved ${all.length} result${all.length === 1 ? "" : "s"} on this device.`;
  runSearch();
});

renderRoster();
populateLists();
