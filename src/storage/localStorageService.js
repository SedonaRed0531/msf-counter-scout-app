const ROSTER_KEY = "msfRoster";
const REPORTS_KEY = "msfBattleResults";

export const defaultRoster = [
  { team: "Spider Society", power: 2900000 },
  { team: "Illuminati", power: 2600000 },
  { team: "X-Treme X-Men", power: 2400000 },
  { team: "Out of Time", power: 2300000 }
];

export function loadRoster() {
  return readJson(ROSTER_KEY, defaultRoster);
}

export function saveRoster(roster) {
  writeJson(ROSTER_KEY, roster);
}

export function loadBattleReports() {
  return readJson(REPORTS_KEY, []);
}

export function saveBattleReport(report) {
  const reports = loadBattleReports();
  reports.push(report);
  writeJson(REPORTS_KEY, reports);
  return reports;
}

function readJson(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}
