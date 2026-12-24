/**
 * Spell points: an optional rule that replaces spell slots with a pool of points.
 * Points by spellcaster level. Any spell level can be cast while enough points remain.
 */
const TABLE = [4, 6, 14, 17, 27, 32, 38, 44, 57, 64, 73, 73, 83, 83, 94, 94, 107, 114, 123, 133];

/** Points it costs to cast a spell of each level (index 1–9). */
export const SPELL_POINT_COST = [0, 2, 3, 5, 6, 7, 9, 10, 11, 13];

/**
 * With the optional limit (the Dungeon Master's Guide variant), spells of this level and higher can
 * each be cast once per long rest with points. Off unless a character turns it on.
 */
export const ONCE_PER_REST_LEVEL = 6;

export interface SpellPoints {
  /** spellcaster level used for the table */
  level: number;
  max: number;
}

export function spellPointsFor(level: number): SpellPoints | null {
  if (level < 1) return null;
  return { level, max: TABLE[Math.min(20, level) - 1] };
}

/**
 * The spellcaster level for spell points. One class: full casters use their level, half casters half
 * their level, third casters a third (rounded up, so the pool always reaches the class's own highest
 * slot). Several classes: the multiclass spellcaster level.
 */
export function spellPointLevel(casters: { kind: string; level: number }[], multiclassLevel: number): number {
  const own = casters.filter((c) => c.kind === 'full' || c.kind === 'half' || c.kind === 'third');
  if (own.length !== 1) return multiclassLevel;
  const { kind, level } = own[0];
  return kind === 'full' ? level : kind === 'half' ? Math.ceil(level / 2) : Math.ceil(level / 3);
}

export type SpendResult = { ok: true } | { ok: false; reason: string };

/** Can a spell of `level` be cast with points right now? */
export function canSpend(sp: SpellPoints, used: number, highUsed: number[], level: number, limitHigh = false): SpendResult {
  if (level < 1 || level > 9) return { ok: false, reason: 'Cantrips cost no points.' };
  if (limitHigh && level >= ONCE_PER_REST_LEVEL && highUsed.includes(level)) {
    return { ok: false, reason: `You have already cast a ${ordinalOf(level)}-level spell with points since your last long rest.` };
  }
  const cost = SPELL_POINT_COST[level];
  if (sp.max - used < cost) return { ok: false, reason: `A ${ordinalOf(level)}-level spell costs ${cost} points; ${Math.max(0, sp.max - used)} remain.` };
  return { ok: true };
}

const ordinalOf = (n: number) => `${n}${n === 1 ? 'st' : n === 2 ? 'nd' : n === 3 ? 'rd' : 'th'}`;
