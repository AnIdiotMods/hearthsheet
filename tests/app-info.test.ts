import { describe, expect, it } from 'vitest';
import { APP_VERSION, compareVersions, countLaunch } from '../src/app-info';

describe('app info', () => {
  it('knows its own version', () => expect(APP_VERSION).toMatch(/^\d+\.\d+\.\d+/));

  it('compares versions by number, not text', () => {
    expect(compareVersions('v0.10.0', '0.9.9')).toBeGreaterThan(0);
    expect(compareVersions('0.6.0', 'v0.6.0')).toBe(0);
    expect(compareVersions('0.6', '0.6.1')).toBeLessThan(0);
  });

  it('reminds about donations on every 10th launch, until told not to', () => {
    let s = { opens: 0, neverAskDonate: false };
    const reminders: number[] = [];
    for (let i = 0; i < 25; i++) { const r = countLaunch(s); s = r.next; if (r.remind) reminders.push(s.opens); }
    expect(reminders).toEqual([10, 20]);
    expect(countLaunch({ opens: 29, neverAskDonate: true }).remind).toBe(false);
  });
});
