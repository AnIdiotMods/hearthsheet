import { describe, expect, it } from 'vitest';
import {
  applyDamage, applyHealing, damageDealt, damageTaken, exportCampaign, importCampaign, initiativeOrder, newBattle,
  newCampaign, newCombatant, newMap, nextTurn, previousTurn, snap, startBattle, current, undoLast, imagesUsed, sizeFromText,
} from '../src/model/campaign';
import { articlesFromMarkdown, htmlToMarkdown, linesToMarkdown, searchArticles, textToMarkdown } from '../src/model/rules';
import { BASIC_ARTICLES } from '../src/rules-content/basic';

const fighter = () => newCombatant({ name: 'Brakka', kind: 'player', initiative: 15, initBonus: 2, hp: 30, maxHp: 30 });
const goblin = () => newCombatant({ name: 'Goblin', initiative: 15, initBonus: 3, hp: 7, maxHp: 7 });
const ogre = () => newCombatant({ name: 'Ogre', initiative: 8, initBonus: -1, hp: 59, maxHp: 59, size: 'large' });

describe('battle tracker', () => {
  it('orders by initiative, then bonus, then order added', () => {
    const b = { ...newBattle('Ambush'), combatants: [ogre(), fighter(), goblin()] };
    expect(initiativeOrder(b).map((c) => c.name)).toEqual(['Goblin', 'Brakka', 'Ogre']);
  });

  it('next turn walks the order and starts a new round after the last', () => {
    let b = startBattle({ ...newBattle('Ambush'), combatants: [ogre(), fighter(), goblin()] });
    expect([b.round, current(b)?.name]).toEqual([1, 'Goblin']);
    b = nextTurn(b); b = nextTurn(b);
    expect([b.round, current(b)?.name]).toEqual([1, 'Ogre']);
    b = nextTurn(b);
    expect([b.round, current(b)?.name]).toEqual([2, 'Goblin']);
    b = previousTurn(b);
    expect([b.round, current(b)?.name]).toEqual([1, 'Ogre']);
  });

  it('next turn skips creatures at 0 hit points, but not players', () => {
    const g = { ...goblin(), hp: 0 };
    let b = startBattle({ ...newBattle('x'), combatants: [ogre(), { ...fighter(), hp: 0 }, g] });
    expect(current(b)?.name).toBe('Goblin');
    b = nextTurn(b);
    expect(current(b)?.name).toBe('Brakka');
    b = nextTurn(nextTurn(b));
    expect([b.round, current(b)?.name]).toEqual([2, 'Brakka']);
  });

  it('conditions with a duration count down at the start of that creature\'s turn', () => {
    const g = { ...goblin(), conditions: [{ name: 'Frightened', rounds: 2 }, { name: 'Prone' }] };
    let b = startBattle({ ...newBattle('x'), combatants: [g, ogre()] });
    expect(b.combatants[0].conditions).toEqual([{ name: 'Frightened', rounds: 1 }, { name: 'Prone' }]);
    b = nextTurn(nextTurn(b));
    expect(b.combatants[0].conditions).toEqual([{ name: 'Prone' }]);
  });

  it('tracks hit points (temporary first), and damage dealt per round and in total', () => {
    const [f, g, o] = [fighter(), goblin(), { ...ogre(), tempHp: 5 }];
    let b = startBattle({ ...newBattle('x'), combatants: [f, g, o] });
    b = applyDamage(b, o.id, 8, f.id);
    expect(b.combatants[2]).toMatchObject({ tempHp: 0, hp: 56 });
    b = applyDamage(b, f.id, 5, g.id);
    b = nextTurn(nextTurn(nextTurn(b)));
    b = applyDamage(b, g.id, 12, f.id);
    expect(b.combatants[1].hp).toBe(0);
    b = applyDamage(b, f.id, 3, null);
    b = applyHealing(b, f.id, 4, null);
    expect(b.combatants[0].hp).toBe(26);
    const d = damageDealt(b);
    expect(d.rounds).toEqual([1, 2]);
    expect(d.rows.find((r) => r.name === 'Brakka')).toMatchObject({ byRound: [8, 12], total: 20 });
    expect(d.rows.find((r) => r.name === 'Goblin')).toMatchObject({ byRound: [5, 0], total: 5 });
    expect(d.rows.find((r) => r.id === null)?.total).toBe(3);
    expect(damageTaken(b, f.id)).toBe(8);
    b = undoLast(b);
    expect(b.combatants[0].hp).toBe(22);
  });
});

describe('battle maps', () => {
  it('snaps tokens to whole squares (half squares for tiny creatures)', () => {
    expect(snap(2.4, 'medium')).toBe(2);
    expect(snap(2.4, 'tiny')).toBe(2.5);
    expect(snap(-1, 'large')).toBe(0);
    expect(sizeFromText('H')).toBe('huge');
    expect(sizeFromText('Large')).toBe('large');
  });
});

describe('campaign files', () => {
  it('export and import keep everything, images included, under new ids', () => {
    const c = newCampaign('Lost Mine');
    const png = new Uint8Array([137, 80, 78, 71, 1, 2, 3]).buffer;
    const map = { ...newMap('Cragmaw Hideout'), image: 'img-map', tokens: [{ id: 't1', name: 'Brakka', kind: 'player' as const, refId: 'p1', size: 'medium' as const, x: 3, y: 4, image: 'img-tok', color: '#000' }] };
    const full = {
      ...c, cover: 'img-cover',
      players: [{ id: 'p1', xml: '<pc/>', app: {} as never, updatedAt: 1, image: 'img-tok' }],
      maps: [map],
      gallery: [{ id: 'g1', image: 'img-art', kind: 'art' as const, caption: 'Phandalin', subcaption: 'Sketch', addedAt: 1 }],
      notes: [{ id: 'n1', title: 'Hook', text: 'Gundren hires the party.', updatedAt: 1 }],
      boxes: [{ id: 'b1', label: 'Villains', color: '#333', notes: [{ id: 'n2', title: 'Black Spider', text: '…', updatedAt: 1 }] }],
    };
    expect([...imagesUsed(full)].sort()).toEqual(['img-art', 'img-cover', 'img-map', 'img-tok']);
    const images = ['img-cover', 'img-map', 'img-tok', 'img-art', 'img-unused'].map((id) => ({ id, name: `${id}.png`, type: 'image/png', data: png }));
    const zip = exportCampaign(full, images);
    const back = importCampaign(zip);
    expect(back.images).toHaveLength(4);
    expect(back.campaign.id).not.toBe(full.id);
    expect(back.campaign.name).toBe('Lost Mine');
    expect(back.campaign.notes[0].text).toBe('Gundren hires the party.');
    expect(back.campaign.boxes[0].notes[0].title).toBe('Black Spider');
    expect(back.campaign.gallery[0]).toMatchObject({ caption: 'Phandalin', subcaption: 'Sketch' });
    // Images and the token's link to its player follow the new ids.
    const ids = new Set(back.images.map((i) => i.id));
    expect(ids.has(back.campaign.cover!)).toBe(true);
    expect(ids.has(back.campaign.maps[0].image!)).toBe(true);
    expect(back.campaign.maps[0].tokens[0].refId).toBe(back.campaign.players[0].id);
    expect(new Uint8Array(back.images[0].data)).toEqual(new Uint8Array(png));
  });

  it('refuses files that are not campaigns', () => {
    expect(() => importCampaign(new Uint8Array([1, 2, 3]))).toThrow(/not a Hearthsheet campaign/);
  });
});

describe('encyclopedia', () => {
  it('has a beginner\'s guide and rules by topic, each with text', () => {
    expect(BASIC_ARTICLES.filter((a) => a.section === "Beginner's Guide").length).toBeGreaterThanOrEqual(3);
    expect(BASIC_ARTICLES.find((a) => a.title === 'Initiative')?.topic).toBe('Combat');
    expect(new Set(BASIC_ARTICLES.map((a) => a.id)).size).toBe(BASIC_ARTICLES.length);
    for (const a of BASIC_ARTICLES) expect(a.body.length).toBeGreaterThan(80);
  });

  it('search finds articles by title, keyword and text, best match first', () => {
    expect(searchArticles(BASIC_ARTICLES, 'initiative')[0].article.title).toBe('Initiative');
    expect(searchArticles(BASIC_ARTICLES, 'advantage')[0].article.title).toMatch(/Advantage/);
    expect(searchArticles(BASIC_ARTICLES, 'death saving')[0].article.title).toMatch(/Dropping to 0|Death/);
    expect(searchArticles(BASIC_ARTICLES, 'zzzz qqqq')).toEqual([]);
  });

  it('splits imported rulebooks into articles by their headings', () => {
    const md = '# Combat\nIntro text.\n## Surprise\nSome text.\n### Detail\nMore.\n## Cover\nHalf cover gives +2.\n\\pagebreak\n# Magic\n## Concentration\nOne spell at a time.';
    const a = articlesFromMarkdown('My Book', md, 'b1');
    expect(a.map((x) => [x.topic, x.title])).toEqual([['Combat', 'Combat'], ['Combat', 'Surprise'], ['Combat', 'Cover'], ['Magic', 'Concentration']]);
    expect(a[1].body).toContain('### Detail');
    expect(htmlToMarkdown('<h1>Rest</h1><p>A <b>short</b> rest &amp; more</p><ul><li>One</li></ul><script>x()</script>')).toBe('# Rest\n\nA **short** rest & more\n\n- One');
    expect(textToMarkdown('Resting\n\nYou can rest.')).toBe('## Resting\n\nYou can rest.');
    // A PDF page: a title, two section headings and short body paragraphs.
    const page = linesToMarkdown([
      { size: 21, text: 'Test Rulebook' }, { size: 9, text: 'An introduction to the test rules.' },
      { size: 16.5, text: 'Flanking' }, { size: 9, text: 'When two allies stand on opposite sides of an enemy, both gain advantage.' },
      { size: 16.5, text: 'Lingering Injuries' }, { size: 9, text: 'A creature that drops to zero hit points may suffer a lasting wound.' },
    ]);
    expect(articlesFromMarkdown('Book', page, 'b').map((x) => x.title)).toEqual(['Test Rulebook', 'Flanking', 'Lingering Injuries']);
  });
});
