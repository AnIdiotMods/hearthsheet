import { useState } from 'react';
import { ATTACK_ABILITIES, AttackAbility, AttackDef, attackDef, emptyAttack, newAttack, writeAttack } from '../model/attacks';
import { DAMAGE_TYPES } from '../model/compendium';
import { XElement } from '../xml/xml';
import { Field, Modal, NumberInput, TextInput } from './common';
import { ask } from './dialogs';

/** Add or edit an attack the player defines (a natural weapon, a homebrew ability, a spell attack). */
export function AttackEditor({ attack, onClose, onSave, onRemove, preview, customStats = [] }: {
  attack: XElement | 'new'; onClose: () => void;
  onSave: (d: AttackDef, e: XElement | null) => void;
  onRemove?: () => void;
  /** The damage with the character's numbers filled in, for the hint. */
  preview: (damage: string) => string;
  /** The character's custom stats ("Soul"), which an attack can use too. */
  customStats?: { key: string; name: string; abbr: string }[];
}) {
  const [d, setD] = useState<AttackDef>(attack === 'new' ? emptyAttack() : attackDef(attack));
  const set = (patch: Partial<AttackDef>) => setD({ ...d, ...patch });
  return (
    <Modal title={attack === 'new' ? 'Add attack' : `Edit ${d.name || 'attack'}`} onClose={onClose}>
      <div className="grid2">
        <Field label="Name"><TextInput autoFocus value={d.name} placeholder="e.g. Claws, Ink Blast" onChange={(v) => set({ name: v })} /></Field>
        <Field label="Ability">
          <select value={d.ability} onChange={(e) => set({ ability: e.target.value as AttackAbility })}>
            {Object.entries(ATTACK_ABILITIES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            {customStats.map((x) => <option key={x.key} value={x.key}>{x.name} ({x.abbr})</option>)}
            {d.ability.startsWith('custom:') && !customStats.some((x) => x.key === d.ability) && <option value={d.ability}>(a removed custom stat)</option>}
          </select>
        </Field>
        <label className="check field-check"><input type="checkbox" checked={d.proficient} onChange={(e) => set({ proficient: e.target.checked })} /> Add proficiency bonus to hit</label>
        <Field label="Extra bonus to hit"><NumberInput value={d.bonus} min={-20} max={20} onChange={(n) => set({ bonus: n })} /></Field>
        <Field label="Damage"><TextInput value={d.damage} placeholder="e.g. 1d8, 2d6+PROF" onChange={(v) => set({ damage: v })} /></Field>
        <label className="check field-check"><input type="checkbox" checked={d.addMod} disabled={!d.ability} onChange={(e) => set({ addMod: e.target.checked })} /> Add the ability modifier to damage</label>
        <Field label="Damage type">
          <select value={d.damageType} onChange={(e) => set({ damageType: e.target.value })}>
            <option value="">(none)</option>
            {Object.values(DAMAGE_TYPES).map((t) => <option key={t} value={t.toLowerCase()}>{t}</option>)}
          </select>
        </Field>
        <Field label="Range"><TextInput value={d.range} placeholder="e.g. 5 ft, 60/120 ft" onChange={(v) => set({ range: v })} /></Field>
      </div>
      <Field label="Notes"><TextInput value={d.notes} placeholder="e.g. bonus action, recharge 5–6" onChange={(v) => set({ notes: v })} /></Field>
      <p className="muted small">Damage can use your numbers: PROF, LVL, STR, DEX, CON, INT, WIS, CHA, SPELL, and custom abilities by abbreviation (e.g. SOUL). Right now: {preview(d.damage || '0')}.</p>
      <footer className="modal-actions">
        {onRemove && <button className="danger" onClick={async () => { if (await ask(`Remove the attack “${d.name}”?`, { ok: 'Remove', danger: true })) onRemove(); }}>Remove</button>}
        <span className="spacer" />
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={!d.name.trim()} onClick={() => onSave({ ...d, name: d.name.trim() }, attack === 'new' ? null : attack)}>Save</button>
      </footer>
    </Modal>
  );
}

/** Apply an edit from the AttackEditor to the character. */
export function saveAttack(insert: (e: XElement) => void, d: AttackDef, e: XElement | null) {
  if (e) writeAttack(e, d);
  else insert(newAttack(d));
}
