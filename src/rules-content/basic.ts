// The built-in encyclopedia: a beginner's guide and the core rules of fifth-edition play, written for
// Hearthsheet in plain language (not copied from any book). Where the 2024 rules changed something,
// the article says so. Players can import their own rulebooks for the full text.
import type { RuleArticle } from '../model/rules';

const G = "Beginner's Guide";
const R = 'Rules';
const a = (id: string, section: string, topic: string, title: string, keywords: string[], body: string): RuleArticle =>
  ({ id: `basic:${id}`, section, topic, title, keywords, body: body.trim() });

export const BASIC_ARTICLES: RuleArticle[] = [
  // ------------------------------------------------------------------ Beginner's Guide
  a('how-to-play', G, 'Getting started', 'How a game works', ['dm', 'player', 'session', 'table'], `
One person is the **Dungeon Master (DM)**. Everyone else plays one **character** each. Play goes round and round like this:

1. The DM describes where the characters are and what they notice.
2. Each player says what their character does or says.
3. When the outcome is uncertain, the DM asks for a roll, and the dice decide how it goes.
4. The DM describes what happens, and it starts again.

There is no winning or losing. The group tells a story together, and the rules are there to make that fair and exciting. When the rules don't cover something, the DM decides.

Hearthsheet keeps the bookkeeping for you: your character sheet works out the numbers, the Dice tab rolls for you, and DMs can run whole campaigns from the Campaigns tab.`),

  a('create-character', G, 'Getting started', 'Creating a character', ['character creation', 'new character', 'build', 'species', 'race', 'class', 'background', 'standard array', 'point buy'], `
Making a character takes about half an hour the first time. In Hearthsheet, import a compendium on the Compendium tab, then choose **Characters → New character** and follow these steps.

### 1. Pick a concept
Think of who your character is in a sentence: "a nervous apprentice wizard", "a retired soldier looking for one last job".

### 2. Choose a class
The class is what your character does best and has the biggest effect on how you play:
- **Fighter, Barbarian, Paladin, Ranger, Monk**: strong in a fight; Fighter is the simplest to start with.
- **Rogue**: sneaky and skilled, with big single hits.
- **Wizard, Sorcerer, Warlock**: cast powerful spells but are fragile.
- **Cleric, Druid, Bard**: casters who can also heal and support the group.

### 3. Choose a species (race) and background
Your species (called race in the 2014 rules) gives traits such as darkvision or extra speed. Your background says what you did before adventuring and gives skills and equipment. In the 2024 rules the background, not the species, raises your ability scores.

### 4. Set your ability scores
Use one of three methods:
- **Standard array**: give 15, 14, 13, 12, 10 and 8 to the six abilities.
- **Point buy**: spend 27 points; scores start at 8 and cost more the higher they go.
- **Roll**: roll four six-sided dice, drop the lowest, and add up the rest; do this six times.

Put your highest score in your class's main ability (Strength for most fighters, Dexterity for rogues, Intelligence for wizards, Wisdom for clerics, Charisma for bards, sorcerers and warlocks), and give Constitution a good score so you have more hit points.

### 5. Pick skills and spells
Your class lets you choose some skills to be proficient in. Spellcasters also choose cantrips and spells.

### 6. Equipment, hit points and the rest
Take your class's starting equipment (or roll for gold). Hearthsheet works out your hit points, Armor Class, attack bonuses and spell save DC as you go. Give your character a name and a few personality notes, and you are ready.`),

  a('how-rolls-work', G, 'Getting started', 'How rolls work', ['dice', 'd20', 'roll', 'modifier', 'dc', 'difficulty class', 'notation', 'd4', 'd6', 'd8', 'd10', 'd12', 'd100'], `
### The dice
Dice are named by their number of sides: **d4, d6, d8, d10, d12, d20**, and **d100** (two d10s read as tens and ones). "3d6" means roll three six-sided dice and add them. "1d8 + 3" means roll one eight-sided die and add 3.

### The d20 test
Almost every important roll is a **d20 test**: roll a twenty-sided die, add a **modifier**, and compare the total with a target number.
- **Ability check**: trying something hard (climb a wall, notice a trap, persuade a guard). The target is a **Difficulty Class (DC)**: 10 is easy, 15 medium, 20 hard, 25 very hard.
- **Attack roll**: hitting a creature. The target is its **Armor Class (AC)**.
- **Saving throw**: resisting something (a poison, a fireball). The target is the DC of whatever caused it.

Meet or beat the target and you succeed.

### Advantage and disadvantage
With **advantage** roll two d20s and use the higher; with **disadvantage** use the lower. If you have both, they cancel out and you roll one die.

### Damage rolls
When an attack hits, roll the damage dice it lists and add your modifier. On a **critical hit** (a natural 20 on the attack roll) roll the damage dice twice as many times.

### Natural 20 and natural 1
A 20 on the die always hits with an attack and a 1 always misses. For ability checks and saving throws, a 20 or a 1 is just a number (some tables use house rules here, and the 2024 rules give a natural 20 and 1 special meaning only for attack rolls).

### Rolling in Hearthsheet
Tap any bonus on a character sheet (a skill, a save, an attack) to roll it. The Dice tab rolls anything you type, such as **2d6+3**, **1d20 adv** or **4d6kh3** (four d6, keep the highest three).`),

  a('common-terms', G, 'Getting started', 'Common terms', ['glossary', 'terms', 'ac', 'hp', 'dm', 'npc', 'pc', 'cr', 'xp', 'proficiency', 'modifier'], `
| Term | Meaning |
| --- | --- |
| **AC (Armor Class)** | How hard you are to hit. An attack roll must meet or beat it. |
| **HP (hit points)** | How much harm you can take before falling unconscious. |
| **Temporary hit points** | A buffer that is lost before real hit points; they don't stack and disappear after a rest. |
| **DC (Difficulty Class)** | The number to meet or beat on a check or saving throw. |
| **Modifier** | The bonus or penalty from an ability score, e.g. 16 Strength gives +3. |
| **Proficiency bonus** | A bonus (+2 at level 1, up to +6) added to things you are trained in. |
| **Ability check** | A d20 roll to try something uncertain. |
| **Saving throw (save)** | A d20 roll to resist a harmful effect. |
| **Advantage / disadvantage** | Roll two d20s and keep the higher / lower. |
| **Action, bonus action, reaction** | What you can do on a turn: one action, at most one bonus action, and one reaction per round. |
| **Round / turn** | In combat, a round is about 6 seconds in which every creature takes one turn. |
| **Initiative** | The roll that decides the order of turns in combat. |
| **Condition** | A state such as poisoned or prone, with set effects. |
| **Spell slot** | Your "fuel" for casting spells of 1st level and higher. |
| **Cantrip** | A spell you can cast any number of times without a slot. |
| **Concentration** | Some spells last only while you concentrate; you can concentrate on one at a time. |
| **Short / long rest** | An hour's break / a night's sleep, which restore hit points and features. |
| **PC / NPC** | Player character / non-player character (run by the DM). |
| **CR (Challenge Rating)** | A monster's rough difficulty. |
| **XP** | Experience points, which raise your level. |
| **Resistance / vulnerability / immunity** | Take half / double / no damage of a type. |
| **Inspiration (Heroic Inspiration in 2024)** | A reward you can spend to reroll a die (2024) or gain advantage (2014). |`),

  a('reading-sheet', G, 'Getting started', 'Reading your character sheet', ['sheet', 'character sheet', 'hearthsheet'], `
- **The top row** shows Armor Class, hit points, initiative, speed, proficiency bonus and passive Perception. Use **Damage**, **Heal** and **Temp** with the number box to track hit points.
- **Abilities & Skills**: your six ability scores and their modifiers, saving throws, and skills. A filled dot means you are proficient. Tap a bonus to roll it.
- **Spells**: your spell save DC and spell attack bonus, spell slots (tick a box when you use one), and your spells. Tick the box next to a spell to prepare it.
- **Inventory**: your gear and coins. Tick **Eq** to wear armor or hold a shield; your AC updates.
- **Features**: everything your class, species, background and feats give you, with uses that refill on a rest.
- **Level up**, **Short rest** and **Long rest** are buttons at the top.`),

  // ------------------------------------------------------------------ Abilities
  a('ability-scores', R, 'Abilities', 'Ability scores and modifiers', ['strength', 'dexterity', 'constitution', 'intelligence', 'wisdom', 'charisma', 'str', 'dex', 'con', 'int', 'wis', 'cha', 'modifier', 'score'], `
Every creature has six ability scores, usually from 3 to 20:
- **Strength**: physical power (lifting, climbing, hitting with heavy weapons).
- **Dexterity**: agility and reflexes (dodging, sneaking, bows and finesse weapons).
- **Constitution**: health and stamina (hit points, holding concentration).
- **Intelligence**: memory and reasoning (knowledge, investigation, wizard spells).
- **Wisdom**: awareness and insight (perception, survival, cleric and druid spells).
- **Charisma**: force of personality (persuasion, deception, bard, sorcerer, warlock and paladin spells).

The number you actually use is the **modifier**: subtract 10 from the score, divide by 2 and round down. So 10–11 is +0, 12–13 is +1, 14–15 is +2, 16–17 is +3, 18–19 is +4, 20 is +5, and 8–9 is −1.

Scores go up with **Ability Score Improvements** (at levels 4, 8, 12, 16 and 19 for most classes, more for fighters and rogues). A player character's score normally can't go above 20.`),

  a('proficiency', R, 'Abilities', 'Proficiency bonus', ['proficiency', 'proficient', 'expertise', 'trained'], `
Your **proficiency bonus** depends on your total level:

| Level | Bonus |
| --- | --- |
| 1–4 | +2 |
| 5–8 | +3 |
| 9–12 | +4 |
| 13–16 | +5 |
| 17–20 | +6 |

Add it to anything you are **proficient** in: attacks with your weapons, skills and tools you are trained in, the saving throws your class gives you, and your spell attacks and spell save DC. It is added only once per roll, even if two things make you proficient.

**Expertise** (rogues, bards and some feats) doubles the bonus for particular skills.`),

  a('ability-checks', R, 'Abilities', 'Ability checks and skills', ['check', 'skill', 'acrobatics', 'athletics', 'stealth', 'perception', 'insight', 'persuasion', 'investigation', 'arcana', 'history', 'religion', 'nature', 'medicine', 'survival', 'deception', 'intimidation', 'performance', 'sleight of hand', 'animal handling'], `
An **ability check** is d20 + the ability's modifier (+ your proficiency bonus if you are proficient in the skill). The DM sets the DC.

The skills and the ability each usually uses:
- **Strength**: Athletics.
- **Dexterity**: Acrobatics, Sleight of Hand, Stealth.
- **Intelligence**: Arcana, History, Investigation, Nature, Religion.
- **Wisdom**: Animal Handling, Insight, Medicine, Perception, Survival.
- **Charisma**: Deception, Intimidation, Performance, Persuasion.

The DM can ask for a different pairing when it makes sense (Strength (Intimidation) to frighten someone by flexing).

**Contests**: when two creatures oppose each other (a grapple, hiding from a guard), both roll and the higher total wins; on a tie, nothing changes.

**Helping**: a character who helps gives the other advantage on their check.`),

  a('passive-checks', R, 'Abilities', 'Passive checks', ['passive', 'passive perception', 'passive insight'], `
A **passive check** is what you would get without rolling: **10 + all the modifiers** you would add to the check. Advantage adds 5 and disadvantage subtracts 5.

The most common is **passive Perception**: the DM compares it with a hidden creature's Stealth or a trap's DC to see whether you notice it without asking. Hearthsheet shows your passive Perception in the top row of your sheet.`),

  a('saving-throws', R, 'Abilities', 'Saving throws', ['save', 'saving throw', 'resist'], `
A **saving throw** is d20 + an ability modifier (+ proficiency if your class grants proficiency in that save) against the DC of the effect. Each class is proficient in two saves.

Which save depends on the danger: **Dexterity** to dodge an explosion, **Constitution** against poison or to keep concentrating, **Wisdom** against charms and fear, **Strength** against being pushed, **Intelligence** and **Charisma** against rarer mental and magical attacks.

A spell's save DC is **8 + your proficiency bonus + your spellcasting ability modifier**.`),

  a('advantage', R, 'Abilities', 'Advantage and disadvantage', ['advantage', 'disadvantage', 'adv', 'dis'], `
When something helps you, you have **advantage**: roll two d20s and keep the higher. When something hinders you, you have **disadvantage**: keep the lower.

- Several sources of advantage still only give one extra die.
- If you have both advantage and disadvantage, they cancel out, no matter how many of each.
- Common sources: an unseen attacker or a target you can't see, a prone target within 5 feet (advantage) or beyond it (disadvantage), the Help action, being restrained or poisoned (disadvantage on your attacks).

In Hearthsheet, type **1d20 adv** or **1d20 dis** on the Dice tab.`),

  // ------------------------------------------------------------------ Combat
  a('initiative', R, 'Combat', 'Initiative', ['initiative', 'turn order', 'surprise', 'combat start', 'round'], `
When a fight starts, everyone rolls **initiative**: a Dexterity check (d20 + Dexterity modifier, plus any initiative bonuses). The DM usually rolls once for each group of identical monsters.

Turns go from the **highest total to the lowest**, and that order stays the same every round. When two totals are equal, the DM decides; Hearthsheet puts the higher bonus first.

A **round** is about 6 seconds in the story: every creature takes one turn, then the next round starts from the top.

**Surprise**: in the 2014 rules, a creature that didn't notice the threat is surprised and can't move or act on its first turn, nor take reactions until that turn ends. In the 2024 rules, a surprised creature instead rolls initiative with disadvantage.

DMs can run initiative in **Campaigns → Battle**: add players, NPCs and creatures, roll or type initiative, and press **Next turn**.`),

  a('your-turn', R, 'Combat', 'Your turn: move, action, bonus action', ['turn', 'action', 'bonus action', 'movement', 'free action', 'object interaction'], `
On your turn you can **move** up to your speed and take **one action**. You can split your movement before and after the action.

You may also have:
- **One bonus action**, but only if a feature or spell gives you one to use (for example a rogue's Cunning Action or the spell Healing Word).
- **One free interaction with an object**, such as drawing a sword or opening a door.
- **Talking**: short sentences are free.

Doing nothing is allowed too. Your **reaction** is separate (see Reactions).`),

  a('actions', R, 'Combat', 'Actions in combat', ['attack', 'cast a spell', 'dash', 'disengage', 'dodge', 'help', 'hide', 'ready', 'search', 'use an object', 'grapple', 'shove', 'influence', 'magic', 'study', 'utilize'], `
The common actions:
- **Attack**: make one weapon or unarmed attack (more with Extra Attack). Grappling and shoving are special attacks.
- **Cast a Spell** (called **Magic** in 2024): cast a spell that takes an action.
- **Dash**: gain extra movement equal to your speed this turn.
- **Disengage**: your movement doesn't provoke opportunity attacks this turn.
- **Dodge**: until your next turn, attacks against you have disadvantage and you have advantage on Dexterity saves.
- **Help**: give an ally advantage on their next check, or on their next attack against a creature near you.
- **Hide**: make a Dexterity (Stealth) check to become hidden.
- **Ready**: choose a trigger and an action; when the trigger happens before your next turn, you can use your reaction to do it.
- **Search** / **Study**: look for something or recall knowledge with a check.
- **Use an Object** (**Utilize** in 2024): use something that needs more than a free interaction, such as a potion (drinking a potion is a bonus action in 2024).

**Grapple**: in 2014, contest your Athletics against their Athletics or Acrobatics; in 2024, they make a Strength or Dexterity save against 8 + your Strength modifier + proficiency. A grappled creature's speed is 0. **Shove** works the same way but knocks the target prone or pushes it 5 feet.`),

  a('reactions', R, 'Combat', 'Reactions and opportunity attacks', ['reaction', 'opportunity attack', 'attack of opportunity', 'ready'], `
A **reaction** is an instant response to something, usable once per round, even on another creature's turn. You get it back at the start of your turn.

The most common is the **opportunity attack**: when a hostile creature you can see moves out of your reach, you can use your reaction to make one melee attack against it. Moving with the Disengage action, being teleported or being moved by someone else does not provoke one.

Other reactions come from features and spells, such as the Shield spell or a readied action.`),

  a('attack-rolls', R, 'Combat', 'Making an attack', ['attack roll', 'to hit', 'melee', 'ranged', 'finesse', 'reach', 'long range', 'unseen'], `
1. **Choose a target** within reach (melee) or range (ranged).
2. **Roll**: d20 + ability modifier + proficiency bonus (if proficient with the weapon) + any magic bonus.
   - Melee weapons use **Strength**; **finesse** weapons can use Dexterity instead.
   - Ranged weapons use **Dexterity**; thrown weapons use the same ability as in melee.
   - Spell attacks use your **spellcasting ability**.
3. If the total equals or beats the target's **AC**, you hit; roll damage.

**Ranged attacks** have disadvantage beyond the weapon's normal range (up to its long range) and when a hostile creature that can see you is within 5 feet.

An attack against a creature you **can't see** has disadvantage; a creature attacking you while **unseen** has advantage.`),

  a('damage', R, 'Combat', 'Damage and critical hits', ['damage', 'critical', 'crit', 'natural 20', 'damage roll'], `
On a hit, roll the attack's **damage dice** and add the same ability modifier you used to hit (spells usually don't add a modifier unless they say so).

**Critical hit**: a natural 20 on the attack roll. Roll all of the attack's damage dice twice and add them together, then add modifiers once. Extra dice such as Sneak Attack or Divine Smite are doubled too.

If several things deal damage at the same time, they all apply. Damage is subtracted from **temporary hit points first**, then from hit points.`),

  a('damage-types', R, 'Combat', 'Damage types, resistance and vulnerability', ['damage type', 'resistance', 'vulnerability', 'immunity', 'acid', 'bludgeoning', 'cold', 'fire', 'force', 'lightning', 'necrotic', 'piercing', 'poison', 'psychic', 'radiant', 'slashing', 'thunder'], `
Damage has a type: **acid, bludgeoning, cold, fire, force, lightning, necrotic, piercing, poison, psychic, radiant, slashing** or **thunder**.

- **Resistance**: take half damage of that type (rounded down).
- **Vulnerability**: take double damage.
- **Immunity**: take none.

Apply other changes first, then resistance, then vulnerability. Several resistances to the same type still only halve once.`),

  a('cover', R, 'Combat', 'Cover', ['cover', 'half cover', 'three-quarters cover', 'total cover'], `
Walls, trees, creatures and other obstacles can protect a target:
- **Half cover** (half the body blocked): +2 to AC and Dexterity saves.
- **Three-quarters cover**: +5 to AC and Dexterity saves.
- **Total cover**: can't be targeted directly by attacks or most spells.

Only the best cover counts; they don't add together.`),

  a('two-weapon', R, 'Combat', 'Fighting with two weapons', ['two-weapon fighting', 'dual wield', 'light weapon', 'off hand', 'nick'], `
When you attack with a **light** melee weapon in one hand, you can use a **bonus action** to attack with a different light melee weapon in the other. You don't add your ability modifier to that second attack's damage unless it is negative (the Two-Weapon Fighting style lets you add it).

In the 2024 rules this extra attack comes from the weapon's **Light** property, and the **Nick** mastery property lets you make it as part of the Attack action instead of a bonus action.`),

  // ------------------------------------------------------------------ Health
  a('hit-points', R, 'Health and rest', 'Hit points and hit dice', ['hit points', 'hp', 'hit dice', 'hit die', 'max hp'], `
**Hit points** measure how much punishment you can take. Your maximum comes from your class's **Hit Die** and your Constitution:
- At 1st level: the Hit Die's highest number + your Constitution modifier.
- Each later level: roll the Hit Die (or take the fixed average: 4 for d6, 5 for d8, 6 for d10, 7 for d12) + your Constitution modifier, at least 1.

If your Constitution modifier goes up, your maximum rises by 1 for every level you have. Some traits add more, such as a Hill Dwarf's toughness or the Tough feat.

You have one **Hit Die** per level, spent during short rests to heal.`),

  a('temporary-hp', R, 'Health and rest', 'Temporary hit points', ['temporary hit points', 'temp hp', 'thp'], `
**Temporary hit points** are a cushion on top of your hit points. Damage comes off them first. They:
- don't add to your hit point maximum and can't be healed back;
- don't stack: if you get more, choose whether to keep the old or the new amount;
- last until used up or until a long rest (unless the effect says otherwise).

Use the **Temp** button on your sheet's hit point box.`),

  a('dying', R, 'Health and rest', 'Dropping to 0 hit points and death saves', ['death saving throw', 'death save', 'dying', 'unconscious', 'stable', 'stabilize', 'instant death', '0 hit points'], `
When you drop to **0 hit points**, you fall **unconscious** (unless the damage kills you outright: if the leftover damage equals or exceeds your hit point maximum, you die instantly).

At the start of each of your turns at 0 hit points, make a **death saving throw**: a plain d20 roll.
- **10 or higher**: a success. **9 or lower**: a failure.
- **Three successes**: you become **stable** (unconscious but no longer dying).
- **Three failures**: you die.
- A **natural 20**: you regain 1 hit point and wake up. A **natural 1** counts as two failures.
- Taking damage while at 0 counts as a failure (a critical hit counts as two).

Any healing brings you back with that many hit points and resets the saves. A Medicine check (DC 10) or a healer's kit stabilizes a dying creature.`),

  a('healing', R, 'Health and rest', 'Healing', ['healing', 'heal', 'potion of healing', 'cure wounds', 'healing word', 'healer'], `
Hit points come back through rests, spells (Cure Wounds, Healing Word), potions and features. You can't go above your hit point maximum.

A **potion of healing** restores 2d4 + 2 hit points. Drinking it, or giving it to someone, is an action in the 2014 rules and a bonus action in the 2024 rules.`),

  a('resting', R, 'Health and rest', 'Short and long rests', ['rest', 'short rest', 'long rest', 'hit dice', 'sleep'], `
**Short rest**: at least an hour of light activity. You can spend Hit Dice: roll each one and add your Constitution modifier to regain that many hit points. Some features recharge (a warlock's spell slots, a fighter's Second Wind, a monk's focus/ki).

**Long rest**: at least 8 hours, mostly sleeping. You regain all hit points and spell slots, and half your total Hit Dice (at least one). Most features recharge. You can benefit from only one long rest a day. In the 2024 rules a long rest also removes a level of exhaustion.

Hearthsheet's **Short rest** and **Long rest** buttons do the bookkeeping.`),

  // ------------------------------------------------------------------ Conditions
  a('conditions', R, 'Conditions', 'Conditions', ['condition', 'blinded', 'charmed', 'deafened', 'frightened', 'grappled', 'incapacitated', 'invisible', 'paralyzed', 'petrified', 'poisoned', 'prone', 'restrained', 'stunned', 'unconscious', 'status effect'], `
Conditions change what a creature can do. They last until removed or until the effect that caused them ends.

| Condition | Effect |
| --- | --- |
| **Blinded** | Can't see; fails checks that need sight; attacks against it have advantage, its attacks have disadvantage. |
| **Charmed** | Can't attack the charmer or target it with harmful effects; the charmer has advantage on social checks with it. |
| **Deafened** | Can't hear; fails checks that need hearing. |
| **Frightened** | Disadvantage on checks and attacks while the source of fear is in sight; can't willingly move closer to it. |
| **Grappled** | Speed 0. Ends if the grappler is incapacitated or the creature is moved out of reach. |
| **Incapacitated** | Can't take actions or reactions. |
| **Invisible** | Can't be seen without magic; its attacks have advantage, attacks against it have disadvantage. |
| **Paralyzed** | Incapacitated, can't move or speak; fails Strength and Dexterity saves; attacks against it have advantage, and hits from within 5 feet are critical hits. |
| **Petrified** | Turned to stone: incapacitated, resistant to all damage, immune to poison and disease. |
| **Poisoned** | Disadvantage on attack rolls and ability checks. |
| **Prone** | Can only crawl; disadvantage on its attacks; melee attacks within 5 feet have advantage against it, attacks from farther have disadvantage. Standing up costs half your speed. |
| **Restrained** | Speed 0; its attacks and Dexterity saves have disadvantage; attacks against it have advantage. |
| **Stunned** | Incapacitated, can't move, speaks falteringly; fails Strength and Dexterity saves; attacks against it have advantage. |
| **Unconscious** | Incapacitated, can't move or speak, unaware, drops what it holds and falls prone; fails Strength and Dexterity saves; attacks against it have advantage, and hits from within 5 feet are critical hits. |

The Battle tracker in Campaigns lets the DM add these to any combatant, with a number of rounds if they wear off.`),

  a('exhaustion', R, 'Conditions', 'Exhaustion', ['exhaustion', 'fatigue', 'tired', 'starvation', 'forced march'], `
Exhaustion builds up in **levels** from things like going without sleep, food or water, or forced marches. A long rest removes one level (if you have eaten and drunk).

**2014 rules**: each level adds an effect: 1 disadvantage on ability checks; 2 speed halved; 3 disadvantage on attacks and saves; 4 hit point maximum halved; 5 speed 0; 6 death.

**2024 rules**: each level gives −2 to every d20 test and −5 feet of speed; at 6 levels you die.

Track it on the **Exhaustion** box of your sheet.`),

  // ------------------------------------------------------------------ Spellcasting
  a('spell-slots', R, 'Spellcasting', 'Spell slots and spell levels', ['spell slot', 'spell level', 'upcast', 'higher level', 'slots'], `
Spells of **1st to 9th level** need a **spell slot** of that level or higher. Your class table says how many slots you have; you get them back after a long rest (warlocks after a short rest).

Casting a spell with a **higher-level slot** often makes it stronger ("at higher levels"). Casting it with a lower slot is not possible.

**Cantrips** (level 0) need no slot and can be cast at will.

Characters with levels in several spellcasting classes add their levels together to find their slots (see Multiclassing). On your Hearthsheet sheet, tick a slot's box when you use it, or press **Cast** next to a spell.`),

  a('preparing-spells', R, 'Spellcasting', 'Knowing and preparing spells', ['prepare', 'prepared', 'known spells', 'spellbook', 'always prepared', 'domain spells', 'oath spells'], `
Casters either **know** a fixed list of spells or **prepare** some each day from a larger list:
- **Clerics, druids, paladins** and **wizards** (from their spellbook) prepare spells after a long rest. In the 2014 rules the number is their level (half for paladins) + their spellcasting modifier.
- **Bards, rangers, sorcerers** and **warlocks** know a set number of spells and change one when they level up (2014).
- In the **2024 rules** every class uses a prepared-spells table, and the number of spells changes by level.

Some features give spells that are **always prepared** and don't count against the limit, such as a cleric's domain spells or a paladin's oath spells. Hearthsheet marks those and counts the rest.`),

  a('casting', R, 'Spellcasting', 'Casting time, range, components and duration', ['casting time', 'range', 'components', 'verbal', 'somatic', 'material', 'duration', 'focus', 'bonus action spell'], `
Every spell lists:
- **Casting time**: usually an action; some are a bonus action or a reaction, and some take minutes or hours.
- **Range**: how far away the target can be (Self, Touch, or a distance).
- **Components**: **V** (you must speak), **S** (you need a free hand to gesture), **M** (a material component, which a spellcasting focus or component pouch can replace unless it has a cost or is consumed).
- **Duration**: instantaneous, a set time, or until dispelled.

**Bonus action spells (2014)**: if you cast a spell as a bonus action, the only other spell you can cast that turn is a cantrip with a casting time of one action. **2024 rules**: you can expend only one spell slot per turn.`),

  a('concentration', R, 'Spellcasting', 'Concentration', ['concentration', 'concentrate', 'constitution save', 'break concentration'], `
Spells marked **Concentration** last only while you concentrate on them. You can concentrate on **one spell at a time**; starting another concentration spell ends the first.

Your concentration ends if you:
- take damage and fail a **Constitution saving throw** with DC 10 or half the damage taken, whichever is higher (roll once for each source of damage);
- are incapacitated or killed;
- choose to stop (no action needed).`),

  a('rituals', R, 'Spellcasting', 'Ritual casting', ['ritual', 'ritual casting'], `
Spells tagged **ritual** can be cast without using a spell slot by taking **10 minutes longer** to cast them. You need a feature that allows ritual casting (wizards, clerics, druids, bards and others; in the 2024 rules any caster can ritual-cast a ritual spell they have prepared).`),

  a('spell-attacks', R, 'Spellcasting', 'Spell attacks and spell save DC', ['spell attack', 'spell save dc', 'spellcasting ability', 'spellcasting modifier'], `
Your **spellcasting ability** depends on your class: Intelligence (wizards, artificers), Wisdom (clerics, druids, rangers), Charisma (bards, paladins, sorcerers, warlocks).

- **Spell attack bonus** = your proficiency bonus + your spellcasting ability modifier.
- **Spell save DC** = 8 + your proficiency bonus + your spellcasting ability modifier.

Hearthsheet shows both at the top of the Spells tab.`),

  a('areas', R, 'Spellcasting', 'Areas of effect', ['area of effect', 'cone', 'cube', 'cylinder', 'line', 'sphere', 'emanation', 'radius', 'aoe'], `
Some spells cover an area: a **cone**, **cube**, **cylinder**, **line**, **sphere** (and **emanation** in 2024). The spell gives its size and the point where it starts.

On a grid, a square is inside the area if at least half of it is covered (a common table rule). On a Hearthsheet battle map, the paint tool is handy for sketching an area for everyone to see; the eraser removes only those drawings.`),

  // ------------------------------------------------------------------ Exploration
  a('movement', R, 'Exploration', 'Movement and difficult terrain', ['movement', 'speed', 'difficult terrain', 'climb', 'swim', 'crawl', 'jump', 'squares'], `
Your **speed** is how far you can move on your turn, usually 30 feet (6 squares of 5 feet). You can break movement up around your action.

- **Difficult terrain** (rubble, thick undergrowth, stairs): every foot costs an extra foot.
- **Climbing, swimming and crawling** also cost an extra foot per foot, unless you have a climbing or swimming speed.
- **Standing up** from prone costs half your speed.
- **Long jump**: up to your Strength score in feet with a 10-foot run-up (half without). **High jump**: 3 + your Strength modifier feet with a run-up.
- You can move through an ally's space, but not a hostile creature's (unless it is two sizes larger or smaller).

On a battle map, one square is 5 feet. A Large creature fills 2 × 2 squares, Huge 3 × 3, Gargantuan 4 × 4; Hearthsheet sizes tokens to match.`),

  a('vision', R, 'Exploration', 'Vision and light', ['vision', 'light', 'darkness', 'darkvision', 'dim light', 'bright light', 'blindsight', 'truesight', 'obscured'], `
- **Bright light**: normal vision.
- **Dim light** (twilight, a torch's outer glow): **lightly obscured**, so Perception checks that rely on sight have disadvantage.
- **Darkness**: **heavily obscured**; you are effectively blinded.

**Darkvision** lets you see in darkness within a range as if it were dim light (in shades of grey), and in dim light as if it were bright. **Blindsight** perceives without sight; **truesight** sees through illusions and invisibility.`),

  a('hiding', R, 'Exploration', 'Hiding and stealth', ['hide', 'hidden', 'stealth', 'sneak', 'invisible', 'unseen'], `
To hide you need to be out of sight: behind full cover or in a heavily obscured area. Take the **Hide** action and make a **Dexterity (Stealth)** check. Creatures notice you if their Perception check (or passive Perception) meets your total.

While hidden you have advantage on attacks against creatures that can't see you; attacking (hit or miss) reveals you. In the 2024 rules, the Hide check's DC is 15 and success makes you **Invisible** until you are found or give yourself away.`),

  a('falling', R, 'Exploration', 'Falling, suffocating, food and water', ['falling', 'fall damage', 'suffocating', 'holding breath', 'food', 'water', 'hazard'], `
**Falling**: 1d6 bludgeoning damage per 10 feet fallen, to a maximum of 20d6, and you land prone.

**Holding your breath**: 1 + your Constitution modifier minutes (at least 30 seconds). Then you can survive a number of rounds equal to your Constitution modifier (at least 1) before dropping to 0 hit points.

**Food and water**: going without causes exhaustion; how quickly depends on the edition and the DM's ruling.`),

  // ------------------------------------------------------------------ Progression
  a('levels', R, 'Character progression', 'Experience and levels', ['xp', 'experience', 'level up', 'levelling', 'milestone'], `
Characters gain levels by earning **experience points (XP)** from overcoming challenges, or by **milestones** the DM decides.

| Level | XP needed |
| --- | --- |
| 2 | 300 |
| 3 | 900 |
| 4 | 2,700 |
| 5 | 6,500 |
| 6 | 14,000 |
| 7 | 23,000 |
| 8 | 34,000 |
| 9 | 48,000 |
| 10 | 64,000 |
| 11 | 85,000 |
| 12 | 100,000 |
| 13 | 120,000 |
| 14 | 140,000 |
| 15 | 165,000 |
| 16 | 195,000 |
| 17 | 225,000 |
| 18 | 265,000 |
| 19 | 305,000 |
| 20 | 355,000 |

At each new level you gain hit points and your class's features for that level, and sometimes a higher proficiency bonus, new spells or an Ability Score Improvement. In Hearthsheet press **Level up**.`),

  a('multiclassing', R, 'Character progression', 'Multiclassing', ['multiclass', 'multiclassing', 'second class', 'dip'], `
When you gain a level you can take it in a **different class**. You need a score of at least **13** in the main ability of both your current class and the new one.

- Your **proficiency bonus** follows your total level.
- You gain only some of the new class's starting proficiencies.
- **Spell slots**: add together your levels in full casters, half your levels in half casters (paladin, ranger) and so on, and look up the multiclass spellcaster table. Warlock pact slots stay separate.
- Features such as Extra Attack don't add up across classes.

Hearthsheet's Level up window lets you pick a new class and warns you if you don't meet the requirement.`),

  a('feats', R, 'Character progression', 'Feats and ability score improvements', ['feat', 'asi', 'ability score improvement', 'origin feat'], `
At certain levels your class gives an **Ability Score Improvement**: raise one score by 2 or two scores by 1 (to a maximum of 20). Instead, if your table uses them, you can take a **feat**, a special talent such as Alert or Tough.

In the 2024 rules every character also gets an **origin feat** from their background at 1st level, and the Ability Score Improvement is itself a feat.`),

  a('inspiration', R, 'Character progression', 'Inspiration', ['inspiration', 'heroic inspiration', 'reroll'], `
The DM can award **Inspiration** for great roleplaying or heroic moments. You either have it or you don't.

- **2014 rules**: spend it to gain advantage on one attack roll, saving throw or ability check.
- **2024 rules (Heroic Inspiration)**: spend it to reroll any one die immediately and use the new roll. Humans gain it at the end of a long rest.

Tick the **Inspiration** box on your sheet.`),

  // ------------------------------------------------------------------ Equipment
  a('armor', R, 'Equipment', 'Armor and Armor Class', ['armor', 'ac', 'armor class', 'shield', 'light armor', 'medium armor', 'heavy armor', 'unarmored'], `
- **No armor**: AC 10 + Dexterity modifier (some classes have Unarmored Defense).
- **Light armor** (padded, leather, studded leather): base AC + your full Dexterity modifier.
- **Medium armor** (hide, chain shirt, scale, breastplate, half plate): base AC + Dexterity modifier, up to +2.
- **Heavy armor** (ring mail, chain mail, splint, plate): a fixed AC; some need a minimum Strength or your speed drops by 10 feet, and some give disadvantage on Stealth.
- **Shield**: +2 AC; uses one hand.

Wearing armor you aren't proficient with gives disadvantage on Strength and Dexterity checks, saves and attacks, and you can't cast spells. Tick **Eq** in Hearthsheet's inventory to wear something.`),

  a('weapons', R, 'Equipment', 'Weapons and their properties', ['weapon', 'finesse', 'heavy', 'light', 'loading', 'reach', 'thrown', 'two-handed', 'versatile', 'ammunition', 'mastery', 'simple', 'martial'], `
Weapons are **simple** or **martial**; your class says which you are proficient with. Properties:
- **Ammunition**: needs arrows, bolts and so on; you can recover half after the fight.
- **Finesse**: use Strength or Dexterity, your choice.
- **Heavy**: Small creatures have disadvantage with it (2014) or need enough Strength (2024).
- **Light**: suited to fighting with two weapons.
- **Loading**: only one shot per action, bonus action or reaction.
- **Reach**: adds 5 feet to your reach.
- **Thrown**: can be thrown for a ranged attack.
- **Two-handed**: needs both hands.
- **Versatile**: bigger damage die when used with two hands.

The **2024 rules** add **Mastery** properties (Cleave, Graze, Nick, Push, Sap, Slow, Topple, Vex) that some classes can use.`),

  a('carrying', R, 'Equipment', 'Carrying capacity and money', ['encumbrance', 'carrying capacity', 'weight', 'coins', 'money', 'gold', 'gp', 'sp', 'cp', 'ep', 'pp'], `
You can carry weight up to **15 × your Strength score** in pounds (Hearthsheet shows this on the Inventory tab). Larger and smaller creatures carry more or less. You can push, drag or lift twice that.

**Coins**: 1 platinum (pp) = 10 gold (gp); 1 gold = 2 electrum (ep) = 10 silver (sp) = 100 copper (cp). Fifty coins weigh about a pound.`),
];

/** Topics in reading order, for the table of contents. */
export const RULE_TOPICS = ['Getting started', 'Abilities', 'Combat', 'Health and rest', 'Conditions', 'Spellcasting', 'Exploration', 'Character progression', 'Equipment'];

/** Common conditions for the Battle tracker. */
export const CONDITION_NAMES = ['Blinded', 'Charmed', 'Concentrating', 'Deafened', 'Exhaustion', 'Frightened', 'Grappled', 'Incapacitated', 'Invisible', 'Paralyzed', 'Petrified', 'Poisoned', 'Prone', 'Restrained', 'Stunned', 'Unconscious'];
