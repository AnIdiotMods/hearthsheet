// Custom attacks: attacks the player defines on the sheet (a spell attack, a natural weapon, a
// homebrew ability). Stored as <customAttack> elements inside <character>, a Hearthsheet extension
// that other apps are expected to ignore:
//
//   <customAttack><name>Ink Blast</name><ability>CHA</ability><proficient>1</proficient><bonus>0</bonus>
//     <damage>2d6</damage><addMod>1</addMod><damageType>force</damageType><range>60 ft</range><notes/></customAttack>
//
// <ability> is STR..CHA, SPELL (spellcasting ability) or empty (no ability). <damage> may use the
// character's numbers (PROF, LVL, STR..CHA, SPELL).

import { XElement, childText, el, setChildText } from '../xml/xml';

export const ATTACK_TAG = 'customAttack';
export type AttackAbility = '' | 'STR' | 'DEX' | 'CON' | 'INT' | 'WIS' | 'CHA' | 'SPELL' | `custom:${string}`;
export const ATTACK_ABILITIES: Record<Exclude<AttackAbility, `custom:${string}`>, string> = {
  STR: 'Strength', DEX: 'Dexterity', CON: 'Constitution', INT: 'Intelligence', WIS: 'Wisdom', CHA: 'Charisma', SPELL: 'Spellcasting ability', '': 'None',
};

export interface AttackDef {
  name: string; ability: AttackAbility; proficient: boolean; bonus: number;
  damage: string; addMod: boolean; damageType: string; range: string; notes: string;
}

export const emptyAttack = (): AttackDef => ({
  name: '', ability: 'STR', proficient: true, bonus: 0, damage: '1d6', addMod: true, damageType: '', range: '', notes: '',
});

export function attackDef(e: XElement): AttackDef {
  const raw = childText(e, 'ability').trim();
  const ab = raw.toUpperCase();
  return {
    name: childText(e, 'name'),
    // A custom stat is stored by its key ("custom:c1").
    ability: (/^custom:/i.test(raw) ? raw : ab in ATTACK_ABILITIES ? ab : '') as AttackAbility,
    proficient: childText(e, 'proficient') !== '0',
    bonus: parseInt(childText(e, 'bonus'), 10) || 0,
    damage: childText(e, 'damage'),
    addMod: childText(e, 'addMod') !== '0',
    damageType: childText(e, 'damageType'),
    range: childText(e, 'range'),
    notes: childText(e, 'notes'),
  };
}

export function writeAttack(e: XElement, d: AttackDef) {
  setChildText(e, 'name', d.name);
  setChildText(e, 'ability', d.ability);
  setChildText(e, 'proficient', d.proficient ? '1' : '0');
  setChildText(e, 'bonus', String(d.bonus || 0));
  setChildText(e, 'damage', d.damage);
  setChildText(e, 'addMod', d.addMod ? '1' : '0');
  setChildText(e, 'damageType', d.damageType);
  setChildText(e, 'range', d.range);
  setChildText(e, 'notes', d.notes);
}

export function newAttack(d: AttackDef): XElement {
  const e = el(ATTACK_TAG);
  writeAttack(e, d);
  return e;
}
