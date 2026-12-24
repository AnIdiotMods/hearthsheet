// Local persistence in IndexedDB: imported compendium files (stored as the
// original XML text) and characters (XML plus app-only state).

import type { CompendiumFile } from '../model/compendium';
import { CharacterRecord, emptyAppState } from '../model/character';
import { decodeText, pickFiles, saveBinaryFile, saveTextFile } from '../platform';
import { Campaign, StoredImage, normalizeCampaign } from '../model/campaign';
import type { RuleArticle } from '../model/rules';

const DB_NAME = 'hearthsheet';
const VERSION = 3;

let dbp: Promise<IDBDatabase> | null = null;
let onBlocked: (message: string) => void = () => {};
/** Where to say that another tab with an older version is holding the data (the load waits for it). */
export function setBlockedHandler(fn: (message: string) => void) { onBlocked = fn; }

function open(): Promise<IDBDatabase> {
  if (!dbp) {
    dbp = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('files')) db.createObjectStore('files', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('characters')) db.createObjectStore('characters', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('fonts')) db.createObjectStore('fonts', { keyPath: 'id' });
        // Version 3: campaigns, their images, imported rulebooks and notes on encyclopedia articles.
        for (const name of ['campaigns', 'images', 'rulebooks', 'ruleNotes']) {
          if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' });
        }
      };
      // An older copy of Hearthsheet open in another tab or window keeps the data at its version;
      // this one waits until it is closed, and says so instead of loading forever.
      req.onblocked = () => onBlocked('Hearthsheet is open in another tab or window with an older version, so your data can’t be updated yet. Close the other one; this window then loads by itself.');
      req.onsuccess = () => {
        const db = req.result;
        // A newer version opened elsewhere: let it update the data, and start again on the next use.
        db.onversionchange = () => { db.close(); dbp = null; };
        resolve(db);
      };
      req.onerror = () => { dbp = null; reject(req.error); };
    });
  }
  return dbp;
}

async function tx<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open();
  return new Promise((resolve, reject) => {
    const t = db.transaction(store, mode);
    const r = fn(t.objectStore(store));
    t.oncomplete = () => resolve(r.result);
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export const newId = () => crypto.randomUUID();

export async function listFiles(): Promise<CompendiumFile[]> {
  const all = await tx<CompendiumFile[]>('files', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => a.importedAt - b.importedAt);
}
export const putFile = (f: CompendiumFile) => tx('files', 'readwrite', (s) => s.put(f));
export const deleteFile = (id: string) => tx('files', 'readwrite', (s) => s.delete(id));

export async function listCharacters(): Promise<CharacterRecord[]> {
  const all = await tx<CharacterRecord[]>('characters', 'readonly', (s) => s.getAll());
  return all.map((r) => ({ ...r, app: { ...emptyAppState(), ...r.app } })).sort((a, b) => b.updatedAt - a.updatedAt);
}
/** A font file the user imported (TTF, OTF, WOFF or WOFF2). */
export interface StoredFont { id: string; name: string; fileName: string; data: ArrayBuffer; addedAt: number }
export async function listFonts(): Promise<StoredFont[]> {
  const all = await tx<StoredFont[]>('fonts', 'readonly', (s) => s.getAll());
  return all.sort((a, b) => a.addedAt - b.addedAt);
}
export const putFont = (f: StoredFont) => tx('fonts', 'readwrite', (s) => s.put(f));
export const deleteFont = (id: string) => tx('fonts', 'readwrite', (s) => s.delete(id));

export const putCharacter = (r: CharacterRecord) => tx('characters', 'readwrite', (s) => s.put(r));

// ---- campaigns and the images they use
export async function listCampaigns(): Promise<Campaign[]> {
  const all = await tx<Campaign[]>('campaigns', 'readonly', (s) => s.getAll());
  return all.map((c) => normalizeCampaign(c)).sort((a, b) => b.updatedAt - a.updatedAt);
}
export const putCampaign = (c: Campaign) => tx('campaigns', 'readwrite', (s) => s.put(c));
export const deleteCampaign = (id: string) => tx('campaigns', 'readwrite', (s) => s.delete(id));
export const getImage = (id: string) => tx<StoredImage | undefined>('images', 'readonly', (s) => s.get(id));
export const putImage = (img: StoredImage) => tx('images', 'readwrite', (s) => s.put(img));
export const deleteImage = (id: string) => tx('images', 'readwrite', (s) => s.delete(id));
export async function getImages(ids: Iterable<string>): Promise<StoredImage[]> {
  const out: StoredImage[] = [];
  for (const id of ids) { const img = await getImage(id); if (img) out.push(img); }
  return out;
}

// ---- encyclopedia: imported rulebooks and notes on articles
export interface StoredRulebook { id: string; name: string; fileName: string; articles: RuleArticle[]; importedAt: number }
export const listRulebooks = () => tx<StoredRulebook[]>('rulebooks', 'readonly', (s) => s.getAll());
export const putRulebook = (b: StoredRulebook) => tx('rulebooks', 'readwrite', (s) => s.put(b));
export const deleteRulebook = (id: string) => tx('rulebooks', 'readwrite', (s) => s.delete(id));
export interface RuleNote { id: string; text: string; updatedAt: number }
export const listRuleNotes = () => tx<RuleNote[]>('ruleNotes', 'readonly', (s) => s.getAll());
export const putRuleNote = (n: RuleNote) => tx<unknown>('ruleNotes', 'readwrite', (s) => (n.text.trim() ? s.put(n) : s.delete(n.id)) as IDBRequest<unknown>);
export const deleteCharacter = (id: string) => tx('characters', 'readwrite', (s) => s.delete(id));

// ---- small settings in localStorage (may be unavailable; never required)
export function loadSetting<T>(key: string, fallback: T): T {
  try {
    const v = localStorage.getItem(`hearthsheet.${key}`);
    return v ? { ...fallback, ...JSON.parse(v) } : fallback;
  } catch { return fallback; }
}
export function saveSetting(key: string, value: unknown) {
  try { localStorage.setItem(`hearthsheet.${key}`, JSON.stringify(value)); } catch { /* ignore */ }
}

// ---- file helpers (native dialogs in the app, file inputs and downloads in a browser)
const extensionsOf = (accept: string) => [...new Set(accept.split(',').map((x) => x.trim()).filter((x) => x.startsWith('.')).map((x) => x.slice(1).toLowerCase()))];

export async function readFiles(accept: string, multiple = true): Promise<{ name: string; text: string }[]> {
  const files = await pickFiles('XML files', extensionsOf(accept), multiple);
  return files.map((f) => ({ name: f.name, text: decodeText(f.data) }));
}

export async function readBinaryFiles(accept: string, multiple = true): Promise<{ name: string; data: ArrayBuffer }[]> {
  const files = await pickFiles('Fonts', extensionsOf(accept), multiple);
  return files.map((f) => ({ name: f.name, data: f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength) as ArrayBuffer }));
}

/** Pick image files (any common picture format). */
export async function readImages(multiple = true): Promise<StoredImage[]> {
  const files = await pickFiles('Images', ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg', 'avif', 'bmp'], multiple);
  const typeOf = (n: string) => ({ png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml', avif: 'image/avif', bmp: 'image/bmp' })[n.split('.').pop()?.toLowerCase() ?? ''] ?? 'image/png';
  return files.map((f) => ({ id: newId(), name: f.name, type: typeOf(f.name), data: f.data.buffer.slice(f.data.byteOffset, f.data.byteOffset + f.data.byteLength) as ArrayBuffer }));
}

/** Pick one or more files of any listed kind, as bytes. */
export async function readAnyFiles(label: string, extensions: string[], multiple = true): Promise<{ name: string; data: Uint8Array }[]> {
  return pickFiles(label, extensions, multiple);
}

/** Save bytes to a file; returns false when the player cancels the save dialog. */
export const downloadBinary = (fileName: string, data: Uint8Array, label: string, extension: string, type: string): Promise<boolean> => saveBinaryFile(fileName, data, label, extension, type);

/** Save text to a file; returns false when the player cancels the save dialog. */
export const downloadText = (fileName: string, text: string): Promise<boolean> => saveTextFile(fileName, text);

export const safeFileName = (s: string) => s.replace(/[\\/:*?"<>|]+/g, '_').trim() || 'export';
