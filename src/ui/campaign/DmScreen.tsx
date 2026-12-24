// The DM Screen: a board of things the DM wants in front of them during a session. Pins are notes,
// trackers (a countdown, the party's gold, a clock), dice rolls, pictures and notes from the
// campaign, and the party's numbers (AC, HP, passive scores) at a glance.
import { useMemo, useState } from 'react';
import { Campaign, PIN_LABEL, ScreenPin, ScreenPinKind, movePin, newPin } from '../../model/campaign';
import { Character, emptyAppState } from '../../model/character';
import { deriveSheet } from '../../rules/derive';
import { Field, Modal, NumberInput, RollChip, TextInput, signed, useApp } from '../common';
import { ask } from '../dialogs';
import { Img } from '../images';
import type { CampaignUpdate } from './CampaignsView';

export function DmScreen({ campaign: c, update }: { campaign: Campaign; update: CampaignUpdate }) {
  const [adding, setAdding] = useState(false);
  const set = (p: ScreenPin) => update((cur) => ({ screen: cur.screen.map((x) => (x.id === p.id ? p : x)) }));
  const remove = async (p: ScreenPin) => {
    if (await ask(`Take “${p.title || PIN_LABEL[p.kind]}” off the DM Screen?`, { ok: 'Remove', danger: true })) update((cur) => ({ screen: cur.screen.filter((x) => x.id !== p.id) }));
  };
  return (
    <div className="dm-screen">
      <div className="row between wrap">
        <p className="muted small">Pin anything you want in front of you during a session. Pins stay in this campaign and go with it when you export it.</p>
        <button className="primary" onClick={() => setAdding(true)}>Pin something…</button>
      </div>
      {!c.screen.length && <section className="panel"><p className="muted">Nothing pinned yet. Try the party at a glance, a note of house rules, or a tracker for a countdown.</p></section>}
      <div className="dm-pins">
        {c.screen.map((p, i) => (
          <section key={p.id} className={`panel dm-pin dm-pin-${p.kind}`}>
            <div className="row between">
              <TextInput className="note-title" aria-label="Pin title" value={p.title} placeholder={PIN_LABEL[p.kind]} onChange={(v) => set({ ...p, title: v })} />
              <span className="row">
                <button className="link small" aria-label="Move earlier" disabled={i === 0} onClick={() => update((cur) => ({ screen: movePin(cur.screen, p.id, -1) }))}>←</button>
                <button className="link small" aria-label="Move later" disabled={i === c.screen.length - 1} onClick={() => update((cur) => ({ screen: movePin(cur.screen, p.id, 1) }))}>→</button>
                <button className="link danger small" onClick={() => remove(p)}>Remove</button>
              </span>
            </div>
            <PinBody pin={p} campaign={c} set={set} update={update} />
          </section>
        ))}
      </div>
      {adding && <AddPin campaign={c} onClose={() => setAdding(false)} onAdd={(p) => { update((cur) => ({ screen: [...cur.screen, p] })); setAdding(false); }} />}
    </div>
  );
}

function PinBody({ pin: p, campaign: c, set, update }: { pin: ScreenPin; campaign: Campaign; set: (p: ScreenPin) => void; update: CampaignUpdate }) {
  switch (p.kind) {
    case 'note':
      return <textarea rows={6} aria-label={`${p.title || 'Note'} text`} value={p.text} onChange={(e) => set({ ...p, text: e.target.value })} />;
    case 'tracker':
      return (
        <div className="row wrap">
          <button className="small" aria-label={`Decrease ${p.title}`} onClick={() => set({ ...p, value: p.value - 1 })}>−</button>
          <NumberInput className="qty" value={p.value} min={-9999} max={99999} ariaLabel={`${p.title} value`} onChange={(n) => set({ ...p, value: n })} />
          <button className="small" aria-label={`Increase ${p.title}`} onClick={() => set({ ...p, value: p.value + 1 })}>+</button>
          <span className="muted small">of</span>
          <NumberInput className="qty" value={p.max} min={0} max={99999} ariaLabel={`${p.title} maximum`} onChange={(n) => set({ ...p, max: n })} />
          <button className="link small" onClick={() => set({ ...p, value: p.max })}>reset</button>
        </div>
      );
    case 'roll':
      return (
        <div className="row wrap">
          <TextInput aria-label="Dice" value={p.expr} placeholder="e.g. 1d20+5, 4d6kh3" onChange={(v) => set({ ...p, expr: v })} />
          {p.expr.trim() && <RollChip expr={p.expr.trim()} label={p.title || p.expr}>Roll {p.expr.trim()}</RollChip>}
        </div>
      );
    case 'picture': {
      const g = c.gallery.find((x) => x.id === p.galleryId);
      return g ? <figure className="dm-picture"><Img id={g.image} alt={g.caption} />{g.subcaption && <figcaption className="muted small">{g.subcaption}</figcaption>}</figure>
        : <p className="muted small">This picture was removed from the campaign's Notes tab.</p>;
    }
    case 'campaignNote': {
      const n = c.notes.find((x) => x.id === p.noteId) ?? c.boxes.flatMap((b) => b.notes).find((x) => x.id === p.noteId);
      if (!n) return <p className="muted small">This note was deleted from the campaign's Notes tab.</p>;
      // Editing here changes the note itself, wherever it lives.
      const setText = (text: string) => update((cur) => ({
        notes: cur.notes.map((x) => (x.id === n.id ? { ...x, text, updatedAt: Date.now() } : x)),
        boxes: cur.boxes.map((b) => ({ ...b, notes: b.notes.map((x) => (x.id === n.id ? { ...x, text, updatedAt: Date.now() } : x)) })),
      }));
      return <textarea rows={6} aria-label={`${n.title || 'Note'} text`} value={n.text} onChange={(e) => setText(e.target.value)} />;
    }
    case 'party':
      return <PartyGlance campaign={c} />;
  }
}

function PartyGlance({ campaign: c }: { campaign: Campaign }) {
  const { options } = useApp();
  const rows = useMemo(() => c.players.map((r) => {
    try {
      const ch = Character.parse(r.xml);
      const s = deriveSheet(ch, r.app ?? emptyAppState(), options);
      return { id: r.id, name: ch.name, ac: s.ac, hp: `${ch.hpCurrent}/${s.hpMax}`, pp: s.passivePerception, pi: s.passiveInsight, pinv: s.passiveInvestigation, init: s.initiative, dc: s.spellcasting.length ? Math.max(...s.spellcasting.map((x) => x.dc)) : null };
    } catch { return null; }
  }).filter(Boolean), [c.players, options]);
  if (!rows.length) return <p className="muted small">Add players on the Players tab to see them here.</p>;
  return (
    <table className="party-glance">
      <thead><tr><th>Name</th><th>AC</th><th>HP</th><th title="Passive Perception">Perc.</th><th title="Passive Insight">Ins.</th><th title="Passive Investigation">Inv.</th><th>Init.</th><th title="Spell save DC">DC</th></tr></thead>
      <tbody>
        {rows.map((r) => r && (
          <tr key={r.id}><td>{r.name}</td><td>{r.ac}</td><td>{r.hp}</td><td>{r.pp}</td><td>{r.pi}</td><td>{r.pinv}</td><td>{signed(r.init)}</td><td>{r.dc ?? '—'}</td></tr>
        ))}
      </tbody>
    </table>
  );
}

function AddPin({ campaign: c, onClose, onAdd }: { campaign: Campaign; onClose: () => void; onAdd: (p: ScreenPin) => void }) {
  const [kind, setKind] = useState<ScreenPinKind>('note');
  const [title, setTitle] = useState('');
  const [ref, setRef] = useState('');
  const notes = [...c.notes, ...c.boxes.flatMap((b) => b.notes.map((n) => ({ ...n, title: `${b.label}: ${n.title}` })))];
  const needsRef = kind === 'picture' || kind === 'campaignNote';
  const choices = kind === 'picture' ? c.gallery.map((g) => ({ id: g.id, label: g.caption || 'Picture' })) : kind === 'campaignNote' ? notes.map((n) => ({ id: n.id, label: n.title || 'Note' })) : [];
  const add = () => {
    const picked = choices.find((x) => x.id === ref);
    onAdd(newPin(kind, title.trim() || picked?.label || (kind === 'party' ? 'Party' : PIN_LABEL[kind]), ref));
  };
  return (
    <Modal title="Pin to the DM Screen" onClose={onClose}>
      <Field label="What to pin">
        <select value={kind} onChange={(e) => { setKind(e.target.value as ScreenPinKind); setRef(''); }}>
          {(Object.keys(PIN_LABEL) as ScreenPinKind[]).map((k) => <option key={k} value={k}>{PIN_LABEL[k]}</option>)}
        </select>
      </Field>
      <Field label="Title"><TextInput value={title} placeholder={kind === 'tracker' ? 'e.g. Ritual countdown' : kind === 'roll' ? 'e.g. Random encounter' : PIN_LABEL[kind]} onChange={setTitle} /></Field>
      {kind === 'roll' && <Field label="Dice"><TextInput value={ref} placeholder="e.g. 1d20, 2d6+3" onChange={setRef} /></Field>}
      {needsRef && (
        <Field label={kind === 'picture' ? 'Picture' : 'Note'}>
          {choices.length ? (
            <select value={ref} onChange={(e) => setRef(e.target.value)}>
              <option value="">Choose…</option>
              {choices.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
            </select>
          ) : <p className="muted small">{kind === 'picture' ? 'Add pictures on the Notes tab first.' : 'Write notes on the Notes tab first.'}</p>}
        </Field>
      )}
      <footer className="modal-actions">
        <button onClick={onClose}>Cancel</button>
        <button className="primary" disabled={needsRef && !ref} onClick={add}>Pin</button>
      </footer>
    </Modal>
  );
}
