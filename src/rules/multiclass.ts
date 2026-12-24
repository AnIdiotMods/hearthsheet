// The multiclassing table: what a class gives when it is not a character's first class.
/** Proficiencies a class gives when it is not the character's first class (the multiclassing table). */
const MULTICLASS: Record<string, { armor: string; weapons: string; tools: string }> = {
  artificer: { armor: 'Light Armor, Medium Armor, Shields', weapons: '', tools: "Thieves' Tools, Tinker's Tools" },
  barbarian: { armor: 'Shields', weapons: 'Simple Weapons, Martial Weapons', tools: '' },
  bard: { armor: 'Light Armor', weapons: '', tools: '' },
  cleric: { armor: 'Light Armor, Medium Armor, Shields', weapons: '', tools: '' },
  druid: { armor: 'Light Armor, Medium Armor, Shields', weapons: '', tools: '' },
  fighter: { armor: 'Light Armor, Medium Armor, Shields', weapons: 'Simple Weapons, Martial Weapons', tools: '' },
  monk: { armor: '', weapons: 'Simple Weapons, Shortswords', tools: '' },
  paladin: { armor: 'Light Armor, Medium Armor, Shields', weapons: 'Simple Weapons, Martial Weapons', tools: '' },
  ranger: { armor: 'Light Armor, Medium Armor, Shields', weapons: 'Simple Weapons, Martial Weapons', tools: '' },
  rogue: { armor: 'Light Armor', weapons: '', tools: "Thieves' Tools" },
  sorcerer: { armor: '', weapons: '', tools: '' },
  warlock: { armor: 'Light Armor', weapons: 'Simple Weapons', tools: '' },
  wizard: { armor: '', weapons: '', tools: '' },
};
/** "Fighter", "Fighter (2024)", "Fighter [PHB]" → the table row; null for other classes. */
export function multiclassProficiencies(className: string) {
  const base = className.toLowerCase().replace(/\s*[([].*$/, '').trim();
  return MULTICLASS[base] ?? null;
}

type Ab = 'strength' | 'dexterity' | 'constitution' | 'intelligence' | 'wisdom' | 'charisma';
/** Multiclassing prerequisites: every ability in one of the groups must be 13 or higher. */
const PREREQ: Record<string, Ab[][]> = {
  artificer: [['intelligence']], barbarian: [['strength']], bard: [['charisma']], cleric: [['wisdom']], druid: [['wisdom']],
  fighter: [['strength'], ['dexterity']], monk: [['dexterity', 'wisdom']], paladin: [['strength', 'charisma']],
  ranger: [['dexterity', 'wisdom']], rogue: [['dexterity']], sorcerer: [['charisma']], warlock: [['charisma']], wizard: [['intelligence']],
};
const cap = (a: string) => a[0].toUpperCase() + a.slice(1);

/**
 * Multiclassing prerequisites the character does not meet, for the classes it has and the one it is
 * taking ("Wizard needs Intelligence 13"). Classes without a known prerequisite (homebrew) are skipped.
 */
export function unmetMulticlass(classNames: string[], scores: Record<Ab, number>): string[] {
  const out: string[] = [];
  for (const name of classNames) {
    const groups = PREREQ[name.toLowerCase().replace(/\s*[([].*$/, '').trim()];
    if (!groups || groups.some((g) => g.every((a) => scores[a] >= 13))) continue;
    out.push(`${name} needs ${groups.map((g) => g.map((a) => `${cap(a)} 13`).join(' and ')).join(' or ')}`);
  }
  return out;
}
