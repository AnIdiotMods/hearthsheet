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
