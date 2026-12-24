import { useCallback, useEffect, useMemo, useState } from 'react';
import { PRESET_ACCENTS, Theme, ThemeMode, applyTheme, customFontFamily, defaultTheme, effectiveMode, textContrast } from './theme';
import { buildLibrary, CompendiumFile, lookup } from '../model/compendium';
import { Character, CharacterRecord } from '../model/character';
import { defaultOptions, RulesOptions } from '../rules/derive';
import { naturalD20, roll as rollDice, RollResult } from '../rules/dice';
import * as db from '../store/db';
import { setRejectedFilesHandler } from '../platform';
import srdSample from '../srd/srd-sample.xml?raw';
import { AppContext, Field, RollChip, useApp } from './common';
import { CompendiumView } from './CompendiumView';
import { CharactersView, newRecord } from './CharactersView';
import { Sheet } from './Sheet';
import { CreatorView } from './Creator';
import { CampaignsView } from './campaign/CampaignsView';
import { RulesView } from './Rules';
import { CookieButton, CookieDrawing, CookieState } from './Cookie';
import { Img, addImages, forgetImage } from './images';
import { DialogHost, ask, choose, tell } from './dialogs';
import {
  APP_VERSION, BUG_REPORT_URL, CAN_CHECK_UPDATES, DONATE_URL, IS_SINGLE_FILE, LaunchState, UpdateInfo, appDetails, checkForUpdate,
  countLaunch, openExternal,
} from '../app-info';
import { characterFileProblem, compendiumFileProblem } from '../model/filecheck';
import { HOMEBREW_FILE_NAME, HOMEBREW_ID, CreatorKind, emptyHomebrewXml, entryName, kindOf, nameClash, removeEntry, upsertEntry } from '../model/homebrew';
import type { XElement } from '../xml/xml';

type View = 'characters' | 'campaigns' | 'compendium' | 'rules' | 'creator' | 'dice' | 'settings';
/** Sorts after every imported file, so homebrew wins over same-named entries. */
const HOMEBREW_ORDER = 8.64e15;
/** Launches are counted once per page load, even if React mounts the app twice in development. */
let launchCounted = false;

interface UpdateSettings { skip: string }

/** Ask whether to install (desktop) or download (phones) a newer version, and do it. */
async function offerUpdate(u: UpdateInfo, progress: (msg: string | null) => void, manual: boolean): Promise<void> {
  const settings = db.loadSetting<UpdateSettings>('updates', { skip: '' });
  if (!manual && settings.skip === u.version) return;
  const notes = u.notes.trim() ? `\n\n${u.notes.trim().slice(0, 600)}` : '';
  const pick = await choose(`Hearthsheet ${u.version} is available. You have ${APP_VERSION}.${u.kind === 'install'
    ? ' It installs over this version and keeps all your characters, campaigns and compendiums.'
    : IS_SINGLE_FILE ? ' Download the new HTML file and open it in this same browser; your characters, campaigns and compendiums stay in the browser.'
    : ' Download it and install it over this version; your characters, campaigns and compendiums stay.'}${notes}`, [
    { label: 'Skip this version', value: 'skip' },
    { label: 'Later', value: 'later' },
    { label: u.kind === 'install' ? 'Update now' : 'Download', value: 'go', primary: true },
  ], { title: 'Update available' });
  if (pick === 'skip') { db.saveSetting('updates', { skip: u.version }); return; }
  if (pick !== 'go') return;
  if (u.kind === 'download') { await openExternal(u.url); return; }
  try {
    progress('Downloading the update…');
    await u.install((done, total) => progress(total ? `Downloading the update… ${Math.round((done / total) * 100)}%` : `Downloading the update… ${(done / 1048576).toFixed(1)} MB`));
    progress('Restarting…');
  } catch (e) {
    progress(null);
    await tell(`The update could not be installed: ${e}`);
  }
}

export function App() {
  const [view, setView] = useState<View>('characters');
  const [files, setFiles] = useState<CompendiumFile[]>([]);
  const [records, setRecords] = useState<CharacterRecord[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const [options, setOptions] = useState<RulesOptions>(() => ({ multiclassRounding: db.loadSetting('rules', defaultOptions).multiclassRounding }));
  const [log, setLog] = useState<RollResult[]>([]);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [cookie, setCookieState] = useState<CookieState>(() => db.loadSetting('cookie', { count: 0 } as CookieState));
  const setCookie = (c: CookieState) => { setCookieState(c); db.saveSetting('cookie', c); };
  const clickCookie = () => setCookieState((c) => { const n = { ...c, count: c.count + 1 }; db.saveSetting('cookie', n); return n; });
  const [error, setError] = useState<string | null>(null);
  useEffect(() => { setRejectedFilesHandler((m) => setError(m)); db.setBlockedHandler((m) => setError(m)); }, []);
  /** Run an import; a failure (an unreadable file, a full disk) is shown instead of failing silently. */
  const guarded = (what: string, fn: () => Promise<void>) => () => fn().catch((e) => setError(`Could not import ${what}: ${(e as Error)?.message ?? e}`));

  const [updateStatus, setUpdateStatus] = useState<string | null>(null);
  // Every 10th launch: a gentle donation reminder, until the player says not to show it again.
  // A little later, in the installed app: a quiet check for a newer version.
  useEffect(() => {
    if (launchCounted) return;
    launchCounted = true;
    const { next, remind } = countLaunch(db.loadSetting<LaunchState>('launches', { opens: 0, neverAskDonate: false }));
    db.saveSetting('launches', next);
    if (remind) {
      void choose('Thank you for using Hearthsheet! It is free and made in spare time. If it helps your games, a small donation keeps it going.', [
        { label: 'Do not show again', value: 'never' },
        { label: 'Not now', value: 'later' },
        { label: 'Donate', value: 'donate', primary: true },
      ], { title: 'Support Hearthsheet' }).then((v) => {
        if (v === 'donate') void openExternal(DONATE_URL);
        if (v === 'never') db.saveSetting('launches', { ...db.loadSetting<LaunchState>('launches', next), neverAskDonate: true });
      });
    }
    if (CAN_CHECK_UPDATES()) {
      const t = window.setTimeout(() => {
        checkForUpdate().then((u) => (u ? offerUpdate(u, setUpdateStatus, false) : undefined)).catch(() => { /* offline: try next launch */ });
      }, 4000);
      return () => window.clearTimeout(t);
    }
  }, []);

  useEffect(() => {
    Promise.all([db.listFiles(), db.listCharacters()])
      .then(([f, c]) => { setFiles(f); setRecords(c); })
      .catch((e) => setError(`Could not open local storage: ${e}`));
  }, []);

  const [theme, setThemeState] = useState<Theme>(() => db.loadSetting('theme', defaultTheme));
  const setTheme = (t: Theme) => { setThemeState(t); db.saveSetting('theme', t); };
  useEffect(() => {
    applyTheme(theme);
    if (theme.mode !== 'system' || typeof matchMedia === 'undefined') return;
    const mq = matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => applyTheme(theme);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [theme]);

  // Imported fonts: registered with the browser's font API so they can be chosen like any other font.
  const [fonts, setFonts] = useState<db.StoredFont[]>([]);
  const registerFont = async (f: db.StoredFont) => {
    const face = new FontFace(customFontFamily(f.id), f.data.slice(0));
    await face.load();
    document.fonts.add(face);
  };
  useEffect(() => {
    db.listFonts().then(async (list) => {
      const ok: db.StoredFont[] = [];
      for (const f of list) { try { await registerFont(f); ok.push(f); } catch { /* unreadable font: skip */ } }
      setFonts(ok);
    }).catch(() => {});
  }, []);
  const importFont = async () => {
    const picked = await db.readBinaryFiles('.ttf,.otf,.woff,.woff2,font/ttf,font/otf,font/woff,font/woff2');
    for (const p of picked) {
      const f: db.StoredFont = { id: db.newId(), name: p.name.replace(/\.(ttf|otf|woff2?)$/i, '').replace(/[-_]+/g, ' '), fileName: p.name, data: p.data, addedAt: Date.now() };
      try {
        await registerFont(f);
      } catch {
        setError(`${p.name} could not be read as a font. Use a TTF, OTF, WOFF or WOFF2 file.`);
        continue;
      }
      await db.putFont(f);
      setFonts((fs) => [...fs, f]);
      setTheme({ ...theme, font: `custom:${f.id}` });
      toast(`Font “${f.name}” imported and selected`);
    }
  };
  const removeFont = async (f: db.StoredFont) => {
    await db.deleteFont(f.id);
    setFonts((fs) => fs.filter((x) => x.id !== f.id));
  };

  const lib = useMemo(() => buildLibrary(files), [files]);
  const rules = useMemo<RulesOptions>(() => ({
    ...options,
    classLookup: (n: string) => lookup(lib, 'class', n)?.el,
    spellLookup: (n: string) => lookup(lib, 'spell', n)?.el,
  }), [options, lib]);

  const homebrewFile = files.find((f) => f.id === HOMEBREW_ID);
  const writeHomebrew = async (xml: string) => {
    const f: CompendiumFile = { id: HOMEBREW_ID, fileName: HOMEBREW_FILE_NAME, xml, importedAt: HOMEBREW_ORDER, enabled: true };
    await db.putFile(f);
    setFiles((fs) => [...fs.filter((x) => x.id !== HOMEBREW_ID), f]);
  };
  const homebrew = {
    xml: homebrewFile?.xml ?? emptyHomebrewXml(),
    /** Save an entry; if another entry already has its name, ask first. Resolves false if cancelled. */
    save: async (e: XElement, previousName?: string) => {
      const xml = homebrewFile?.xml ?? emptyHomebrewXml();
      if (nameClash(xml, e, previousName)
        && !(await ask(`Your homebrew already has a ${kindOf(e) ?? 'entry'} called “${entryName(e)}”. Replace it with this one?`, { ok: 'Replace', danger: true }))) return false;
      await writeHomebrew(upsertEntry(xml, e, previousName));
      return true;
    },
    remove: (kind: CreatorKind, name: string) => writeHomebrew(removeEntry(homebrewFile?.xml ?? emptyHomebrewXml(), kind, name)),
    exportFile: () => exportText(HOMEBREW_FILE_NAME, homebrewFile?.xml ?? emptyHomebrewXml()),
  };

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    window.setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 3500);
  }, []);
  function exportText(fileName: string, text: string) {
    db.downloadText(fileName, text)
      .then((saved) => { if (saved) toast(`Saved ${fileName}`); })
      .catch((e) => setError(`Could not save ${fileName}: ${(e as Error)?.message ?? e}`));
  }

  const roll = useCallback((expr: string, label?: string) => {
    try {
      const r = rollDice(expr, undefined, label);
      setLog((l) => [r, ...l].slice(0, 200));
      const nat = naturalD20(r);
      toast(`${label ? `${label}: ` : ''}${r.total}${nat === 20 ? ' (natural 20!)' : nat === 1 ? ' (natural 1)' : ''}  —  ${r.expression} = ${r.text}`);
      return r;
    } catch (e) {
      toast(String((e as Error).message));
      return null;
    }
  }, [toast]);

  const importCompendiums = async () => {
    const picked = await db.readFiles('.xml,text/xml');
    const added: CompendiumFile[] = [];
    const replaced: string[] = [];
    const skipped: string[] = [];
    const problems: string[] = [];
    for (const p of picked) {
      const wrong = compendiumFileProblem(p.name, p.text);
      if (wrong) { problems.push(`${p.name}: ${wrong}`); continue; }
      if (files.some((x) => x.xml === p.text) || added.some((x) => x.xml === p.text)) { skipped.push(p.name); continue; }
      const old = files.find((x) => x.id !== HOMEBREW_ID && x.fileName === p.name);
      if (old && await ask(`${p.name} is already in your compendium. Replace the old copy with this one, or keep both?`, { ok: 'Replace', cancel: 'Keep both' })) {
        const f: CompendiumFile = { ...old, xml: p.text };
        await db.putFile(f);
        setFiles((fs) => fs.map((x) => (x.id === old.id ? f : x)));
        replaced.push(p.name);
        continue;
      }
      const f: CompendiumFile = { id: db.newId(), fileName: p.name, xml: p.text, importedAt: Date.now() + added.length, enabled: true };
      await db.putFile(f);
      added.push(f);
    }
    if (added.length) setFiles((fs) => [...fs, ...added]);
    const parts = [
      added.length ? `Imported ${added.length} file${added.length > 1 ? 's' : ''}` : '',
      replaced.length ? `replaced ${replaced.join(', ')}` : '',
      skipped.length ? `${skipped.join(', ')} ${skipped.length > 1 ? 'are' : 'is'} already imported` : '',
    ].filter(Boolean);
    if (parts.length) toast(parts.join('; '));
    if (problems.length) setError(problems.join('\n'));
  };
  const loadSample = async () => {
    const f: CompendiumFile = { id: db.newId(), fileName: 'SRD 5.1 sample.xml', xml: srdSample, importedAt: Date.now(), enabled: true };
    await db.putFile(f);
    setFiles((fs) => [...fs, f]);
  };
  const toggleFile = async (f: CompendiumFile) => {
    const n = { ...f, enabled: !f.enabled };
    await db.putFile(n);
    setFiles((fs) => fs.map((x) => (x.id === f.id ? n : x)));
  };
  const removeFile = async (f: CompendiumFile) => {
    if (!(await ask(`Remove ${f.fileName} from the compendium? Characters keep their own copies of anything they use.`, { ok: 'Remove', danger: true }))) return;
    await db.deleteFile(f.id);
    setFiles((fs) => fs.filter((x) => x.id !== f.id));
  };

  const saveRecord = useCallback((r: CharacterRecord) => {
    setRecords((rs) => [r, ...rs.filter((x) => x.id !== r.id)]);
    db.putCharacter(r).catch((e) => setError(`Saving failed: ${e}`));
  }, []);
  const createCharacter = (c: Character) => {
    const r = newRecord(c, db.newId());
    saveRecord(r);
    setOpenId(r.id);
  };
  const importCharacters = async () => {
    const picked = await db.readFiles('.xml,text/xml');
    let count = 0;
    const warnings: string[] = [];
    for (const p of picked) {
      const wrong = characterFileProblem(p.name, p.text);
      if (wrong) { warnings.push(`${p.name}: ${wrong}`); continue; }
      try {
        const res = Character.parseAll(p.text);
        warnings.push(...res.warnings.map((w) => `${p.name}: ${w}`));
        for (const c of res.characters) { saveRecord(newRecord(c, db.newId())); count++; }
        if (!res.characters.length) warnings.push(`${p.name}: no characters found`);
      } catch (e) {
        warnings.push(`${p.name}: ${(e as Error).message}`);
      }
    }
    toast(`Imported ${count} character${count === 1 ? '' : 's'}${warnings.length ? ` with ${warnings.length} warning(s)` : ''}`);
    if (warnings.length) setError(warnings.slice(0, 20).join('\n'));
  };
  const exportCharacter = (r: CharacterRecord) => {
    const c = Character.parse(r.xml);
    exportText(`${db.safeFileName(c.name)}.xml`, c.serialize());
  };
  const deleteCharacter = async (r: CharacterRecord) => {
    await db.deleteCharacter(r.id);
    setRecords((rs) => rs.filter((x) => x.id !== r.id));
  };
  const duplicate = (r: CharacterRecord) => {
    const c = Character.parse(r.xml);
    c.name = `${c.name} (copy)`;
    // A deep copy: the sheet changes its tracking state in place, so sharing it would tie the two.
    saveRecord({ ...newRecord(c, db.newId()), app: structuredClone(r.app) });
  };

  const openRecord = records.find((r) => r.id === openId);
  const setOpt = (o: RulesOptions) => { const { classLookup: _a, spellLookup: _b, ...plain } = o; void _a; void _b; setOptions(plain); db.saveSetting('rules', plain); };

  return (
    <AppContext.Provider value={{ lib, options: rules, roll, log, toast, homebrew, exportText }}>
      <div className="app">
        <nav className="topbar">
          <CookieButton cookie={cookie} onClick={clickCookie} />
          <span className="brand">Hearthsheet</span>
          {(['characters', 'campaigns', 'compendium', 'rules', 'creator', 'dice', 'settings'] as View[]).map((v) => (
            <button key={v} className={view === v ? 'active' : ''} onClick={() => { if (v !== 'characters' || view === 'characters') setOpenId(null); setView(v); }}>
              {{ characters: 'Characters', campaigns: 'Campaigns', compendium: 'Compendium', rules: 'Rules', creator: 'Creator', dice: 'Dice', settings: 'Settings' }[v]}
            </button>
          ))}
        </nav>
        <main>
          {error && <div className="error-bar"><pre>{error}</pre><button className="icon" onClick={() => setError(null)}>×</button></div>}
          {view === 'characters' && !openRecord && <div className="mobile-brand"><CookieButton cookie={cookie} onClick={clickCookie} /><span className="brand">Hearthsheet</span></div>}
          {view === 'characters' && (openRecord
            ? <Sheet key={openRecord.id} record={openRecord} onSave={saveRecord} onBack={() => setOpenId(null)} onExport={exportCharacter} />
            : <CharactersView records={records} onOpen={(r) => setOpenId(r.id)} onCreate={createCharacter} onImport={guarded('characters', importCharacters)}
                onExport={exportCharacter} onDelete={deleteCharacter} onDuplicate={duplicate} />)}
          {view === 'campaigns' && <CampaignsView characters={records} />}
          {view === 'rules' && <RulesView />}
          {view === 'compendium' && <CompendiumView files={files} onImport={guarded('the compendium file', importCompendiums)} onLoadSample={loadSample} onToggle={toggleFile} onRemove={removeFile} />}
          {view === 'creator' && <CreatorView />}
          {view === 'dice' && <DiceView />}
          {view === 'settings' && <SettingsView options={options} setOptions={setOpt} theme={theme} setTheme={setTheme}
            fonts={fonts} onImportFont={importFont} onRemoveFont={removeFont} cookie={cookie} setCookie={setCookie} onUpdateStatus={setUpdateStatus} />}
        </main>
        {(updateStatus ?? toastMsg) && <div className="toast" role="status">{updateStatus ?? toastMsg}</div>}
        <DialogHost />
      </div>
    </AppContext.Provider>
  );
}

function DiceView() {
  const { roll, log } = useApp();
  const [expr, setExpr] = useState('1d20');
  return (
    <div className="dice">
      <h1>Dice</h1>
      <form className="row" onSubmit={(e) => { e.preventDefault(); roll(expr); }}>
        <input value={expr} onChange={(e) => setExpr(e.target.value)} aria-label="Dice expression" />
        <button className="primary">Roll</button>
      </form>
      <p className="muted small">Examples: 2d6+3, 1d20+5 adv, 1d20 dis, 4d6kh3, d%</p>
      <div className="row wrap">
        {['1d4', '1d6', '1d8', '1d10', '1d12', '1d20', '1d100', '1d20 adv', '1d20 dis'].map((d) => <RollChip key={d} expr={d} />)}
      </div>
      <ul className="roll-log">
        {log.map((r, i) => (
          <li key={i}>
            <b className="total">{r.total}</b>
            <span>{r.label && <b>{r.label}: </b>}{r.expression}</span>
            <span className="muted small">{r.text}</span>
            <span className="muted small">{new Date(r.at).toLocaleTimeString()}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ColorSetting({ label, hint, value, fallback, onChange, presets, mode }: {
  label: string; hint: string; value: string | null; fallback: string; onChange: (v: string | null) => void; presets?: string[]; mode: ThemeMode;
}) {
  const ratio = value ? textContrast(value, mode) : null;
  return (
    <div className="setting-row">
      <div><b>{label}</b><div className="muted small">{hint}</div></div>
      <div>
        <div className="swatches">
          {presets?.map((p) => <button key={p} className={`swatch ${value === p ? 'active' : ''}`} style={{ background: p }} title={p} aria-label={`Use ${p}`} onClick={() => onChange(p)} />)}
          <input type="color" value={value ?? fallback} onChange={(e) => onChange(e.target.value)} aria-label={`Pick ${label.toLowerCase()}`} />
          <button className="small" disabled={!value} onClick={() => onChange(null)}>Default</button>
        </div>
        {ratio !== null && ratio < 4.5 && !presets && (
          <p className="danger small">This color may be hard to read on the current background (contrast {ratio.toFixed(1)}:1; 4.5:1 or more is recommended).</p>
        )}
      </div>
    </div>
  );
}

interface FontProps { fonts: db.StoredFont[]; onImportFont: () => void; onRemoveFont: (f: db.StoredFont) => Promise<void> }

function AppearanceSettings({ theme, setTheme, fonts, onImportFont, onRemoveFont }: { theme: Theme; setTheme: (t: Theme) => void } & FontProps) {
  const dark = effectiveMode(theme.mode) === 'dark';
  return (
    <section className="panel">
      <h3>Appearance</h3>
      <div className="setting-row">
        <div><b>Mode</b><div className="muted small">“System” follows your Windows setting.</div></div>
        <div className="row">
          {(['system', 'light', 'dark'] as ThemeMode[]).map((m) => (
            <label key={m} className="radio"><input type="radio" checked={theme.mode === m} onChange={() => setTheme({ ...theme, mode: m })} />{{ system: 'System', light: 'Light', dark: 'Dark' }[m]}</label>
          ))}
        </div>
      </div>
      <ColorSetting label="Primary color" hint="Buttons, active tabs and highlights." value={theme.accent} fallback={dark ? '#d9765c' : '#8a3b2a'}
        presets={PRESET_ACCENTS} mode={theme.mode} onChange={(v) => setTheme({ ...theme, accent: v })} />
      <ColorSetting label="Text color" hint="The main lettering." value={theme.text} fallback={dark ? '#ece6dd' : '#23201c'}
        mode={theme.mode} onChange={(v) => setTheme({ ...theme, text: v })} />
      <ColorSetting label="Secondary text color" hint="Labels, headings and hints." value={theme.secondary} fallback={dark ? '#a39a8e' : '#6f675d'}
        mode={theme.mode} onChange={(v) => setTheme({ ...theme, secondary: v })} />
      <div className="setting-row">
        <div><b>Font</b><div className="muted small">OpenDyslexic is designed to be easier to read for people with dyslexia.</div></div>
        <div>
          <div className="row wrap">
            <label className="radio"><input type="radio" checked={theme.font === 'default'} onChange={() => setTheme({ ...theme, font: 'default' })} />Standard</label>
            <label className="radio" style={{ fontFamily: 'OpenDyslexic' }}><input type="radio" checked={theme.font === 'dyslexic'} onChange={() => setTheme({ ...theme, font: 'dyslexic' })} />OpenDyslexic</label>
            {fonts.map((f) => (
              <span key={f.id} className="row font-choice">
                <label className="radio" style={{ fontFamily: `"${customFontFamily(f.id)}"` }}>
                  <input type="radio" checked={theme.font === `custom:${f.id}`} onChange={() => setTheme({ ...theme, font: `custom:${f.id}` })} />{f.name}
                </label>
                <button className="link danger small" aria-label={`Remove font ${f.name}`} onClick={async () => {
                  if (!(await ask(`Remove the font “${f.name}”?`, { ok: 'Remove', danger: true }))) return;
                  if (theme.font === `custom:${f.id}`) setTheme({ ...theme, font: 'default' });
                  void onRemoveFont(f);
                }}>remove</button>
              </span>
            ))}
          </div>
          <p><button className="small" onClick={onImportFont}>Import font…</button> <span className="muted small">TTF, OTF, WOFF or WOFF2 files. Fonts are kept on this computer.</span></p>
        </div>
      </div>
      <div className="setting-row">
        <div><b>Corners</b><div className="muted small">Sharp edges make every box, button and field square.</div></div>
        <div className="row">
          <label className="radio"><input type="radio" checked={theme.corners !== 'sharp'} onChange={() => setTheme({ ...theme, corners: 'rounded' })} />Rounded</label>
          <label className="radio"><input type="radio" checked={theme.corners === 'sharp'} onChange={() => setTheme({ ...theme, corners: 'sharp' })} />Sharp</label>
        </div>
      </div>
      <div className="setting-row">
        <div><b>Text size</b><div className="muted small">Scales the whole window.</div></div>
        <div className="row">
          <input type="range" min={80} max={140} step={5} value={theme.scale} onChange={(e) => setTheme({ ...theme, scale: +e.target.value })} aria-label="Text size" />
          <span>{theme.scale}%</span>
        </div>
      </div>
      <div className="setting-row">
        <div><b>Preview</b></div>
        <div className="theme-preview">
          <button className="primary">Primary button</button>
          <button>Button</button>
          <span>Text <span className="muted">secondary text</span></span>
          <span className="tag">tag</span>
        </div>
      </div>
      <p><button className="small" onClick={() => setTheme(defaultTheme)}>Reset appearance</button></p>
    </section>
  );
}

function SettingsView({ options, setOptions, theme, setTheme, cookie, setCookie, onUpdateStatus, ...fontProps }: {
  options: RulesOptions; setOptions: (o: RulesOptions) => void; theme: Theme; setTheme: (t: Theme) => void;
  cookie: CookieState; setCookie: (c: CookieState) => void; onUpdateStatus: (msg: string | null) => void;
} & FontProps) {
  const { toast } = useApp();
  const [launches, setLaunches] = useState(() => db.loadSetting<LaunchState>('launches', { opens: 0, neverAskDonate: false }));
  const [checking, setChecking] = useState<string | null>(null);
  const checkNow = async () => {
    setChecking('Checking…');
    try {
      const u = await checkForUpdate();
      setChecking(u ? `Version ${u.version} is available.` : 'You have the newest version.');
      if (u) await offerUpdate(u, onUpdateStatus, true);
    } catch (e) {
      setChecking(`Could not check for updates (${e instanceof Error ? e.message : e}). Check your internet connection.`);
    }
  };
  const copyDetails = async () => {
    try { await navigator.clipboard.writeText(appDetails()); toast('Copied the app details.'); } catch { toast('Could not copy; select the text and copy it instead.'); }
  };
  return (
    <div className="settings">
      <h1>Settings</h1>
      <AppearanceSettings theme={theme} setTheme={setTheme} {...fontProps} />
      <section className="panel">
        <h3>Rules</h3>
        <Field label="Multiclass spell slot rounding for half casters">
          <select value={options.multiclassRounding} onChange={(e) => setOptions({ ...options, multiclassRounding: e.target.value as RulesOptions['multiclassRounding'] })}>
            <option value="2014">Round down (2014 rules)</option>
            <option value="2024">Round up (2024 rules)</option>
          </select>
        </Field>
      </section>
      <section className="panel">
        <h3>Cookie</h3>
        <div className="setting-row">
          <div><b>Clicks</b><div className="muted small">Every click on the cookie beside “Hearthsheet”.</div></div>
          <div className="row wrap">
            <span className="cookie-count" aria-live="polite">You have clicked the cookie <b>{cookie.count.toLocaleString()}</b> time{cookie.count === 1 ? '' : 's'}.</span>
            <button className="small" disabled={!cookie.count} onClick={async () => { if (await ask('Set the cookie count back to 0?', { ok: 'Reset', danger: true })) setCookie({ ...cookie, count: 0 }); }}>Reset count</button>
          </div>
        </div>
        <div className="setting-row">
          <div><b>Picture</b><div className="muted small">Swap the cookie for any picture you like.</div></div>
          <div className="row wrap">
            <span className="cookie-button" aria-hidden>{cookie.image ? <Img id={cookie.image} alt="" /> : <CookieDrawing />}</span>
            <button className="small" onClick={async () => {
              const [img] = await addImages(false);
              if (!img) return;
              if (cookie.image) { void db.deleteImage(cookie.image); forgetImage(cookie.image); }
              setCookie({ ...cookie, image: img.id });
            }}>Change picture…</button>
            {cookie.image && <button className="small" onClick={() => { void db.deleteImage(cookie.image!); forgetImage(cookie.image!); setCookie({ count: cookie.count }); }}>Back to the cookie</button>}
          </div>
        </div>
      </section>
      <section className="panel">
        <h3>Support Hearthsheet</h3>
        <div className="setting-row">
          <div><b>Donate</b><div className="muted small">Hearthsheet is free. Donations go to the person who makes it, on Ko-fi.</div></div>
          <div className="row wrap"><button className="primary" onClick={() => void openExternal(DONATE_URL)}>Donate on Ko-fi</button></div>
        </div>
        <div className="setting-row">
          <div><b>Reminder</b><div className="muted small">A short note every 10 times you open the app.</div></div>
          <label className="check"><input type="checkbox" checked={!launches.neverAskDonate}
            onChange={(e) => { const n = { ...db.loadSetting<LaunchState>('launches', launches), neverAskDonate: !e.target.checked }; db.saveSetting('launches', n); setLaunches(n); }} /> Show the donation reminder</label>
        </div>
      </section>
      <section className="panel" id="report-a-bug">
        <h3>Report a bug</h3>
        <p>Something not working, or a rule worked out wrong? Tell us on the bug report form. Say what you did, what you expected and what happened instead; a character or compendium file that shows the problem helps a lot.</p>
        <div className="row wrap">
          <button className="primary" onClick={() => void openExternal(BUG_REPORT_URL)}>Open the bug report form</button>
          <button onClick={copyDetails}>Copy app details</button>
        </div>
        <p className="muted small">Paste these details into the form:</p>
        <pre className="app-details">{appDetails()}</pre>
      </section>
      <section className="panel">
        <h3>Updates</h3>
        <div className="setting-row">
          <div><b>Version</b><div className="muted small">{CAN_CHECK_UPDATES() ? 'Hearthsheet checks for a newer version when it starts.' : 'In a browser you always get the version of the page you opened.'}</div></div>
          <div className="row wrap">
            <span>Hearthsheet {APP_VERSION}{IS_SINGLE_FILE ? ' (single HTML file)' : ''}</span>
            {CAN_CHECK_UPDATES() && <button className="small" disabled={checking === 'Checking…'} onClick={checkNow}>Check for updates</button>}
            {checking && <span className="muted small" aria-live="polite">{checking}</span>}
          </div>
        </div>
      </section>
      <section className="panel">
        <h3>About</h3>
        <p>Hearthsheet is an independent, open-source 5e character manager. It reads and writes the community compendium XML format, so you can use compendium files you already own. It is not affiliated with or endorsed by any other app or publisher.</p>
        <p>The app comes with no game content. The optional sample compendium includes material taken from the System Reference Document 5.1 ("SRD 5.1") by Wizards of the Coast LLC, available at https://dnd.wizards.com/resources/systems-reference-document. The SRD 5.1 is licensed under the Creative Commons Attribution 4.0 International License, available at https://creativecommons.org/licenses/by/4.0/legalcode.</p>
        <p className="muted small">{IS_SINGLE_FILE
          ? 'Your data is kept by this browser, not inside the HTML file: open the file in the same browser to see it again. Moving or renaming the file can start it empty in some browsers, and clearing the browser\'s site data deletes it, so export characters, campaigns and compendiums to back them up.'
          : 'Your data is stored only on this computer. Export characters and compendiums to back them up.'}</p>
      </section>
    </div>
  );
}
