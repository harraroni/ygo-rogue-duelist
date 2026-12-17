// Requirements use physical copies. Only conditions on our own cards are hard gates.
// Opponent triggers and optional effects are kept separate in the catalogue audit.
import {dealsDamage} from './card-effects.js';
const rules=new Map();
function add(names,label,test,count=1,ideal=4,zone='field'){
 for(const name of names.split('|')){
  if(!rules.has(name))rules.set(name,[]);
  rules.get(name).push({label,test,count,ideal,zone});
 }
}
const monster=c=>!!(c.data.type&1);
const main=c=>monster(c)&&!(c.data.type&0x4802040);
const normal=c=>main(c)&&!!(c.data.type&16);
const level=c=>(c.data.level??c.level)&255;
const kind=tag=>c=>main(c)&&(c.race===tag||c.attribute===tag);
const tagged={
 Dragon:"Dragon Treasure|Dragon's Rage|The Dragon's Bead|Burst Breath|Dragon's Gunfire|Stamping Destruction|Super Rejuvenation",
 Warrior:"Legendary Sword|Lightning Blade|Fusion Sword Murasame Blade|Dragonic Attack|The A. Forces|The Warrior Returning Alive|Sword of Dragon's Soul",
 Beast:'Beast Fangs|Beast Soul Swap|The Big March of Animals|Poison Fangs',
 Spellcaster:'Book of Secret Arts|Dark Renewal',Machine:'Machine Conversion Factory|7 Completed|Limiter Removal|Rare Metalmorph',
 Fairy:'Silver Bow and Arrow|Cestus of Dagla',Fiend:'Soul Demolition|Dark Energy|Bark of Dark Ruler|The Puppet Magic of Dark Ruler',
 Zombie:'Tutan Mask|Violet Crystal|Book of Life|Call of the Mummy',Insect:'Laser Cannon Armor|Insect Armor with Laser Cannon|Multiplication of Ants',
 Dinosaur:'Raise Body Heat|Jurassic World|Ultra Evolution Pill',Reptile:'Ultra Evolution Pill',
 'Winged Beast':'Follow Wind','Beast-Warrior':'Mystical Moon',Fish:'Fish Depth Charge',Aqua:'Power of Kaishin',
 Thunder:'Electro-Whip',Plant:'Vile Germs|Plant Food Chain|The World Tree',WATER:'Steel Shell|A Legendary Ocean|Umiiruka',
 DARK:'Sword of Dark Destruction|Mystic Plasma Zone',LIGHT:"Elf's Light|Shine Palace|Luminous Spark|Solar Ray|Beckoning Light|Light of Judgment",
 WIND:'Gust Fan|Rising Air Current',EARTH:'Invigoration|Gaia Power',FIRE:'Salamandra|Burning Spear|Molten Destruction|Backfire'
};
for(const [tag,names] of Object.entries(tagged))add(names,tag+' monster',kind(tag));
add('Magical Dimension','Spellcasters',kind('Spellcaster'),2);
add('A Wingbeat of Giant Dragon','Level 5+ Dragon',c=>kind('Dragon')(c)&&level(c)>=5);
add('Reinforcement of the Army','Level 4 or lower Warrior',c=>kind('Warrior')(c)&&level(c)<=4,1,3,'deck');
add('Diffusion Wave-Motion','Level 7+ Spellcaster',c=>kind('Spellcaster')(c)&&level(c)>=7);
add('Crush Card Virus','DARK monster with 1000 ATK or less',c=>kind('DARK')(c)&&c.atk>=0&&c.atk<=1000);
add('Deck Devastation Virus','DARK monster with 2000+ ATK',c=>kind('DARK')(c)&&c.atk>=2000);
add('Salvage','WATER monsters with 1500 ATK or less',c=>kind('WATER')(c)&&c.atk>=0&&c.atk<=1500,2);
add('Hidden Soldiers','Level 4 or lower DARK monster',c=>kind('DARK')(c)&&level(c)<=4);
add('Hydro Pressure Cannon|Aegis of the Ocean Dragon Lord','low-Level WATER monster',c=>kind('WATER')(c)&&level(c)<=3);
add('Ray of Hope','LIGHT monsters',kind('LIGHT'),2);
add('Overpowering Eye','Zombie with 2000 ATK or less',c=>kind('Zombie')(c)&&c.atk<=2000);
add('Lighten the Load','Level 7+ monster',c=>main(c)&&level(c)>=7);
add('Tribute Doll','Level 7 tribute monster',c=>main(c)&&level(c)===7&&!/cannot be normal summoned/i.test(c.desc));
add('Opti-Camouflage Armor','Level 1 monster',c=>main(c)&&level(c)===1);
add('Soul Rope','Level 4 monster',c=>main(c)&&level(c)===4,1,4,'deck');
add('Weapon Change','Warrior or Machine',c=>main(c)&&['Warrior','Machine'].includes(c.race));
add("Wild Nature's Release",'Beast or Beast-Warrior',c=>main(c)&&['Beast','Beast-Warrior'].includes(c.race));
add('Makiu, the Magical Mist','Summoned Skull or Thunder monster',c=>kind('Thunder')(c)||c.name==='Summoned Skull');
add('Two-Pronged Attack','early monsters',c=>main(c)&&level(c)<=4&&!/cannot be normal summoned/i.test(c.desc),2,8);
add('Enchanting Fitting Room','low-Level Normal Monster',c=>normal(c)&&level(c)<=3,1,7);
add('Order to Charge|Silent Doom|Soul Resurrection|Dust Barrier|Non-Spellcasting Area|Heart of the Underdog','Normal Monster',normal);
add('Human-Wave Tactics','Level 1–2 Normal Monsters',c=>normal(c)&&level(c)<=2,2);
add('Order to Smash','Level 1–2 Normal Monster',c=>normal(c)&&level(c)<=2);
add('Sword of the Soul-Eater','low-Level Normal Monsters',c=>normal(c)&&level(c)<=3,2);
add('The Law of the Normal','Level 1–2 Normal Monsters',c=>normal(c)&&level(c)<=2,5,8);
add('Triangle Power','Level 1 Normal Monster',c=>normal(c)&&level(c)===1);
add('Thousand Energy','Level 2 Normal Monster',c=>normal(c)&&level(c)===2);
add('Dark Factory of Mass Production','Normal Monsters',normal,2);
add('Backup Soldier','eligible monsters',c=>main(c)&&!(c.data.type&32)&&c.atk<=1500);
add('Frontline Base','low-Level Union monster',c=>main(c)&&level(c)<=4&&(c.data.type&1024));
add('Combination Attack|Formation Union','Union monster',c=>main(c)&&(c.data.type&1024));
add("Spiritual Energy Settle Machine|Mirror of Yata|Orb of Yasaka|Spirit's Invitation",'Spirit monster',c=>main(c)&&(c.data.type&512));
add('Soul Reversal','Flip monster',c=>main(c)&&(c.data.type&0x200000||/^FLIP:/i.test(c.desc)));
add('Terraforming','Field Spell',c=>c.data.type&0x80000,1,2,'deck');
add('Fairy of the Spring|Morale Boost','Equip Spell',c=>c.data.type&0x40000);
add('Hidden Spellbook','other Spells',c=>c.data.type&2,2);
add('Spell Reproduction','other Spells',c=>c.data.type&2,3,7);
add('Serial Spell','Normal Spell',c=>c.data.type===2);
add('Re-Fusion','Fusion Monster',c=>c.data.type&64,1,1);
add('Fusion Weapon','Level 6 or lower Fusion',c=>(c.data.type&64)&&level(c)<=6,1,1);
add('Cybernetic Fusion Support|Cybernetic Zone','Machine Fusion',c=>(c.data.type&64)&&c.race==='Machine',1,1);
add('Toon Defense','low-Level Toon',c=>main(c)&&(c.data.type&0x400000)&&level(c)<=4);
add('Toon Briefcase','Toon monster',c=>main(c)&&(c.data.type&0x400000));
add('The Graveyard in the Fourth Dimension','LV monsters',c=>main(c)&&/ LV\d/.test(c.name),2);
add('Surface','low-Level aquatic monster',c=>main(c)&&level(c)<=3&&['Fish','Sea Serpent','Aqua'].includes(c.race));
add('Fish and Kicks','aquatic monsters',c=>main(c)&&['Fish','Sea Serpent','Aqua'].includes(c.race),3);
add('Proton Blast|Second Coin Toss','coin toss effect',c=>/toss a coin|toss .*coins/i.test(c.desc)&&!(c.data.type&16));
add('Canyon','Rock monster',kind('Rock'));
add('Harpies\' Hunting Ground','Harpie Lady',c=>c.name.includes('Harpie Lady')||c.data.alias===76812113);
add('Rite of Spirit','Gravekeeper',c=>main(c)&&c.name.includes('Gravekeeper'));
add("Archfiend's Roar|Falling Down|Pandemonium",'Archfiend',c=>main(c)&&(/Archfiend/.test(c.name)||c.data.setcodes?.includes(69)));
add('Battery Charger','Batteryman',c=>main(c)&&c.name.includes('Batteryman'));
add('Pyramid of Light','Sphinx',c=>['Andro Sphinx','Sphinx Teleia'].includes(c.name));
add('Judgment of the Pharaoh','Unity or Yu-Jo Friendship',c=>['Unity','Yu-Jo Friendship'].includes(c.name));
add('Miracle Restoring','Dark Magician or Buster Blader',c=>['Dark Magician','Buster Blader'].includes(c.name));
add('Anti-Spell|Mega Ton Magical Cannon|Miracle Restoring','Spell Counter source',c=>/plac(?:e|ing) .*spell counter/i.test(c.desc));
add('The Mask of Remnants','Masked Beast Des Gardius',c=>c.name==='Masked Beast Des Gardius');
add('Machine Duplication','matching Machines',c=>kind('Machine')(c)&&c.atk<=500,2);
add('7','other copies of 7',c=>c.name==='7',2,2);
add('Cocoon of Evolution - S','Moth',c=>main(c)&&c.name.includes('Moth'));
add('Cocoon of Evolution - S','Insect',kind('Insect'),2);
for(const attr of ['WIND','WATER','FIRE','EARTH'])add('Elemental Burst|Fuh-Rin-Ka-Zan',attr+' monster',kind(attr));
add('Lucky Chance','coin tossing monster',c=>main(c)&&/toss a coin/i.test(c.desc));
add('Big Wave Small Wave','WATER monsters',kind('WATER'),2);
add('Buster Rancher|Secret Pass to the Treasures','monster with 1000 ATK or less',c=>main(c)&&c.atk>=0&&c.atk<=1000);
add('Heart of Clear Water','monster below 1300 ATK',c=>main(c)&&c.atk>=0&&c.atk<1300);
add('Delta Attacker','identical Normal Monsters',normal,3);
add('Gather Your Mind','another Gather Your Mind',c=>c.name==='Gather Your Mind',1,1,'deck');
add('Trap of Darkness','other Normal Trap',c=>c.data.type===4&&c.name!=='Trap of Darkness');
add('Magical Hats','other spells or traps',c=>!monster(c),2,4,'deck');
add('Cost Down|Mausoleum of the Emperor','tribute monster',c=>main(c)&&level(c)>4&&!/cannot be normal summoned/i.test(c.desc));
add('Precious Cards from Beyond','two-tribute monster',c=>main(c)&&level(c)>6&&!/cannot be normal summoned/i.test(c.desc));
add('Battle-Scarred','Archfiend with upkeep',c=>main(c)&&/Archfiend/.test(c.name)&&/pay/i.test(c.desc));
add('Dark Room of Nightmare','effect damage source',c=>c.name!=='Dark Room of Nightmare'&&dealsDamage(c));
add('Dice Re-Roll','dice roll',c=>/roll .*?(?:die|dice)/i.test(c.desc)&&c.name!=='Dice Re-Roll');
add('Spell Shield Type-8|Cursed Seal of the Forbidden Spell|Double Spell','other Spell',c=>c.data.type&2);
add('Return from the Different Dimension|Dimension Fusion|Dimension Distortion|Chaos End|Chaos Greed|Miracle Dig','banishing effect',c=>/banish|remove .*from play/i.test(c.desc)&&!/^(Return from the Different Dimension|Dimension Fusion|Dimension Distortion|Chaos End|Chaos Greed|Miracle Dig)$/.test(c.name));
add('Ninjitsu Art of Transformation','Beast, Winged Beast or Insect',c=>main(c)&&['Beast','Winged Beast','Insect'].includes(c.race));
add('Mustering of the Dark Scorpions','Dark Scorpion',c=>main(c)&&c.name.includes('Dark Scorpion'));
add('Water Hazard','Level 4 or lower WATER monster',c=>kind('WATER')(c)&&level(c)<=4);
add('Two-Man Cell Battle','Level 4 Normal Monster',c=>normal(c)&&level(c)===4);
add('Relieve Monster','Level 4 monster',c=>main(c)&&level(c)===4);
add('Magical Hats','a monster',main);
add('Bad Reaction to Simochi','opponent healing effect',c=>/opponent (?:gains?|recovers?)|both players gain/i.test(c.desc));
// A named Field Spell can also enable another card. Reward its beneficiaries
// without blocking that independent use when no monster gets a stat boost.
for(const [name,races] of Object.entries({
 Forest:['Insect','Beast','Plant','Beast-Warrior'],Mountain:['Dragon','Winged Beast','Thunder'],
 Sogen:['Warrior','Beast-Warrior'],Umi:['Fish','Sea Serpent','Thunder','Aqua'],
 Wasteland:['Dinosaur','Zombie','Rock'],Yami:['Fiend','Spellcaster'],'The Sanctuary in the Sky':['Fairy']
}))add(name,'field beneficiaries',c=>main(c)&&races.includes(c.race),0,6);
export const supportFor=c=>rules.get(c.name)||[];
export function coverage(x,deck){
 let fit=1;
 for(const r of x.support){
  let n=0;
  if(!r.count&&deck.some(y=>y.refs.includes(x.c.name)))continue;
  const targets=deck.filter(y=>x!==y&&r.test(y.c));
  for(const y of targets)n+=r.zone==='deck'||y.starter||!y.mon?1:y.needs ? .45 : .7;
  // Searchers improve access, but cannot supply a missing physical target.
  if(targets.length>=r.count&&r.zone!=='deck')for(const y of deck){
   if(y!==x&&y.support.some(rule=>rule.zone==='deck'&&targets.some(t=>rule.test(t.c))))n+=.5;
  }
  fit=Math.min(fit,n/Math.max(r.count,r.ideal*deck.length/20));
 }
 return fit;
}
