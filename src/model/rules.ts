// The encyclopedia: articles (the built-in guide and rules, plus rulebooks the player imports), keyword
// search, and importers that turn a rulebook file (Markdown, HTML, plain text or PDF) into articles.

export interface RuleArticle {
  id: string;
  title: string;
  /** Which part of the encyclopedia: "Beginner's Guide", "Rules", or an imported book's name. */
  section: string;
  /** Group inside the section (e.g. "Combat"). */
  topic: string;
  keywords: string[];
  /** Text with light Markdown: "## heading", "- list", "**bold**", "| table |", blank-line paragraphs. */
  body: string;
}

const words = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]+/g) ?? [];

export interface SearchHit { article: RuleArticle; score: number; snippet: string; matched: string[] }

/** Articles matching every word of the query, best first: title, then keywords, then body text. */
export function searchArticles(articles: RuleArticle[], query: string, limit = 40): SearchHit[] {
  const q = [...new Set(words(query))].filter((w) => w.length > 1 || /\d/.test(w));
  if (!q.length) return [];
  const hits: SearchHit[] = [];
  for (const a of articles) {
    const title = words(a.title), keys = a.keywords.flatMap(words), body = a.body.toLowerCase();
    let score = 0;
    let all = true;
    const matched: string[] = [];
    for (const w of q) {
      const inTitle = title.some((t) => t.startsWith(w));
      const key = a.keywords.find((k) => words(k).some((t) => t.startsWith(w)));
      const bodyCount = body.split(w).length - 1;
      if (!inTitle && !key && !bodyCount) { all = false; break; }
      score += (inTitle ? 30 : 0) + (key ? 15 : 0) + Math.min(bodyCount, 10);
      if (title.join(' ') === w) score += 40;
      if (key && !matched.includes(key)) matched.push(key);
      if (keys.includes(w) && !key) matched.push(w);
    }
    if (!all) continue;
    if (words(a.title).join(' ') === q.join(' ')) score += 60;
    hits.push({ article: a, score, snippet: snippetOf(a.body, q[0]), matched });
  }
  return hits.sort((x, y) => y.score - x.score || x.article.title.localeCompare(y.article.title)).slice(0, limit);
}

function snippetOf(body: string, word: string): string {
  const plain = body.replace(/[#*|>`_]/g, ' ').replace(/\s+/g, ' ').trim();
  const i = plain.toLowerCase().indexOf(word);
  if (i < 0) return plain.slice(0, 160) + (plain.length > 160 ? '…' : '');
  const from = Math.max(0, i - 70);
  return (from > 0 ? '…' : '') + plain.slice(from, i + 110).trim() + (i + 110 < plain.length ? '…' : '');
}

// ---------------------------------------------------------------- importing rulebooks

const slug = (s: string) => words(s).join('-').slice(0, 60) || 'section';

/** Split Markdown into articles at "#" and "##" headings (deeper headings stay inside an article). */
export function articlesFromMarkdown(book: string, text: string, bookId: string): RuleArticle[] {
  const lines = text.replace(/\r\n?/g, '\n')
    // Homebrewery page and column breaks
    .replace(/^\\(page|column)break\s*$/gim, '')
    .replace(/^\{\{[^}\n]*$|^\}\}\s*$/gm, '')
    .split('\n');
  const out: RuleArticle[] = [];
  let topic = book;
  let cur: { title: string; lines: string[] } | null = null;
  const flush = () => {
    if (cur && (cur.lines.join('').trim() || cur.title)) {
      const body = cur.lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
      if (body) out.push({ id: `${bookId}:${out.length}:${slug(cur.title)}`, title: cur.title, section: book, topic, keywords: [], body });
    }
  };
  for (const line of lines) {
    const h = /^(#{1,2})\s+(.+?)\s*#*\s*$/.exec(line);
    if (h) {
      flush();
      if (h[1] === '#') topic = h[2];
      cur = { title: h[2], lines: [] };
      continue;
    }
    if (!cur) cur = { title: book, lines: [] };
    cur.lines.push(line);
  }
  flush();
  return out;
}

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“' };
const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e: string) => {
  if (e[0] === '#') return String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
  return ENTITIES[e.toLowerCase()] ?? m;
});

/** HTML to the encyclopedia's Markdown (headings, paragraphs, lists, bold, tables), without scripts or styles. */
export function htmlToMarkdown(html: string): string {
  let s = html.replace(/<(script|style|head|nav|footer)[\s\S]*?<\/\1>/gi, '');
  s = s.replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n: string, t: string) => `\n\n${'#'.repeat(Math.min(+n, 3))} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`);
  s = s.replace(/<(b|strong)[^>]*>([\s\S]*?)<\/\1>/gi, '**$2**');
  s = s.replace(/<li[^>]*>/gi, '\n- ').replace(/<\/li>/gi, '');
  s = s.replace(/<tr[^>]*>/gi, '\n|').replace(/<\/t[dh]>/gi, ' |').replace(/<t[dh][^>]*>/gi, ' ');
  s = s.replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|section|article|ul|ol|table|blockquote)>/gi, '\n\n');
  s = decode(s.replace(/<[^>]+>/g, ''));
  return s.split('\n').map((l) => l.replace(/[ \t]+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Plain text: a short line on its own, without closing punctuation, is taken as a heading. */
export function textToMarkdown(text: string): string {
  const lines = text.replace(/\r\n?/g, '\n').split('\n');
  return lines.map((l, i) => {
    const t = l.trim();
    const alone = (i === 0 || !lines[i - 1].trim()) && (i === lines.length - 1 || !lines[i + 1].trim());
    const looksLikeHeading = t.length > 2 && t.length <= 60 && /^[A-Z0-9]/.test(t) && !/[.,;:!?)]$/.test(t) && t.split(' ').length <= 8;
    return alone && looksLikeHeading ? `## ${t}` : l;
  }).join('\n');
}

/**
 * A PDF's text, page by page. Lines in a clearly larger font than the page's body text become
 * headings, so the book splits into articles by its own section titles. pdf.js is loaded only here.
 */
export async function pdfToMarkdown(data: Uint8Array): Promise<string> {
  const pdfjs = await import('pdfjs-dist');
  if (typeof __SINGLE_FILE__ !== 'undefined' && __SINGLE_FILE__) {
    // A page opened from disk may not start workers, so the single-file build runs pdf.js's worker
    // code on the page itself (pdf.js uses `globalThis.pdfjsWorker` when it is there).
    (globalThis as { pdfjsWorker?: unknown }).pdfjsWorker ??= await import('pdfjs-dist/build/pdf.worker.min.mjs');
  } else {
    pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default;
  }
  const task = pdfjs.getDocument({ data: data.slice() });
  const doc = await task.promise;
  const pages: string[] = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const rows = new Map<number, { x: number; size: number; text: string }[]>();
    for (const it of content.items as { str: string; transform: number[]; height: number }[]) {
      if (!it.str.trim()) continue;
      const y = Math.round(it.transform[5]);
      const size = Math.round(Math.abs(it.transform[3]) || it.height || 10);
      const row = rows.get(y) ?? [];
      row.push({ x: it.transform[4], size, text: it.str });
      rows.set(y, row);
    }
    const lines = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, r]) => {
      r.sort((a, b) => a.x - b.x);
      return { size: Math.max(...r.map((x) => x.size)), text: r.map((x) => x.text).join(' ').replace(/\s+/g, ' ').trim() };
    });
    pages.push(linesToMarkdown(lines));
    page.cleanup();
  }
  await task.destroy();
  return pages.join('\n\n');
}

/**
 * A page's lines (with font sizes) to Markdown. The body text size is the size that carries the most
 * text, so a short page with several headings is still read right; clearly larger lines are headings.
 */
export function linesToMarkdown(lines: { size: number; text: string }[]): string {
  const chars = new Map<number, number>();
  for (const l of lines) chars.set(l.size, (chars.get(l.size) ?? 0) + l.text.length);
  const body = [...chars.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10;
  return lines.map((l) => (l.size >= body * 1.2 && l.text.length <= 70 ? `\n## ${l.text}\n` : l.text)).join('\n');
}

/** Turn an imported file into articles, choosing the reader by its name. */
export async function articlesFromFile(fileName: string, data: Uint8Array, bookId: string): Promise<{ name: string; articles: RuleArticle[] }> {
  const name = fileName.replace(/\.(md|markdown|txt|html?|pdf)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Rulebook';
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const text = () => new TextDecoder('utf-8').decode(data);
  let md: string;
  if (ext === 'pdf' || (data[0] === 0x25 && data[1] === 0x50 && data[2] === 0x44 && data[3] === 0x46)) md = await pdfToMarkdown(data);
  else if (ext === 'html' || ext === 'htm' || /^\s*<(!doctype|html)/i.test(text().slice(0, 200))) md = htmlToMarkdown(text());
  else if (ext === 'md' || ext === 'markdown' || /^#{1,3} /m.test(text())) md = text();
  else md = textToMarkdown(text());
  const articles = articlesFromMarkdown(name, md, bookId);
  if (!articles.length) throw new Error(`${fileName} has no readable text.`);
  return { name, articles };
}
