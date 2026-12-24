// The Campaigns tab, for the DM: campaigns shown as squares, each with Players, NPCs, Battle (tracker
// and battle maps) and Notes. Players and NPCs live inside the campaign, apart from the Characters tab.
import { characterFileProblem } from '../../model/filecheck';
import { useEffect, useRef, useState } from 'react';
import * as db from '../../store/db';
import {
  Campaign, CampaignCharacter, CampaignNote, GalleryImage, NoteBox, exportCampaign, imagesUsed, importCampaign, newCampaign, newId,
} from '../../model/campaign';
import { Character, CharacterRecord, emptyAppState } from '../../model/character';
import { Modal, TextInput, useApp } from '../common';
import { ask, tell } from '../dialogs';
import { NewCharacter, newRecord, summarize } from '../CharactersView';
import { Sheet } from '../Sheet';
import { Img, addImages, forgetImage } from '../images';
import { BattleTab } from './Battle';
import { DmScreen } from './DmScreen';

type Sub = 'screen' | 'players' | 'npcs' | 'battle' | 'notes';
const SUB_LABEL: Record<Sub, string> = { screen: 'DM Screen', players: 'Players', npcs: 'NPCs', battle: 'Battle', notes: 'Notes' };

export function CampaignsView({ characters }: { characters: CharacterRecord[] }) {
  const { toast } = useApp();
  const [list, setList] = useState<Campaign[] | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  // The latest campaigns, so a change that finishes later (after a file dialog, say) applies to what is
  // saved now rather than to the copy that existed when it started.
  const latest = useRef<Campaign[]>([]);

  useEffect(() => { db.listCampaigns().then((l) => { latest.current = l; setList(l); }).catch(() => setList([])); }, []);

  const save = (c: Campaign) => {
    const next = { ...c, updatedAt: Date.now() };
    latest.current = [next, ...latest.current.filter((x) => x.id !== c.id)];
    setList(latest.current);
    void db.putCampaign(next);
  };
  const change = (id: string, fn: (c: Campaign) => Campaign) => {
    const cur = latest.current.find((x) => x.id === id);
    if (cur) save(fn(cur));
  };
  const create = (name: string, dm: boolean) => {
    const c = { ...newCampaign(name.trim() || 'New campaign'), dm };
    save(c);
    setOpenId(c.id);
  };
  const remove = async (c: Campaign) => {
    if (!(await ask(`Delete the campaign “${c.name}” with its players, NPCs, battles, maps and notes? This cannot be undone. Export it first to keep a copy.`, { ok: 'Delete', danger: true }))) return;
    for (const id of imagesUsed(c)) { await db.deleteImage(id); forgetImage(id); }
    await db.deleteCampaign(c.id);
    latest.current = latest.current.filter((x) => x.id !== c.id);
    setList(latest.current);
    if (openId === c.id) setOpenId(null);
  };
  const exportOne = async (c: Campaign) => {
    try {
      const zip = exportCampaign(c, await db.getImages(imagesUsed(c)));
      if (await db.downloadBinary(`${db.safeFileName(c.name)}.zip`, zip, 'Hearthsheet campaign', 'zip', 'application/zip')) toast(`Saved ${db.safeFileName(c.name)}.zip`);
    } catch (e) { void tell(`Could not export the campaign: ${(e as Error).message}`); }
  };
  const importSome = async () => {
    const files = await db.readAnyFiles('Hearthsheet campaign files', ['zip']);
    for (const f of files) {
      try {
        const { campaign, images } = importCampaign(f.data);
        for (const img of images) await db.putImage(img);
        save(campaign);
        toast(`Imported the campaign “${campaign.name}”`);
      } catch (e) { void tell(`${f.name}: ${(e as Error).message}`); }
    }
  };

  const open = list?.find((c) => c.id === openId);
  if (open) return <CampaignView key={open.id} campaign={open} characters={characters} onChange={(fn) => change(open.id, fn)} onBack={() => setOpenId(null)} onExport={() => exportOne(open)} onDelete={() => remove(open)} />;

  return (
    <div className="campaigns">
      <div className="row between wrap">
        <h1>Campaigns</h1>
        <div className="row">
          <button className="primary" onClick={() => setNaming(true)}>New campaign</button>
          <button onClick={importSome}>Import campaign…</button>
        </div>
      </div>
      {list && list.length === 0 && <p className="muted">No campaigns yet. A campaign keeps your players, NPCs, battles, battle maps and notes together, and exports as one file with all its pictures.</p>}
      <div className="campaign-grid">
        {(list ?? []).map((c) => (
          <div key={c.id} className="card campaign-card" onClick={() => setOpenId(c.id)}>
            <div className="campaign-cover" aria-hidden>{c.cover ? <Img id={c.cover} alt="" /> : <span className="token-pic large">{c.name.slice(0, 1).toUpperCase()}</span>}</div>
            <h3>{c.name}</h3><span className="sr-only">, </span>
            <p className="muted">{[`${c.players.length} player${c.players.length === 1 ? '' : 's'}`, `${c.npcs.length} NPC${c.npcs.length === 1 ? '' : 's'}`, `${c.maps.length} map${c.maps.length === 1 ? '' : 's'}`].join(' · ')}</p>
            <div className="row card-actions" onClick={(e) => e.stopPropagation()}>
              <button className="link" aria-label={`Export ${c.name}`} onClick={() => exportOne(c)}>Export</button>
              <button className="link danger" aria-label={`Delete ${c.name}`} onClick={() => remove(c)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {naming && <NewCampaignPrompt onClose={() => setNaming(false)} onOk={(n, dm) => { setNaming(false); create(n, dm); }} />}
    </div>
  );
}

function NewCampaignPrompt({ onOk, onClose }: { onOk: (name: string, dm: boolean) => void; onClose: () => void }) {
  const [name, setName] = useState('');
  const [dm, setDm] = useState(true);
  return (
    <Modal title="New campaign" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onOk(name.trim(), dm); }}>
        <label className="field"><span>Campaign name</span><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <div className="field"><span>Are you the DM?</span>
          <div className="row">
            <label className="radio"><input type="radio" checked={dm} onChange={() => setDm(true)} /> Yes, add a DM Screen</label>
            <label className="radio"><input type="radio" checked={!dm} onChange={() => setDm(false)} /> No, I'm a player</label>
          </div>
        </div>
        <p className="muted small">You can change this later in the campaign.</p>
        <footer className="modal-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!name.trim()}>Create</button>
        </footer>
      </form>
    </Modal>
  );
}

export function NamePrompt({ title, label, ok, initial = '', onOk, onClose }: { title: string; label: string; ok: string; initial?: string; onOk: (name: string) => void; onClose: () => void }) {
  const [name, setName] = useState(initial);
  return (
    <Modal title={title} onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onOk(name.trim()); }}>
        <label className="field"><span>{label}</span><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
        <footer className="modal-actions">
          <button type="button" onClick={onClose}>Cancel</button>
          <button className="primary" disabled={!name.trim()}>{ok}</button>
        </footer>
      </form>
    </Modal>
  );
}

/** Change part of a campaign. A function receives the latest saved campaign. */
export type CampaignUpdate = (p: Partial<Campaign> | ((c: Campaign) => Partial<Campaign>)) => void;

function CampaignView({ campaign: c, characters, onChange, onBack, onExport, onDelete }: {
  campaign: Campaign; characters: CharacterRecord[]; onChange: (fn: (c: Campaign) => Campaign) => void; onBack: () => void; onExport: () => void; onDelete: () => void;
}) {
  const { exportText } = useApp();
  const exportXml = (r: CharacterRecord) => { const ch = Character.parse(r.xml); exportText(`${db.safeFileName(ch.name)}.xml`, ch.serialize()); };
  const [sub, setSub] = useState<Sub>(c.dm ? 'screen' : 'players');
  const [sheet, setSheet] = useState<{ kind: 'players' | 'npcs'; id: string } | null>(null);
  const update: CampaignUpdate = (p) => onChange((cur) => ({ ...cur, ...(typeof p === 'function' ? p(cur) : p) }));
  const setCover = async () => {
    const [img] = await addImages(false);
    if (img) update({ cover: img.id });
  };

  const open = sheet && c[sheet.kind].find((p) => p.id === sheet.id);
  if (sheet && open) {
    return (
      <Sheet key={open.id} record={open} onBack={() => setSheet(null)}
        onSave={(r) => update((cur) => ({ [sheet.kind]: cur[sheet.kind].map((p) => (p.id === r.id ? { ...p, ...r } : p)) }))}
        onExport={exportXml} />
    );
  }
  return (
    <div className="campaign">
      <header className="sheet-head campaign-head">
        <button className="link" onClick={onBack}>← Campaigns</button>
        <div className="title">
          <TextInput className="name-input" aria-label="Campaign name" value={c.name} onChange={(v) => update({ name: v || 'Untitled campaign' })} />
          <div className="muted">{[`${c.players.length} player${c.players.length === 1 ? '' : 's'}`, `${c.npcs.length} NPC${c.npcs.length === 1 ? '' : 's'}`, `${c.maps.length} map${c.maps.length === 1 ? '' : 's'}`].join(' · ')}</div>
        </div>
        <div className="row">
          <label className="check small" title="Shows the DM Screen, where you can pin notes, trackers, rolls, pictures and the party's numbers">
            <input type="checkbox" checked={!!c.dm} onChange={(e) => { update({ dm: e.target.checked }); setSub(e.target.checked ? 'screen' : sub === 'screen' ? 'players' : sub); }} /> I am the DM
          </label>
          <button onClick={setCover}>{c.cover ? 'Change picture…' : 'Add picture…'}</button>
          <button onClick={onExport}>Export</button>
          <button className="danger" onClick={onDelete}>Delete</button>
        </div>
      </header>
      <textarea className="campaign-description" rows={2} placeholder="What is this campaign about? (setting, party, next session…)" aria-label="Campaign description"
        value={c.description} onChange={(e) => update({ description: e.target.value })} />
      <nav className="tabs">
        {(Object.keys(SUB_LABEL) as Sub[]).filter((s) => s !== 'screen' || c.dm).map((s) => <button key={s} className={sub === s ? 'active' : ''} onClick={() => setSub(s)}>{SUB_LABEL[s]}</button>)}
      </nav>
      {sub === 'screen' && c.dm && <DmScreen campaign={c} update={update} />}
      {sub === 'players' && <People kind="players" campaign={c} characters={characters} onExport={exportXml} onChange={(fn) => update((cur) => ({ players: fn(cur.players) }))} onOpen={(id) => setSheet({ kind: 'players', id })} />}
      {sub === 'npcs' && <People kind="npcs" campaign={c} characters={characters} onExport={exportXml} onChange={(fn) => update((cur) => ({ npcs: fn(cur.npcs) }))} onOpen={(id) => setSheet({ kind: 'npcs', id })} />}
      {sub === 'battle' && <BattleTab campaign={c} update={update} />}
      {sub === 'notes' && <NotesTab campaign={c} update={update} />}
    </div>
  );
}

// ---------------------------------------------------------------- players and NPCs

function People({ kind, campaign: c, characters, onChange, onOpen, onExport }: {
  kind: 'players' | 'npcs'; campaign: Campaign; characters: CharacterRecord[]; onChange: (fn: (list: CampaignCharacter[]) => CampaignCharacter[]) => void; onOpen: (id: string) => void; onExport: (r: CharacterRecord) => void;
}) {
  const { options, toast } = useApp();
  const list = c[kind];
  const [copying, setCopying] = useState(false);
  const [creating, setCreating] = useState(false);
  const [naming, setNaming] = useState(false);
  const label = kind === 'players' ? 'player character' : 'NPC';

  const add = (recs: CampaignCharacter[]) => onChange((l) => [...l, ...recs]);
  const importXml = async () => {
    const files = await db.readFiles('.xml,text/xml');
    const added: CampaignCharacter[] = [];
    const problems: string[] = [];
    for (const f of files) {
      const wrong = characterFileProblem(f.name, f.text);
      if (wrong) { problems.push(`${f.name}: ${wrong}`); continue; }
      try {
        const res = Character.parseAll(f.text);
        for (const ch of res.characters) added.push(newRecord(ch, newId()));
        if (!res.characters.length) problems.push(`${f.name}: no characters found`);
      } catch (e) { problems.push(`${f.name}: ${(e as Error).message}`); }
    }
    if (added.length) { add(added); toast(`Added ${added.length} ${label}${added.length > 1 ? 's' : ''}`); }
    if (problems.length) void tell(problems.join('\n'));
  };
  const setPicture = async (p: CampaignCharacter) => {
    const [img] = await addImages(false);
    if (img) onChange((l) => l.map((x) => (x.id === p.id ? { ...x, image: img.id } : x)));
  };

  return (
    <section className="panel">
      <div className="row between wrap">
        <h3>{kind === 'players' ? 'Player characters' : 'NPCs'}</h3>
        <div className="row wrap">
          {kind === 'npcs' && <button className="primary" onClick={() => setCreating(true)}>New NPC</button>}
          {kind === 'npcs' && <button onClick={() => setNaming(true)}>Quick NPC (name only)</button>}
          <button onClick={importXml}>Import character XML…</button>
          <button onClick={() => setCopying(true)} disabled={!characters.length}>Copy from Characters…</button>
        </div>
      </div>
      <p className="muted small">{kind === 'players'
        ? 'Characters the players bring to this campaign. They are copies: changes here do not touch the Characters tab.'
        : 'People the party meets. Make them like any character, or as a quick name-only entry.'}</p>
      {list.length === 0 && <p className="muted">None yet.</p>}
      <div className="cards">
        {list.map((p) => {
          const s = summarize(p, options);
          return (
            <div key={p.id} className="card person-card" onClick={() => onOpen(p.id)}>
              <span className="token-pic" aria-hidden>{p.image ? <Img id={p.image} alt="" /> : s.name.slice(0, 1).toUpperCase()}</span>
              <div>
                <h3>{s.name}</h3><span className="sr-only">, </span>
                <p className="muted">{s.line || 'No class yet'}</p>
                <div className="row card-actions" onClick={(e) => e.stopPropagation()}>
                  <button className="link" aria-label={`Picture for ${s.name}`} onClick={() => setPicture(p)}>Picture</button>
                  <button className="link" aria-label={`Export ${s.name}`} onClick={() => onExport(p)}>Export</button>
                  <button className="link danger" aria-label={`Remove ${s.name}`} onClick={async () => {
                    if (await ask(`Remove ${s.name} from this campaign?`, { ok: 'Remove', danger: true })) onChange((l) => l.filter((x) => x.id !== p.id));
                  }}>Remove</button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
      {copying && (
        <Modal title="Copy from Characters" onClose={() => setCopying(false)}>
          <ul className="entry-list compact">
            {characters.map((r) => {
              const s = summarize(r, options);
              return (
                <li key={r.id} onClick={() => { add([{ ...newRecord(Character.parse(r.xml), newId()), app: { ...emptyAppState(), ...structuredClone(r.app) } }]); toast(`Copied ${s.name}`); }}>
                  <span>{s.name}</span><span className="sr-only">, </span><span className="muted small">{s.line}</span>
                </li>
              );
            })}
          </ul>
          <footer className="modal-actions"><button onClick={() => setCopying(false)}>Done</button></footer>
        </Modal>
      )}
      {creating && <NewCharacter onClose={() => setCreating(false)} onCreate={(ch) => { setCreating(false); const r = newRecord(ch, newId()); add([r]); onOpen(r.id); }} />}
      {naming && <NamePrompt title="Quick NPC" label="Name" ok="Add" onClose={() => setNaming(false)} onOk={(n) => { setNaming(false); add([newRecord(Character.create(n), newId())]); }} />}
    </section>
  );
}

// ---------------------------------------------------------------- notes

function NotesTab({ campaign: c, update }: { campaign: Campaign; update: CampaignUpdate }) {
  const [viewing, setViewing] = useState<GalleryImage | null>(null);
  const [boxNaming, setBoxNaming] = useState(false);
  const addPictures = async (kind: 'map' | 'art') => {
    const imgs = await addImages(true);
    if (imgs.length) update((cur) => ({ gallery: [...cur.gallery, ...imgs.map((i) => ({ id: newId(), image: i.id, kind, caption: i.name.replace(/\.[a-z0-9]+$/i, ''), subcaption: '', addedAt: Date.now() }))] }));
  };
  const setPic = (g: GalleryImage) => update((cur) => ({ gallery: cur.gallery.map((x) => (x.id === g.id ? g : x)) }));
  const removePic = async (g: GalleryImage) => {
    if (!(await ask(`Remove “${g.caption || 'this picture'}”?`, { ok: 'Remove', danger: true }))) return;
    update((cur) => ({ gallery: cur.gallery.filter((x) => x.id !== g.id) }));
    void db.deleteImage(g.image); forgetImage(g.image);
  };
  const gallery = (kind: 'map' | 'art') => c.gallery.filter((g) => g.kind === kind);

  return (
    <div className="campaign-notes">
      {(['map', 'art'] as const).map((kind) => (
        <section key={kind} className="panel">
          <div className="row between wrap">
            <h3>{kind === 'map' ? 'Maps of areas' : 'Art and pictures'}</h3>
            <button onClick={() => addPictures(kind)}>{kind === 'map' ? 'Add area maps…' : 'Add pictures…'}</button>
          </div>
          {gallery(kind).length === 0 && <p className="muted small">{kind === 'map' ? 'Region, city and dungeon maps for reference (battle maps are on the Battle tab).' : 'Portraits, scenery and anything else worth showing the table.'}</p>}
          <div className="gallery">
            {gallery(kind).map((g) => (
              <figure key={g.id} className="gallery-item">
                <button className="gallery-pic" aria-label={`Show ${g.caption || 'picture'}`} onClick={() => setViewing(g)}><Img id={g.image} alt={g.caption} /></button>
                <figcaption>
                  <TextInput className="caption" aria-label="Caption" placeholder="Caption" value={g.caption} onChange={(v) => setPic({ ...g, caption: v })} />
                  <TextInput className="subcaption" aria-label="Sub-caption" placeholder="Sub-caption" value={g.subcaption} onChange={(v) => setPic({ ...g, subcaption: v })} />
                  <button className="link danger small" aria-label={`Remove ${g.caption || 'picture'}`} onClick={() => removePic(g)}>Remove</button>
                </figcaption>
              </figure>
            ))}
          </div>
        </section>
      ))}

      <section className="panel">
        <div className="row between wrap">
          <h3>Notes</h3>
          <button onClick={() => update((cur) => ({ notes: [...cur.notes, blankNote()] }))}>Add note</button>
        </div>
        <NoteList notes={c.notes} onChange={(notes) => update({ notes })} />
      </section>

      <section className="panel">
        <div className="row between wrap">
          <h3>Boxes</h3>
          <button onClick={() => setBoxNaming(true)}>New box</button>
        </div>
        <p className="muted small">Labeled boxes keep related notes together: villains, factions, loot, session recaps…</p>
        <div className="note-boxes">
          {c.boxes.map((b) => <Box key={b.id} box={b} onChange={(nb) => update((cur) => ({ boxes: cur.boxes.map((x) => (x.id === b.id ? nb : x)) }))}
            onRemove={async () => { if (await ask(`Delete the box “${b.label}” and its notes?`, { ok: 'Delete', danger: true })) update((cur) => ({ boxes: cur.boxes.filter((x) => x.id !== b.id) })); }} />)}
        </div>
      </section>

      {viewing && (
        <Modal title={viewing.caption || 'Picture'} onClose={() => setViewing(null)} wide>
          <div className="picture-view"><Img id={viewing.image} alt={viewing.caption} /></div>
          {viewing.subcaption && <p className="muted">{viewing.subcaption}</p>}
        </Modal>
      )}
      {boxNaming && <NamePrompt title="New box" label="Label" ok="Create" onClose={() => setBoxNaming(false)}
        onOk={(label) => { setBoxNaming(false); update((cur) => ({ boxes: [...cur.boxes, { id: newId(), label, color: '', notes: [] }] })); }} />}
    </div>
  );
}

const blankNote = (): CampaignNote => ({ id: newId(), title: 'New note', text: '', updatedAt: Date.now() });

function NoteList({ notes, onChange }: { notes: CampaignNote[]; onChange: (n: CampaignNote[]) => void }) {
  if (!notes.length) return <p className="muted small">No notes yet.</p>;
  const set = (n: CampaignNote) => onChange(notes.map((x) => (x.id === n.id ? { ...n, updatedAt: Date.now() } : x)));
  return (
    <div className="note-list">
      {notes.map((n) => (
        <div key={n.id} className="note">
          <div className="row between">
            <TextInput className="note-title" aria-label="Note title" value={n.title} onChange={(v) => set({ ...n, title: v })} />
            <button className="link danger" aria-label={`Delete ${n.title || 'note'}`} onClick={async () => { if (await ask(`Delete the note “${n.title}”?`, { ok: 'Delete', danger: true })) onChange(notes.filter((x) => x.id !== n.id)); }}>Delete</button>
          </div>
          <textarea rows={5} aria-label={`${n.title || 'Note'} text`} value={n.text} onChange={(e) => set({ ...n, text: e.target.value })} />
        </div>
      ))}
    </div>
  );
}

function Box({ box, onChange, onRemove }: { box: NoteBox; onChange: (b: NoteBox) => void; onRemove: () => void }) {
  return (
    // Without a chosen color a box follows the theme's accent, so it reads well in light and dark mode.
    <section className="note-box" style={box.color ? { borderLeftColor: box.color } : undefined}>
      <div className="row between wrap">
        <TextInput className="box-label" aria-label="Box label" value={box.label} style={box.color ? { color: box.color } : undefined} onChange={(v) => onChange({ ...box, label: v })} />
        <div className="row">
          <input type="color" aria-label={`${box.label} color`} value={box.color || '#8a3b2a'} onChange={(e) => onChange({ ...box, color: e.target.value })} />
          <button className="small" onClick={() => onChange({ ...box, notes: [...box.notes, blankNote()] })} aria-label={`Add note to ${box.label}`}>Add note</button>
          <button className="link danger small" aria-label={`Delete box ${box.label}`} onClick={onRemove}>Delete box</button>
        </div>
      </div>
      <NoteList notes={box.notes} onChange={(notes) => onChange({ ...box, notes })} />
    </section>
  );
}
