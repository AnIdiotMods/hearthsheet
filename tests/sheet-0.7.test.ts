// 0.7 sheet additions: custom attacks, features that swap or add an ability, uses read from a
// feature's description, and changing race after creation.
import { describe, expect, it } from 'vitest';
import { CompendiumFile, buildLibrary, lookup } from '../src/model/compendium';
import { Character, emptyAppState } from '../src/model/character';
import { newAttack, attackDef, emptyAttack } from '../src/model/attacks';
import { RulesOptions, defaultOptions, deriveSheet } from '../src/rules/derive';
import { applyLevelUp } from '../src/rules/level';
import { findReplacements, usesFromText } from '../src/rules/replacements';
import { setChildText } from '../src/xml/xml';

const file = (id: string, xml: string): CompendiumFile => ({ id, fileName: `${id}.xml`, xml, importedAt: 0, enabled: true });
const XML = `<compendium>
<class><name>Duelist</name><hd>8</hd><proficiency>Dexterity, Charisma</proficiency><weapons>Simple Weapons, Martial Weapons</weapons>
  <autolevel level="1">
    <feature><name>Stage Presence</name><text>When you attack with a weapon, you can use your Charisma modifier, instead of Strength or Dexterity, for the attack and damage rolls.</text></feature>
    <feature><name>Showtime</name><text>You can add your Charisma modifier to your initiative rolls.</text></feature>
    <feature><name>Costume</name><text>While you aren't wearing any armor, your Armor Class equals 10 + your Dexterity modifier + your Charisma modifier.</text></feature>
    <feature><name>Encore</name><text>You can take one additional action. Once you use this feature, you can't use it again until you finish a short or long rest.</text></feature>
    <feature><name>Applause</name><text>You can do this a number of times equal to your Charisma modifier (a minimum of once). You regain all expended uses when you finish a long rest.</text></feature>
    <feature><name>Script Reading</name><text>You can use your Charisma modifier instead of your Intelligence modifier for History checks.</text></feature>
  </autolevel>
</class>
<race><name>Elf</name><size>M</size><speed>30</speed><ability>Dex 2</ability><trait><name>Keen Senses</name><text>Perception.</text></trait></race>
<race><name>Human</name><size>M</size><speed>30</speed><trait><name>Versatile</name><text>Skilled.</text></trait></race>
<item><name>Rapier</name><type>M</type><dmg1>1d8</dmg1><dmgType>P</dmgType><property>F,M</property><weight>2</weight></item>
</compendium>`;

const setup = () => {
  const lib = buildLibrary([file('a', XML)]);
  const opts: RulesOptions = { ...defaultOptions, classLookup: (n) => lookup(lib, 'class', n)?.el };
  const c = Character.create('Vale');
  c.setRace(lookup(lib, 'race', 'Elf')!.el);
  c.abilities = { strength: 8, dexterity: 12, constitution: 10, intelligence: 10, wisdom: 10, charisma: 18 };
  applyLevelUp(c, { newClass: lookup(lib, 'class', 'Duelist')!.el, hp: { method: 'max' } }, () => 1, opts);
  return { lib, opts, c };
};

describe('features that use another ability', () => {
  it('uses Charisma for weapon attacks, AC, initiative and History when the text says so', () => {
    const { c, opts, lib } = setup();
    const rapier = c.addItem(lookup(lib, 'item', 'Rapier')!.el);
    setChildText(rapier, 'equipped', '1');
    const s = deriveSheet(c, emptyAppState(), opts);
    const at = s.attacks.find((a) => a.name === 'Rapier')!;
    expect(at.bonus).toBe(4 + 2); // CHA +4, proficiency +2
    expect(at.damage).toBe('1d8+4');
    expect(s.ac).toBe(10 + 2 + 4); // Dex 14 (+2) with the elf bonus, Cha +4
    expect(s.initiative).toBe(2 + 4);
    expect(s.skills.find((k) => k.name === 'History')!.bonus).toBe(4);
  });
  it('ignores swaps that are not about weapons', () => {
    const r = findReplacements([{ name: 'Arms', text: 'You can use your Wisdom modifier in place of your Strength modifier when making attack and damage rolls with these arms.' }]);
    expect(r.attack).toEqual([]);
  });
});

describe('uses read from the description', () => {
  it('reads common wordings', () => {
    expect(usesFromText("Once you use this trait, you can't use it again until you finish a long rest.")).toEqual({ value: '1', min: 1, reset: 'L' });
    expect(usesFromText('You can use this feature a number of times equal to your proficiency bonus, and you regain all expended uses when you finish a long rest.')).toEqual({ value: 'PROF', min: 1, reset: 'L' });
    expect(usesFromText('You can use it twice, and regain expended uses when you finish a short or long rest.')).toEqual({ value: '2', min: 1, reset: 'S' });
    expect(usesFromText('You have advantage on saving throws against poison.')).toBeNull();
  });
  it('adds them to the Resources tab', () => {
    const { c, opts } = setup();
    const by = Object.fromEntries(deriveSheet(c, emptyAppState(), opts).counters.map((x) => [x.name, x]));
    expect(by.Encore).toMatchObject({ value: 1, reset: 'S', fromText: true });
    expect(by.Applause).toMatchObject({ value: 4, reset: 'L' });
  });
});

describe('custom attacks', () => {
  it('works out the bonus and damage from the chosen ability', () => {
    const { c, opts } = setup();
    c.insert(newAttack({ ...emptyAttack(), name: 'Ink Blast', ability: 'CHA', damage: '2d6+PROF', damageType: 'force', range: '60 ft' }));
    const at = deriveSheet(c, emptyAppState(), opts).attacks.find((a) => a.name === 'Ink Blast')!;
    expect(at.bonus).toBe(4 + 2);
    expect(at.damage).toBe('2d6+2+4');
    expect(at.custom).toBeTruthy();
    expect(attackDef(at.custom!).range).toBe('60 ft');
  });
  it('round-trips through the character file', () => {
    const { c } = setup();
    c.insert(newAttack({ ...emptyAttack(), name: 'Claws', ability: 'STR', proficient: false, bonus: 1, damage: '1d4' }));
    const again = Character.parse(c.serialize());
    expect(again.customAttacks.map(attackDef)[0]).toMatchObject({ name: 'Claws', proficient: false, bonus: 1, damage: '1d4' });
  });
});

describe('changing race', () => {
  it('replaces the old race and its bonuses', () => {
    const { c, lib } = setup();
    c.setRace(lookup(lib, 'race', 'Human')!.el);
    c.addRaceAbilityBonus('wisdom', 1);
    const s = deriveSheet(c, emptyAppState(), defaultOptions);
    expect(s.scores.dexterity).toBe(12);
    expect(s.scores.wisdom).toBe(11);
    expect(s.features.some((f) => f.name === 'Keen Senses')).toBe(false);
  });
});


describe('proficiencies in feature text', () => {
  it('reads armor and weapons', async () => {
    const { proficienciesFromText } = await import('../src/rules/replacements');
    expect(proficienciesFromText('At 1st level, you gain proficiency with medium armor, shields, and martial weapons.')).toEqual({ armor: ['medium armor', 'shields'], weapons: ['martial weapons'] });
    expect(proficienciesFromText('You have proficiency with the longsword, shortsword, shortbow, and longbow.').weapons).toEqual(['longsword', 'shortsword', 'shortbow', 'longbow']);
    expect(proficienciesFromText('You gain proficiency in the Insight skill.')).toEqual({ armor: [], weapons: [] });
  });
});
