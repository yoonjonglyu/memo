import type { FlowLog } from '../store/log/flowLogState';

export type ComboRank =
  | 'READY'
  | 'WARM UP'
  | 'FLOWING'
  | 'TETRIS!'
  | 'T-SPIN MASTER';

export interface DailyComboStats {
  clearedToday: number;
  completedTasksToday: number;
  activeCombo: number;
  bestComboToday: number;
  scoreToday: number;
  rank: ComboRank;
}

const COMBO_WINDOW_MS = 2 * 60 * 60 * 1000; // 2 hours between consecutive actions

function isProductiveCompletionLog(log: FlowLog): boolean {
  if (log.category !== 'activity') return false;
  if (log.actionType === 'clear') return true;
  if (log.actionType === 'check') {
    if (log.sourceType === 'timer') return true;
    return log.content.includes('marked as completed');
  }
  return false;
}

function resolveRank(bestCombo: number, totalActions: number): ComboRank {
  const peak = Math.max(bestCombo, totalActions);
  if (peak >= 10) return 'T-SPIN MASTER';
  if (peak >= 6) return 'TETRIS!';
  if (peak >= 3) return 'FLOWING';
  if (peak >= 1) return 'WARM UP';
  return 'READY';
}

/**
 * Computes Tetris-themed daily clear/completion combo & score purely from FlowLogs.
 */
export function calculateDailyCombo(
  logs: FlowLog[],
  now: number = Date.now()
): DailyComboStats {
  const d = new Date(now);
  const todayStart = new Date(
    d.getFullYear(),
    d.getMonth(),
    d.getDate()
  ).getTime();

  const todayLogs = logs
    .filter(log => log.timestamp >= todayStart && log.timestamp <= now)
    .filter(isProductiveCompletionLog)
    .slice()
    .sort((a, b) => a.timestamp - b.timestamp);

  let clearedToday = 0;
  let completedTasksToday = 0;
  let currentChain = 0;
  let bestComboToday = 0;
  let lastTimestamp: number | null = null;
  let scoreToday = 0;

  todayLogs.forEach(log => {
    if (log.actionType === 'clear') {
      clearedToday += 1;
    } else {
      completedTasksToday += 1;
    }

    if (
      lastTimestamp !== null &&
      log.timestamp - lastTimestamp <= COMBO_WINDOW_MS
    ) {
      currentChain += 1;
    } else {
      currentChain = 1;
    }
    lastTimestamp = log.timestamp;

    if (currentChain > bestComboToday) {
      bestComboToday = currentChain;
    }

    const basePoints = log.actionType === 'clear' ? 100 : 25;
    const multiplier = 1 + Math.min(currentChain - 1, 5) * 0.2;
    scoreToday += Math.round(basePoints * multiplier);
  });

  const activeCombo =
    lastTimestamp !== null && now - lastTimestamp <= COMBO_WINDOW_MS
      ? currentChain
      : 0;

  return {
    clearedToday,
    completedTasksToday,
    activeCombo,
    bestComboToday,
    scoreToday,
    rank: resolveRank(bestComboToday, clearedToday + completedTasksToday),
  };
}
