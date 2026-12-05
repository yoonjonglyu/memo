import type { FlowLog } from '../store/log/flowLogState';
import { calculateDailyCombo } from './combo';

describe('domain/combo', () => {
  test('returns READY zero stats when no productive logs exist today', () => {
    const now = new Date(2026, 11, 5, 14, 0, 0).getTime();
    const yesterday = now - 24 * 60 * 60 * 1000;
    const logs: FlowLog[] = [
      { id: 'old', timestamp: yesterday, category: 'activity', actionType: 'clear', content: 'Old' },
      { id: 'status', timestamp: now - 1000, category: 'status', content: 'Working' },
      { id: 'del', timestamp: now - 500, category: 'activity', actionType: 'delete', content: 'Deleted' },
    ];

    const stats = calculateDailyCombo(logs, now);
    expect(stats).toEqual({
      clearedToday: 0,
      completedTasksToday: 0,
      activeCombo: 0,
      bestComboToday: 0,
      scoreToday: 0,
      rank: 'READY',
    });
  });

  test('computes combo chains, multiplier score, and rank from today completions', () => {
    const now = new Date(2026, 11, 5, 15, 0, 0).getTime();
    const logs: FlowLog[] = [
      {
        id: '1',
        timestamp: now - 30 * 60 * 1000,
        category: 'activity',
        actionType: 'check',
        sourceType: 'todo',
        content: '"Task 1" marked as completed',
      },
      {
        id: '2',
        timestamp: now - 20 * 60 * 1000,
        category: 'activity',
        actionType: 'check',
        sourceType: 'timer',
        content: 'Focus Sprint completed',
      },
      {
        id: '3',
        timestamp: now - 10 * 60 * 1000,
        category: 'activity',
        actionType: 'clear',
        sourceType: 'todo',
        content: 'Todo block cleared',
      },
    ];

    const stats = calculateDailyCombo(logs, now);
    expect(stats.clearedToday).toBe(1);
    expect(stats.completedTasksToday).toBe(2);
    expect(stats.activeCombo).toBe(3);
    expect(stats.bestComboToday).toBe(3);
    // 25*1.0 + 25*1.2 + 100*1.4 = 25 + 30 + 140 = 195
    expect(stats.scoreToday).toBe(195);
    expect(stats.rank).toBe('FLOWING');
  });

  test('resets activeCombo after 2-hour idle window while preserving bestComboToday', () => {
    const now = new Date(2026, 11, 5, 18, 0, 0).getTime();
    const fourHoursAgo = now - 4 * 60 * 60 * 1000;
    const logs: FlowLog[] = [
      { id: '1', timestamp: fourHoursAgo - 60000, category: 'activity', actionType: 'clear', content: 'A' },
      { id: '2', timestamp: fourHoursAgo, category: 'activity', actionType: 'clear', content: 'B' },
    ];

    const stats = calculateDailyCombo(logs, now);
    expect(stats.bestComboToday).toBe(2);
    expect(stats.activeCombo).toBe(0);
    expect(stats.clearedToday).toBe(2);
  });
});
