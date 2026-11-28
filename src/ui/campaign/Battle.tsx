// Battle subtab: encounters with an initiative tracker (turn order, Next turn, rounds, hit points,
// conditions, damage dealt by each combatant per round and in total), and the campaign's battle maps.
import { useMemo, useState } from 'react';
import {
  Battle, Campaign, Combatant, CampaignCharacter, applyDamage, applyHealing, current, damageDealt, damageTaken, endBattle,
  initiativeOrder, newBattle, newCombatant, nextTurn, previousTurn, sizeFromText, startBattle, undoLast,
} from '../../model/campaign';
import { Character, emptyAppState } from '../../model/character';
import { monsterView } from '../../model/compendium';
import { deriveSheet } from '../../rules/derive';
import { roll } from '../../rules/dice';
import { childText } from '../../xml/xml';
import { CONDITION_NAMES } from '../../rules-content/basic';
import { Modal, TextInput, useApp } from '../common';
import { ask } from '../dialogs';
import { Img } from '../images';
import { CampaignUpdate, NamePrompt } from './CampaignsView';
import { MapsSection } from './BattleMap';

export function BattleTab({ campaign: c, update }: { campaign: Campaign; update: CampaignUpdate }) {
  const [part, setPart] = useState<'encounters' | 'maps'>('encounters');
  const [openId, setOpenId] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const setBattle = (b: Battle) => update((cur) => ({ battles: cur.battles.map((x) => (x.id === b.id ? b : x)) }));
  const open = c.battles.find((b) => b.id === openId);

  return (
    <div className="battle-tab">
      <div className="segmented" role="tablist" aria-label="Battle">
        <button role="tab" aria-selected={part === 'encounters'} className={part === 'encounters' ? 'active' : ''} onClick={() => setPart('encounters')}>Encounters</button>
        <button role="tab" aria-selected={part === 'maps'} className={part === 'maps' ? 'active' : ''} onClick={() => setPart('maps')}>Battle maps</button>
      </div>
      {part === 'maps' && <MapsSection campaign={c} update={update} />}
      {part === 'encounters' && (open
        ? <Tracker key={open.id} battle={open} campaign={c} onChange={setBattle} onBack={() => setOpenId(null)} />
        : (
          <section className="panel">
            <div className="row between wrap">
              <h3>Encounters</h3>
              <button className="primary" onClick={() => setNaming(true)}>New encounter</button>
            </div>
            {c.battles.length === 0 && <p className="muted">No encounters yet. An encounter tracks initiative, hit points, conditions and the damage everyone deals.</p>}
            <ul className="entry-list compact">
              {c.battles.map((b) => (
                <li key={b.id} onClick={() => setOpenId(b.id)}>
                  <span>{b.name}</span><span className="sr-only">, </span>
                  <span className="muted small">{b.combatants.length} combatants{b.started ? ` · round ${b.round}` : ''}</span>
                  <button className="link danger small" aria-label={`Delete ${b.name}`} onClick={async (e) => {
                    e.stopPropagation();
                    if (await ask(`Delete the encounter “${b.name}”?`, { ok: 'Delete', danger: true })) update((cur) => ({ battles: cur.battles.filter((x) => x.id !== b.id) }));
                  }}>Delete</button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      {naming && <NamePrompt title="New encounter" label="Encounter name" ok="Create" onClose={() => setNaming(false)}
        onOk={(n) => { setNaming(false); const b = newBattle(n); update((cur) => ({ battles: [...cur.battles, b] })); setOpenId(b.id); }} />}
    </div>
  );
}

const firstNumber = (s: string, d = 0) => { const m = /-?\d+/.exec(s); return m ? parseInt(m[0], 10) : d; };
const signed = (n: number) => (n >= 0 ? `+${n}` : String(n));

function Tracker({ battle: b, campaign: c, onChange, onBack }: { battle: Battle; campaign: Campaign; onChange: (b: Battle) => void; onBack: () => void }) {
  const { lib, options, toast } = useApp();
  const order = initiativeOrder(b);
  const now = current(b);
  const [source, setSource] = useState<string>('turn');
  const [adding, setAdding] = useState<'npc' | 'creature' | 'other' | null>(null);
  const sourceId = source === 'turn' ? now?.id ?? null : source === 'other' ? null : source;
  const set = (id: string, patch: Partial<Combatant>) => onChange({ ...b, combatants: b.combatants.map((x) => (x.id === id ? { ...x, ...patch } : x)) });

  const fromCharacter = (p: CampaignCharacter, kind: 'player' | 'npc'): Combatant => {
    const ch = Character.parse(p.xml);
    let hp = ch.hpCurrent, maxHp = ch.hpMax, ac: number | null = null, initBonus = 0;
    try { const s = deriveSheet(ch, p.app ?? emptyAppState(), options); maxHp = s.hpMax; hp = Math.min(ch.hpCurrent, s.hpMax); ac = s.ac; initBonus = s.initiative; } catch { /* keep the stored numbers */ }
    return newCombatant({ name: ch.name, kind, refId: p.id, hp, maxHp, ac, initBonus, image: p.image, size: sizeFromText(ch.race ? childText(ch.race, 'size') : '') });
  };
  const add = (list: Combatant[]) => { if (list.length) onChange({ ...b, combatants: [...b.combatants, ...list] }); };
  const addPlayers = () => add(c.players.filter((p) => !b.combatants.some((x) => x.refId === p.id)).map((p) => fromCharacter(p, 'player')));
  const rollFor = (who: Combatant[]) => onChange({
    ...b, combatants: b.combatants.map((x) => (who.some((w) => w.id === x.id) ? { ...x, initiative: roll(`1d20${signed(x.initBonus)}`).total } : x)),
  });
  const totals = damageDealt(b);

  return (
    <section className="panel tracker">
      <div className="row between wrap">
        <button className="link" onClick={onBack}>← Encounters</button>
        <TextInput className="name-input" aria-label="Encounter name" value={b.name} onChange={(v) => onChange({ ...b, name: v || 'Encounter' })} />
        <span className="round-badge" aria-live="polite">{b.started ? `Round ${b.round}` : 'Not started'}</span>
      </div>

      <div className="row wrap tracker-controls">
        {!b.started && <button className="primary" disabled={!b.combatants.length} onClick={() => onChange(startBattle(b))}>Start battle</button>}
        {b.started && <button className="primary next-turn" onClick={() => onChange(nextTurn(b))}>Next turn</button>}
        {b.started && <button onClick={() => onChange(previousTurn(b))}>Previous turn</button>}
        {b.started && <button onClick={async () => { if (await ask('End the battle? The order, hit points and damage log stay, and you can start again.', { ok: 'End battle' })) onChange(endBattle(b)); }}>End battle</button>}
        <button onClick={() => rollFor(b.combatants.filter((x) => x.kind !== 'player'))} disabled={!b.combatants.some((x) => x.kind !== 'player')}>Roll initiative for NPCs and creatures</button>
        <button onClick={() => rollFor(b.combatants.filter((x) => x.initiative === null))} disabled={!b.combatants.some((x) => x.initiative === null)}>Roll for everyone without one</button>
      </div>

      <div className="row wrap">
        <span className="muted small">Add:</span>
        <button className="small" onClick={addPlayers} disabled={!c.players.some((p) => !b.combatants.some((x) => x.refId === p.id))}>All players</button>
        <button className="small" onClick={() => setAdding('npc')} disabled={!c.npcs.length}>NPC…</button>
        <button className="small" onClick={() => setAdding('creature')} disabled={!lib.byKind.monster.length}>Creature…</button>
        <button className="small" onClick={() => setAdding('other')}>Other…</button>
      </div>

      {now && <p className="whose-turn" aria-live="polite">It is <b>{now.name}</b>’s turn.</p>}
      <label className="row small">Damage and healing come from
        <select aria-label="Damage source" value={source} onChange={(e) => setSource(e.target.value)}>
          <option value="turn">whoever’s turn it is{now ? ` (${now.name})` : ''}</option>
          {order.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
          <option value="other">other (traps, falling…)</option>
        </select>
      </label>

      {order.length === 0 && <p className="muted">Add players, NPCs and creatures to this encounter.</p>}
      <ol className="combatants">
        {order.map((x) => <CombatantRow key={x.id} x={x} active={now?.id === x.id} taken={damageTaken(b, x.id)}
          onSet={(p) => set(x.id, p)}
          onDamage={(n) => onChange(applyDamage(b, x.id, n, sourceId))}
          onHeal={(n) => onChange(applyHealing(b, x.id, n, sourceId))}
          onRemove={async () => { if (await ask(`Remove ${x.name} from the encounter?`, { ok: 'Remove', danger: true })) onChange({ ...b, combatants: b.combatants.filter((y) => y.id !== x.id) }); }} />)}
      </ol>

      {b.log.length > 0 && (
        <>
          <h3>Damage dealt</h3>
          <div className="table-scroll">
            <table className="damage-table">
              <thead><tr><th>Combatant</th>{totals.rounds.map((r) => <th key={r}>Round {r}</th>)}<th>Total</th></tr></thead>
              <tbody>
                {totals.rows.filter((r) => r.total > 0 || r.id !== null).map((r) => (
                  <tr key={r.id ?? 'other'}><th scope="row">{r.name}</th>{r.byRound.map((v, i) => <td key={i}>{v || ''}</td>)}<td><b>{r.total}</b></td></tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row between">
            <h3>Log</h3>
            <button className="small" onClick={() => { onChange(undoLast(b)); toast('Undid the last change to hit points'); }}>Undo last</button>
          </div>
          <ul className="battle-log">
            {[...b.log].reverse().slice(0, 30).map((e) => {
              const who = (id: string | null) => (id === null ? 'Something' : b.combatants.find((x) => x.id === id)?.name ?? '(removed)');
              return <li key={e.id}><span className="muted small">Round {e.round}</span> {e.kind === 'damage' ? `${who(e.sourceId)} dealt ${e.amount} damage to ${who(e.targetId)}` : `${who(e.sourceId)} healed ${who(e.targetId)} for ${e.amount}`}</li>;
            })}
          </ul>
        </>
      )}

      {adding === 'npc' && (
        <Modal title="Add an NPC" onClose={() => setAdding(null)}>
          <ul className="entry-list compact">
            {c.npcs.map((p) => <li key={p.id} onClick={() => { add([fromCharacter(p, 'npc')]); toast(`Added ${Character.parse(p.xml).name}`); }}><span>{Character.parse(p.xml).name}</span></li>)}
          </ul>
          <footer className="modal-actions"><button onClick={() => setAdding(null)}>Done</button></footer>
        </Modal>
      )}
      {adding === 'creature' && <CreaturePicker onClose={() => setAdding(null)} onAdd={(list) => { add(list); toast(`Added ${list.length} × ${list[0]?.name.replace(/ \d+$/, '')}`); }} existing={b.combatants} />}
      {adding === 'other' && <OtherForm onClose={() => setAdding(null)} onAdd={(x) => { add([x]); setAdding(null); }} />}
    </section>
  );
}

function CombatantRow({ x, active, taken, onSet, onDamage, onHeal, onRemove }: {
  x: Combatant; active: boolean; taken: number; onSet: (p: Partial<Combatant>) => void; onDamage: (n: number) => void; onHeal: (n: number) => void; onRemove: () => void;
}) {
  const [amount, setAmount] = useState('');
  const [cond, setCond] = useState('');
  const [rounds, setRounds] = useState('');
  const n = parseInt(amount, 10);
  const down = x.maxHp > 0 && x.hp <= 0;
  return (
    <li className={`combatant ${active ? 'active' : ''} ${down ? 'down' : ''}`} aria-current={active ? 'true' : undefined}>
      <div className="combatant-main">
        <input className="init" inputMode="numeric" aria-label={`${x.name} initiative`} placeholder="Init" value={x.initiative ?? ''}
          onChange={(e) => onSet({ initiative: e.target.value.trim() === '' || Number.isNaN(parseInt(e.target.value, 10)) ? null : parseInt(e.target.value, 10) })} />
        <span className="token-pic small" aria-hidden>{x.image ? <Img id={x.image} alt="" /> : x.name.slice(0, 1).toUpperCase()}</span>
        <div className="combatant-name">
          <b>{x.name}</b> <span className="tag">{x.kind === 'player' ? 'player' : x.kind === 'npc' ? 'NPC' : x.kind === 'creature' ? 'creature' : 'other'}</span>
          {x.ac !== null && <span className="muted small"> · AC {x.ac}</span>}
          {down && <span className="tag too-high">down</span>}
        </div>
        <div className="hp-edit">
          <input inputMode="numeric" aria-label={`${x.name} hit points`} value={x.hp} onChange={(e) => onSet({ hp: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
          <span className="muted">/</span>
          <input inputMode="numeric" aria-label={`${x.name} maximum hit points`} value={x.maxHp} onChange={(e) => onSet({ maxHp: Math.max(0, parseInt(e.target.value, 10) || 0) })} />
          {x.tempHp > 0 && <span className="tag">+{x.tempHp} temp</span>}
        </div>
        <div className="row">
          <input className="hp-amt" inputMode="numeric" placeholder="±" aria-label={`Amount for ${x.name}`} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <button disabled={!(n > 0)} onClick={() => { onDamage(n); setAmount(''); }} aria-label={`Damage ${x.name}`}>Damage</button>
          <button disabled={!(n > 0)} onClick={() => { onHeal(n); setAmount(''); }} aria-label={`Heal ${x.name}`}>Heal</button>
          <button disabled={!(n > 0)} onClick={() => { onSet({ tempHp: Math.max(x.tempHp, n) }); setAmount(''); }} aria-label={`Temporary hit points for ${x.name}`}>Temp</button>
        </div>
        <button className="link danger small" aria-label={`Remove ${x.name}`} onClick={onRemove}>Remove</button>
      </div>
      <div className="row wrap conditions-row">
        {x.conditions.map((cd, i) => (
          <span key={i} className="tag condition">{cd.name}{cd.rounds !== undefined ? ` (${cd.rounds} rd)` : ''}
            <button className="link small" aria-label={`Remove ${cd.name} from ${x.name}`} onClick={() => onSet({ conditions: x.conditions.filter((_, j) => j !== i) })}>×</button>
          </span>
        ))}
        <select aria-label={`Add a condition to ${x.name}`} value={cond} onChange={(e) => setCond(e.target.value)}>
          <option value="">Add condition…</option>
          {CONDITION_NAMES.map((cn) => <option key={cn}>{cn}</option>)}
        </select>
        {cond && (
          <>
            <input className="narrow-num" inputMode="numeric" placeholder="rounds" aria-label="Rounds (empty: until removed)" value={rounds} onChange={(e) => setRounds(e.target.value)} />
            <button className="small" onClick={() => { const r = parseInt(rounds, 10); onSet({ conditions: [...x.conditions, { name: cond, ...(r > 0 ? { rounds: r } : {}) }] }); setCond(''); setRounds(''); }}>Add</button>
          </>
        )}
        {taken > 0 && <span className="muted small">took {taken} damage</span>}
      </div>
    </li>
  );
}

function CreaturePicker({ onClose, onAdd, existing }: { onClose: () => void; onAdd: (list: Combatant[]) => void; existing: Combatant[] }) {
  const { lib } = useApp();
  const [q, setQ] = useState('');
  const [count, setCount] = useState(1);
  const [rollHp, setRollHp] = useState(false);
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    return lib.byKind.monster.filter((m) => !s || m.name.toLowerCase().includes(s)).slice(0, 200);
  }, [lib, q]);
  const addMonster = (name: string) => {
    const e = lib.byKind.monster.find((m) => m.name === name);
    if (!e) return;
    const v = monsterView(e.el);
    const dex = Math.floor((v.scores[1] - 10) / 2);
    const dice = /\(([^)]+)\)/.exec(v.hp)?.[1];
    const already = existing.filter((x) => x.name.replace(/ \d+$/, '') === v.name).length;
    const made = Array.from({ length: count }, (_, i) => {
      const hp = rollHp && dice ? Math.max(1, roll(dice).total) : firstNumber(v.hp, 1);
      return newCombatant({ name: count + already > 1 ? `${v.name} ${already + i + 1}` : v.name, kind: 'creature', hp, maxHp: hp, ac: firstNumber(v.ac, 10), initBonus: dex, size: sizeFromText(v.size) });
    });
    onAdd(made);
  };
  return (
    <Modal title="Add creatures" onClose={onClose} wide>
      <div className="row wrap">
        <input type="search" autoFocus placeholder="Search creatures…" aria-label="Search creatures" value={q} onChange={(e) => setQ(e.target.value)} />
        <label className="row small">How many <input className="narrow-num" type="number" min={1} max={20} aria-label="How many" value={count} onChange={(e) => setCount(Math.max(1, Math.min(20, parseInt(e.target.value, 10) || 1)))} /></label>
        <label className="row small"><input type="checkbox" checked={rollHp} onChange={(e) => setRollHp(e.target.checked)} /> Roll hit points</label>
      </div>
      <ul className="entry-list compact">
        {list.map((m) => {
          const v = monsterView(m.el);
          return (
            <li key={m.name}>
              <span>{m.name}</span><span className="sr-only">, </span>
              <span className="muted small">CR {v.cr || '—'} · AC {firstNumber(v.ac, 10)} · {firstNumber(v.hp, 1)} HP</span>
              <button className="small" aria-label={`Add ${m.name}`} onClick={() => addMonster(m.name)}>Add</button>
            </li>
          );
        })}
      </ul>
      <footer className="modal-actions"><button onClick={onClose}>Done</button></footer>
    </Modal>
  );
}

function OtherForm({ onClose, onAdd }: { onClose: () => void; onAdd: (x: Combatant) => void }) {
  const [name, setName] = useState('');
  const [hp, setHp] = useState('10');
  const [ac, setAc] = useState('');
  const [bonus, setBonus] = useState('0');
  return (
    <Modal title="Add a combatant" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); if (name.trim()) onAdd(newCombatant({ name: name.trim(), kind: 'other', hp: parseInt(hp, 10) || 0, maxHp: parseInt(hp, 10) || 0, ac: ac ? parseInt(ac, 10) : null, initBonus: parseInt(bonus, 10) || 0 })); }}>
        <div className="grid2">
          <label className="field"><span>Name</span><input autoFocus value={name} onChange={(e) => setName(e.target.value)} /></label>
          <label className="field"><span>Hit points</span><input inputMode="numeric" value={hp} onChange={(e) => setHp(e.target.value)} /></label>
          <label className="field"><span>Armor Class</span><input inputMode="numeric" value={ac} onChange={(e) => setAc(e.target.value)} /></label>
          <label className="field"><span>Initiative bonus</span><input inputMode="numeric" value={bonus} onChange={(e) => setBonus(e.target.value)} /></label>
        </div>
        <footer className="modal-actions"><button type="button" onClick={onClose}>Cancel</button><button className="primary" disabled={!name.trim()}>Add</button></footer>
      </form>
    </Modal>
  );
}
