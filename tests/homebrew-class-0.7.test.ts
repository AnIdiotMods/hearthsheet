// Homebrew class extensions: uses per rest (numbers and formulas), option lists with a pick count and
// a change rule, spells given by features and traits, and spells to learn at a level.
import { describe, expect, it } from 'vitest';
import { CompendiumFile, buildLibrary, classView, lookup } from '../src/model/compendium';
import { Character, classSpells, emptyAppState } from '../src/model/character';
import { RulesOptions, defaultOptions, deriveSheet } from '../src/rules/derive';
import { applyLevelUp } from '../src/rules/level';
import { optionGroups } from '../src/rules/options';
import { childText } from '../src/xml/xml';

const file = (id: string, xml: string): CompendiumFile => ({ id, fileName: `${id}.xml`, xml, importedAt: 0, enabled: true });
const XML = `<compendium>
<class><name>Inker</name><hd>8</hd><proficiency>Charisma, Wisdom, Arcana, Insight</proficiency>
  <autolevel level="1">
    <feature><name>Comics Writing</name><text>Draw.</text><choose>1</choose><swap>longrest</swap></feature>
    <feature optional="YES"><name>Comics Writing: Noir</name><text>Dark.</text></feature>
    <feature optional="YES"><name>Comics Writing: Manga</name><text>Fast.</text></feature>
    <feature optional="YES"><name>Comics Writing: Superhero</name><text>Bold.</text></feature>
    <feature><name>Splash Page</name><text>Big.</text><grantSpells uses="1" reset="L">Shield</grantSpells></feature>
    <counter><name>Ink</name><value>4*CHA+LVL</value><reset>L</reset></counter>
    <counter><name>Panels</name><value>2</value><reset>S</reset></counter>
    <spellChoices>2</spellChoices>
  </autolevel>
  <autolevel level="2"><feature><name>Comics Writing</name><text>Another style.</text><choose>1</choose></feature></autolevel>
</class>
<race><name>Sketchling</name><size>S</size><speed>25</speed>
  <trait><name>Doodle</name><text>Doodle a thing.</text><uses reset="S">PROF</uses></trait></race>
<spell><name>Shield</name><level>1</level><classes>Inker</classes></spell>
</compendium>`;

const setup = () => {
  const lib = buildLibrary([file('a', XML)]);
  const opts: RulesOptions = { ...defaultOptions, classLookup: (n) => lookup(lib, 'class', n)?.el, spellLookup: (n) => lookup(lib, 'spell', n)?.el };
  const c = Character.create('Ink');
  c.setRace(lookup(lib, 'race', 'Sketchling')!.el);
  c.abilities = { strength: 10, dexterity: 10, constitution: 10, intelligence: 10, wisdom: 10, charisma: 16 };
  const ce = applyLevelUp(c, { newClass: lookup(lib, 'class', 'Inker')!.el, hp: { method: 'max' }, choices: ['Comics Writing: Noir'] }, () => 1, opts);
  return { lib, opts, c, ce };
};

describe('homebrew class resources', () => {
  it('shows class counters, formula counters, feature-given spells and trait uses under Resources', () => {
    const { c, opts } = setup();
    const s = deriveSheet(c, emptyAppState(), opts);
    const by = Object.fromEntries(s.counters.map((x) => [x.name, x]));
    expect(by.Ink.value).toBe(4 * 3 + 1);
    expect(by.Panels.value).toBe(2);
    expect(by.Shield).toMatchObject({ value: 1, reset: 'L' });
    expect(by.Doodle).toMatchObject({ value: 2, reset: 'S' });
  });
  it('gives the listed spells, always prepared', () => {
    const { ce } = setup();
    const shield = classSpells(ce).find((sp) => childText(sp, 'name') === 'Shield');
    expect(childText(shield!, 'grantedBy')).toBe('Splash Page');
  });
  it('reads spells to learn per level', () => {
    const { lib } = setup();
    expect(classView(lookup(lib, 'class', 'Inker')!.el).spellChoices.get(1)).toBe(2);
  });
});

describe('homebrew option lists', () => {
  it('counts picks from every feature that grants the list, and keeps the change rule', () => {
    const { lib, c, ce, opts } = setup();
    const cv = classView(ce);
    const ctx = (level: number) => ({
      lib, cv, level, classFeatures: [{ name: 'Comics Writing', text: 'Draw.', level: 1 }, ...(level >= 2 ? [{ name: 'Comics Writing', text: 'Another style.', level: 2 }] : [])],
      known: new Set(deriveSheet(c, emptyAppState(), opts).features.map((f) => f.name)), spells: new Set<string>(), characterLevel: level, subclasses: [],
    });
    const g1 = optionGroups(ctx(1)).find((g) => g.family === 'Comics Writing')!;
    expect(g1.options.map((o) => o.label).sort()).toEqual(['Manga', 'Noir', 'Superhero']);
    expect(g1.max).toBe(1);
    expect(g1.known).toBe(1);
    expect(g1.swap).toBe('longrest');
    const g2 = optionGroups(ctx(2)).find((g) => g.family === 'Comics Writing')!;
    expect(g2.max).toBe(2);
    expect(g2.now).toBe(true);
  });
});
