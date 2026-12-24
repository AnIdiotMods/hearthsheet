import { describe, expect, it } from 'vitest';
import { Character, emptyAppState } from '../src/model/character';
import { deriveSheet } from '../src/rules/derive';
import { applyLevelUp } from '../src/rules/level';
import { SPELL_POINT_COST, canSpend, spellPointLevel, spellPointsFor } from '../src/rules/spellpoints';
import { parseXml } from '../src/xml/xml';

const FULL = [[2, 2], [3, 3], [4, 3, 2], [4, 3, 3], [4, 3, 3, 2], [4, 3, 3, 3], [4, 3, 3, 3, 1], [4, 3, 3, 3, 2], [4, 3, 3, 3, 3, 1],
  [4, 3, 3, 3, 3, 2], [4, 3, 3, 3, 3, 2, 1], [4, 3, 3, 3, 3, 2, 1], [4, 3, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1],
  [4, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 2, 1, 1, 1, 1], [4, 3, 3, 3, 3, 3, 1, 1, 1, 1], [4, 3, 3, 3, 3, 3, 2, 1, 1, 1], [4, 3, 3, 3, 3, 3, 2, 2, 1, 1]];
const wizard = parseXml(`<class><name>Wizard</name><hd>6</hd><spellAbility>Intelligence</spellAbility>
  ${FULL.map((r, i) => `<autolevel level="${i + 1}"><slots>${r.join(',')}</slots></autolevel>`).join('')}</class>`).doc.root;
const paladin = parseXml(`<class><name>Paladin</name><hd>10</hd><spellAbility>Charisma</spellAbility>
  <autolevel level="2"><slots>0,2</slots></autolevel><autolevel level="3"><slots>0,3</slots></autolevel>
  <autolevel level="5"><slots>0,4,2</slots></autolevel></class>`).doc.root;

const make = (cls: typeof wizard, level: number) => {
  const c = Character.create('Caster');
  const ce = applyLevelUp(c, { newClass: cls, hp: { method: 'average' } }, () => 1);
  for (let i = 2; i <= level; i++) applyLevelUp(c, { existing: ce, hp: { method: 'average' } }, () => 1);
  return c;
};

describe('spell points (optional rule)', () => {
  it('uses the points table by spellcaster level', () => {
    const rows = Array.from({ length: 20 }, (_, i) => spellPointsFor(i + 1)!.max);
    expect(rows).toEqual([4, 6, 14, 17, 27, 32, 38, 44, 57, 64, 73, 73, 83, 83, 94, 94, 107, 114, 123, 133]);
    expect(spellPointsFor(0)).toBeNull();
    expect(SPELL_POINT_COST.slice(1)).toEqual([2, 3, 5, 6, 7, 9, 10, 11, 13]);
  });

  it('halves a half caster\'s level, and uses the multiclass level for several classes', () => {
    expect(spellPointLevel([{ kind: 'half', level: 5 }], 2)).toBe(3);
    expect(spellPointLevel([{ kind: 'third', level: 7 }], 2)).toBe(3);
    expect(spellPointLevel([{ kind: 'full', level: 3 }, { kind: 'half', level: 4 }], 5)).toBe(5);
  });

  it('a level 5 wizard has 27 points; a level 5 paladin uses level 3 (14 points)', () => {
    const w = deriveSheet(make(wizard, 5), emptyAppState()).spellPoints!;
    expect([w.level, w.max, w.on]).toEqual([5, 27, false]);
    const p = deriveSheet(make(paladin, 5), emptyAppState()).spellPoints!;
    expect([p.level, p.max]).toEqual([3, 14]);
  });

  it('spends points on any spell level while they last, with the optional once-per-rest limit', () => {
    const sp = spellPointsFor(11)!; // 73 points
    expect(canSpend(sp, 0, [], 6)).toEqual({ ok: true });
    // Without the optional limit, a 6th-level spell can be cast again while points remain.
    expect(canSpend(sp, 0, [6], 6)).toEqual({ ok: true });
    expect(canSpend(sp, 0, [6], 6, true).ok).toBe(false);
    // No highest level: a 9th-level spell is fine while 13 points remain, even at a low level.
    expect(canSpend(sp, 0, [], 9)).toEqual({ ok: true });
    expect(canSpend(spellPointsFor(5)!, 0, [], 7)).toEqual({ ok: true });
    expect(canSpend(spellPointsFor(1)!, 0, [], 3).ok).toBe(false); // 5 points needed, 4 in the pool
    expect(canSpend(sp, 72, [], 1).ok).toBe(false);
    expect(canSpend(sp, 71, [], 1)).toEqual({ ok: true });
  });

  it('keeps the used points from the app state, within the pool', () => {
    const app = { ...emptyAppState(), spellPoints: { on: true, used: 99, high: [6] } };
    const sp = deriveSheet(make(wizard, 3), app).spellPoints!;
    expect([sp.on, sp.used, sp.max]).toEqual([true, 14, 14]);
  });
});
