// The bugs noted after 0.6.0, each reproduced on a small example.
import { describe, expect, it } from 'vitest';
import { CompendiumFile, buildLibrary, classView, lookup } from '../src/model/compendium';
import { Character, emptyAppState } from '../src/model/character';
import { deriveSheet, multiclassProficiencies } from '../src/rules/derive';
import { applyLevelUp } from '../src/rules/level';
import { roll } from '../src/rules/dice';
import { parseXml, parseXml as p } from '../src/xml/xml';
import { emptyHomebrewXml, freeName, homebrewEntries, nameClash, upsertEntry } from '../src/model/homebrew';
import { decodeText } from '../src/platform';
import { characterFileProblem, compendiumFileProblem } from '../src/model/filecheck';

const file = (id: string, xml: string, fileName = `${id}.xml`): CompendiumFile => ({ id, fileName, xml, importedAt: 0, enabled: true });
const al = (level: number, name: string) => `<autolevel level="${level}"><feature><name>${name}</name><text>x</text></feature></autolevel>`;
const FIGHTER = `<?xml version="1.0"?><compendium><class><name>Fighter</name><hd>10</hd><armor>Light Armor, Medium Armor, Heavy Armor, Shields</armor><weapons>Simple Weapons, Martial Weapons</weapons>
  ${al(1, 'Fighting Style')}${al(1, 'Second Wind')}${al(2, 'Action Surge')}</class></compendium>`;
const CHAMPION = `<compendium><class><name>Fighter</name>${al(3, 'Martial Archetype: Champion')}</class></compendium>`;
const WIZARD = `<compendium><class><name>Wizard</name><hd>6</hd><armor></armor>${al(1, 'Spellcasting')}</class></compendium>`;
const features = (xml: CompendiumFile[], name = 'Fighter') => classView(lookup(buildLibrary(xml), 'class', name)!.el).features.length;

describe('importing the same file twice', () => {
  it('does not double a class’s features', () => {
    expect(features([file('a', FIGHTER)])).toBe(3);
    expect(features([file('a', FIGHTER), file('b', FIGHTER)])).toBe(3);
  });
  it('adds a subclass file once, even if imported twice', () => {
    expect(features([file('a', FIGHTER), file('c', CHAMPION), file('d', CHAMPION)])).toBe(4);
  });
  it('a later whole class with the same name replaces the earlier one, keeping added subclasses', () => {
    const homebrew = `<compendium><class><name>Fighter</name><hd>12</hd>${al(1, 'My Feature')}</class></compendium>`;
    const lib = buildLibrary([file('a', FIGHTER), file('c', CHAMPION), file('h', homebrew)]);
    const v = classView(lookup(lib, 'class', 'Fighter')!.el);
    expect(v.features.map((f) => f.name)).toEqual(['My Feature', 'Martial Archetype: Champion']);
    expect(lib.warnings.some((w) => /replaces the copy/.test(w.message))).toBe(true);
  });
});

describe('a large file with plain "&" characters', () => {
  it('loads quickly', () => {
    const entry = '<item><name>Salt & Pepper</name><text>Rock & roll & more</text></item>';
    const xml = `<compendium>${entry.repeat(40000)}</compendium>`; // about 3 MB, 120 000 stray "&"
    const t = performance.now();
    const { doc, warnings } = parseXml(xml);
    expect(performance.now() - t).toBeLessThan(3000);
    expect(doc.root.children.length).toBe(40000);
    expect(warnings.length).toBe(500);
  });
});

describe('homebrew names stay unique', () => {
  const spell = (name: string, level = 1) => p(`<spell><name>${name}</name><level>${level}</level></spell>`).doc.root;
  it('detects a clash for a new entry and for a rename, but not for saving in place', () => {
    let xml = upsertEntry(emptyHomebrewXml(), spell('Zap'));
    xml = upsertEntry(xml, spell('Bolt'));
    expect(nameClash(xml, spell('zap'))).toBe(true);
    expect(nameClash(xml, spell('Zap', 2), 'Zap')).toBe(false);
    expect(nameClash(xml, spell('Zap'), 'Bolt')).toBe(true);
  });
  it('renaming onto an existing name leaves one entry', () => {
    let xml = upsertEntry(emptyHomebrewXml(), spell('Zap'));
    xml = upsertEntry(xml, spell('Bolt'));
    xml = upsertEntry(xml, spell('Zap', 3), 'Bolt');
    expect(homebrewEntries(xml).map((e) => e.name)).toEqual(['Zap']);
  });
  it('finds a free name for a copy', () => {
    let xml = upsertEntry(emptyHomebrewXml(), spell('Zap'));
    xml = upsertEntry(xml, spell('Zap (copy)'));
    expect(freeName(xml, 'spell', 'Zap (copy)')).toBe('Zap (copy 2)');
    expect(freeName(xml, 'spell', 'Other')).toBe('Other');
  });
});

describe('text files in other encodings', () => {
  it('reads UTF-16 with a byte order mark', () => {
    const text = '<compendium><item><name>Épée</name></item></compendium>';
    const bytes = new Uint8Array(2 + text.length * 2);
    bytes[0] = 0xff; bytes[1] = 0xfe;
    for (let i = 0; i < text.length; i++) { bytes[2 + i * 2] = text.charCodeAt(i) & 0xff; bytes[3 + i * 2] = text.charCodeAt(i) >> 8; }
    expect(decodeText(bytes)).toBe(text);
  });
  it('reads Latin-1 accented letters', () => {
    const bytes = new Uint8Array([...'<name>Caf'].map((ch) => ch.charCodeAt(0)).concat([0xe9], [...'</name>'].map((ch) => ch.charCodeAt(0))));
    expect(decodeText(bytes)).toBe('<name>Café</name>');
  });
  it('still reads UTF-8', () => {
    expect(decodeText(new TextEncoder().encode('\uFEFF<a>Café — ok</a>'))).toBe('<a>Café — ok</a>');
  });
});

describe('advantage without a space', () => {
  const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };
  it('"1d20adv" and a formula ending in "adv" roll twice and keep the higher', () => {
    expect(roll('1d20adv', seq([3, 17])).total).toBe(17);
    expect(roll('1d20+5adv', seq([3, 17])).total).toBe(22);
    expect(roll('1d20 dis', seq([3, 17])).total).toBe(3);
  });
  it('says so when there is no single d20', () => {
    expect(roll('2d6adv', seq([1, 2])).text).toMatch(/needs a single d20/);
  });
});

describe('multiclassing', () => {
  it('Fighter as a second class gives light and medium armor and shields, not heavy armor', () => {
    const lib = buildLibrary([file('a', FIGHTER), file('w', WIZARD)]);
    const c = Character.create('M');
    c.abilities = { strength: 13, dexterity: 10, constitution: 10, intelligence: 13, wisdom: 10, charisma: 10 };
    applyLevelUp(c, { newClass: lookup(lib, 'class', 'Wizard')!.el, hp: { method: 'max' } }, () => 1);
    applyLevelUp(c, { newClass: lookup(lib, 'class', 'Fighter')!.el, hp: { method: 'average' } }, () => 1);
    const s = deriveSheet(c, emptyAppState());
    expect(s.proficiencies.armor).toEqual(['Light Armor', 'Medium Armor', 'Shields']);
    expect(s.warnings.some((w) => /review manually/.test(w))).toBe(false);
    expect(multiclassProficiencies('Fighter (2024)')?.weapons).toBe('Simple Weapons, Martial Weapons');
  });
});

describe('file checks', () => {
  it('tells a character file from a compendium file and from a picture', () => {
    expect(compendiumFileProblem('a.xml', FIGHTER)).toBeNull();
    expect(characterFileProblem('a.xml', FIGHTER)).toMatch(/compendium file/);
    expect(compendiumFileProblem('c.xml', '<?xml version="1.0"?>\n<pc><character/></pc>')).toMatch(/character file/);
    expect(characterFileProblem('p.xml', '\u0089PNG\r\n\u001a\n\u0000\u0000')).toMatch(/not a text file/);
    expect(characterFileProblem('t.xml', 'hello')).toMatch(/not an XML file/);
  });
});
