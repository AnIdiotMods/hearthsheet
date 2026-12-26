import { useState } from 'react';
import { Character } from '../model/character';
import {
  ON_REST_LABEL, RESET_LABEL, TrackerDef, TrackerOnRest, TrackerReset, formulaOk, hasMax, newTracker, setTrackerValue, trackerDef,
  trackerMax, trackerMin, trackerProblems, trackerValue, updateTracker, checkWithoutCharacter,
} from '../model/tracker';
import { Sheet as SheetData } from '../rules/derive';
import { resolveFormula } from '../rules/dice';
import { XElement, childText } from '../xml/xml';
import { Field, Modal, Mutate, NumberInput, TextInput, useApp } from './common';
import { ask } from './dialogs';

const PIP_LIMIT = 12;

export function TrackersPanel({ c, sheet, mutate }: { c: Character; sheet: SheetData; mutate: Mutate }) {
  const [editing, setEditing] = useState<XElement | 'new' | null>(null);
  const ctx = sheet.formula;
  return (
    <section className="panel trackers">
      <div className="row between">
        <h3>Trackers</h3>
        <button className="small" onClick={() => setEditing('new')}>Add tracker…</button>
      </div>
      {c.trackers.length === 0 && <p className="muted small">Track anything with a count: luck points, ki, arrows, wand charges, rations. Trackers can refill on a rest.</p>}
      {c.trackers.map((t, i) => {
        const def = trackerDef(t);
        const max = trackerMax(t, ctx);
        const min = trackerMin(t, ctx);
        const unlimited = !hasMax(t);
        const value = trackerValue(t, ctx);
        const set = (v: number) => mutate(() => setTrackerValue(t, v, ctx));
        const restTag = def.reset && (def.onRest === 'empty' ? 'resets' : def.onRest === 'amount' ? `regains ${def.regain}` : 'refills');
        return (
          <div key={i} className="tracker">
            <div className="row between">
              <span className="tracker-name" title={def.reset ? `${RESET_LABEL[def.reset]}: ${ON_REST_LABEL[def.onRest ?? 'full'].toLowerCase()}` : 'Changed by hand'}>
                {def.name}{def.reset && <span className="tag">{def.reset === 'S' ? 'short rest' : 'long rest'} · {restTag}</span>}
              </span>
              <span className="row">
                <button className="small" aria-label={`Decrease ${def.name}`} disabled={value <= min} onClick={() => set(value - 1)}>−</button>
                <NumberInput className="tracker-value" value={value} min={min} max={max ?? undefined} ariaLabel={`${def.name} value`} onChange={set} />
                {!unlimited && <span className="muted">/ {max ?? '?'}</span>}
                <button className="small" aria-label={`Increase ${def.name}`} disabled={max !== null && value >= max} onClick={() => set(value + 1)}>+</button>
                <button className="link small" onClick={() => setEditing(t)}>edit</button>
              </span>
            </div>
            {def.text && <p className="muted small tracker-text">{def.text}</p>}
            {max !== null && min === 0 && max > 0 && max <= PIP_LIMIT && (
              <div className="pips" aria-hidden>
                {Array.from({ length: max }, (_, j) => (
                  <button key={j} className={`pip ${j < value ? 'on' : ''}`} tabIndex={-1} onClick={() => set(j < value ? j : j + 1)} />
                ))}
              </div>
            )}
            {max === null && !unlimited && <p className="danger small">The maximum “{def.max}” could not be worked out. Edit the tracker to fix it.</p>}
          </div>
        );
      })}
      {editing && (
        <TrackerEditor
          initial={editing === 'new' ? { name: '', max: '', reset: '' } : trackerDef(editing)}
          preview={(m) => resolveFormula(m, ctx)}
          isNew={editing === 'new'}
          onClose={() => setEditing(null)}
          onRemove={editing === 'new' ? undefined : () => { const t = editing; mutate((ch) => ch.remove(t)); setEditing(null); }}
          onSave={(def) => {
            const t = editing;
            mutate((ch) => {
              if (t === 'new') ch.insert(newTracker(def));
              else { updateTracker(t, def); setTrackerValue(t, trackerValue(t, ctx), ctx); }
            });
            setEditing(null);
          }} />
      )}
    </section>
  );
}

function TrackerEditor({ initial, preview, isNew, onClose, onSave, onRemove }: {
  initial: TrackerDef; preview: (max: string) => string; isNew: boolean;
  onClose: () => void; onSave: (d: TrackerDef) => void; onRemove?: () => void;
}) {
  const [d, setD] = useState(initial);
  const { lib } = useApp();
  // Preset trackers from the homebrew Creator (or any compendium file with <tracker> entries).
  const presets = isNew ? lib.others.map((o) => o.el).filter((e) => e.name === 'tracker' && childText(e, 'name')) : [];
  return (
    <Modal title={isNew ? 'Add tracker' : `Edit ${initial.name}`} onClose={onClose}>
      {presets.length > 0 && (
        <Field label="Start from one of your trackers">
          <select value="" onChange={(e) => { const p = presets[+e.target.value]; if (p) setD(trackerDef(p)); }}>
            <option value="">Choose…</option>
            {presets.map((p, i) => <option key={i} value={i}>{childText(p, 'name')}{childText(p, 'max') ? ` (${childText(p, 'max')})` : ''}</option>)}
          </select>
        </Field>
      )}
      <TrackerFields d={d} onChange={setD} preview={preview} autoFocus />
      <footer className="modal-actions">
        {onRemove && <button className="danger" onClick={async () => { if (await ask(`Remove the tracker “${initial.name}”?`, { ok: 'Remove', danger: true })) onRemove(); }}>Remove</button>}
        <span className="spacer" />
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={!trackerDefOk(d, preview)} onClick={() => onSave({ ...d, name: d.name.trim(), max: d.max.trim() })}>Save</button>
      </footer>
    </Modal>
  );
}

export const trackerDefOk = (d: TrackerDef, preview: (f: string) => string) => trackerProblems(d, preview).length === 0;

/**
 * Every setting of a tracker, for the sheet and for the Creator. `preview` fills in a character's
 * numbers; without one (the Creator) formulas are only checked when a character uses them.
 */
export function TrackerFields({ d, onChange, preview, autoFocus }: {
  d: TrackerDef; onChange: (d: TrackerDef) => void; preview?: (f: string) => string; autoFocus?: boolean;
}) {
  const set = (patch: Partial<TrackerDef>) => onChange({ ...d, ...patch });
  const total = (f: string) => preview ? preview(f).replace(/\s+/g, '').match(/[+-]?\d+/g)?.reduce((a, b) => a + parseInt(b, 10), 0) : undefined;
  const note = (f: string, none: string) => {
    if (!f.trim()) return <span className="muted small">{none}</span>;
    if (!preview) return formulaOk(f, checkWithoutCharacter) ? null : <span className="danger small">Use a number or a formula.</span>;
    return formulaOk(f, preview) ? <span className="muted small">Currently {total(f)}.</span> : <span className="danger small">Use a number or a formula.</span>;
  };
  const onRest = d.onRest ?? 'full';
  return (
    <div className="tracker-fields">
      <div className="grid2">
        <Field label="Name"><TextInput autoFocus={autoFocus} value={d.name} placeholder="e.g. Luck points, Comics Writing" onChange={(v) => set({ name: v })} /></Field>
        <Field label="Starts">
          <select value={d.start ?? 'full'} onChange={(e) => set({ start: e.target.value as 'full' | 'empty' })}>
            <option value="full">Full (at the maximum)</option>
            <option value="empty">Empty (at the lowest value)</option>
          </select>
        </Field>
        <div>
          <Field label="Maximum"><TextInput value={d.max} placeholder="e.g. 3, PROF, 4*CHA+LVL (empty: no maximum)" onChange={(v) => set({ max: v })} /></Field>
          {note(d.max, 'No maximum: it counts up as far as you like.')}
        </div>
        <div>
          <Field label="Lowest value"><TextInput value={d.min ?? ''} placeholder="0" onChange={(v) => set({ min: v })} /></Field>
          {note(d.min ?? '', 'Stops at 0. Use a negative number to go below zero.')}
        </div>
        <Field label="Changes on">
          <select value={d.reset} onChange={(e) => set({ reset: e.target.value as TrackerReset })}>
            {(['S', 'L', ''] as TrackerReset[]).map((r) => <option key={r} value={r}>{r ? RESET_LABEL[r] : 'Never (changed by hand)'}</option>)}
          </select>
        </Field>
        {d.reset && (
          <Field label="On that rest">
            <select value={onRest} onChange={(e) => set({ onRest: e.target.value as TrackerOnRest })}>
              {(Object.keys(ON_REST_LABEL) as TrackerOnRest[]).map((k) => <option key={k} value={k}>{ON_REST_LABEL[k]}</option>)}
            </select>
          </Field>
        )}
        {d.reset && onRest === 'amount' && (
          <div>
            <Field label="Amount regained"><TextInput value={d.regain ?? ''} placeholder="e.g. 1, PROF, LVL" onChange={(v) => set({ regain: v })} /></Field>
            {note(d.regain ?? '', 'Enter how much a rest gives back.')}
          </div>
        )}
      </div>
      <Field label="Description"><textarea rows={3} value={d.text ?? ''} placeholder="What it is for and how it is used (shown on the sheet)." onChange={(e) => set({ text: e.target.value })} /></Field>
      <p className="muted small">Formulas can use your character's numbers: PROF (proficiency bonus), LVL (level), STR, DEX, CON, INT, WIS, CHA (modifiers), SPELL (spellcasting modifier), and any custom ability by its abbreviation, such as SOUL. Examples: “PROF”, “1+CHA”, “LVL”, “2*PROF”, “4*CHA+LVL”.</p>
    </div>
  );
}
