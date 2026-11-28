// Battle maps: a background picture (or a blank grid) with a grid you can line up with it, tokens for
// players, NPCs and creatures sized by creature size, map pieces (imported pictures for detail), and a
// paint layer for pointing things out. The eraser only removes paint; the map, tokens and pieces stay.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BattleMap, Campaign, CreatureSize, MapPiece, SIZE_SQUARES, Token, newId, newMap, sizeFromText, snap, tokenColor,
} from '../../model/campaign';
import { Character } from '../../model/character';
import { childText } from '../../xml/xml';
import { monsterView } from '../../model/compendium';
import * as db from '../../store/db';
import { Modal, TextInput, useApp } from '../common';
import { ask } from '../dialogs';
import { Img, addImages, forgetImage, imageSize, imageUrl, useImageUrl } from '../images';
import { CampaignUpdate, NamePrompt } from './CampaignsView';

const SIZES: CreatureSize[] = ['tiny', 'small', 'medium', 'large', 'huge', 'gargantuan'];
const SIZE_LABEL: Record<CreatureSize, string> = { tiny: 'Tiny', small: 'Small', medium: 'Medium', large: 'Large (2×2)', huge: 'Huge (3×3)', gargantuan: 'Gargantuan (4×4)' };

export function MapsSection({ campaign: c, update }: { campaign: Campaign; update: CampaignUpdate }) {
  const [openId, setOpenId] = useState<string | null>(null);
  const [naming, setNaming] = useState<'blank' | 'picture' | null>(null);
  const setMap = (id: string) => (fn: (m: BattleMap) => BattleMap) => update((cur) => ({ maps: cur.maps.map((x) => (x.id === id ? fn(x) : x)) }));
  const open = c.maps.find((m) => m.id === openId);
  if (open) return <MapEditor key={open.id} map={open} campaign={c} onChange={setMap(open.id)} update={update} onBack={() => setOpenId(null)} />;

  const create = async (name: string, kind: 'blank' | 'picture') => {
    const m = newMap(name);
    if (kind === 'picture') {
      const [img] = await addImages(false);
      if (!img) return;
      m.image = img.id;
      const size = await imageSize(img.id);
      // Most battle-map pictures use 70-140 px squares; start with a grid that gives about 20 columns.
      if (size) { m.gridPx = Math.max(20, Math.round(size.w / 20)); m.cols = Math.round(size.w / m.gridPx); m.rows = Math.round(size.h / m.gridPx); }
    }
    update((cur) => ({ maps: [...cur.maps, m] }));
    setOpenId(m.id);
  };
  return (
    <section className="panel">
      <div className="row between wrap">
        <h3>Battle maps</h3>
        <div className="row wrap">
          <button className="primary" onClick={() => setNaming('picture')}>New map from a picture…</button>
          <button onClick={() => setNaming('blank')}>New blank grid</button>
        </div>
      </div>
      {c.maps.length === 0 && <p className="muted">Upload a battle map picture (or start with a blank grid), line the grid up with its squares, and place tokens for everyone in the fight.</p>}
      <div className="map-grid">
        {c.maps.map((m) => (
          <div key={m.id} className="map-card" onClick={() => setOpenId(m.id)}>
            <div className="map-thumb">{m.image ? <Img id={m.image} alt="" /> : <span className="muted">{m.cols} × {m.rows} grid</span>}</div>
            <div className="row between">
              <b>{m.name}</b>
              <button className="link danger small" aria-label={`Delete ${m.name}`} onClick={async (e) => {
                e.stopPropagation();
                if (await ask(`Delete the battle map “${m.name}”?`, { ok: 'Delete', danger: true })) update((cur) => ({ maps: cur.maps.filter((x) => x.id !== m.id) }));
              }}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      {naming && <NamePrompt title={naming === 'blank' ? 'New blank grid' : 'New map from a picture'} label="Map name" ok={naming === 'blank' ? 'Create' : 'Choose picture…'}
        onClose={() => setNaming(null)} onOk={(n) => { const k = naming; setNaming(null); void create(n, k); }} />}
    </section>
  );
}

type Tool = 'move' | 'paint' | 'erase';
type Sel = { kind: 'token' | 'piece'; id: string } | null;

function MapEditor({ map: m, campaign: c, onChange, update, onBack }: {
  map: BattleMap; campaign: Campaign; onChange: (fn: (m: BattleMap) => BattleMap) => void; update: CampaignUpdate; onBack: () => void;
}) {
  const { toast } = useApp();
  const bgUrl = useImageUrl(m.image);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [zoom, setZoom] = useState(0);
  const [tool, setTool] = useState<Tool>('move');
  const [color, setColor] = useState('#e02020');
  const [brush, setBrush] = useState(6);
  const [sel, setSel] = useState<Sel>(null);
  const [drag, setDrag] = useState<{ kind: 'token' | 'piece'; id: string; x: number; y: number } | null>(null);
  const [adding, setAdding] = useState(false);
  const [settings, setSettings] = useState(false);
  const wrap = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawing = useRef<{ last: { x: number; y: number } } | null>(null);
  const dirty = useRef(false);
  // The drawing saved most recently, read after an await (two strokes can finish close together).
  const drawingId = useRef(m.drawing);
  drawingId.current = m.drawing;

  // Size of the map in its own pixels: the picture's, or the blank grid's.
  useEffect(() => {
    if (!m.image) { setNatural({ w: m.cols * m.gridPx, h: m.rows * m.gridPx }); return; }
    void imageSize(m.image).then((s) => setNatural(s ?? { w: m.cols * m.gridPx, h: m.rows * m.gridPx }));
  }, [m.image, m.cols, m.rows, m.gridPx]);
  const W = natural?.w ?? 1, H = natural?.h ?? 1;
  // Start zoomed to fit the width of the screen.
  useEffect(() => {
    if (!natural || zoom) return;
    const avail = (wrap.current?.clientWidth ?? 800) - 4;
    setZoom(Math.max(0.1, Math.min(2, avail / natural.w)));
  }, [natural, zoom]);
  const z = zoom || 1;
  const sq = m.gridPx * z;
  const px = (squares: number, offset: number) => (offset + squares * m.gridPx) * z;

  // The paint layer: load the saved drawing into the canvas.
  useEffect(() => {
    const cv = canvas.current;
    if (!cv || !natural) return;
    cv.width = W; cv.height = H;
    const ctx = cv.getContext('2d')!;
    ctx.clearRect(0, 0, W, H);
    if (m.drawing) void imageUrl(m.drawing).then((u) => {
      if (!u) return;
      const i = new Image();
      i.onload = () => ctx.drawImage(i, 0, 0, W, H);
      i.src = u;
    });
  }, [natural]); // eslint-disable-line react-hooks/exhaustive-deps

  const saveDrawing = async () => {
    const cv = canvas.current;
    if (!cv || !dirty.current) return;
    dirty.current = false;
    const blob: Blob | null = await new Promise((r) => cv.toBlob(r, 'image/png'));
    if (!blob) return;
    const id = newId();
    await db.putImage({ id, name: `${m.name} drawing.png`, type: 'image/png', data: await blob.arrayBuffer() });
    const old = drawingId.current;
    drawingId.current = id;
    onChange((m) => ({ ...m, drawing: id }));
    if (old) { void db.deleteImage(old); forgetImage(old); }
  };
  const clearDrawing = async () => {
    const cv = canvas.current;
    if (cv) cv.getContext('2d')!.clearRect(0, 0, cv.width, cv.height);
    if (m.drawing) { const old = m.drawing; onChange((m) => ({ ...m, drawing: undefined })); void db.deleteImage(old); forgetImage(old); }
  };
  const point = (e: React.PointerEvent) => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / z, y: (e.clientY - r.top) / z };
  };
  const stroke = (from: { x: number; y: number }, to: { x: number; y: number }) => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.globalCompositeOperation = tool === 'erase' ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color;
    ctx.lineWidth = (tool === 'erase' ? brush * 3 : brush) / Math.min(1, z) ;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(from.x, from.y);
    ctx.lineTo(to.x + 0.01, to.y);
    ctx.stroke();
    dirty.current = true;
  };

  // Dragging tokens and pieces; they snap to the grid when let go.
  const startDrag = (e: React.PointerEvent, kind: 'token' | 'piece', id: string, x: number, y: number) => {
    if (tool !== 'move') return;
    e.stopPropagation();
    (e.target as Element).setPointerCapture?.(e.pointerId);
    setSel({ kind, id });
    const r = wrap.current!.querySelector('.map-stage')!.getBoundingClientRect();
    const grabX = (e.clientX - r.left) / sq - (m.offsetX / m.gridPx) - x, grabY = (e.clientY - r.top) / sq - (m.offsetY / m.gridPx) - y;
    const move = (ev: PointerEvent) => {
      last = { x: (ev.clientX - r.left) / sq - m.offsetX / m.gridPx - grabX, y: (ev.clientY - r.top) / sq - m.offsetY / m.gridPx - grabY };
      setDrag({ kind, id, ...last });
    };
    // A touch the browser takes over (pointercancel) ends the drag where the finger last was.
    let last = { x, y };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      if (ev.type === 'pointercancel') { finish(last.x, last.y); return; }
      finish((ev.clientX - r.left) / sq - m.offsetX / m.gridPx - grabX, (ev.clientY - r.top) / sq - m.offsetY / m.gridPx - grabY);
    };
    const finish = (nx: number, ny: number) => {
      setDrag(null);
      if (Math.abs(nx - x) < 0.05 && Math.abs(ny - y) < 0.05) return;
      if (kind === 'token') {
        const t = m.tokens.find((k) => k.id === id)!;
        onChange((m) => ({ ...m, tokens: m.tokens.map((k) => (k.id === id ? { ...k, x: snap(nx, t.size), y: snap(ny, t.size) } : k)) }));
      } else onChange((m) => ({ ...m, pieces: m.pieces.map((p) => (p.id === id ? { ...p, x: Math.round(nx * 2) / 2, y: Math.round(ny * 2) / 2 } : p)) }));
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
  };
  const posOf = (kind: 'token' | 'piece', id: string, x: number, y: number) => (drag && drag.kind === kind && drag.id === id ? { x: drag.x, y: drag.y } : { x, y });

  /** A free spot near the top-left of what is on screen. */
  const freeSpot = (size: CreatureSize) => {
    const el = wrap.current;
    const sx = el ? Math.floor(el.scrollLeft / sq) : 0, sy = el ? Math.floor(el.scrollTop / sq) : 0;
    for (let y = sy + 1; y < sy + 40; y++) for (let x = sx + 1; x < sx + 40; x++) {
      if (!m.tokens.some((t) => Math.abs(t.x - x) < SIZE_SQUARES[t.size] && Math.abs(t.y - y) < SIZE_SQUARES[t.size])) return { x: snap(x, size), y: snap(y, size) };
    }
    return { x: sx, y: sy };
  };
  const addToken = (t: Omit<Token, 'id' | 'x' | 'y' | 'color'>) => {
    const spot = freeSpot(t.size);
    const token: Token = { ...t, id: newId(), ...spot, color: tokenColor(m.tokens.length) };
    onChange((m) => ({ ...m, tokens: [...m.tokens, token] }));
    setSel({ kind: 'token', id: token.id });
    toast(`Placed ${t.name}`);
  };
  const addPiece = async (image: string, name: string) => {
    const s = await imageSize(image);
    const w = 1, h = s ? Math.max(0.5, Math.round((s.h / s.w) * 2) / 2) : 1;
    const spot = freeSpot('medium');
    const p: MapPiece = { id: newId(), name, image, ...spot, w, h, rotation: 0 };
    onChange((m) => ({ ...m, pieces: [...m.pieces, p] }));
    setSel({ kind: 'piece', id: p.id });
  };
  const importPieces = async () => {
    const imgs = await addImages(true);
    if (imgs.length) update((cur) => ({ pieces: [...cur.pieces, ...imgs.map((i) => ({ id: newId(), name: i.name.replace(/\.[a-z0-9]+$/i, ''), image: i.id }))] }));
  };

  const selToken = sel?.kind === 'token' ? m.tokens.find((t) => t.id === sel.id) : undefined;
  const selPiece = sel?.kind === 'piece' ? m.pieces.find((p) => p.id === sel.id) : undefined;
  const setToken = (t: Token) => onChange((m) => ({ ...m, tokens: m.tokens.map((x) => (x.id === t.id ? t : x)) }));
  const setPiece = (p: MapPiece) => onChange((m) => ({ ...m, pieces: m.pieces.map((x) => (x.id === p.id ? p : x)) }));

  const gridPattern = useMemo(() => `grid-${m.id}`, [m.id]);
  return (
    <section className="panel map-editor">
      <div className="row between wrap">
        <button className="link" onClick={onBack}>← Battle maps</button>
        <TextInput className="name-input" aria-label="Map name" value={m.name} onChange={(v) => onChange((m) => ({ ...m, name: v || 'Map' }))} />
        <button onClick={() => setSettings(true)}>Map and grid…</button>
      </div>
      <div className="row wrap map-toolbar" role="toolbar" aria-label="Map tools">
        {(['move', 'paint', 'erase'] as Tool[]).map((t) => (
          <button key={t} className={tool === t ? 'active' : ''} aria-pressed={tool === t} onClick={() => setTool(t)}>{{ move: 'Move', paint: 'Paint', erase: 'Eraser' }[t]}</button>
        ))}
        {tool !== 'move' && (
          <>
            {tool === 'paint' && <input type="color" aria-label="Paint color" value={color} onChange={(e) => setColor(e.target.value)} />}
            <label className="row small">Size <input type="range" min={2} max={30} value={brush} aria-label="Brush size" onChange={(e) => setBrush(+e.target.value)} /></label>
          </>
        )}
        <button onClick={clearDrawing}>Clear drawings</button>
        <span className="spacer" />
        <button aria-label="Zoom out" onClick={() => setZoom(Math.max(0.1, z / 1.25))}>−</button>
        <span className="small muted">{Math.round(z * 100)}%</span>
        <button aria-label="Zoom in" onClick={() => setZoom(Math.min(4, z * 1.25))}>+</button>
        <button onClick={() => setAdding(true)}>Add token…</button>
      </div>

      <div className="map-scroll" ref={wrap}>
        <div className={`map-stage tool-${tool}`} style={{ width: W * z, height: H * z, background: m.image ? undefined : 'var(--panel)' }}
          onPointerDown={(e) => { if (tool === 'move' && e.target === e.currentTarget) setSel(null); }}>
          {bgUrl && <img className="map-bg" src={bgUrl} alt="" draggable={false} style={{ width: W * z, height: H * z }} />}
          {m.pieces.map((p) => {
            const pos = posOf('piece', p.id, p.x, p.y);
            return (
              <div key={p.id} className={`map-piece ${sel?.id === p.id ? 'selected' : ''}`} role="button" aria-label={`Piece ${p.name}`}
                style={{ left: px(pos.x, m.offsetX), top: px(pos.y, m.offsetY), width: p.w * sq, height: p.h * sq, transform: `rotate(${p.rotation}deg)` }}
                onPointerDown={(e) => startDrag(e, 'piece', p.id, p.x, p.y)} onClick={() => setSel({ kind: 'piece', id: p.id })}>
                <Img id={p.image} alt="" />
              </div>
            );
          })}
          {m.showGrid && (
            <svg className="map-grid-lines" width={W * z} height={H * z} aria-hidden>
              <defs>
                <pattern id={gridPattern} width={sq} height={sq} patternUnits="userSpaceOnUse" x={(m.offsetX * z) % sq} y={(m.offsetY * z) % sq}>
                  <path d={`M ${sq} 0 L 0 0 0 ${sq}`} fill="none" stroke={m.gridColor} strokeOpacity={0.45} strokeWidth={1} />
                </pattern>
              </defs>
              <rect width="100%" height="100%" fill={`url(#${gridPattern})`} />
            </svg>
          )}
          {m.tokens.map((t) => {
            const pos = posOf('token', t.id, t.x, t.y);
            const d = SIZE_SQUARES[t.size] * sq;
            return (
              <div key={t.id} className={`map-token ${sel?.id === t.id ? 'selected' : ''}`} role="button" aria-label={`Token ${t.name}`} title={t.name}
                style={{ left: px(pos.x, m.offsetX), top: px(pos.y, m.offsetY), width: d, height: d, background: t.color, fontSize: Math.max(10, d * 0.4) }}
                onPointerDown={(e) => startDrag(e, 'token', t.id, t.x, t.y)} onClick={() => setSel({ kind: 'token', id: t.id })}>
                {t.image ? <Img id={t.image} alt="" /> : <span>{t.name.slice(0, 2)}</span>}
              </div>
            );
          })}
          <canvas ref={canvas} className="map-paint" aria-label="Drawings" style={{ width: W * z, height: H * z, pointerEvents: tool === 'move' ? 'none' : 'auto' }}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const p = point(e); drawing.current = { last: p }; stroke(p, p); }}
            onPointerMove={(e) => { if (!drawing.current) return; const p = point(e); stroke(drawing.current.last, p); drawing.current.last = p; }}
            onPointerUp={() => { drawing.current = null; void saveDrawing(); }}
            onPointerCancel={() => { drawing.current = null; void saveDrawing(); }} />
        </div>
      </div>

      {(selToken || selPiece) && (
        <div className="map-selection row wrap">
          {selToken && (
            <>
              <TextInput aria-label="Token name" value={selToken.name} onChange={(v) => setToken({ ...selToken, name: v })} />
              <select aria-label="Token size" value={selToken.size} onChange={(e) => setToken({ ...selToken, size: e.target.value as CreatureSize })}>
                {SIZES.map((s) => <option key={s} value={s}>{SIZE_LABEL[s]}</option>)}
              </select>
              <input type="color" aria-label="Token color" value={selToken.color} onChange={(e) => setToken({ ...selToken, color: e.target.value })} />
              <button onClick={async () => { const [img] = await addImages(false); if (img) setToken({ ...selToken, image: img.id }); }}>{selToken.image ? 'Change picture…' : 'Picture…'}</button>
              {selToken.image && <button onClick={() => setToken({ ...selToken, image: undefined })}>No picture</button>}
              <button className="danger" onClick={() => { onChange((m) => ({ ...m, tokens: m.tokens.filter((t) => t.id !== selToken.id) })); setSel(null); }}>Remove token</button>
            </>
          )}
          {selPiece && (
            <>
              <b>{selPiece.name}</b>
              <label className="row small">Width <input className="narrow-num" type="number" min={0.5} step={0.5} aria-label="Piece width in squares" value={selPiece.w} onChange={(e) => setPiece({ ...selPiece, w: Math.max(0.5, +e.target.value || 1) })} /></label>
              <label className="row small">Height <input className="narrow-num" type="number" min={0.5} step={0.5} aria-label="Piece height in squares" value={selPiece.h} onChange={(e) => setPiece({ ...selPiece, h: Math.max(0.5, +e.target.value || 1) })} /></label>
              <button onClick={() => setPiece({ ...selPiece, rotation: (selPiece.rotation + 90) % 360 })}>Rotate</button>
              <button className="danger" onClick={() => { onChange((m) => ({ ...m, pieces: m.pieces.filter((p) => p.id !== selPiece.id) })); setSel(null); }}>Remove piece</button>
            </>
          )}
        </div>
      )}

      <details className="pieces-palette" open={c.pieces.length > 0}>
        <summary>Map pieces ({c.pieces.length})</summary>
        <p className="muted small">Pictures you import here (furniture, trees, rubble, doors…) can be placed on any map in this campaign and sized in squares.</p>
        <div className="row wrap">
          {c.pieces.map((p) => (
            <button key={p.id} className="piece-pick" aria-label={`Place ${p.name}`} title={p.name} onClick={() => addPiece(p.image, p.name)}><Img id={p.image} alt="" /></button>
          ))}
          <button onClick={importPieces}>Import pieces…</button>
        </div>
      </details>

      {adding && <AddTokenDialog campaign={c} onClose={() => setAdding(false)} onAdd={(t) => { addToken(t); setAdding(false); }} />}
      {settings && <MapSettings map={m} onChange={onChange} onClose={() => setSettings(false)} />}
    </section>
  );
}

function AddTokenDialog({ campaign: c, onClose, onAdd }: { campaign: Campaign; onClose: () => void; onAdd: (t: Omit<Token, 'id' | 'x' | 'y' | 'color'>) => void }) {
  const { lib } = useApp();
  const [q, setQ] = useState('');
  const [custom, setCustom] = useState('');
  const person = (kind: 'player' | 'npc', p: Campaign['players'][number]) => {
    const ch = Character.parse(p.xml);
    return { name: ch.name, kind, refId: p.id, image: p.image, size: sizeFromText(ch.race ? childText(ch.race, 'size') : '') };
  };
  const battle = c.battles[c.battles.length - 1];
  const monsters = q.trim() ? lib.byKind.monster.filter((x) => x.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 30) : [];
  return (
    <Modal title="Add a token" onClose={onClose} wide>
      {c.players.length > 0 && <><h3>Players</h3><div className="row wrap">{c.players.map((p) => { const t = person('player', p); return <button key={p.id} onClick={() => onAdd(t)}>{t.name}</button>; })}</div></>}
      {c.npcs.length > 0 && <><h3>NPCs</h3><div className="row wrap">{c.npcs.map((p) => { const t = person('npc', p); return <button key={p.id} onClick={() => onAdd(t)}>{t.name}</button>; })}</div></>}
      {battle && battle.combatants.length > 0 && (
        <><h3>From “{battle.name}”</h3>
          <div className="row wrap">{battle.combatants.map((x) => <button key={x.id} onClick={() => onAdd({ name: x.name, kind: x.kind, refId: x.refId, image: x.image, size: x.size })}>{x.name}</button>)}</div></>
      )}
      <h3>Creatures</h3>
      <input type="search" placeholder="Search creatures…" aria-label="Search creatures" value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="row wrap">{monsters.map((x) => { const v = monsterView(x.el); return <button key={x.name} onClick={() => onAdd({ name: x.name, kind: 'creature', size: sizeFromText(v.size) })}>{x.name} <span className="muted small">{v.size}</span></button>; })}</div>
      <h3>Anything else</h3>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (custom.trim()) onAdd({ name: custom.trim(), kind: 'other', size: 'medium' }); }}>
        <input placeholder="Name" aria-label="Token name to add" value={custom} onChange={(e) => setCustom(e.target.value)} />
        <button disabled={!custom.trim()}>Add</button>
      </form>
    </Modal>
  );
}

function MapSettings({ map: m, onChange, onClose }: { map: BattleMap; onChange: (fn: (m: BattleMap) => BattleMap) => void; onClose: () => void }) {
  const num = (v: string, d: number) => (Number.isFinite(parseFloat(v)) ? parseFloat(v) : d);
  return (
    <Modal title="Map and grid" onClose={onClose}>
      <p className="muted small">Line the grid up with the squares on your map: set how many of the picture's pixels one square is, then nudge the grid with the offsets.</p>
      <div className="grid2">
        <label className="field"><span>Square size (picture pixels)</span><input type="number" min={5} value={m.gridPx} onChange={(e) => onChange((m) => ({ ...m, gridPx: Math.max(5, num(e.target.value, m.gridPx)) }))} /></label>
        <label className="field"><span>Grid color</span><input type="color" value={m.gridColor} onChange={(e) => onChange((m) => ({ ...m, gridColor: e.target.value }))} /></label>
        <label className="field"><span>Grid offset across</span><input type="number" value={m.offsetX} onChange={(e) => onChange((m) => ({ ...m, offsetX: num(e.target.value, 0) }))} /></label>
        <label className="field"><span>Grid offset down</span><input type="number" value={m.offsetY} onChange={(e) => onChange((m) => ({ ...m, offsetY: num(e.target.value, 0) }))} /></label>
        {!m.image && <label className="field"><span>Columns</span><input type="number" min={1} max={200} value={m.cols} onChange={(e) => onChange((m) => ({ ...m, cols: Math.max(1, Math.min(200, Math.round(num(e.target.value, m.cols)))) }))} /></label>}
        {!m.image && <label className="field"><span>Rows</span><input type="number" min={1} max={200} value={m.rows} onChange={(e) => onChange((m) => ({ ...m, rows: Math.max(1, Math.min(200, Math.round(num(e.target.value, m.rows)))) }))} /></label>}
      </div>
      <label className="check"><input type="checkbox" checked={m.showGrid} onChange={(e) => onChange((m) => ({ ...m, showGrid: e.target.checked }))} /> Show the grid</label>
      <p className="row wrap">
        <button onClick={async () => { const [img] = await addImages(false); if (img) onChange((m) => ({ ...m, image: img.id })); }}>{m.image ? 'Replace map picture…' : 'Add a map picture…'}</button>
        {m.image && <button onClick={() => onChange((m) => ({ ...m, image: undefined }))}>Use a blank grid</button>}
      </p>
      <footer className="modal-actions"><button className="primary" onClick={onClose}>Done</button></footer>
    </Modal>
  );
}
