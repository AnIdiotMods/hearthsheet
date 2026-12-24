// Campaigns for the DM: player characters and NPCs (kept apart from the Characters tab), battles with
// an initiative tracker and damage log, battle maps with tokens and drawings, and notes (images with
// captions, written notes and labeled boxes of notes). Plain data, saved in IndexedDB; images are
// stored separately and referenced by id. A campaign exports as one .zip with its images.
import { strToU8, strFromU8, unzipSync, zipSync } from 'fflate';
import type { CharacterRecord } from './character';

export type CreatureSize = 'tiny' | 'small' | 'medium' | 'large' | 'huge' | 'gargantuan';
/** How many grid squares a creature of each size fills along one side. */
export const SIZE_SQUARES: Record<CreatureSize, number> = { tiny: 0.5, small: 1, medium: 1, large: 2, huge: 3, gargantuan: 4 };

export interface CampaignCharacter extends CharacterRecord {
  /** Picture used for this character's map token and battle entry. */
  image?: string;
}

export type CombatantKind = 'player' | 'npc' | 'creature' | 'other';
export interface Condition { name: string; /** Rounds left; counts down at the start of the creature's turn. */ rounds?: number }
export interface Combatant {
  id: string;
  name: string;
  kind: CombatantKind;
  /** The campaign player/NPC this stands for, when there is one. */
  refId?: string;
  initiative: number | null;
  initBonus: number;
  hp: number;
  maxHp: number;
  tempHp: number;
  ac: number | null;
  conditions: Condition[];
  image?: string;
  size: CreatureSize;
  notes?: string;
}
export interface DamageEvent { id: string; round: number; sourceId: string | null; targetId: string; amount: number; kind: 'damage' | 'heal' }
export interface Battle {
  id: string;
  name: string;
  combatants: Combatant[];
  round: number;
  /** Index into the initiative order of whose turn it is. */
  turn: number;
  started: boolean;
  log: DamageEvent[];
  createdAt: number;
}

export interface Token { id: string; name: string; kind: CombatantKind; refId?: string; size: CreatureSize; x: number; y: number; image?: string; color: string }
export interface MapPiece { id: string; name: string; image: string; x: number; y: number; w: number; h: number; rotation: number }
export interface BattleMap {
  id: string;
  name: string;
  /** Background picture; without one the map is a blank grid of cols × rows squares. */
  image?: string;
  cols: number;
  rows: number;
  /** Size of one square in the background picture, in its pixels, and where the grid starts. */
  gridPx: number;
  offsetX: number;
  offsetY: number;
  showGrid: boolean;
  gridColor: string;
  tokens: Token[];
  pieces: MapPiece[];
  /** The paint layer (a PNG image id); erasing only ever touches this layer. */
  drawing?: string;
  createdAt: number;
}
/** A picture kept for map-building: furniture, trees, rubble… placed on maps as pieces. */
export interface PieceImage { id: string; name: string; image: string }

export interface CampaignNote { id: string; title: string; text: string; updatedAt: number }
export interface NoteBox { id: string; label: string; color: string; notes: CampaignNote[] }
export interface GalleryImage { id: string; image: string; kind: 'map' | 'art'; caption: string; subcaption: string; addedAt: number }

/**
 * Something pinned to the DM Screen: a note, a counter, a dice roll, a picture from the campaign,
 * a campaign note, or the party's numbers at a glance.
 */
export type ScreenPin =
  | { id: string; kind: 'note'; title: string; text: string }
  | { id: string; kind: 'tracker'; title: string; value: number; max: number }
  | { id: string; kind: 'roll'; title: string; expr: string }
  | { id: string; kind: 'picture'; title: string; galleryId: string }
  | { id: string; kind: 'campaignNote'; title: string; noteId: string }
  | { id: string; kind: 'party'; title: string };
export type ScreenPinKind = ScreenPin['kind'];

export interface Campaign {
  id: string;
  name: string;
  description: string;
  /** The user runs this campaign: shows the DM Screen. */
  dm?: boolean;
  screen: ScreenPin[];
  cover?: string;
  players: CampaignCharacter[];
  npcs: CampaignCharacter[];
  battles: Battle[];
  maps: BattleMap[];
  pieces: PieceImage[];
  gallery: GalleryImage[];
  notes: CampaignNote[];
  boxes: NoteBox[];
  createdAt: number;
  updatedAt: number;
}

/** An image the campaign uses, stored by id. */
export interface StoredImage { id: string; name: string; type: string; data: ArrayBuffer }

const uid = () => (typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`);
export const newId = uid;

export function newCampaign(name: string): Campaign {
  const now = Date.now();
  return { id: uid(), name, description: '', screen: [], players: [], npcs: [], battles: [], maps: [], pieces: [], gallery: [], notes: [], boxes: [], createdAt: now, updatedAt: now };
}

/** Fills in anything an older or hand-edited campaign file lacks. */
export function normalizeCampaign(c: Partial<Campaign> & { id: string; name: string }): Campaign {
  const base = newCampaign(c.name);
  return {
    ...base, ...c,
    players: c.players ?? [], npcs: c.npcs ?? [], battles: (c.battles ?? []).map((b) => ({ ...newBattle(b.name), ...b })),
    maps: (c.maps ?? []).map((m) => ({ ...newMap(m.name), ...m })), pieces: c.pieces ?? [], gallery: c.gallery ?? [],
    notes: c.notes ?? [], boxes: (c.boxes ?? []).map((b) => ({ ...b, notes: b.notes ?? [] })),
    screen: Array.isArray(c.screen) ? c.screen.filter((p) => p && typeof p.id === 'string' && typeof p.kind === 'string') : [],
  };
}

// ---------------------------------------------------------------- battles

export function newBattle(name: string): Battle {
  return { id: uid(), name, combatants: [], round: 1, turn: 0, started: false, log: [], createdAt: Date.now() };
}

export function newCombatant(p: Partial<Combatant> & { name: string }): Combatant {
  return {
    id: uid(), kind: 'creature', initiative: null, initBonus: 0, hp: 0, maxHp: 0, tempHp: 0, ac: null, conditions: [], size: 'medium', ...p,
  };
}

/** Highest initiative first; ties go to the higher bonus, then keep the order they were added. */
export function initiativeOrder(b: Battle): Combatant[] {
  return b.combatants
    .map((c, i) => ({ c, i }))
    .sort((x, y) => (y.c.initiative ?? -Infinity) - (x.c.initiative ?? -Infinity) || y.c.initBonus - x.c.initBonus || x.i - y.i)
    .map((x) => x.c);
}

export function current(b: Battle): Combatant | null {
  const order = initiativeOrder(b);
  return b.started && order.length ? order[Math.min(b.turn, order.length - 1)] : null;
}

/** Start the fight: the first creature in initiative order goes first in round 1. */
export function startBattle(b: Battle): Battle {
  const started = { ...b, started: true, round: 1, turn: 0 };
  return startOfTurn(started);
}

/** A creature at 0 hit points is out of the fight; players (death saves) and NPCs still get their turn. */
function outOfFight(c: Combatant): boolean {
  return c.kind === 'creature' && c.maxHp > 0 && c.hp <= 0;
}

/**
 * Next creature's turn; after the last one, round + 1. Creatures at 0 hit points are skipped.
 * Conditions with a duration count down.
 */
export function nextTurn(b: Battle): Battle {
  const n = b.combatants.length;
  if (!b.started || !n) return b;
  const order = initiativeOrder(b);
  let { turn, round } = b;
  for (let i = 0; i < n; i++) {
    turn += 1;
    if (turn >= n) { turn = 0; round += 1; }
    if (!outOfFight(order[turn])) break;
  }
  return startOfTurn({ ...b, turn, round });
}

export function previousTurn(b: Battle): Battle {
  const n = b.combatants.length;
  if (!b.started || !n) return b;
  if (b.turn > 0) return { ...b, turn: b.turn - 1 };
  return b.round > 1 ? { ...b, turn: n - 1, round: b.round - 1 } : b;
}

function startOfTurn(b: Battle): Battle {
  const who = current(b);
  if (!who) return b;
  const conditions = who.conditions
    .map((c) => (c.rounds === undefined ? c : { ...c, rounds: c.rounds - 1 }))
    .filter((c) => c.rounds === undefined || c.rounds > 0);
  return { ...b, combatants: b.combatants.map((c) => (c.id === who.id ? { ...c, conditions } : c)) };
}

export function endBattle(b: Battle): Battle {
  return { ...b, started: false, turn: 0 };
}

/** Damage comes off temporary hit points first. */
export function applyDamage(b: Battle, targetId: string, amount: number, sourceId: string | null): Battle {
  if (!(amount > 0)) return b;
  const combatants = b.combatants.map((c) => {
    if (c.id !== targetId) return c;
    const fromTemp = Math.min(c.tempHp, amount);
    return { ...c, tempHp: c.tempHp - fromTemp, hp: Math.max(0, c.hp - (amount - fromTemp)) };
  });
  return { ...b, combatants, log: [...b.log, { id: uid(), round: b.round, sourceId, targetId, amount, kind: 'damage' }] };
}

export function applyHealing(b: Battle, targetId: string, amount: number, sourceId: string | null): Battle {
  if (!(amount > 0)) return b;
  const combatants = b.combatants.map((c) => (c.id === targetId ? { ...c, hp: c.maxHp > 0 ? Math.min(c.maxHp, c.hp + amount) : c.hp + amount } : c));
  return { ...b, combatants, log: [...b.log, { id: uid(), round: b.round, sourceId, targetId, amount, kind: 'heal' }] };
}

export function undoLast(b: Battle): Battle {
  const last = b.log[b.log.length - 1];
  if (!last) return b;
  const sign = last.kind === 'damage' ? 1 : -1;
  const combatants = b.combatants.map((c) => (c.id === last.targetId ? { ...c, hp: Math.max(0, c.hp + sign * last.amount) } : c));
  return { ...b, combatants, log: b.log.slice(0, -1) };
}

/** Damage dealt by each combatant: per round and in total (healing is not counted as damage). */
export function damageDealt(b: Battle): { rounds: number[]; rows: { id: string | null; name: string; byRound: number[]; total: number }[] } {
  const maxRound = Math.max(b.round, ...b.log.map((e) => e.round), 1);
  const rounds = Array.from({ length: maxRound }, (_, i) => i + 1);
  const ids: (string | null)[] = [...b.combatants.map((c) => c.id), ...(b.log.some((e) => e.kind === 'damage' && e.sourceId === null) ? [null] : [])];
  const rows = ids.map((id) => {
    const byRound = rounds.map((r) => b.log.filter((e) => e.kind === 'damage' && e.sourceId === id && e.round === r).reduce((s, e) => s + e.amount, 0));
    const name = id === null ? 'Other (traps, falling…)' : b.combatants.find((c) => c.id === id)?.name ?? '(removed)';
    return { id, name, byRound, total: byRound.reduce((s, x) => s + x, 0) };
  });
  return { rounds, rows };
}

export function damageTaken(b: Battle, id: string): number {
  return b.log.filter((e) => e.kind === 'damage' && e.targetId === id).reduce((s, e) => s + e.amount, 0);
}

// ---------------------------------------------------------------- maps

export function newMap(name: string): BattleMap {
  return { id: uid(), name, cols: 20, rows: 15, gridPx: 70, offsetX: 0, offsetY: 0, showGrid: true, gridColor: '#000000', tokens: [], pieces: [], createdAt: Date.now() };
}

const TOKEN_COLORS = ['#8a3b2a', '#2f6f8f', '#4f7a2e', '#7a4f9a', '#b07a1e', '#2e7a6f', '#9a2f5c'];
export const tokenColor = (i: number) => TOKEN_COLORS[i % TOKEN_COLORS.length];

/** Snap a token's top-left corner to the grid (tiny creatures snap to half squares). */
export function snap(value: number, size: CreatureSize): number {
  const step = size === 'tiny' ? 0.5 : 1;
  return Math.max(0, Math.round(value / step) * step);
}

export function sizeFromText(s: string | undefined): CreatureSize {
  const t = (s ?? '').trim().toLowerCase();
  if (t.startsWith('t')) return 'tiny';
  if (t.startsWith('s')) return 'small';
  if (t.startsWith('l')) return 'large';
  if (t.startsWith('h')) return 'huge';
  if (t.startsWith('g')) return 'gargantuan';
  return 'medium';
}

// ---------------------------------------------------------------- images in use

/** Every image id the campaign refers to (for export, and to clean up unused images). */
export function imagesUsed(c: Campaign): Set<string> {
  const ids = new Set<string>();
  const add = (x?: string) => { if (x) ids.add(x); };
  add(c.cover);
  for (const p of [...c.players, ...c.npcs]) add(p.image);
  for (const b of c.battles) for (const x of b.combatants) add(x.image);
  for (const m of c.maps) { add(m.image); add(m.drawing); for (const t of m.tokens) add(t.image); for (const p of m.pieces) add(p.image); }
  for (const p of c.pieces) add(p.image);
  for (const g of c.gallery) add(g.image);
  return ids;
}

/** Replace image ids throughout (used on import, so an imported copy never clashes with an existing one). */
function remapImages(c: Campaign, map: Map<string, string>): Campaign {
  const r = (x?: string) => (x && map.has(x) ? map.get(x) : x);
  return {
    ...c,
    cover: r(c.cover),
    players: c.players.map((p) => ({ ...p, image: r(p.image) })),
    npcs: c.npcs.map((p) => ({ ...p, image: r(p.image) })),
    battles: c.battles.map((b) => ({ ...b, combatants: b.combatants.map((x) => ({ ...x, image: r(x.image) })) })),
    maps: c.maps.map((m) => ({ ...m, image: r(m.image), drawing: r(m.drawing), tokens: m.tokens.map((t) => ({ ...t, image: r(t.image) })), pieces: m.pieces.map((p) => ({ ...p, image: r(p.image)! })) })),
    pieces: c.pieces.map((p) => ({ ...p, image: r(p.image)! })),
    gallery: c.gallery.map((g) => ({ ...g, image: r(g.image)! })),
  };
}

// ---------------------------------------------------------------- export / import

export const CAMPAIGN_FORMAT = 'hearthsheet-campaign';
const extOf = (type: string) => ({ 'image/png': 'png', 'image/jpeg': 'jpg', 'image/gif': 'gif', 'image/webp': 'webp', 'image/svg+xml': 'svg', 'image/avif': 'avif', 'image/bmp': 'bmp' })[type] ?? 'bin';
const typeOf = (name: string) => ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' })[name.split('.').pop()?.toLowerCase() ?? ''] ?? 'application/octet-stream';

/** One .zip: campaign.json plus images/<id>.<ext>. */
export function exportCampaign(c: Campaign, images: StoredImage[]): Uint8Array {
  const used = imagesUsed(c);
  const files: Record<string, Uint8Array> = {};
  const manifest: { id: string; name: string; file: string }[] = [];
  for (const img of images) {
    if (!used.has(img.id)) continue;
    const file = `images/${img.id}.${extOf(img.type)}`;
    files[file] = new Uint8Array(img.data);
    manifest.push({ id: img.id, name: img.name, file });
  }
  files['campaign.json'] = strToU8(JSON.stringify({ format: CAMPAIGN_FORMAT, version: 1, exportedAt: new Date().toISOString(), images: manifest, campaign: c }, null, 1));
  // Images are already compressed; only the JSON is worth deflating.
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, [v, { level: k.endsWith('.json') ? 6 : 0 }]])) as Parameters<typeof zipSync>[0]);
}

/** Read an exported campaign. The copy gets new ids, so importing twice gives two campaigns. */
export function importCampaign(data: Uint8Array): { campaign: Campaign; images: StoredImage[] } {
  let files: Record<string, Uint8Array>;
  try { files = unzipSync(data); } catch { throw new Error('This is not a Hearthsheet campaign file (it is not a .zip).'); }
  const json = files['campaign.json'];
  if (!json) throw new Error('This .zip has no campaign.json, so it is not a Hearthsheet campaign.');
  const parsed = JSON.parse(strFromU8(json)) as { format?: string; images?: { id: string; name: string; file: string }[]; campaign: Campaign };
  if (parsed.format !== CAMPAIGN_FORMAT || !parsed.campaign) throw new Error('campaign.json is not a Hearthsheet campaign.');
  const idMap = new Map<string, string>();
  const images: StoredImage[] = [];
  for (const m of parsed.images ?? []) {
    const bytes = files[m.file];
    if (!bytes) continue;
    const id = uid();
    idMap.set(m.id, id);
    images.push({ id, name: m.name, type: typeOf(m.file), data: bytes.slice().buffer });
  }
  const c = remapImages(normalizeCampaign(parsed.campaign), idMap);
  // New ids for the characters too, keeping battle entries and map tokens pointing at them.
  const people = new Map([...c.players, ...c.npcs].map((p) => [p.id, uid()]));
  const ref = (x?: string) => (x && people.has(x) ? people.get(x) : x);
  return {
    campaign: {
      ...c, id: uid(), updatedAt: Date.now(),
      players: c.players.map((p) => ({ ...p, id: people.get(p.id)! })),
      npcs: c.npcs.map((p) => ({ ...p, id: people.get(p.id)! })),
      battles: c.battles.map((b) => ({ ...b, combatants: b.combatants.map((x) => ({ ...x, refId: ref(x.refId) })) })),
      maps: c.maps.map((m) => ({ ...m, tokens: m.tokens.map((t) => ({ ...t, refId: ref(t.refId) })) })),
    },
    images,
  };
}

// ---------------------------------------------------------------- DM Screen

export const PIN_LABEL: Record<ScreenPinKind, string> = {
  note: 'Note', tracker: 'Tracker', roll: 'Dice roll', picture: 'Picture', campaignNote: 'Campaign note', party: 'Party at a glance',
};

export function newPin(kind: ScreenPinKind, title: string, ref = ''): ScreenPin {
  const id = uid();
  switch (kind) {
    case 'note': return { id, kind, title, text: '' };
    case 'tracker': return { id, kind, title, value: 0, max: 0 };
    case 'roll': return { id, kind, title, expr: ref || '1d20' };
    case 'picture': return { id, kind, title, galleryId: ref };
    case 'campaignNote': return { id, kind, title, noteId: ref };
    case 'party': return { id, kind, title };
  }
}

/** Move a pin one place up (-1) or down (+1). */
export function movePin(pins: ScreenPin[], id: string, by: -1 | 1): ScreenPin[] {
  const i = pins.findIndex((p) => p.id === id);
  const j = i + by;
  if (i < 0 || j < 0 || j >= pins.length) return pins;
  const next = [...pins];
  [next[i], next[j]] = [next[j], next[i]];
  return next;
}
