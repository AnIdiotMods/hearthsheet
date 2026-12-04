import { describe, expect, it } from 'vitest';
import { buildLibrary, CompendiumFile, itemView, lookup } from '../src/model/compendium';
import { Character, emptyAppState, setAttuned, setEquipped } from '../src/model/character';
import { deriveSheet } from '../src/rules/derive';

const file = (id: string, xml: string): CompendiumFile => ({ id, fileName: `${id}.xml`, xml, importedAt: 0, enabled: true });

// Items as many compendiums write them: no <modifier> elements, the bonus only in the name and text.
const lib = buildLibrary([file('i', `<compendium>
  <item><name>Studded Leather Armor</name><type>LA</type><ac>12</ac></item>
  <item><name>+2 Studded Leather Armor</name><type>LA</type><magic>1</magic><ac>12</ac><detail>rare, Light Armor</detail>
    <text>You have a +2 bonus to AC while wearing this armor.</text></item>
  <item><name>+1 Shield</name><type>S</type><magic>1</magic><ac>2</ac><text>While holding this shield, you have a +1 bonus to AC.</text></item>
  <item><name>+1 Longsword</name><type>M</type><magic>1</magic><dmg1>1d8</dmg1><dmg2>1d10</dmg2><dmgType>S</dmgType><property>V,M</property>
    <text>You have a +1 bonus to attack and damage rolls made with this magic weapon.</text></item>
  <item><name>Dagger</name><type>M</type><dmg1>1d4</dmg1><dmgType>P</dmgType><property>F,L,T</property></item>
  <item><name>+1 Net</name><type>R</type><dmg1>0</dmg1><text>You have a +1 bonus to attack rolls made with this weapon.</text></item>
  <item><name>Moon Sickle, +2</name><type>M</type><dmg1>1d4</dmg1><detail>requires attunement by a druid or ranger</detail>
    <text>While holding this magic weapon, you gain a bonus to attack and damage rolls made with it, and you gain a +2 bonus to spell attack rolls and the saving throw DCs of your druid and ranger spells.</text></item>
  <item><name>Ring of Protection</name><type>RG</type><detail>rare (requires attunement)</detail>
    <text>You gain a +1 bonus to AC and saving throws while wearing this ring.</text></item>
  <item><name>Bracers of Defense</name><type>W</type><text>While wearing these bracers, you gain a +2 bonus to AC if you are wearing no armor and using no shield.</text></item>
  <item><name>Gauntlets of Ogre Power</name><type>W</type><text>Your Strength score is 19 while you wear these gauntlets.</text></item>
  <item><name>Plain Shield</name><type>S</type><ac>2</ac><modifier category="bonus">ac +3</modifier>
    <text>You have a +1 bonus to AC.</text></item>
</compendium>`)]);
const item = (n: string) => lookup(lib, 'item', n)!.el;

const fighter = () => {
  const c = Character.create('F');
  c.abilities = { strength: 14, dexterity: 16, constitution: 10, intelligence: 10, wisdom: 10, charisma: 10 };
  return c;
};
const wear = (c: Character, n: string, attune = false) => {
  const e = c.addItem(item(n));
  setEquipped(e, true);
  if (attune) setAttuned(e, true);
  return e;
};

describe('magic item bonuses written only in the name and text', () => {
  it('+2 Studded Leather Armor adds 2 to AC, and the note names the item', () => {
    const c = fighter();
    wear(c, 'Studded Leather Armor');
    expect(deriveSheet(c, emptyAppState()).ac).toBe(15);
    const m = fighter();
    wear(m, '+2 Studded Leather Armor');
    const s = deriveSheet(m, emptyAppState());
    expect(s.ac).toBe(17);
    expect(s.acNotes.join(' ')).toContain('+2 Studded Leather Armor +2');
  });

  it('+1 Shield adds 3 in all', () => {
    const c = fighter();
    wear(c, '+2 Studded Leather Armor');
    wear(c, '+1 Shield');
    expect(deriveSheet(c, emptyAppState()).ac).toBe(20);
  });

  it('a spare armour or shield ticked as equipped adds nothing; the better one counts', () => {
    const c = fighter();
    wear(c, 'Studded Leather Armor');
    wear(c, '+2 Studded Leather Armor');
    wear(c, '+1 Shield');
    wear(c, '+1 Shield');
    const s = deriveSheet(c, emptyAppState());
    expect(s.ac).toBe(20);
    expect(s.acNotes.filter((n) => n.startsWith('+1 Shield'))).toEqual(['+1 Shield +2', '+1 Shield +1']);
  });

  it('a +1 weapon adds 1 to its own attack and damage, not to other weapons', () => {
    const c = fighter();
    wear(c, '+1 Longsword');
    wear(c, 'Dagger');
    const s = deriveSheet(c, emptyAppState());
    const ls = s.attacks.find((a) => a.name === '+1 Longsword')!;
    const dg = s.attacks.find((a) => a.name === 'Dagger')!;
    expect(ls.damage).toBe('1d8+3'); // Str +2, magic +1
    expect(ls.versatile).toBe('1d10+3');
    expect(dg.damage).toBe('1d4+3'); // Dex +3 (finesse), no magic
    expect(ls.bonus - dg.bonus).toBe(-1 + 1); // Str 2 + 1 magic vs Dex 3
  });

  it('reads attack-only bonuses, spell focus bonuses and a bonus written after the name', () => {
    expect(itemView(item('+1 Net')).modifiers.map((m) => m.raw)).toEqual(['weapon attacks +1']);
    expect(itemView(item('Moon Sickle, +2')).modifiers.map((m) => m.raw).sort())
      .toEqual(['spell attack +2', 'spell dc +2', 'weapon attacks +2', 'weapon damage +2']);
  });

  it('an item that needs attunement does nothing until it is attuned', () => {
    const c = fighter();
    const ring = wear(c, 'Ring of Protection');
    const sickle = wear(c, 'Moon Sickle, +2');
    let s = deriveSheet(c, emptyAppState());
    expect(s.ac).toBe(13);
    expect(s.attacks.find((a) => a.name === 'Moon Sickle, +2')!.damage).toBe('1d4+2');
    setAttuned(ring, true);
    setAttuned(sickle, true);
    s = deriveSheet(c, emptyAppState());
    expect(s.ac).toBe(14);
    expect(s.saves.find((x) => x.ability === 'wisdom')!.bonus).toBe(1);
    expect(s.attacks.find((a) => a.name === 'Moon Sickle, +2')!.damage).toBe('1d4+4');
  });

  it('sets a score from "Your Strength score is 19", and leaves conditional bonuses alone', () => {
    const c = fighter();
    wear(c, 'Gauntlets of Ogre Power');
    wear(c, 'Bracers of Defense');
    const s = deriveSheet(c, emptyAppState());
    expect(s.scores.strength).toBe(19);
    expect(s.ac).toBe(13);
  });

  it('explicit <modifier> elements win over the text', () => {
    expect(itemView(item('Plain Shield')).modifiers.map((m) => m.raw)).toEqual(['ac +3']);
  });
});
