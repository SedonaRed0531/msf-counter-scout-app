import { saveBattleReport } from "../storage/localStorageService.js";

export async function submitBattleReport(report) {
  // Future Supabase path:
  // 1. Send this report to a battle_reports table.
  // 2. If the network request fails, keep the local fallback below.
  // 3. Sync queued local reports after the user reconnects.
  return saveBattleReport(report);
}
