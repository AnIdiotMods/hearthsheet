// Creator: make homebrew classes, subclasses, races, spells, feats,
// backgrounds, items and creatures, from a preset framework, from scratch,
// or by copying an existing entry. Everything is saved in the "My homebrew"
// compendium file, so it shows up everywhere the compendium is used.

import { useReducer, useState } from 'react';
import {
  ABILITIES, Ability, DAMAGE_TYPES, ITEM_TYPES, Kind, SCHOOLS, SIZES, SKILLS, SwapRule, canonicalSkill, splitList, WEAPON_PROPERTIES, chooseCountOf, classView, grantedSpellsOf, swapRuleOf, usesOf,
} from '../model/compendium';
import {
  CREATOR_KINDS, CREATOR_LABEL, CreatorKind, HomebrewEntry, TAG, TEMPLATES, blankEntry, buildSubclass, entryName, homebrewEntries,
  freeName, kindOf, ordinal, parentInfo, subclassParts, trait, validateEntry,
} from '../model/homebrew';
import { XElement, attr, child, childText, cloneEl, el, elements, parseXml, serializeXml, setAttr, setChildText, textOf } from '../xml/xml';
import { ON_REST_LABEL, RESET_LABEL, trackerDef, updateTracker } from '../model/tracker';
import { TrackerFields } from './Trackers';
import { EntryDetail } from './CompendiumView';
import { Field, Modal, TextInput, useApp } from './common';
import { ask } from './dialogs';

const pretty = (e: XElement) => serializeXml({ prolog: [], root: e, epilog: [] }, { pretty: true }).replace(/^<\?xml[^>]*>\s*/, '');
const LIB_KIND: Record<CreatorKind, Kind | null> = { class: 'class', subclass: 'class', race: 'race', spell: 'spell', feat: 'feat', background: 'background', item: 'item', monster: 'monster', tracker: null };
const KIND_HINT: Record<CreatorKind, string> = {
  class: 'Hit die, proficiencies, and features, spell slots and Ability Score Improvements for levels 1 to 20.',
  subclass: 'Features for an existing class (yours or from a compendium), at the levels it grants subclass features.',
  race: 'Size, speed, ability score increases, proficiencies and racial traits.',
  spell: 'Level, school, casting details, description, classes and damage or healing rolls.',
  feat: 'Prerequisite, description and the bonuses the sheet should apply.',
  background: 'Skill proficiencies and background features.',
  item: 'Weapons, armor, magic items and gear, with damage, AC and bonuses.',
  monster: 'Stat blocks for monsters, companions and NPCs, with traits and actions.',
  tracker: 'A counter you design: any maximum (a number, a formula such as 4×CHA + level, or none), a lowest value, how it starts and what a rest does. Any character can add it on the Abilities & Skills tab.',
};

// ---------------------------------------------------------------- the Creator tab

export function CreatorView() {
  const { homebrew, toast } = useApp();
  const [creating, setCreating] = useState<CreatorKind | null>(null);
  const [editing, setEditing] = useState<HomebrewEntry | null>(null);
  const entries = homebrewEntries(homebrew.xml);
  return (
    <div className="creator">
      <div className="row between">
        <h1>Creator</h1>
        <div className="row">
          <button disabled={!entries.length} onClick={() => homebrew.exportFile()}>Export my homebrew…</button>
        </div>
      </div>
      <p className="muted">Make your own content. Start from a preset framework, from scratch, or from a copy of an existing entry.
        Everything you make is saved in the compendium file “My homebrew”, so it appears in character creation, level-ups and every picker,
        and you can export it to share.</p>
      <div className="creator-kinds">
        {CREATOR_KINDS.map((k) => (
          <button key={k} className="creator-kind" onClick={() => setCreating(k)}>
            <b>New {CREATOR_LABEL[k].toLowerCase()}</b>
            <span className="muted small">{KIND_HINT[k]}</span>
          </button>
        ))}
      </div>
      <section className="panel">
        <h3>My homebrew</h3>
        {!entries.length && <p className="muted small">Nothing yet. Pick something to make above.</p>}
        {CREATOR_KINDS.filter((k) => entries.some((e) => e.kind === k)).map((k) => (
          <div key={k} className="homebrew-group">
            <h4>{{ class: 'Classes', subclass: 'Subclasses', race: 'Races', spell: 'Spells', feat: 'Feats', background: 'Backgrounds', item: 'Items', monster: 'Creatures', tracker: 'Trackers' }[k]}</h4>
            <ul className="homebrew-list">
              {entries.filter((e) => e.kind === k).map((e) => (
                <li key={`${k}:${e.name}`}>
                  <span>{e.name}{k === 'subclass' && <span className="muted small"> · {childText(e.el, 'name')}</span>}</span>
                  <span className="row">
                    <button className="link small" onClick={() => setEditing(e)}>edit</button>
                    <button className="link small" onClick={async () => {
                      const copy = cloneEl(e.el);
                      renameEntry(copy, freeName(homebrew.xml, e.kind, `${e.name} (copy)`));
                      await homebrew.save(copy);
                      toast(`Made a copy of ${e.name}`);
                    }}>duplicate</button>
                    <button className="link danger small" onClick={async () => {
                      if (!(await ask(`Delete “${e.name}” from your homebrew? Characters keep their own copies of anything they already use.`, { ok: 'Delete', danger: true }))) return;
                      await homebrew.remove(e.kind, e.name);
                    }}>delete</button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
      {creating && <CreateFlow kind={creating} onClose={() => setCreating(null)} />}
      {editing && (
        <Modal title={`Edit ${CREATOR_LABEL[editing.kind].toLowerCase()}: ${editing.name}`} onClose={() => setEditing(null)} wide>
          <EntryEditor kind={editing.kind} initial={editing.el} saveLabel="Save changes" onCancel={() => setEditing(null)}
            onSave={async (e) => { if (!await homebrew.save(e, editing.name)) return; toast(`Saved ${entryName(e)}`); setEditing(null); }} />
        </Modal>
      )}
    </div>
  );
}

/** Rename an entry (for a subclass, its introduction and feature prefixes). */
function renameEntry(e: XElement, name: string) {
  if (kindOf(e) !== 'subclass') { setChildText(e, 'name', name); return; }
  const p = subclassParts(e);
  const rebuilt = buildSubclass(p.parent, p.label, name, p.features, p.intro, p.introLevel);
  e.children = rebuilt.children;
}

// ---------------------------------------------------------------- new entry: pick a starting point

type Start = { type: 'template'; id: string } | { type: 'scratch' } | { type: 'copy' };

/**
 * Create something: choose a name and a starting point (a preset, from scratch, or a copy), then edit it.
 * `onCreated` also hands the result to the caller (e.g. to add a custom item to a character).
 */
export function CreateFlow({ kind, onClose, onCreated, addLabel }: {
  kind: CreatorKind; onClose: () => void; onCreated?: (e: XElement) => void | Promise<void>; addLabel?: string;
}) {
  const { lib, homebrew, toast } = useApp();
  const [name, setName] = useState('');
  const templates = TEMPLATES[kind];
  const [start, setStart] = useState<Start>(templates.length ? { type: 'template', id: templates[0].id } : { type: 'scratch' });
  const classes = lib.byKind.class.filter((e) => child(e.el, 'hd'));
  const [parent, setParent] = useState(classes[0]?.name ?? '');
  const [copyOf, setCopyOf] = useState('');
  // Trackers have nothing to start from: the form opens straight away.
  const [draft, setDraft] = useState<XElement | null>(() => (kind === 'tracker' ? blankEntry('tracker', { name: '' }) : null));
  const [keep, setKeep] = useState(true);
  const libKind = LIB_KIND[kind];
  const copyList = kind === 'subclass' || !libKind ? [] : lib.byKind[libKind].filter((e) => kind !== 'class' || child(e.el, 'hd'));

  const begin = () => {
    const parentEl = classes.find((c) => c.name === parent)?.el;
    let e: XElement;
    if (start.type === 'template') e = templates.find((tp) => tp.id === start.id)!.make({ name: name.trim(), parent: parentEl });
    else if (start.type === 'scratch') e = blankEntry(kind, { name: name.trim(), parent: parentEl });
    else {
      const src = copyList.find((x) => x.name === copyOf);
      if (!src) return;
      e = cloneEl(src.el);
      setChildText(e, 'name', name.trim() || `${src.name} (copy)`);
    }
    setDraft(e);
  };

  const finish = async (e: XElement) => {
    if ((!onCreated || keep) && !await homebrew.save(e)) return;
    await onCreated?.(e);
    toast(`${onCreated && !keep ? 'Created' : 'Saved to My homebrew'}: ${entryName(e)}`);
    onClose();
  };

  return (
    <Modal title={`New ${CREATOR_LABEL[kind].toLowerCase()}`} onClose={onClose} wide>
      {!draft && (
        <>
          <div className="grid2">
            <Field label="Name"><input autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder={`Name of your ${CREATOR_LABEL[kind].toLowerCase()}`} /></Field>
            {kind === 'subclass' && (
              <Field label="For the class">
                <select value={parent} onChange={(e) => setParent(e.target.value)}>
                  {classes.map((c) => <option key={c.name}>{c.name}</option>)}
                </select>
              </Field>
            )}
          </div>
          <h3>Start from</h3>
          <div className="start-options">
            {templates.map((tp) => (
              <label key={tp.id} className="start-option">
                <input type="radio" name="start" checked={start.type === 'template' && start.id === tp.id} onChange={() => setStart({ type: 'template', id: tp.id })} />
                <span><b>{tp.label}</b> <span className="tag">preset</span><br /><span className="muted small">{tp.description}</span></span>
              </label>
            ))}
            <label className="start-option">
              <input type="radio" name="start" checked={start.type === 'scratch'} onChange={() => setStart({ type: 'scratch' })} />
              <span><b>From scratch</b><br /><span className="muted small">An empty {CREATOR_LABEL[kind].toLowerCase()}: you fill in everything.</span></span>
            </label>
            {copyList.length > 0 && (
              <label className="start-option">
                <input type="radio" name="start" checked={start.type === 'copy'} onChange={() => setStart({ type: 'copy' })} />
                <span><b>Copy an existing {CREATOR_LABEL[kind].toLowerCase()}</b><br />
                  <select value={copyOf} onChange={(e) => { setCopyOf(e.target.value); setStart({ type: 'copy' }); }} aria-label="Entry to copy">
                    <option value="">(choose)</option>
                    {copyList.map((x) => <option key={x.name}>{x.name}</option>)}
                  </select>
                </span>
              </label>
            )}
          </div>
          {kind === 'subclass' && !classes.length && <p className="danger small">There are no classes yet. Import a compendium or make a class first.</p>}
          <footer className="modal-actions">
            <button onClick={onClose}>Cancel</button>
            <button className="primary" disabled={(!name.trim() && start.type !== 'copy') || (start.type === 'copy' && !copyOf) || (kind === 'subclass' && !parent)}
              onClick={begin}>Continue</button>
          </footer>
        </>
      )}
      {draft && (
        <EntryEditor kind={kind} initial={draft} onCancel={onClose} onSave={finish}
          saveLabel={onCreated ? (addLabel ?? 'Create') : 'Save to My homebrew'}
          footerExtra={onCreated && <label className="check small"><input type="checkbox" checked={keep} onChange={(e) => setKeep(e.target.checked)} /> Also keep it in My homebrew</label>} />
      )}
    </Modal>
  );
}

// ---------------------------------------------------------------- the editor

export function EntryEditor({ kind, initial, onSave, onCancel, saveLabel = 'Save', footerExtra }: {
  kind: CreatorKind; initial: XElement; onSave: (e: XElement) => void | Promise<void>; onCancel: () => void; saveLabel?: string; footerExtra?: React.ReactNode;
}) {
  const [work] = useState(() => cloneEl(initial));
  const [, bump] = useReducer((x: number) => x + 1, 0);
  const [mode, setMode] = useState<'form' | 'xml' | 'preview'>('form');
  const [xmlText, setXmlText] = useState('');
  const [error, setError] = useState('');
  const change = (fn: () => void) => { fn(); bump(); setError(''); };

  const toXml = () => { setXmlText(pretty(work)); setMode('xml'); };
  const applyXml = () => {
    const { doc, warnings } = parseXml(xmlText);
    if (warnings.length) { setError(`The XML has problems: ${warnings.slice(0, 3).join('; ')}`); return false; }
    if (doc.root.name !== TAG[kind]) { setError(`The XML must be one <${TAG[kind]}> element.`); return false; }
    work.attrs = doc.root.attrs;
    work.children = doc.root.children;
    bump();
    setError('');
    return true;
  };
  const save = async () => {
    if (mode === 'xml' && !applyXml()) return;
    const problems = validateEntry(work);
    if (problems.length) { setError(problems.join(' ')); return; }
    await onSave(cloneEl(work));
  };

  return (
    <div className="entry-editor">
      <nav className="tabs small-tabs">
        <button className={mode === 'form' ? 'active' : ''} onClick={() => { if (mode !== 'xml' || applyXml()) setMode('form'); }}>Form</button>
        <button className={mode === 'preview' ? 'active' : ''} onClick={() => { if (mode !== 'xml' || applyXml()) setMode('preview'); }}>Preview</button>
        <button className={mode === 'xml' ? 'active' : ''} onClick={toXml}>XML</button>
      </nav>
      {mode === 'form' && <KindForm kind={kind} e={work} change={change} />}
      {mode === 'preview' && <div className="detail-pane">{LIB_KIND[kind] ? <EntryDetail entry={{ kind: LIB_KIND[kind]!, name: entryName(work), el: work, fileId: '' }} /> : <TrackerPreview e={work} />}</div>}
      {mode === 'xml' && (
        <>
          <p className="muted small">The entry in the community compendium format. Edit freely; it is checked when you leave this tab or save.</p>
          <textarea className="xml-edit" rows={22} value={xmlText} onChange={(e) => setXmlText(e.target.value)} spellCheck={false} aria-label="Entry XML" />
        </>
      )}
      {error && <p className="danger">{error}</p>}
      <footer className="modal-actions">
        {footerExtra}
        <span className="spacer" />
        <button onClick={onCancel}>Cancel</button>
        <button className="primary" onClick={save}>{saveLabel}</button>
      </footer>
    </div>
  );
}

type Change = (fn: () => void) => void;
type FieldDef = {
  k: string; label: string; type?: 'text' | 'number' | 'select' | 'check'; options?: Record<string, string>; hint?: string;
  /** A select that also takes a typed value: the label of its "other" choice (a custom stat such as Soul). */
  other?: string;
};
const OTHER = '\u0000other';

const LEVELS: Record<string, string> = Object.fromEntries(Array.from({ length: 10 }, (_, i) => [String(i), i ? `${ordinal(i)} level` : 'Cantrip']));
const CR = ['0', '1/8', '1/4', '1/2', ...Array.from({ length: 30 }, (_, i) => String(i + 1))];
const ABILITY_NAMES: Record<string, string> = { '': '(none)', ...Object.fromEntries(ABILITIES.map((a) => [a[0].toUpperCase() + a.slice(1), a[0].toUpperCase() + a.slice(1)])) };

const FIELDS: Partial<Record<CreatorKind, FieldDef[]>> = {
  spell: [
    { k: 'name', label: 'Name' }, { k: 'level', label: 'Level', type: 'select', options: LEVELS }, { k: 'school', label: 'School', type: 'select', options: SCHOOLS },
    { k: 'ritual', label: 'Ritual', type: 'check' }, { k: 'time', label: 'Casting time' }, { k: 'range', label: 'Range' },
    { k: 'components', label: 'Components', hint: 'e.g. V, S, M (a feather)' }, { k: 'duration', label: 'Duration' },
    { k: 'classes', label: 'Classes', hint: 'Comma-separated, e.g. Wizard, Sorcerer' },
  ],
  feat: [{ k: 'name', label: 'Name' }, { k: 'prerequisite', label: 'Prerequisite' }, { k: 'proficiency', label: 'Proficiencies gained', hint: 'Comma-separated skills or saving throws' }],
  background: [{ k: 'name', label: 'Name' }, { k: 'proficiency', label: 'Skill proficiencies', hint: 'Comma-separated, e.g. Insight, Religion' }],
  race: [
    { k: 'name', label: 'Name' }, { k: 'size', label: 'Size', type: 'select', options: SIZES }, { k: 'speed', label: 'Speed (ft)', type: 'number' },
    { k: 'ability', label: 'Ability score increases', hint: 'e.g. Str 2, Con 1 (leave empty for "of your choice" in a trait)' },
    { k: 'proficiency', label: 'Skill proficiencies', hint: 'Comma-separated' }, { k: 'spellAbility', label: 'Spellcasting ability', type: 'select', options: ABILITY_NAMES, other: 'A custom ability (e.g. Soul)…', hint: 'The custom ability’s name, e.g. Soul' },
  ],
  item: [
    { k: 'name', label: 'Name' }, { k: 'type', label: 'Type', type: 'select', options: ITEM_TYPES }, { k: 'magic', label: 'Magic item', type: 'check' },
    { k: 'detail', label: 'Rarity / detail', hint: 'e.g. rare (requires attunement)' }, { k: 'weight', label: 'Weight (lb)', type: 'number' },
    { k: 'value', label: 'Value (gp)', type: 'number' }, { k: 'ac', label: 'AC (armor and shields)', type: 'number' },
    { k: 'strength', label: 'Strength needed (heavy armor)', type: 'number' }, { k: 'stealth', label: 'Disadvantage on Stealth', type: 'check' },
    { k: 'dmg1', label: 'Damage', hint: 'e.g. 1d8' }, { k: 'dmg2', label: 'Two-handed damage (versatile)' },
    { k: 'dmgType', label: 'Damage type', type: 'select', options: { '': '(none)', ...DAMAGE_TYPES } }, { k: 'range', label: 'Range', hint: 'e.g. 80/320' },
  ],
  monster: [
    { k: 'name', label: 'Name' }, { k: 'size', label: 'Size', type: 'select', options: SIZES }, { k: 'type', label: 'Type', hint: 'e.g. beast, humanoid (elf)' },
    { k: 'alignment', label: 'Alignment' }, { k: 'ac', label: 'Armor class', hint: 'e.g. 15 (natural armor)' }, { k: 'hp', label: 'Hit points', hint: 'e.g. 22 (4d8+4)' },
    { k: 'speed', label: 'Speed', hint: 'e.g. walk 30 ft., fly 60 ft.' },
    ...ABILITIES.map((a) => ({ k: a.slice(0, 3), label: a.slice(0, 3).toUpperCase(), type: 'number' as const })),
    { k: 'save', label: 'Saving throws', hint: 'e.g. Dex +4, Wis +2' }, { k: 'skill', label: 'Skills', hint: 'e.g. Perception +3' },
    { k: 'resist', label: 'Damage resistances' }, { k: 'vulnerable', label: 'Damage vulnerabilities' }, { k: 'immune', label: 'Damage immunities' },
    { k: 'conditionImmune', label: 'Condition immunities' }, { k: 'senses', label: 'Senses' }, { k: 'passive', label: 'Passive Perception', type: 'number' },
    { k: 'languages', label: 'Languages' }, { k: 'cr', label: 'Challenge rating', type: 'select', options: Object.fromEntries(CR.map((c) => [c, c])) },
  ],
  class: [
    { k: 'name', label: 'Name' }, { k: 'hd', label: 'Hit die', type: 'select', options: { 6: 'd6', 8: 'd8', 10: 'd10', 12: 'd12' } },
    { k: 'numSkills', label: 'Number of skills to choose', type: 'number' },
    { k: 'tools', label: 'Tools', hint: "e.g. Thieves' Tools, one musical instrument" }, { k: 'wealth', label: 'Starting gold', hint: 'e.g. 5d4x10' },
    { k: 'spellAbility', label: 'Spellcasting ability', type: 'select', options: ABILITY_NAMES, other: 'A custom ability (e.g. Soul)…', hint: 'The custom ability’s name, e.g. Soul' },
  ],
};
const BLOCKS: Partial<Record<CreatorKind, { tag: string; label: string; attack?: boolean }[]>> = {
  race: [{ tag: 'trait', label: 'Traits' }],
  background: [{ tag: 'trait', label: 'Features and traits' }],
  monster: [{ tag: 'trait', label: 'Traits' }, { tag: 'action', label: 'Actions', attack: true }, { tag: 'reaction', label: 'Reactions' }, { tag: 'legendary', label: 'Legendary actions', attack: true }],
};
const HAS_TEXT: CreatorKind[] = ['spell', 'feat', 'item'];
const HAS_MODIFIERS: CreatorKind[] = ['feat', 'item', 'race', 'background'];
const HAS_ROLLS: CreatorKind[] = ['spell', 'item', 'feat'];

function KindForm({ kind, e, change }: { kind: CreatorKind; e: XElement; change: Change }) {
  if (kind === 'subclass') return <SubclassForm e={e} change={change} />;
  if (kind === 'tracker') return <TrackerFields d={trackerDef(e)} onChange={(d) => change(() => updateTracker(e, d))} />;
  return (
    <div className="kind-form">
      <div className="grid2">{(FIELDS[kind] ?? []).map((f) => <SimpleField key={f.k} f={f} e={e} change={change} />)}</div>
      {kind === 'item' && <PropertyChecks e={e} change={change} />}
      {HAS_TEXT.includes(kind) && <TextsField e={e} change={change} />}
      {(BLOCKS[kind] ?? []).map((b) => <BlockList key={b.tag} e={e} tag={b.tag} label={b.label} attack={b.attack} change={change} />)}
      {kind === 'feat' && <UsesAndSpells f={e} change={change} />}
      {HAS_MODIFIERS.includes(kind) && <ModifierList e={e} change={change} />}
      {HAS_ROLLS.includes(kind) && <RollList e={e} change={change} spell={kind === 'spell'} />}
      {kind === 'class' && <ClassProficiencies e={e} change={change} />}
      {kind === 'class' && <ClassLevels e={e} change={change} />}
    </div>
  );
}

function SimpleField({ f, e, change }: { f: FieldDef; e: XElement; change: Change }) {
  const v = childText(e, f.k);
  const set = (x: string) => change(() => setChildText(e, f.k, x));
  const [typing, setTyping] = useState(false);
  if (f.type === 'check') {
    return <label className="check field-check"><input type="checkbox" checked={/^(yes|1|true)$/i.test(v)} onChange={(x) => set(x.target.checked ? 'YES' : '')} /> {f.label}</label>;
  }
  if (f.type === 'select') {
    const opts = f.options ?? {};
    const value = opts[v] !== undefined ? v : Object.keys(opts).find((k) => opts[k].toLowerCase() === v.toLowerCase()) ?? v;
    const other = !!f.other && (typing || (!!v.trim() && opts[value] === undefined));
    return (
      <Field label={f.label}>
        <select value={other ? OTHER : value} onChange={(x) => { const n = x.target.value; setTyping(n === OTHER); if (n !== OTHER) set(n); }}>
          {!f.other && value && opts[value] === undefined && <option value={value}>{value}</option>}
          {Object.entries(opts).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
          {f.other && <option value={OTHER}>{f.other}</option>}
        </select>
        {other && <TextInput autoFocus={typing} value={opts[value] === undefined ? v : ''} placeholder={f.hint} title={f.hint} aria-label={`${f.label}: custom ability name`} onChange={set} />}
      </Field>
    );
  }
  return (
    <Field label={f.label}>
      {f.type === 'number'
        ? <input type="number" value={v} placeholder={f.hint} title={f.hint} onChange={(x) => set(x.target.value)} />
        : <TextInput value={v} placeholder={f.hint} title={f.hint} onChange={set} />}
    </Field>
  );
}

/** All <text> children of an element as one textarea (one paragraph per line). */
function TextsField({ e, change, label = 'Description' }: { e: XElement; change: Change; label?: string }) {
  const value = elements(e, 'text').map(textOf).join('\n');
  return (
    <label className="field wide">
      <span>{label}</span>
      <textarea rows={6} value={value} onChange={(x) => change(() => setTexts(e, x.target.value))} />
    </label>
  );
}
function setTexts(e: XElement, text: string) {
  const first = e.children.findIndex((c) => c.type === 'el' && c.name === 'text');
  e.children = e.children.filter((c) => !(c.type === 'el' && c.name === 'text'));
  const lines = text.split('\n').map((line) => el('text', line));
  e.children.splice(first >= 0 ? Math.min(first, e.children.length) : e.children.length, 0, ...lines);
}

function PropertyChecks({ e, change }: { e: XElement; change: Change }) {
  const current = childText(e, 'property').split(/[,\s]+/).filter(Boolean);
  const toggle = (k: string, on: boolean) => change(() => setChildText(e, 'property', (on ? [...current, k] : current.filter((x) => x !== k)).join(',')));
  return (
    <div className="field wide"><span>Weapon properties</span>
      <div className="checks">
        {Object.entries(WEAPON_PROPERTIES).map(([k, label]) => (
          <label key={k}><input type="checkbox" checked={current.includes(k)} onChange={(x) => toggle(k, x.target.checked)} /> {label}</label>
        ))}
      </div>
    </div>
  );
}

/** Named blocks such as traits or actions: <trait><name/><text/>…</trait>. */
function BlockList({ e, tag, label, attack, change }: { e: XElement; tag: string; label: string; attack?: boolean; change: Change }) {
  const blocks = elements(e, tag);
  return (
    <div className="block-list">
      <h4>{label}</h4>
      {blocks.map((b, i) => (
        <div key={i} className="block-item">
          <div className="row">
            <TextInput value={childText(b, 'name')} placeholder="Name" aria-label={`${label} name`} onChange={(v) => change(() => setChildText(b, 'name', v))} />
            <button className="link danger small" onClick={() => change(() => { e.children.splice(e.children.indexOf(b), 1); })}>remove</button>
          </div>
          <TextsField e={b} change={change} label="Text" />
          {tag === 'trait' && <UsesAndSpells f={b} change={change} />}
          {attack && (
            <Field label="Attack roll (name|to hit|damage), optional">
              <TextInput value={childText(b, 'attack')} placeholder="Bite|+4|1d6+2" aria-label={`${label} attack`} onChange={(v) => change(() => setChildText(b, 'attack', v))} />
            </Field>
          )}
        </div>
      ))}
      <button className="small" onClick={() => change(() => { e.children.push(trait('', '', tag)); })}>Add {label.toLowerCase().replace(/s$/, '')}</button>
    </div>
  );
}

const MOD_CATEGORIES = ['bonus', 'ability score', 'ability modifier', 'saving throw', 'skill'];
function ModifierList({ e, change }: { e: XElement; change: Change }) {
  const mods = elements(e, 'modifier');
  return (
    <div className="block-list">
      <h4>Bonuses the sheet applies <span className="muted small">e.g. “ac +1”, “speed +10”, “strength +1”, “stealth +2”, “initiative +5”</span></h4>
      {mods.map((m, i) => (
        <div key={i} className="row">
          <select value={attr(m, 'category') ?? 'bonus'} onChange={(x) => change(() => setAttr(m, 'category', x.target.value))} aria-label="Bonus category">
            {MOD_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
          </select>
          <input value={textOf(m)} placeholder="ac +1" aria-label="Bonus"
            onChange={(x) => change(() => { m.children = [{ type: 'text', value: x.target.value }]; })} />
          <button className="link danger small" onClick={() => change(() => { e.children.splice(e.children.indexOf(m), 1); })}>remove</button>
        </div>
      ))}
      <button className="small" onClick={() => change(() => { e.children.push(el('modifier', '', [['category', 'bonus']])); })}>Add bonus</button>
    </div>
  );
}

function RollList({ e, change, spell }: { e: XElement; change: Change; spell: boolean }) {
  const rolls = elements(e, 'roll');
  return (
    <div className="block-list">
      <h4>Rolls <span className="muted small">dice buttons on the sheet; SPELL = spellcasting modifier{spell ? '; level = slot level, or character level for cantrips' : ''}</span></h4>
      {rolls.map((r, i) => (
        <div key={i} className="row">
          <input value={textOf(r)} placeholder="1d8+SPELL" aria-label="Roll formula"
            onChange={(x) => change(() => { r.children = [{ type: 'text', value: x.target.value }]; })} />
          <input value={attr(r, 'description') ?? ''} placeholder="Description (e.g. Damage)" aria-label="Roll description"
            onChange={(x) => change(() => setAttr(r, 'description', x.target.value || undefined))} />
          {spell && <input type="number" className="qty" value={attr(r, 'level') ?? ''} placeholder="level" aria-label="Roll level"
            onChange={(x) => change(() => setAttr(r, 'level', x.target.value || undefined))} />}
          <button className="link danger small" onClick={() => change(() => { e.children.splice(e.children.indexOf(r), 1); })}>remove</button>
        </div>
      ))}
      <button className="small" onClick={() => change(() => { e.children.push(el('roll', '1d6')); })}>Add roll</button>
    </div>
  );
}

/** Uses per rest (<uses>) and spells given (<grantSpells>) for a race or background trait or a feat. */
function UsesAndSpells({ f, change }: { f: XElement; change: Change }) {
  const u = usesOf(f);
  const g = grantedSpellsOf(f);
  const [open, setOpen] = useState(!!(u || g));
  if (!open) return <button className="link small" onClick={() => setOpen(true)}>Uses and spells…</button>;
  const setUses = (value: string, reset: string) => change(() => setExtra(f, 'uses', value, [['reset', reset]]));
  const setSpells = (spells: string, uses: string | undefined, reset: string | undefined) => change(() => setExtra(f, 'grantSpells', spells, [['uses', uses], ['reset', reset]]));
  return (
    <div className="feature-extras">
      <div className="row wrap">
        <Field label="Uses">
          <TextInput value={u?.value ?? ''} placeholder="e.g. 1, PROF or CHA" aria-label="Uses"
            title="How many times it can be used: a number or a formula (PROF, LVL, STR to CHA modifiers, a custom ability such as SOUL). Shown under Resources on the sheet."
            onChange={(v) => setUses(v, u?.reset || 'L')} />
        </Field>
        <Field label="Regained after">
          <select value={u?.reset ?? 'L'} disabled={!u} onChange={(x) => setUses(u?.value ?? '', x.target.value)}>
            {Object.entries(RESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      <div className="row wrap">
        <Field label="Spells it gives (always prepared)">
          <TextInput value={g?.spells.join(', ') ?? ''} placeholder="e.g. Misty Step" aria-label="Spells it gives" onChange={(v) => setSpells(v, g?.uses, g?.reset)} />
        </Field>
        <Field label="Cast without a slot">
          <TextInput value={g?.uses ?? ''} placeholder="times, e.g. 1" disabled={!g} aria-label="Free casts"
            title="Leave empty to cast these with spell slots. Each spell gets its own count under Resources."
            onChange={(v) => setSpells(g?.spells.join(', ') ?? '', v.trim() || undefined, g?.reset || 'L')} />
        </Field>
        <Field label="Regained after">
          <select value={g?.reset || 'L'} disabled={!g?.uses} onChange={(x) => setSpells(g?.spells.join(', ') ?? '', g?.uses, x.target.value)}>
            {Object.entries(RESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- classes: proficiencies

const cap = (a: string) => a[0].toUpperCase() + a.slice(1);
const ARMOR_CHOICES = ['Light Armor', 'Medium Armor', 'Heavy Armor', 'Shields'];
const WEAPON_CHOICES = ['Simple Weapons', 'Martial Weapons'];

/** Saving throws (two menus), the skills to choose from (ticks), armor and weapons (ticks plus free text). */
function ClassProficiencies({ e, change }: { e: XElement; change: Change }) {
  const list = splitList(childText(e, 'proficiency'));
  const saves = list.filter((p) => ABILITIES.includes(p.toLowerCase() as Ability)).map((p) => p.toLowerCase());
  const skills = list.filter((p) => !ABILITIES.includes(p.toLowerCase() as Ability)).map((p) => canonicalSkill(p) ?? p);
  const write = (sv: string[], sk: string[]) => change(() => setChildText(e, 'proficiency', [...sv.filter(Boolean).map(cap), ...sk].join(', ')));
  const setSave = (i: number, a: string) => { const sv = [saves[0] ?? '', saves[1] ?? '']; sv[i] = a; write(sv, skills); };
  const ticks = (tag: 'armor' | 'weapons', choices: string[], label: string) => {
    const items = splitList(childText(e, tag));
    const has = (c: string) => items.some((x) => x.toLowerCase() === c.toLowerCase());
    const toggle = (c: string, on: boolean) => change(() => setChildText(e, tag, (on ? [...items, c] : items.filter((x) => x.toLowerCase() !== c.toLowerCase())).join(', ')));
    return (
      <div className="field wide"><span>{label}</span>
        <div className="checks">{choices.map((c) => <label key={c}><input type="checkbox" checked={has(c)} onChange={(x) => toggle(c, x.target.checked)} /> {c}</label>)}</div>
        <TextInput value={childText(e, tag)} placeholder={tag === 'armor' ? 'or type, e.g. Light Armor, Shields' : 'or type, e.g. Simple Weapons, Hand Crossbows'} aria-label={label}
          onChange={(v) => change(() => setChildText(e, tag, v))} />
      </div>
    );
  };
  return (
    <div className="class-profs">
      <div className="grid2">
        {[0, 1].map((i) => (
          <Field key={i} label={`Saving throw ${i + 1}`}>
            <select value={saves[i] ?? ''} onChange={(x) => setSave(i, x.target.value)}>
              <option value="">(none)</option>
              {ABILITIES.filter((a) => a === saves[i] || !saves.includes(a)).map((a) => <option key={a} value={a}>{cap(a)}</option>)}
            </select>
          </Field>
        ))}
      </div>
      <div className="field wide"><span>Skills the player chooses from</span>
        <div className="checks">
          {SKILLS.map(([sk]) => (
            <label key={sk}><input type="checkbox" checked={skills.includes(sk)}
              onChange={(x) => write(saves, x.target.checked ? [...skills, sk] : skills.filter((y) => y !== sk))} /> {sk}</label>
          ))}
        </div>
      </div>
      {ticks('armor', ARMOR_CHOICES, 'Armor')}
      {ticks('weapons', WEAPON_CHOICES, 'Weapons')}
    </div>
  );
}

// ---------------------------------------------------------------- classes: levels 1-20

const levelOf = (al: XElement) => parseInt(attr(al, 'level') ?? childText(al, 'level') ?? '1', 10) || 1;

function ClassLevels({ e, change }: { e: XElement; change: Change }) {
  const autolevels = elements(e, 'autolevel');
  const atLevel = (L: number) => autolevels.filter((al) => levelOf(al) === L);
  const ensure = (L: number) => {
    const found = atLevel(L)[0];
    if (found) return found;
    const al = el('autolevel', undefined, [['level', String(L)]]);
    const after = [...e.children].reverse().find((c) => c.type === 'el' && c.name === 'autolevel' && levelOf(c) < L);
    e.children.splice(after ? e.children.indexOf(after) + 1 : e.children.length, 0, al);
    return al;
  };
  return (
    <div className="class-levels">
      <h4>Levels <span className="muted small">features, Ability Score Improvements and spell slots (cantrips first, then 1st to 9th level, e.g. 3,2,0,0)</span></h4>
      {Array.from({ length: 20 }, (_, i) => i + 1).map((L) => {
        const als = atLevel(L);
        const feats = als.flatMap((al) => [...elements(al, 'feature'), ...elements(al, 'feat')].map((f) => ({ al, f })));
        const asi = als.some((al) => /^(yes|1|true)$/i.test(attr(al, 'scoreImprovement') ?? childText(al, 'scoreImprovement')));
        const slotsHolder = als.find((al) => child(al, 'slots'));
        const slotsText = slotsHolder ? childText(slotsHolder, 'slots') : '';
        return (
          <details key={L} className="level-row">
            <summary><b>Level {L}</b> <span className="muted small">{[...feats.map(({ f }) => childText(f, 'name') || '(unnamed)'), asi && 'ASI', slotsText && `slots ${slotsText}`].filter(Boolean).join(' · ') || 'nothing'}</span></summary>
            <div className="row">
              <label className="check small"><input type="checkbox" checked={asi} onChange={(x) => change(() => {
                for (const al of als) setAttr(al, 'scoreImprovement', undefined);
                if (x.target.checked) setAttr(ensure(L), 'scoreImprovement', 'YES');
              })} /> Ability Score Improvement</label>
              <Field label="Spell slots">
                <TextInput value={slotsText} placeholder="e.g. 3,2" aria-label={`Level ${L} spell slots`} onChange={(v) => change(() => setChildText(slotsHolder ?? ensure(L), 'slots', v))} />
              </Field>
            </div>
            <Field label="New spells to learn" >
              <input type="number" className="qty" min={0} max={20} value={spellChoicesAt(als)} aria-label={`Level ${L} new spells`}
                title="At this level the character picks this many new spells from the class's spell list when levelling up"
                onChange={(x) => change(() => setSpellChoices(als, ensure, L, Math.max(0, Math.min(20, +x.target.value || 0))))} />
            </Field>
            {feats.filter(({ al, f }) => !isOptionOf(al, f)).map(({ al, f }, i) => (
              <div key={i} className="block-item">
                <div className="row">
                  <TextInput value={childText(f, 'name')} placeholder="Feature name" aria-label={`Level ${L} feature name`} onChange={(v) => change(() => renameFeature(al, f, v))} />
                  <label className="check small" title="Optional features are choices: subclass features and options such as fighting styles">
                    <input type="checkbox" checked={/^(yes|1|true)$/i.test(attr(f, 'optional') ?? childText(f, 'optional'))}
                      onChange={(x) => change(() => setAttr(f, 'optional', x.target.checked ? 'YES' : undefined))} /> optional
                  </label>
                  <button className="link danger small" onClick={() => change(() => removeFeature(al, f))}>remove</button>
                </div>
                <TextsField e={f} change={change} label="Text" />
                <FeatureExtras al={al} f={f} change={change} />
              </div>
            ))}
            <button className="small" onClick={() => change(() => {
              const fe = el('feature');
              fe.children.push(el('name', 'New feature'), el('text', ''));
              ensure(L).children.push(fe);
            })}>Add feature at level {L}</button>
          </details>
        );
      })}
    </div>
  );
}

const RESETS: Record<string, string> = { '': 'Never (by hand)', S: 'Short or long rest', L: 'Long rest' };
const SWAPS: Record<SwapRule, string> = { '': 'Never', levelup: 'When you level up', longrest: 'After a long rest' };
const featureName = (f: XElement) => childText(f, 'name');
const optionsOf = (al: XElement, f: XElement) => {
  const prefix = `${featureName(f)}:`.toLowerCase();
  return [...elements(al, 'feature'), ...elements(al, 'feat')].filter((o) => o !== f && featureName(o).toLowerCase().startsWith(prefix));
};
/** An option ("Fighting Style: Archery") listed under its feature ("Fighting Style") at the same level. */
const isOptionOf = (al: XElement, o: XElement) => {
  const m = /^([^:]+):/.exec(featureName(o));
  return !!m && [...elements(al, 'feature'), ...elements(al, 'feat')].some((f) => f !== o && featureName(f).toLowerCase() === m[1].trim().toLowerCase());
};
const counterOf = (al: XElement, name: string) => elements(al, 'counter').find((c) => childText(c, 'name').toLowerCase() === name.toLowerCase());
function renameFeature(al: XElement, f: XElement, name: string) {
  const old = featureName(f);
  for (const o of optionsOf(al, f)) setChildText(o, 'name', `${name}: ${featureName(o).slice(old.length + 1).trim()}`);
  const ct = counterOf(al, old);
  if (ct) setChildText(ct, 'name', name);
  setChildText(f, 'name', name);
}
function removeFeature(al: XElement, f: XElement) {
  const drop = new Set<XElement>([f, ...optionsOf(al, f)]);
  const ct = counterOf(al, featureName(f));
  if (ct) drop.add(ct);
  al.children = al.children.filter((c) => !(c.type === 'el' && drop.has(c)));
}
const spellChoicesAt = (als: XElement[]) => als.reduce((t, al) => t + (parseInt(childText(al, 'spellChoices'), 10) || 0), 0);
function setSpellChoices(als: XElement[], ensure: (L: number) => XElement, L: number, n: number) {
  for (const al of als) al.children = al.children.filter((c) => !(c.type === 'el' && c.name === 'spellChoices'));
  if (n > 0) ensure(L).children.push(el('spellChoices', String(n)));
}
/** Set or clear a child element holding text (and attributes). */
function setExtra(f: XElement, tag: string, text: string, attrs: [string, string | undefined][] = []) {
  f.children = f.children.filter((c) => !(c.type === 'el' && c.name === tag));
  if (!text.trim()) return;
  const x = el(tag, text);
  for (const [k, v] of attrs) if (v) x.attrs.push([k, v]);
  f.children.push(x);
}

/** Uses per rest, options to pick from, and spells a class feature gives. */
function FeatureExtras({ al, f, change }: { al: XElement; f: XElement; change: Change }) {
  const name = featureName(f);
  const ct = counterOf(al, name);
  const uses = ct ? childText(ct, 'value') : '';
  const reset = ct ? childText(ct, 'reset').toUpperCase().slice(0, 1) : 'L';
  const setUses = (value: string, r: string) => {
    const cur = counterOf(al, name);
    if (!value.trim()) { if (cur) al.children.splice(al.children.indexOf(cur), 1); return; }
    const c = cur ?? el('counter');
    if (!cur) { c.children.push(el('name', name)); al.children.push(c); }
    setChildText(c, 'value', value.trim());
    setChildText(c, 'reset', r);
  };
  const options = optionsOf(al, f);
  const g = grantedSpellsOf(f);
  const [open, setOpen] = useState(!!(uses || options.length || g));
  if (!open) return <button className="link small" onClick={() => setOpen(true)}>Uses, options and spells…</button>;
  return (
    <div className="feature-extras">
      <div className="row wrap">
        <Field label="Uses">
          <TextInput value={uses} placeholder="e.g. 2, PROF or CHA" aria-label={`${name} uses`}
            title="How many times it can be used: a number or a formula (PROF, LVL, STR to CHA modifiers, a custom ability such as SOUL, e.g. 1+CHA). Shown under Resources on the sheet."
            onChange={(v) => change(() => setUses(v, reset || 'L'))} />
        </Field>
        <Field label="Regained after">
          <select value={reset} disabled={!uses} onChange={(x) => change(() => setUses(uses, x.target.value))}>
            {Object.entries(RESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
      <div className="block-list">
        <h4>Options to choose from <span className="muted small">e.g. fighting styles; the character picks from this list</span></h4>
        {options.map((o, i) => (
          <div key={i} className="block-item">
            <div className="row">
              <TextInput value={featureName(o).slice(name.length + 1).trim()} placeholder="Option name" aria-label={`${name} option name`}
                onChange={(v) => change(() => setChildText(o, 'name', `${name}: ${v}`))} />
              <button className="link danger small" onClick={() => change(() => { al.children.splice(al.children.indexOf(o), 1); })}>remove</button>
            </div>
            <TextsField e={o} change={change} label="Text" />
          </div>
        ))}
        <div className="row wrap">
          <button className="small" onClick={() => change(() => {
            const o = el('feature', undefined, [['optional', 'YES']]);
            o.children.push(el('name', `${name}: New option`), el('text', ''));
            al.children.splice(al.children.indexOf(f) + 1 + options.length, 0, o);
          })}>Add option</button>
          <Field label="How many to pick">
            <input type="number" className="qty" min={0} max={20} value={chooseCountOf(f) || ''} placeholder="1"
              title="How many options the character picks at this level. A later feature with the same name (or one that mentions it) can give more."
              onChange={(x) => change(() => setExtra(f, 'choose', String(Math.max(0, Math.min(20, +x.target.value || 0)) || '')))} />
          </Field>
          <Field label="Can be changed">
            <select value={swapRuleOf(f)} onChange={(x) => change(() => setExtra(f, 'swap', x.target.value))}>
              {Object.entries(SWAPS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </Field>
        </div>
      </div>
      <div className="row wrap">
        <Field label="Spells it gives (always prepared)">
          <TextInput value={g?.spells.join(', ') ?? ''} placeholder="e.g. Misty Step, Hunter's Mark" aria-label={`${name} spells`}
            onChange={(v) => change(() => setExtra(f, 'grantSpells', v, [['uses', g?.uses], ['reset', g?.reset]]))} />
        </Field>
        <Field label="Cast without a slot">
          <TextInput value={g?.uses ?? ''} placeholder="times, e.g. 1 or PROF" disabled={!g} aria-label={`${name} free casts`}
            title="Leave empty to cast these with spell slots. A number or formula: each spell gets its own count under Resources."
            onChange={(v) => change(() => setExtra(f, 'grantSpells', g?.spells.join(', ') ?? '', [['uses', v.trim() || undefined], ['reset', g?.reset || 'L']]))} />
        </Field>
        <Field label="Regained after">
          <select value={g?.reset || 'L'} disabled={!g?.uses} onChange={(x) => change(() => setExtra(f, 'grantSpells', g?.spells.join(', ') ?? '', [['uses', g?.uses], ['reset', x.target.value]]))}>
            {Object.entries(RESETS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
      </div>
    </div>
  );
}

// ---------------------------------------------------------------- subclasses

function SubclassForm({ e, change }: { e: XElement; change: Change }) {
  const { lib } = useApp();
  const p = subclassParts(e);
  const rebuild = (patch: Partial<typeof p>) => change(() => {
    const n = { ...p, ...patch };
    e.children = buildSubclass(n.parent, n.label, n.name, n.features, n.intro, n.introLevel).children;
  });
  const parents = lib.byKind.class.filter((x) => child(x.el, 'hd'));
  const parentEl = parents.find((x) => x.name === p.parent)?.el;
  const info = parentEl ? parentInfo(parentEl) : null;
  const existing = parentEl ? classView(parentEl).subclasses.filter((s) => s.toLowerCase() !== p.name.toLowerCase()) : [];
  const setFeature = (i: number, patch: Partial<(typeof p.features)[number]>) => rebuild({ features: p.features.map((f, j) => (j === i ? { ...f, ...patch } : f)) });
  return (
    <div className="kind-form">
      <div className="grid2">
        <Field label="Subclass name"><input value={p.name} onChange={(x) => rebuild({ name: x.target.value })} /></Field>
        <Field label="Class">
          <select value={p.parent} onChange={(x) => {
            const pi = parentInfo(parents.find((c) => c.name === x.target.value)!.el);
            rebuild({ parent: x.target.value, label: pi.label, introLevel: pi.levels[0] });
          }}>
            {!parents.some((c) => c.name === p.parent) && <option>{p.parent}</option>}
            {parents.map((c) => <option key={c.name}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Introduced by the class feature">
          <input value={p.label} title="The class feature where the subclass is chosen, e.g. Martial Archetype" onChange={(x) => rebuild({ label: x.target.value })} />
        </Field>
        <Field label="Chosen at level"><input type="number" min={1} max={20} value={p.introLevel} onChange={(x) => rebuild({ introLevel: Math.max(1, Math.min(20, +x.target.value || 1)) })} /></Field>
      </div>
      {info && <p className="muted small">{info.name}'s subclasses are chosen through “{info.label}” and gain features at {info.levels.map(ordinal).join(', ')} level.{existing.length ? ` Existing: ${existing.slice(0, 8).join(', ')}${existing.length > 8 ? '…' : ''}.` : ''}</p>}
      <label className="field wide"><span>Introduction</span>
        <textarea rows={3} value={p.intro} onChange={(x) => rebuild({ intro: x.target.value })} />
      </label>
      <div className="block-list">
        <h4>Features</h4>
        {p.features.map((f, i) => (
          <div key={i} className="block-item">
            <div className="row">
              <label className="small">Level <input type="number" className="qty" min={1} max={20} value={f.level} onChange={(x) => setFeature(i, { level: Math.max(1, Math.min(20, +x.target.value || 1)) })} /></label>
              <input value={f.name} placeholder="Feature name" aria-label="Subclass feature name" onChange={(x) => setFeature(i, { name: x.target.value })} />
              <button className="link danger small" onClick={() => rebuild({ features: p.features.filter((_, j) => j !== i) })}>remove</button>
            </div>
            <label className="field wide"><span>Text</span><textarea rows={3} value={f.text} onChange={(x) => setFeature(i, { text: x.target.value })} /></label>
          </div>
        ))}
        <button className="small" onClick={() => rebuild({ features: [...p.features, { level: info?.levels.find((L) => !p.features.some((f) => f.level === L)) ?? p.introLevel, name: 'New feature', text: '' }] })}>Add feature</button>
      </div>
    </div>
  );
}

function TrackerPreview({ e }: { e: XElement }) {
  const d = trackerDef(e);
  const rest = d.reset ? `${RESET_LABEL[d.reset].toLowerCase()}: ${ON_REST_LABEL[d.onRest ?? 'full'].toLowerCase()}${d.onRest === 'amount' ? ` (${d.regain || '0'})` : ''}` : 'never (changed by hand)';
  return (
    <div>
      <h3>{d.name || 'Tracker'}</h3>
      <p>
        <b>Maximum:</b> {d.max || 'none'} · <b>Lowest:</b> {d.min || '0'} · <b>Starts:</b> {d.start === 'empty' ? 'empty' : 'full'}<br />
        <b>Changes on</b> {rest}
      </p>
      {d.text?.split('\n').map((line, i) => <p key={i}>{line}</p>)}
    </div>
  );
}
