// The Rules tab: a small D&D encyclopedia. Beginner's guide first, then the rules by topic, then any
// rulebooks the player imported. Search finds articles by keyword; every article takes notes.
import { Fragment, ReactNode, useEffect, useMemo, useRef, useState } from 'react';
import { BASIC_ARTICLES, RULE_TOPICS } from '../rules-content/basic';
import { RuleArticle, articlesFromFile, searchArticles } from '../model/rules';
import * as db from '../store/db';
import { useApp } from './common';
import { ask, tell } from './dialogs';
import { useBackHandler } from './back';

export function RulesView() {
  const { toast } = useApp();
  const [books, setBooks] = useState<db.StoredRulebook[]>([]);
  const [notes, setNotes] = useState<Map<string, string>>(new Map());
  const [q, setQ] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    db.listRulebooks().then((b) => setBooks(b.sort((x, y) => x.importedAt - y.importedAt))).catch(() => {});
    db.listRuleNotes().then((n) => setNotes(new Map(n.map((x) => [x.id, x.text])))).catch(() => {});
  }, []);

  const all = useMemo(() => [...BASIC_ARTICLES, ...books.flatMap((b) => b.articles)], [books]);
  const hits = useMemo(() => (q.trim() ? searchArticles(all, q) : []), [all, q]);
  const open = all.find((a) => a.id === openId);

  const importBooks = async () => {
    const files = await db.readAnyFiles('Rulebooks', ['pdf', 'md', 'markdown', 'txt', 'html', 'htm']);
    for (const f of files) {
      setBusy(`Reading ${f.name}…`);
      try {
        const id = db.newId();
        const { name, articles } = await articlesFromFile(f.name, f.data, id);
        const book: db.StoredRulebook = { id, name, fileName: f.name, articles, importedAt: Date.now() };
        await db.putRulebook(book);
        setBooks((b) => [...b, book]);
        toast(`Imported ${name}: ${articles.length} sections`);
      } catch (e) { void tell(`${f.name}: ${(e as Error).message}`); }
    }
    setBusy(null);
  };
  const removeBook = async (b: db.StoredRulebook) => {
    if (!(await ask(`Remove “${b.name}” from the encyclopedia? Your notes on it are kept in case you import it again.`, { ok: 'Remove', danger: true }))) return;
    await db.deleteRulebook(b.id);
    setBooks((x) => x.filter((y) => y.id !== b.id));
  };
  const saveNote = (id: string, text: string) => {
    setNotes((m) => new Map(m).set(id, text));
    void db.putRuleNote({ id, text, updatedAt: Date.now() });
  };

  if (open) return <ArticleView key={open.id} article={open} note={notes.get(open.id) ?? ''} onNote={(t) => saveNote(open.id, t)} onBack={() => setOpenId(null)} onOpen={setOpenId} all={all} />;

  const guide = BASIC_ARTICLES.filter((a) => a.section === "Beginner's Guide");
  const rules = BASIC_ARTICLES.filter((a) => a.section === 'Rules');
  const noted = (a: RuleArticle) => (notes.get(a.id)?.trim() ? <span className="note-dot" title="You have notes here" aria-label="has notes" /> : null);
  const item = (a: RuleArticle) => <li key={a.id} onClick={() => setOpenId(a.id)}><span>{a.title}</span>{noted(a)}</li>;

  return (
    <div className="rules">
      <div className="row between wrap">
        <h1>Rules</h1>
        <button onClick={importBooks} disabled={!!busy}>{busy ?? 'Import rulebook…'}</button>
      </div>
      <input type="search" className="rules-search" placeholder="Search the rules: initiative, grapple, concentration…" aria-label="Search the rules" value={q} onChange={(e) => setQ(e.target.value)} />
      {q.trim() ? (
        <section className="panel">
          <h3>{hits.length ? `${hits.length} result${hits.length === 1 ? '' : 's'}` : 'Nothing matches'}</h3>
          <ul className="search-results">
            {hits.map((h) => (
              <li key={h.article.id} onClick={() => setOpenId(h.article.id)}>
                <b>{h.article.title}</b>{noted(h.article)} <span className="muted small">{h.article.section} · {h.article.topic}</span>
                {h.matched.length > 0 && <span className="row wrap keyword-chips">{h.matched.map((k) => <span key={k} className="tag">{k}</span>)}</span>}
                <p className="small"><Highlight text={h.snippet} query={q} /></p>
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <>
          <section className="panel beginners-guide">
            <h3>Beginner's Guide</h3>
            <p className="muted small">New to D&D? Start here: how the game works, making a character, rolling dice, and the words people use.</p>
            <ul className="entry-list compact">{guide.map(item)}</ul>
          </section>
          <section className="panel">
            <h3>Rules by topic</h3>
            {RULE_TOPICS.filter((t) => rules.some((a) => a.topic === t)).map((t) => (
              <Fragment key={t}>
                <h4>{t}</h4>
                <ul className="entry-list compact">{rules.filter((a) => a.topic === t).map(item)}</ul>
              </Fragment>
            ))}
            <p className="muted small">These pages explain the core rules in our own words. For the complete text, import your rulebooks (PDF, Markdown, HTML or plain text): they are split into sections you can search and annotate.</p>
          </section>
          {books.map((b) => (
            <section key={b.id} className="panel">
              <div className="row between wrap">
                <h3>{b.name}</h3>
                <button className="link danger small" aria-label={`Remove ${b.name}`} onClick={() => removeBook(b)}>Remove</button>
              </div>
              {[...new Set(b.articles.map((a) => a.topic))].map((t) => (
                <Fragment key={t}>
                  {t !== b.name && <h4>{t}</h4>}
                  <ul className="entry-list compact">{b.articles.filter((a) => a.topic === t).map(item)}</ul>
                </Fragment>
              ))}
            </section>
          ))}
        </>
      )}
    </div>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  const terms = (query.toLowerCase().match(/[a-z0-9]+/g) ?? []).filter((w) => w.length > 1);
  if (!terms.length) return <>{text}</>;
  const re = new RegExp(`(${terms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|')})`, 'gi');
  return <>{text.split(re).map((part, i) => (i % 2 ? <mark key={i}>{part}</mark> : <Fragment key={i}>{part}</Fragment>))}</>;
}

function ArticleView({ article: a, note, onNote, onBack, onOpen, all }: { article: RuleArticle; note: string; onNote: (t: string) => void; onBack: () => void; onOpen: (id: string) => void; all: RuleArticle[] }) {
  useBackHandler(true, onBack);
  const [text, setText] = useState(note);
  const timer = useRef<number | undefined>(undefined);
  const change = (t: string) => {
    setText(t);
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => onNote(t), 400);
  };
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const siblings = all.filter((x) => x.section === a.section && x.topic === a.topic);
  const i = siblings.findIndex((x) => x.id === a.id);
  return (
    <article className="rules-article">
      <button className="link" onClick={() => { window.clearTimeout(timer.current); if (text !== note) onNote(text); onBack(); }}>← Rules</button>
      <p className="muted small">{a.section} · {a.topic}</p>
      <h1>{a.title}</h1>
      <Markdown text={a.body} />
      <section className="panel article-notes">
        <h3>Your notes</h3>
        <textarea rows={4} aria-label={`Your notes on ${a.title}`} placeholder="House rules, reminders, page numbers…" value={text} onChange={(e) => change(e.target.value)}
          onBlur={() => { window.clearTimeout(timer.current); if (text !== note) onNote(text); }} />
      </section>
      <div className="row between">
        {i > 0 ? <button className="link" onClick={() => onOpen(siblings[i - 1].id)}>← {siblings[i - 1].title}</button> : <span />}
        {i >= 0 && i < siblings.length - 1 ? <button className="link" onClick={() => onOpen(siblings[i + 1].id)}>{siblings[i + 1].title} →</button> : <span />}
      </div>
    </article>
  );
}

/** The light Markdown the encyclopedia uses: headings, lists, tables, bold and paragraphs. */
export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.split('\n');
  let i = 0;
  const inline = (s: string) => s.split(/(\*\*[^*]+\*\*)/g).map((p, k) => (p.startsWith('**') && p.endsWith('**') ? <b key={k}>{p.slice(2, -2)}</b> : <Fragment key={k}>{p}</Fragment>));
  while (i < lines.length) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const h = /^(#{1,4})\s+(.*)$/.exec(l);
    if (h) { const H = (`h${Math.min(4, h[1].length + 1)}`) as 'h2' | 'h3' | 'h4'; blocks.push(<H key={i}>{inline(h[2])}</H>); i++; continue; }
    if (/^\s*\|/.test(l)) {
      const rows: string[][] = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) {
        const cells = lines[i].trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
        if (!cells.every((c) => /^:?-{2,}:?$/.test(c))) rows.push(cells);
        i++;
      }
      const [head, ...body] = rows;
      blocks.push(
        <div className="table-scroll" key={i}><table className="md-table">
          <thead><tr>{head.map((c, k) => <th key={k}>{inline(c)}</th>)}</tr></thead>
          <tbody>{body.map((r, k) => <tr key={k}>{r.map((c, j) => <td key={j}>{inline(c)}</td>)}</tr>)}</tbody>
        </table></div>,
      );
      continue;
    }
    const li = /^\s*(-|\d+\.)\s+/;
    if (li.test(l)) {
      const ordered = /^\s*\d+\./.test(l);
      const items: string[] = [];
      while (i < lines.length && li.test(lines[i])) { items.push(lines[i].replace(li, '')); i++; }
      const L = ordered ? 'ol' : 'ul';
      blocks.push(<L key={i}>{items.map((t, k) => <li key={k}>{inline(t)}</li>)}</L>);
      continue;
    }
    const para: string[] = [];
    while (i < lines.length && lines[i].trim() && !/^(#{1,4}\s|\s*\||\s*(-|\d+\.)\s)/.test(lines[i])) { para.push(lines[i].trim()); i++; }
    blocks.push(<p key={i}>{inline(para.join(' '))}</p>);
  }
  return <div className="markdown">{blocks}</div>;
}
