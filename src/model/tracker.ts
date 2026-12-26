// Custom trackers: counters the user defines on the sheet (ki points, luck,
// arrows, charges, a countdown, ...). Stored as <tracker> elements inside
// <character> so they travel with the file:
//
//   <tracker><name>Luck</name><max>3</max><value>2</value><reset>L</reset></tracker>
//
// <max> may be a formula using the character's numbers (PROF, LVL, STR..CHA,
// SPELL, %0-%10); empty means no maximum. <reset> is S (short rest), L (long
// rest) or empty (manual). Optional: <min> (lowest value, a formula, default 0),
// <start>empty</start> (a new tracker starts at its lowest value instead of
// full), <onRest> full (default) | amount | empty with <regain> (a formula: how
// much a rest gives back), and <text> (a description).
// The same element is a preset in a compendium (homebrew Creator → Tracker).
// This is a Hearthsheet extension; other apps are expected to ignore it.

import { XElement, childText, el, elements, setChildText, textOf } from '../xml/xml';
import { FORMULA_WORDS, FormulaContext, resolveFormula } from '../rules/dice';
import { sumExpression } from './creature';

export const TRACKER_TAG = 'tracker';
export type TrackerReset = 'S' | 'L' | '';
export const RESET_LABEL: Record<TrackerReset, string> = { S: 'Short or long rest', L: 'Long rest', '': 'Manual' };
export type TrackerOnRest = 'full' | 'amount' | 'empty';
export const ON_REST_LABEL: Record<TrackerOnRest, string> = { full: 'Refill to the maximum', amount: 'Regain an amount', empty: 'Go back to the lowest value' };

export interface TrackerDef {
  name: string; max: string; reset: TrackerReset;
  /** Lowest value (a number or formula); '' is 0. */
  min?: string;
  /** A new tracker starts full (default) or at its lowest value. */
  start?: 'full' | 'empty';
  /** What a rest does (default: refill to the maximum). */
  onRest?: TrackerOnRest;
  /** With onRest 'amount': how much a rest gives back (a number or formula). */
  regain?: string;
  /** A description, shown on the sheet. */
  text?: string;
}

const formulaValue = (raw: string, ctx: FormulaContext) => (raw.trim() ? sumExpression(resolveFormula(raw, ctx)) : null);

export function newTracker(def: TrackerDef): XElement {
  const t = el(TRACKER_TAG);
  updateTracker(t, def);
  if (def.start === 'empty') setChildText(t, 'value', 'min');
  return t;
}

export const hasMax = (t: XElement) => childText(t, 'max').trim() !== '';

/** The maximum, resolved against the character; null when there is none or the formula cannot be read. */
export function trackerMax(t: XElement, ctx: FormulaContext): number | null {
  const n = formulaValue(childText(t, 'max'), ctx);
  return n === null ? null : Math.max(trackerMin(t, ctx), n);
}

/** The lowest value (0 unless set; may be negative). */
export function trackerMin(t: XElement, ctx: FormulaContext): number {
  return formulaValue(childText(t, 'min'), ctx) ?? 0;
}

export function trackerValue(t: XElement, ctx: FormulaContext): number {
  const max = trackerMax(t, ctx);
  const min = trackerMin(t, ctx);
  const raw = childText(t, 'value');
  if (raw === 'min') return min;
  const v = parseInt(raw, 10);
  // No stored value means full (or the lowest value when there is no maximum).
  const value = Number.isFinite(v) ? v : (max ?? min);
  return Math.max(min, max === null ? value : Math.min(max, value));
}

export function setTrackerValue(t: XElement, v: number, ctx: FormulaContext) {
  const max = trackerMax(t, ctx);
  const clamped = Math.max(trackerMin(t, ctx), max === null ? v : Math.min(max, v));
  // A full tracker needs no stored value: it follows its maximum as that changes.
  setChildText(t, 'value', max !== null && clamped === max ? '' : String(clamped));
}

export function updateTracker(t: XElement, def: TrackerDef) {
  setChildText(t, 'name', def.name);
  setChildText(t, 'max', def.max);
  setChildText(t, 'reset', def.reset);
  // Optional parts are written only when they differ from the defaults, so simple trackers stay simple.
  const optional: [string, string][] = [
    ['min', def.min?.trim() && def.min.trim() !== '0' ? def.min.trim() : ''],
    ['start', def.start === 'empty' ? 'empty' : ''],
    ['onRest', def.onRest && def.onRest !== 'full' ? def.onRest : ''],
    ['regain', def.onRest === 'amount' ? (def.regain ?? '').trim() : ''],
  ];
  for (const [tag, value] of optional) {
    if (value) setChildText(t, tag, value);
    else t.children = t.children.filter((c) => !(c.type === 'el' && c.name === tag));
  }
  t.children = t.children.filter((c) => !(c.type === 'el' && c.name === 'text'));
  for (const line of (def.text ?? '').split('\n')) if (line.trim()) t.children.push(el('text', line));
}

export const trackerDef = (t: XElement): TrackerDef => {
  const onRest = childText(t, 'onRest');
  return {
    name: childText(t, 'name'), max: childText(t, 'max'), reset: (childText(t, 'reset').toUpperCase().slice(0, 1) as TrackerReset) || '',
    min: childText(t, 'min'),
    start: childText(t, 'start') === 'empty' ? 'empty' : 'full',
    onRest: onRest === 'amount' || onRest === 'empty' ? onRest : 'full',
    regain: childText(t, 'regain'),
    text: elements(t, 'text').map(textOf).join('\n'),
  };
};

/** Apply a rest to the trackers: a short rest affects S trackers, a long rest S and L. */
export function restTrackers(trackers: XElement[], rest: 'short' | 'long', ctx: FormulaContext) {
  for (const t of trackers) {
    const d = trackerDef(t);
    if (!(d.reset === 'S' || (d.reset === 'L' && rest === 'long'))) continue;
    if (d.onRest === 'empty') setChildText(t, 'value', 'min');
    else if (d.onRest === 'amount') setTrackerValue(t, trackerValue(t, ctx) + (formulaValue(d.regain ?? '', ctx) ?? 0), ctx);
    else if (hasMax(t)) setChildText(t, 'value', '');
  }
}

/** Is a maximum, lowest value or amount usable? Empty is fine (none / 0). */
export const formulaOk = (raw: string, preview: (f: string) => string) =>
  !raw.trim() || /^[+-]?\d+([+-]\d+)*$/.test(preview(raw).replace(/\s+/g, ''));

/** Formulas checked without a character (the Creator): every number is 0, and any other word in capitals
 *  ("SOUL") is taken as a custom stat. */
export const checkWithoutCharacter = (f: string) => resolveFormula(
  f.replace(/\b[A-Z][A-Z0-9_]+\b/g, (t) => (FORMULA_WORDS.has(t) || /^D\d+$/.test(t) ? t : '0')),
  { abilityMods: [0, 0, 0, 0, 0, 0], spellMod: 0, prof: 0, level: 0, hpCurrent: 0 },
);

/** Problems that stop a tracker from working, in plain words (empty when it is fine). */
export function trackerProblems(d: TrackerDef, preview: (f: string) => string = checkWithoutCharacter): string[] {
  const out: string[] = [];
  if (!d.name.trim()) out.push('Give it a name.');
  if (!formulaOk(d.max, preview)) out.push('The maximum must be empty, a number or a formula such as 4*CHA+LVL.');
  if (!formulaOk(d.min ?? '', preview)) out.push('The lowest value must be empty, a number or a formula.');
  if (d.reset && d.onRest === 'amount' && !(d.regain ?? '').trim()) out.push('Enter how much a rest gives back.');
  else if (d.reset && d.onRest === 'amount' && !formulaOk(d.regain ?? '', preview)) out.push('The amount regained must be a number or a formula.');
  return out;
}
