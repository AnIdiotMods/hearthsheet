// Features whose text says to use one ability in place of another (or to add one), read from the
// description so homebrew and compendium features work without special data:
//   "you can use your Charisma modifier, instead of Strength or Dexterity, for the attack and damage rolls"
//   "you can add your Wisdom modifier to your initiative"
//   "while you aren't wearing armor, your AC equals 10 + your Dexterity modifier + your Charisma modifier"
//   "you can use your Intelligence modifier instead of your Strength modifier for Athletics checks"
// The sheet uses the other ability when it gives the higher number, and says which feature did it.

import { ABILITIES, Ability, SKILLS } from '../model/terms';

const A = '(strength|dexterity|constitution|intelligence|wisdom|charisma)';
const ab = (s: string) => s.toLowerCase() as Ability;

export interface Replacements {
  /** Abilities that may be used for weapon attack and damage rolls in place of `replaces` (empty: any). */
  attack: { ability: Ability; replaces: Ability[]; source: string }[];
  /** Ability modifiers added to initiative. */
  initiative: { ability: Ability; source: string }[];
  /** Armor Class formulas without armor: base + the abilities' modifiers. */
  unarmoredAc: { base: number; abilities: Ability[]; shield: boolean; source: string }[];
  /** A skill rolled with another ability. */
  skill: { skill: string; ability: Ability; source: string }[];
}

/** The sentence around a match (to check what it is about). */
const sentenceAt = (t: string, i: number) => t.slice(Math.max(0, t.lastIndexOf('.', i) + 1), (t.indexOf('.', i) + 1 || t.length + 1) - 1);

export function findReplacements(features: { name: string; text: string }[]): Replacements {
  const r: Replacements = { attack: [], initiative: [], unarmoredAc: [], skill: [] };
  for (const f of features) {
    const t = f.text.replace(/\s+/g, ' ');
    const source = f.name;
    // Only for weapons ("when you attack with a magic weapon", "with that weapon"), not for other
    // attacks a feature makes (the Astral Self's arms).
    const attackPatterns = [
      new RegExp(`use your ${A} modifier,? (?:instead of|rather than|in place of) (?:your |using )?${A}(?: modifier)?(?:,? (?:or|and) ${A})?(?: modifier)?,? (?:for|when making) (?:the |your )?attack (?:and|or) damage rolls`, 'gi'),
      new RegExp(`use your ${A} modifier for (?:the |your )?attack (?:and|or) damage rolls,? instead of (?:using )?(?:your )?${A}(?: (?:or|and) ${A})?`, 'gi'),
    ];
    for (const re of attackPatterns) {
      for (const m of t.matchAll(re)) {
        if (!/weapon/i.test(sentenceAt(t, m.index ?? 0))) continue;
        r.attack.push({ ability: ab(m[1]), replaces: [m[2], m[3]].filter(Boolean).map(ab), source });
      }
    }
    for (const m of t.matchAll(new RegExp(`add your ${A} modifier to (?:your )?initiative`, 'gi'))) {
      r.initiative.push({ ability: ab(m[1]), source });
    }
    if (/(?:not|n't|n’t) wearing (?:any )?armor|wearing no armor|unarmored/i.test(t)) {
      for (const m of t.matchAll(new RegExp(`(?:armor class|\\bAC\\b) (?:equals|is equal to|is|of|becomes) (\\d+) \\+ your ${A} modifier(?: \\+ your ${A} modifier)?`, 'gi'))) {
        r.unarmoredAc.push({ base: +m[1], abilities: [m[2], m[3]].filter(Boolean).map(ab), shield: !/without (?:using )?a shield|no shield|not (?:wielding|using|holding) a shield|n['’]t (?:wielding|using|holding) a shield/i.test(t), source });
      }
    }
    for (const m of t.matchAll(new RegExp(`use your ${A} modifier (?:instead of|in place of|rather than) (?:your )?${A}(?: modifier)? (?:for|when making|when you make) (?:an? |your )?([A-Za-z ]+?) checks?`, 'gi'))) {
      const name = m[3].trim().toLowerCase().replace(/^\(|\)$/g, '');
      const sk = SKILLS.find(([n]) => name.endsWith(n.toLowerCase()));
      if (sk) r.skill.push({ skill: sk[0], ability: ab(m[1]), source });
    }
  }
  return r;
}

export const isAbility = (s: string): s is Ability => (ABILITIES as readonly string[]).includes(s);

/**
 * Uses per rest described only in a feature's text ("Once you use this trait, you can't use it again
 * until you finish a long rest", "a number of times equal to your Charisma modifier (minimum of
 * once) ... regain all expended uses when you finish a long rest"). `value` is a formula for the
 * sheet (a number, PROF or an ability); `min` is the least it can be. Null if the text gives no
 * count and rest.
 */
export function usesFromText(text: string): { value: string; min: number; reset: 'S' | 'L' } | null {
  const t = text.replace(/\s+/g, ' ');
  if (/spell slots?/i.test(t) && /regain/i.test(t) && !/this (feature|trait)/i.test(t)) return null;
  const restM = /(?:until|when|after|before) you (?:finish|complete) a (short or long|long or short|short|long) rest/i.exec(t)
    ?? /once per (short or long|short|long) rest/i.exec(t);
  if (!restM) return null;
  const reset = /short/i.test(restM[1]) ? 'S' : 'L';
  const abilityM = new RegExp(`(?:number of times|times) equal to (?:1 \\+ )?your ${A} modifier(?: \\((?:a )?minimum of (?:once|one|1)\\))?`, 'i').exec(t);
  if (abilityM) {
    const short = { strength: 'STR', dexterity: 'DEX', constitution: 'CON', intelligence: 'INT', wisdom: 'WIS', charisma: 'CHA' }[ab(abilityM[1])];
    return { value: /1 \+ your/i.test(abilityM[0]) ? `1+${short}` : short, min: /minimum/i.test(abilityM[0]) ? 1 : 0, reset };
  }
  if (/(?:number of times|times) equal to your proficiency bonus/i.test(t)) return { value: 'PROF', min: 1, reset };
  const words: Record<string, number> = { once: 1, twice: 2, 'three times': 3, 'four times': 4, 'five times': 5 };
  const countM = /(?:use (?:this|it|the) (?:feature|trait|ability)|use it|do so|this way|cast (?:it|the spell|this spell)[^.]*?) (once|twice|three times|four times|five times|(\d+) times)/i.exec(t)
    ?? /\b(once|twice|three times|(\d+) times)\b[^.]*?(?:per|until you finish a|before you finish a)/i.exec(t);
  if (countM) return { value: String(countM[2] ? +countM[2] : words[countM[1].toLowerCase()] ?? 1), min: 1, reset };
  const it = "(?:it|this(?: feature| trait| ability| power)?|so|that)";
  if (new RegExp(`once you (?:use|have used) (?:this|it|the)|can(?:'|’|no)t (?:use|do) ${it} again|must finish a (?:short or long|long|short) rest before (?:you can )?(?:use|do|using) ${it} again`, 'i').test(t)) {
    return { value: '1', min: 1, reset };
  }
  return null;
}

/**
 * Armor and weapon proficiencies a feature's text gives ("you gain proficiency with medium armor,
 * shields, and martial weapons", "you are proficient with longswords and shortbows").
 */
export function proficienciesFromText(text: string): { armor: string[]; weapons: string[] } {
  const out = { armor: [] as string[], weapons: [] as string[] };
  const t = text.replace(/\s+/g, ' ');
  for (const m of t.matchAll(/(?:gain|have|are) proficien(?:cy|t) (?:with|in) ([^.;:]+)/gi)) {
    // Not "if you already have proficiency with ...", "you aren't proficient with ...".
    const before = t.slice(Math.max(0, (m.index ?? 0) - 40), m.index ?? 0);
    if (/\b(?:if|unless|already|not|n['’]t|lack|creature|target|ally)\b[^.]*$/i.test(before)) continue;
    // Stop at the first clause that is not part of the list ("..., and martial weapons if ...").
    const list = m[1].split(/\b(?:if|while|when|that|which|of your choice)\b/i)[0];
    for (const raw of list.split(/,|\band\b/)) {
      const w = raw.trim().replace(/^(?:with|in)\s+/i, '').replace(/^(?:the|all|any)\s+/i, '').replace(/[)(]/g, '').trim();
      // A choice ("two martial weapons", "one type of ...") or a reference ("these weapons") is not a proficiency yet.
      if (!w || w.length > 40 || /^(?:one|two|three|four|a|an|\d+|these|those|this|that|such)\b/i.test(w)) continue;
      if (/\b(light|medium|heavy) armor\b|^armor$|^shields?$/i.test(w)) out.armor.push(w.replace(/^shield$/i, 'shields'));
      else if (/weapons?\b|bows?\b|swords?\b|axes?\b|crossbows?\b|hammers?\b|maces?\b|spears?\b|daggers?\b|rapiers?\b|scimitars?\b|whips?\b|tridents?\b|lances?\b|picks?\b|flails?\b|glaives?\b|halberds?\b|clubs?\b|javelins?\b|slings?\b|darts?\b|staffs?\b|quarterstaffs?\b/i.test(w)) out.weapons.push(w);
    }
  }
  return out;
}
