// Printed text includes battle damage, prevention, costs and damage to yourself.
// The stock list is cross-checked against Duel.Damage in audit_cards.mjs.
import {damage} from './effect-damage.js';
const names=s=>new Set(s.split('|'));
// These counters only answer a particular opposing card. Discard triggers
// likewise do not provide a dependable source of draw or effect damage.
const narrow=names('White Hole|Anti Raigeki|Call of the Grave|Gryphon Wing|Jar Robber|Electric Snake|Minar|Elephant Statue of Disaster|Blasting the Ruins|Ameba');
const removal=names("Arsenal Robber|Assault on GHQ|Dark Scorpion - Cliff the Trap Remover|Dark Scorpion - Gorg the Strong|Dark Scorpion Burglars|Don Zaloog|Goblin Zombie|Gravekeeper's Servant|Needle Worm|Robbin' Zombie|Soul-Absorbing Bone Tower|Vampire Lady|Vampire Lord|Virus Cannon");
const forcedDraw=names('Card Destruction|Morphing Jar|The Bistro Butcher|Sasuke Samurai #3|Dragged Down into the Grave');
const warnings=new Map(Object.entries({
 'Flash Assailant':'loses 400 ATK and DEF per card in your hand. Its early stats can be much lower than printed.',
 'Arsenal Bug':'drops to 1,000 ATK and DEF without another Insect.',
 'Nuvia the Wicked':'destroys itself on a Normal Summon. Its printed ATK can be misleading.',
 'Boar Soldier':'destroys itself on a Normal Summon. Its ATK also drops against an occupied field.',
 'Armor Exe':'cannot attack on its first turn and needs Spell Counters every Standby Phase to survive.',
 'Archfiend General':'destroys itself without its Field Spell. Its printed ATK is conditional.',
 'The Unfriendly Amazon':'needs another monster as upkeep each of your Standby Phases.',
 'Cyber Archfiend':'can destroy itself at the end of your turn if you have cards in hand.',
 'Gaia Soul the Combustible Collective':'destroys itself in the End Phase. It leaves a gap after its attack.',
 'Giant Rex':'cannot attack directly. An empty enemy field limits its usefulness.',
 'Zombyra the Dark':'cannot attack directly and loses ATK after defeating a monster.',
 'Cave Dragon':'needs another Dragon to declare an attack.',
 'Dark Zebra':'turns to defence when alone during your Standby Phase.',
 'Ultimate Obedient Fiend':'can only attack with an empty hand and no other cards on your field.',
 'Panther Warrior':'needs a Tribute to attack. A lone attacker cannot pay that cost.',
 'Jirai Gumo':'can cost half your LP on a bad coin toss.',
 'Dark Elf':'costs 1,000 LP per attack. Watch your remaining LP.',
 'Giant Orc':'has 0 DEF and switches to defence after attacking.',
 'Goblin Attack Force':'switches to defence after attacking and has 0 DEF.'
}));
const collapse=names('Nuvia the Wicked|Boar Soldier');
const fragile=names('Armor Exe|Archfiend General|The Unfriendly Amazon|Cyber Archfiend|Gaia Soul the Combustible Collective');
export function dealsDamage(c){
 return damage.has(c.name)||(!(c.data.type&16)&&/\binflict (?:\d+|effect) (?:points? of )?damage to your opponent\b/i.test(c.desc));
}
export function effectProfile(c,text){
 const n=c.name;
 const selfDestruct=collapse.has(n)||/if this (?:card|monster) is normal summoned[:,] destroy this card/i.test(text);
 const delayed=/cannot attack (?:during |in )?(?:the |this |that )?(?:same )?turn (?:that )?(?:it|this card) (?:is|was)/i.test(text);
 const upkeep=text.match(/pays? (\d+) (?:LP|Life Points) during each .*Standby Phases?/i);
 const warning=warnings.get(n)||(selfDestruct?'destroys itself on a Normal Summon.':delayed?'cannot attack the turn it arrives.':upkeep?'costs '+upkeep[1]+' LP each Standby Phase.':'');
 const burn=dealsDamage(c);
 const mill=removal.has(n)||forcedDraw.has(n)||/\bsend (?:the )?top \d+ cards? of (?:your opponent.s|their) deck to (?:the )?(?:gy|graveyard)/i.test(text);
 return {burn,mill,narrow:narrow.has(n),warning,delayed,selfDestruct,upkeep:Number(upkeep?.[1]||0),
  fragile:fragile.has(n),forcedDraw:forcedDraw.has(n)};
}
