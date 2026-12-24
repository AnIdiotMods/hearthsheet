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

describe('resources from text: wordings and names', () => {
  it('reads "can\'t use this feature again until"', () => {
    expect(usesFromText("If the cursed target dies, you regain hit points. You can't use this feature again until you finish a short or long rest.")).toEqual({ value: '1', min: 1, reset: 'S' });
  });
});

describe('multiclassing and dwarves', () => {
  it('lists unmet multiclass prerequisites', async () => {
    const { unmetMulticlass } = await import('../src/rules/multiclass');
    const sc = { strength: 10, dexterity: 14, constitution: 14, intelligence: 8, wisdom: 15, charisma: 12 };
    expect(unmetMulticlass(['Cleric', 'Wizard'], sc)).toEqual(['Wizard needs Intelligence 13']);
    expect(unmetMulticlass(['Fighter', 'Monk'], sc)).toEqual([]);
    expect(unmetMulticlass(['Paladin', 'Inker'], sc)).toEqual(['Paladin needs Strength 13 and Charisma 13']);
  });
  it("keeps a dwarf's speed in heavy armor without the Strength", () => {
    const lib = buildLibrary([file('d', `<compendium>
      <race><name>Dwarf</name><size>M</size><speed>25</speed><trait><name>Speed</name><text>Your speed is not reduced by wearing heavy armor.</text></trait></race>
      <race><name>Elf</name><size>M</size><speed>30</speed></race>
      <item><name>Plate</name><type>HA</type><ac>18</ac><strength>15</strength><weight>65</weight></item></compendium>`)]);
    for (const [race, speed] of [['Dwarf', 25], ['Elf', 20]] as const) {
      const c = Character.create('D');
      c.setRace(lookup(lib, 'race', race)!.el);
      setChildText(c.addItem(lookup(lib, 'item', 'Plate')!.el), 'equipped', '1');
      expect(deriveSheet(c, emptyAppState(), defaultOptions).speed).toBe(speed);
    }
  });
});

describe('dice as players type them', () => {
  it('rolls "1d20adv+5" and explains a zero-sided die', async () => {
    const { roll } = await import('../src/rules/dice');
    const seq = [3, 17];
    const r = roll('1d20adv+5', () => seq.shift()!);
    expect(r.total).toBe(22);
    expect(roll('1d20 dis + 2', () => 4).total).toBe(6);
    expect(() => roll('1d0')).toThrow(/at least one side/);
  });
});

describe('magic items marked only by "major"/"minor" or their type', () => {
  it('treats them as magic so they can be attuned', async () => {
    const { itemView } = await import('../src/model/compendium');
    const lib = buildLibrary([file('m', `<compendium>
      <item><name>Ring of Protection</name><detail>major</detail><type>RG</type><text>You gain a +1 bonus to AC and saving throws while wearing this ring.</text></item>
      <item><name>Signet</name><type>RG</type></item>
      <item><name>Elixir</name><detail>minor</detail><type>P</type></item>
      <item><name>Rope</name><type>G</type><detail>Adventuring Gear</detail></item></compendium>`)]);
    const v = (n: string) => itemView(lookup(lib, 'item', n)!.el);
    expect([v('Ring of Protection').magic, v('Signet').magic, v('Elixir').magic, v('Rope').magic]).toEqual([true, true, true, false]);
  });
});

describe('resources from subclass features', () => {
  const lib = buildLibrary([file('c', `<compendium>
    <class><name>Cleric</name><hd>8</hd><proficiency>Wisdom, Charisma</proficiency>
      <autolevel level="1"><feature><name>Divine Domain</name><text>Choose a domain.</text></feature></autolevel>
      <autolevel level="1"><feature optional="YES"><name>Divine Domain: Light Domain</name><text>The Light domain.</text></feature></autolevel>
      <autolevel level="1"><feature optional="YES"><name>Light Domain: Warding Flare</name><text>You can use this feature a number of times equal to your Wisdom modifier (a minimum of once). You regain all expended uses when you finish a long rest.</text></feature></autolevel>
      <autolevel level="2"><feature><name>Channel Divinity (1/rest)</name><text>Once you use your Channel Divinity, you must finish a short or long rest to use it again.</text></feature></autolevel>
    </class></compendium>`)]);
  it('names a subclass resource after the feature and does not repeat Channel Divinity', () => {
    const c = Character.create('Lumen');
    c.abilities = { ...c.abilities, wisdom: 16 };
    const cls = lookup(lib, 'class', 'Cleric')!.el;
    const ce = applyLevelUp(c, { newClass: cls, hp: { method: 'average' }, subclass: 'Light Domain', choices: ['Divine Domain: Light Domain', 'Light Domain: Warding Flare'] }, () => 1, defaultOptions);
    applyLevelUp(c, { existing: ce, hp: { method: 'average' }, choices: [] }, () => 1, defaultOptions);
    const names = deriveSheet(c, emptyAppState(), defaultOptions).counters.map((x) => `${x.name}=${x.value}`);
    expect(names).toContain('Warding Flare=3');
    expect(names.filter((n) => n.startsWith('Channel Divinity'))).toEqual(['Channel Divinity=1']);
  });
});
