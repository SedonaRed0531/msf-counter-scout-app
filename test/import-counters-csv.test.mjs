import assert from "node:assert/strict";
import { test } from "node:test";

import { convertCountersCsv } from "../scripts/import-counters-csv.mjs";

const header =
  "matchupId,enemyTeam,mode,room,counterTeam,baseWinRate,minPowerRatio,rank,confidence,killOrder,notes,source,lastUpdated";

test("converts a Google Sheets CSV export into preserved counter objects", () => {
  const csv = [
    header,
    'alpha-1,"Enemy, Team",Crucible,5,Counter Team,,0.95,1,Very Low,"Leader > Support","Works, with care",Sheet,2026-06-25'
  ].join("\n");

  assert.deepEqual(convertCountersCsv(csv), [
    {
      matchupId: "alpha-1",
      enemyTeam: "Enemy, Team",
      mode: "Crucible",
      room: 5,
      counterTeam: "Counter Team",
      baseWinRate: "",
      minPowerRatio: 0.95,
      rank: 1,
      confidence: "Very Low",
      killOrder: "Leader > Support",
      notes: "Works, with care",
      source: "Sheet",
      lastUpdated: "2026-06-25"
    }
  ]);
});

test("reports missing columns", () => {
  assert.throws(
    () => convertCountersCsv("matchupId,enemyTeam\nalpha-1,Enemy Team"),
    /Missing required column\(s\): mode, room, counterTeam/
  );
});

test("reports duplicate matchupIds, missing required values, invalid confidence, invalid numeric values, and malformed rows", () => {
  const csv = [
    header,
    "alpha-1,Enemy Team,Crucible,5,Counter Team,,0.95,1,High,TBD,Note,Sheet,2026-06-25",
    "alpha-1,Other Enemy,Crucible,5,Counter Team,,soon,1,Certain,,Note,Sheet,2026-06-25",
    "alpha-3,Other Enemy,Crucible,5,Counter Team,,0.9"
  ].join("\n");

  assert.throws(
    () => convertCountersCsv(csv),
    (error) => {
      assert.match(error.message, /Row 3: duplicate matchupId "alpha-1" also appears on row 2/);
      assert.match(error.message, /Row 3: missing value for killOrder/);
      assert.match(error.message, /Row 3: confidence "Certain" must be one of very low, low, medium, or high/);
      assert.match(error.message, /Row 3: minPowerRatio "soon" must be numeric/);
      assert.match(error.message, /Row 4: malformed row has 7 cells but expected 13/);
      return true;
    }
  );
});
