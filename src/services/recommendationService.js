export function unique(values) {
  return [...new Set(values)].sort((a, b) => a.localeCompare(b));
}

export function formatPower(power) {
  if (!Number.isFinite(power)) return "Unknown";
  return power >= 1000000 ? `${(power / 1000000).toFixed(2)}M` : `${Math.round(power / 1000)}k`;
}

export function normalize(value) {
  return String(value || "").trim().toLowerCase();
}

export function findRecommendations({ counters, roster, reports, enemy, enemyPower, mode, context }) {
  const exact = counters.filter((item) => normalize(item.enemy) === normalize(enemy));
  const candidates = exact.length
    ? exact
    : counters.filter((item) => normalize(item.enemy).includes(normalize(enemy)) || normalize(enemy).includes(normalize(item.enemy)));

  return candidates
    .filter((item) => item.mode === mode || candidates.length <= 2)
    .map((item) => buildRecommendation({ matchup: item, roster, reports, enemyPower, context }))
    .sort((a, b) => b.rate - a.rate);
}

function buildRecommendation({ matchup, roster, reports, enemyPower, context }) {
  const owned = roster.find((team) => normalize(team.team) === normalize(matchup.counter));
  const power = owned ? Number(owned.power) : Math.round(enemyPower * matchup.minPunchRatio);
  const estimate = estimateWinRate({ matchup, userTeamPower: power, enemyPower, context, reports });

  return {
    ...matchup,
    owned: Boolean(owned),
    userPower: power,
    rate: estimate.rate,
    learnedCount: estimate.learnedCount
  };
}

function estimateWinRate({ matchup, userTeamPower, enemyPower, context, reports }) {
  const ratio = userTeamPower / enemyPower;
  const powerAdjustment = (ratio - matchup.minPunchRatio) * 70;
  const contextBonus = /exhaust|sack|burn/i.test(context) ? 4 : 0;
  const roomPenalty = /room 6|exposed|defense up|deflect/i.test(context) ? -5 : 0;
  const learned = reportAdjustment(reports, matchup.enemy, matchup.counter);

  return {
    rate: Math.round(clamp(matchup.baseRate + powerAdjustment + contextBonus + roomPenalty + learned.adjustment, 8, 96)),
    learnedCount: learned.count
  };
}

function reportAdjustment(reports, enemy, counter) {
  const related = reports.filter((item) => normalize(item.enemy) === normalize(enemy) && normalize(item.counter) === normalize(counter));
  if (!related.length) return { adjustment: 0, count: 0 };

  const score = related.reduce((total, item) => {
    if (item.result.includes("Won easily")) return total + 8;
    if (item.result === "Won") return total + 5;
    if (item.result.includes("Barely")) return total + 2;
    if (item.result.includes("Timed")) return total - 4;
    return total - 8;
  }, 0);

  return { adjustment: clamp(score / related.length, -8, 8), count: related.length };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}
