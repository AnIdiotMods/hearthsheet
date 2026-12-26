// 0.7.1: custom stats ("Soul") used by modifiers, spellcasting, custom attacks and formulas.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { CompendiumFile, buildLibrary, lookup, parseModifier } from '../src/model/compendium';
import { Character, addCustomClassFeat, emptyAppState } from '../src/model/character';
import { newCustomAbility } from '../src/model/custom';
import { castingSettings, setCastingSettings } from '../src/model/casting';
import { attackDef, emptyAttack, newAttack } from '../src/model/attacks';
import { checkWithoutCharacter, formulaOk } from '../src/model/tracker';
import { RulesOptions, defaultOptions, deriveSheet } from '../src/rules/derive';
import { applyLevelUp } from '../src/rules/level';
import { resolveFormula } from '../src/rules/dice';
import { parseXml } from '../src/xml/xml';

const sample = readFileSync(new URL('./fixtures/sample-character.xml', import.meta.url), 'utf8');
// Sample character: level 1 Fighter (prof +2).
const load = () => Character.parse(sample);
const withSoul = (score = 14) => { const c = load(); c.insert(newCustomAbility(c.ch, { name: 'Soul', abbr: 'SOUL', score, saveProf: true })); return c; };
const mod = (category: string, text: string) => parseModifier(parseXml(`<modifier category="${category}">${text}</modifier>`).doc.root)!;
const ctx = { abilityMods: [1, 2, 3, 4, 5, 6], spellMod: 0, prof: 2, level: 3, hpCurrent: 10, custom: { SOUL: 3 } };

describe('custom stats in formulas', () => {
  it('replaces the stat by its token and leaves dice and the standard words alone', () => {
    expect(resolveFormula('1d8+SOUL', ctx)).toBe('1d8+3');
    expect(resolveFormula('4*soul+LVL', ctx)).toBe('12+3');
    expect(resolveFormula('4d6kh3+SOUL+STR', ctx)).toBe('4d6kh3+3+1');
    expect(resolveFormula('1d20adv+SOUL', ctx)).toBe('1d20adv+3');
    expect(resolveFormula('SOULS', ctx)).toBe('SOULS');
  });

  it('the Creator accepts a custom stat in a formula, since it has no character to check against', () => {
    expect(formulaOk('4*SOUL+LVL', checkWithoutCharacter)).toBe(true);
    expect(formulaOk('d20+SOUL', checkWithoutCharacter)).toBe(false); // dice are not a maximum
    expect(checkWithoutCharacter('d20+SOUL')).toBe('d20+0');
  });
});

describe('modifiers aimed at a custom stat', () => {
  it('parses them by name', () => {
    expect(mod('ability score', 'soul +2')).toMatchObject({ category: 'ability score', target: 'soul', mode: 'add', value: 2 });
    expect(mod('ability score', 'Soul 18')).toMatchObject({ category: 'ability score', target: 'soul', mode: 'set', value: 18 });
    expect(mod('saving throw', 'soul save +1')).toMatchObject({ category: 'saving throw', target: 'soul', value: 1 });
    expect(mod('ability modifier', 'soul modifier +1')).toMatchObject({ category: 'ability modifier', target: 'soul', value: 1 });
    // Standard abilities and bonuses are unchanged.
    expect(mod('ability score', 'strength +2')).toMatchObject({ target: 'strength' });
    expect(mod('bonus', 'ac +1')).toMatchObject({ category: 'bonus', target: 'ac' });
  });

  it('raise the score, modifier and save on the sheet', () => {
    const c = withSoul(14);
    expect(deriveSheet(c, emptyAppState()).customAbilities[0]).toMatchObject({ score: 14, base: 14, mod: 2, save: 4 });
    addCustomClassFeat(c.classes[0], 'Soul Forged', 'Your soul hardens.', [
      { category: 'ability score', text: 'soul +2' }, { category: 'saving throw', text: 'soul save +1' },
    ]);
    expect(deriveSheet(c, emptyAppState()).customAbilities[0]).toMatchObject({ score: 16, base: 14, mod: 3, save: 6 });
    addCustomClassFeat(c.classes[0], 'Soul Spark', 'x', [{ category: 'ability modifier', text: 'SOUL modifier +1' }, { category: 'bonus', text: 'soul save +1' }]);
    expect(deriveSheet(c, emptyAppState()).customAbilities[0]).toMatchObject({ score: 16, mod: 4, save: 8 });
    addCustomClassFeat(c.classes[0], 'Soul Crown', 'x', [{ category: 'ability score', text: 'soul 20' }]);
    expect(deriveSheet(c, emptyAppState()).customAbilities[0]).toMatchObject({ score: 22, mod: 7 }); // set to 20, then +2
  });

  it('skills based on the stat follow the modifiers', () => {
    const c = withSoul(10);
    addCustomClassFeat(c.classes[0], 'Soul Forged', 'x', [{ category: 'ability score', text: 'soul +4' }]);
    const s = deriveSheet(c, emptyAppState());
    expect(s.customAbilities[0].mod).toBe(2);
    expect(s.formula.custom).toEqual({ SOUL: 2 });
  });
});

describe('custom attacks with a custom stat', () => {
  it('uses the stat for the attack and in the damage formula', () => {
    const c = withSoul(16); // +3
    c.insert(newAttack({ ...emptyAttack(), name: 'Soul Lash', ability: 'custom:c1', proficient: true, damage: '1d8', addMod: true }));
    c.insert(newAttack({ ...emptyAttack(), name: 'Soul Burst', ability: '', proficient: false, damage: '2d6+SOUL', addMod: false }));
    const s = deriveSheet(c, emptyAppState());
    expect(s.attacks.find((a) => a.name === 'Soul Lash')).toMatchObject({ bonus: 5, damage: '1d8+3' });
    expect(s.attacks.find((a) => a.name === 'Soul Burst')).toMatchObject({ bonus: 0, damage: '2d6+3' });
    // Saved by key and read back.
    const again = Character.parse(c.serialize());
    expect(attackDef(again.customAttacks[0]).ability).toBe('custom:c1');
    expect(deriveSheet(again, emptyAppState()).attacks.find((a) => a.name === 'Soul Lash')!.bonus).toBe(5);
  });
});

const file = (id: string, xml: string): CompendiumFile => ({ id, fileName: `${id}.xml`, xml, importedAt: 0, enabled: true });
const CLASSES = `<compendium>
<class><name>Cleric</name><hd>8</hd><spellAbility>Wisdom</spellAbility>
  <autolevel level="1"><slots>3,2</slots><feature><name>Spellcasting</name><text>You prepare a number of cleric spells equal to your Wisdom modifier + your cleric level (minimum of one spell).</text></feature></autolevel>
</class>
<class><name>Soulbinder</name><hd>8</hd><spellAbility>Soul</spellAbility>
  <autolevel level="1"><slots>2,2</slots><feature><name>Spellcasting</name><text>You cast spells with your soul.</text></feature>
    <counter><name>Soul Points</name><value>SOUL+LVL</value><reset>L</reset></counter></autolevel>
</class>
<class><name>Wizard</name><hd>6</hd><spellAbility>Intelligence</spellAbility>
  <autolevel level="1"><slots>3,2</slots><feature><name>Spellcasting</name><text>x</text></feature></autolevel>
</class>
</compendium>`;

describe('spellcasting with a custom stat', () => {
  const setup = (cls: string, soul: number | null) => {
    const lib = buildLibrary([file('a', CLASSES)]);
    const opts: RulesOptions = { ...defaultOptions, classLookup: (n) => lookup(lib, 'class', n)?.el };
    const c = Character.create('Soul');
    c.abilities = { strength: 10, dexterity: 10, constitution: 10, intelligence: 12, wisdom: 10, charisma: 10 };
    if (soul !== null) c.insert(newCustomAbility(c.ch, { name: 'Soul', abbr: 'SOUL', score: soul, saveProf: false }));
    const ce = applyLevelUp(c, { newClass: lookup(lib, 'class', cls)!.el, hp: { method: 'max' }, choices: [] }, () => 1, opts);
    return { c, ce, opts };
  };

  it('a homebrew class that names a custom stat casts with it', () => {
    const { c, opts } = setup('Soulbinder', 18); // +4
    const s = deriveSheet(c, emptyAppState(), opts);
    expect(s.spellcasting[0]).toMatchObject({ className: 'Soulbinder', abilityKey: 'custom:c1', abilityLabel: 'SOUL', dc: 8 + 2 + 4, attack: 2 + 4 });
    expect(s.formula.spellMod).toBe(4);
    expect(s.counters.find((x) => x.name === 'Soul Points')).toMatchObject({ value: 5 });
    // The class keeps the name even without the compendium.
    const alone = Character.parse(c.serialize());
    expect(deriveSheet(alone, emptyAppState()).spellcasting[0]).toMatchObject({ abilityLabel: 'SOUL', dc: 14 });
  });

  it('warns, and uses Intelligence, until the custom stat exists', () => {
    const { c, opts } = setup('Soulbinder', null);
    const s = deriveSheet(c, emptyAppState(), opts);
    expect(s.spellcasting[0]).toMatchObject({ abilityLabel: 'INT', dc: 8 + 2 + 1 });
    expect(s.warnings.join(' ')).toMatch(/Soulbinder casts with Soul: add a custom ability named Soul/);
  });

  it('prepared spells follow the custom stat', () => {
    const { c, ce, opts } = setup('Cleric', 18); // +4, Wisdom +0
    expect(deriveSheet(c, emptyAppState(), opts).spellcasting[0].limit).toMatchObject({ mode: 'prepared', max: 1 });
    setCastingSettings(ce, { ...castingSettings(ce), ability: null, customAbility: 'custom:c1' });
    expect(deriveSheet(c, emptyAppState(), opts).spellcasting[0].limit).toMatchObject({ mode: 'prepared', max: 5, basis: expect.stringMatching(/^Soul modifier/) });
  });

  it('any class can be switched to a custom stat on the sheet, and back', () => {
    const { c, ce, opts } = setup('Wizard', 8); // -1
    expect(deriveSheet(c, emptyAppState(), opts).spellcasting[0]).toMatchObject({ abilityLabel: 'INT', dc: 11 });
    setCastingSettings(ce, { ...castingSettings(ce), ability: null, customAbility: 'custom:c1' });
    expect(deriveSheet(c, emptyAppState(), opts).spellcasting[0]).toMatchObject({ abilityKey: 'custom:c1', abilityLabel: 'SOUL', dc: 9, attack: 1 });
    expect(deriveSheet(Character.parse(c.serialize()), emptyAppState(), opts).spellcasting[0].dc).toBe(9);
    setCastingSettings(ce, { ...castingSettings(ce), ability: null, customAbility: null });
    expect(deriveSheet(c, emptyAppState(), opts).spellcasting[0]).toMatchObject({ abilityLabel: 'INT', dc: 11 });
  });
});
