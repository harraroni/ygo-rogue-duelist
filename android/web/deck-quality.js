import {coverage} from './card-support.js';

// Optional effects are distinct from summoning requirements. Keep the body
// playable, but do not credit a benefit that needs an absent card or cost.
const counters=new Set(['Legendary Flame Lord','Royal Magical Library','Breaker the Magical Warrior','Skilled Dark Magician',
 'Skilled White Magician','Blast Magician','Magical Marionette','Hannibal Necromancer',
 'Pitch-Black Power Stone','Silent Magician LV4','Tower of Babel']);
const named={
 'The Agent of Creation - Venus':[['Mystical Shine Ball']],
 'Red Gadget':[['Yellow Gadget']],'Yellow Gadget':[['Green Gadget']],'Green Gadget':[['Red Gadget']],
 'Avatar of The Pot':[['Pot of Greed']],'Birdface':[['Harpie Lady']],
 'Armed Dragon LV3':[['Armed Dragon LV5']],'Dark Mimic LV1':[['Dark Mimic LV3']],
 'Horus the Black Flame Dragon LV4':[['Horus the Black Flame Dragon LV6']],
 'Mystic Swordsman LV2':[['Mystic Swordsman LV4']],'Silent Magician LV4':[['Silent Magician LV8']],
 'Silent Swordsman LV3':[['Silent Swordsman LV5']],'Ultimate Insect LV1':[['Ultimate Insect LV3']],
 'Archfiend General':[['Pandemonium']],
 'Levia-Dragon - Daedalus':[['Umi','A Legendary Ocean','Forgotten Temple of the Deep']],
 'Orca Mega-Fortress of Darkness':[['Torpedo Fish','Cannonball Spear Shellfish']],
 'Kaibaman':[['Blue-Eyes White Dragon']],"Black Dragon's Chick":[['Red-Eyes Black Dragon']],
 'The Creator Incarnate':[['The Creator']],'Hand of Nephthys':[['Sacred Phoenix of Nephthys']],
 'Skilled Dark Magician':[['Dark Magician']],'Skilled White Magician':[['Buster Blader']],
 'Dark Magician Girl':[['Dark Magician','Magician of Black Chaos']],
 "King's Knight":[["Queen's Knight"],["Jack's Knight"]],
 'The Agent of Judgment - Saturn':[['The Sanctuary in the Sky']],
 'The Agent of Force - Mars':[['The Sanctuary in the Sky']],
 'Moth LV1':[['Moth LV2']]
};
const attribute={ 'Lady Ninja Yae':'WIND','Abyss Soldier':'WATER' };
export function effectTests(x){
 if(!x.mon||x.c.data.type&16)return [];
 const n=x.c.name;
 if(Object.hasOwn(named,n))return named[n].map(names=>y=>names.includes(y.c.name));
 if(Object.hasOwn(attribute,n))return [y=>y.mon&&!y.extra&&y.c.attribute===attribute[n]];
 if(n==="Van'Dalgyon the Dark Dragon Lord")return [y=>!!(y.c.data.type&0x100000)];
 if(n==='Heavy Mech Support Platform')return [y=>y.mon&&y.c.race==='Machine'];
 if(n==='Arsenal Bug')return [y=>y.mon&&!y.extra&&y.c.race==='Insect'];
 if(n==='Twin-Headed Wolf')return [y=>y.mon&&!y.extra&&y.c.race==='Fiend'];
 if(n==='Spirit Ryu')return [y=>y.mon&&!y.extra&&y.c.race==='Dragon'];
 if(n==='Summoner Monk')return [y=>!!(y.c.data.type&2),y=>y.mon&&!y.extra&&y.c.level===4];
 if(n==='Batteryman C')return [y=>y.mon&&y.c.race==='Machine'];
 if(n==='Armor Exe')return [y=>counters.has(y.c.name)];
 if(x.c.data.type&1024)return [y=>y.mon&&!y.extra&&(!x.refs.length||x.refs.includes(y.c.name))];
 const discard=x.c.desc?.match(/discard(?:ing)? (?:1|a) (WIND|WATER|FIRE|EARTH|LIGHT|DARK) monster/i);
 if(discard)return [y=>y.mon&&!y.extra&&y.c.attribute===discard[1]];
 return [];
}
export const supportedEffect=(x,deck)=>!x.effects?.length||x.effects.every(test=>deck.some(y=>y!==x&&test(y)));

// Unconditional interaction and efficient attackers are especially valuable
// when larger minimums make it harder to find a specific combination.
const answers=new Set(['Raigeki','Dark Hole','Mirror Force','Sakuretsu Armor','Torrential Tribute',
 'Fissure','Smashing Ground','Bottomless Trap Hole','Trap Hole','Change of Heart','Snatch Steal',
 'Exiled Force','D.D. Warrior Lady','Man-Eater Bug','Compulsory Evacuation Device','Ring of Destruction',
 'Magic Cylinder','Widespread Ruin','Lightning Vortex','Book of Moon','Swords of Revealing Light']);
const recovery=new Set(['Monster Reborn','Premature Burial','Call of the Haunted','Pot of Greed',
 'Graceful Charity','Sangan','Witch of the Black Forest','Mystic Tomato','Shining Angel','Giant Rat']);
const protection=new Set(['Mirror Force','Sakuretsu Armor','Torrential Tribute','Bottomless Trap Hole',
 'Trap Hole','Magic Cylinder','Widespread Ruin','Book of Moon','Swords of Revealing Light',
 'Scapegoat','Threatening Roar','Waboku','Negate Attack','Compulsory Evacuation Device']);
const defensiveBodies=new Set(['Spirit Reaper','Marshmallon','Wall of Illusion','Penguin Soldier',
 'Newdoria','Yomi Ship','Old Vindictive Magician','Gale Lizard',"Gravekeeper's Guard"]);
const sustain=new Set(['Nimble Momonga','Juragedo','Poison of the Old Man','Draining Shield','Nutrient Z']);
const costly=new Set(['Dark Elf','Injection Fairy Lily','Jirai Gumo','Premature Burial',
 'Solemn Judgment','Ring of Destruction','Wall of Revealing Light']);
export function survivalValue(x,lp,round=0,artifacts=[]){
 if(!(lp>0))return 0;
 // The minimum grows after each boss. Protect the next turn even before
 // accumulated damage puts the player in range of a single attack.
 const stage=round>=6?1:round>=3 ? .65:0;
 const urgency=Math.max(0,Math.min(1,(5000-lp)/3000));
 const name=x.c.name;
 if(stage&&sustain.has(name)){
  if(artifacts.includes('cursed_reversed_remedy'))return -4*stage;
  if(!artifacts.includes('cursed_zombies_bargain'))return 4*stage+5*urgency;
 }
 if(protection.has(name)||name==='Draining Shield')return 4*urgency+3*stage;
 if(!stage)return x.starter&&x.c.defense>=1900?urgency:0;
 if(costly.has(name)||x.upkeep)return -stage*(1+4*urgency);
 if(answers.has(name)||defensiveBodies.has(name))return stage*3+urgency*2;
 if(recovery.has(name))return stage*1.5;
 if(x.starter&&!x.warning&&x.c.defense>=1900)return stage+urgency;
 if(x.tribute&&!x.extend&&!x.disrupt)return -stage*1.5;
 return 0;
}
// These cards swing combat without requiring a matching name or a tribute.
const combat=new Set(['Rush Recklessly','Shrink','Enemy Controller','United We Stand','Mage Power',
 'Axe of Despair','Malevolent Nuzzler','Black Pendant','Megamorph','Big Bang Shot',
 'Waboku','Negate Attack','Draining Shield','Magic Arm Shield','Blast Sphere','Dimensional Prison',
 'Wall of Illusion','Penguin Soldier','Old Vindictive Magician','Newdoria','Yomi Ship',
 'D.D. Assailant','Breaker the Magical Warrior','Cyber Dragon','Reflect Bounder','Injection Fairy Lily',
 'Marshmallon','Spirit Reaper','Vampire Lord','Jinzo','Airknight Parshath','Mobius the Frost Monarch']);
const unreliable=new Set(['Time Wizard','Roulette Barrel',"Gravekeeper's Watcher",'Question',
 'Ominous Fortunetelling','Jar Robber','Timidity','Abyssal Designator','Non Aggression Area']);
export function redundancy(x,deck){
 const copies=deck.filter(y=>y.key===x.key).length;
 if(!copies)return 0;
 // A second payoff often needs the same scarce target as the first one.
 if(x.support.length||x.effects.length||x.tribute||x.needs)return 2.5*copies;
 if(x.mon&&x.starter&&!x.warning&&x.c.atk>=1700||answers.has(x.c.name))return 0;
 return copies===2?2:.5;
}
export function individual(x){
 const n=x.c.name;
 const attack=x.starter?Math.min(2.3,Math.max(0,(x.c.atk-1300)/280)):0;
 const drawback=/cannot attack unless|cannot declare an attack unless|cannot attack if|destroy this card unless/i.test(x.c.desc);
 const penalty=x.selfDestruct?14:x.fragile||n==='Flash Assailant'?5:x.upkeep?2:x.warning?1.5:0;
 return attack-penalty+(combat.has(n)?4:0)-(unreliable.has(n)?3:0)
   +(x.starter&&x.c.atk>=1800?1.6:0)+(answers.has(n)?5:0)+(recovery.has(n)?2.7:0)-(drawback?2:0);
}
const pct=v=>Math.round(Math.max(0,Math.min(1,v))*100);
export function metrics(main,extra,rate){
 const all=main.concat(extra),n=main.length;
 let offense=0,defense=0,resources=0,rebuild=0,dead=0,links=0,fit=0,draws=0,interaction=0;
 for(const x of main){
  const usable=supportedEffect(x,all),body=x.starter;
  const weight=!usable?0:x.support.length?coverage(x,all):1;
  if(x.effects.length||x.support.length||x.refs.length){
   links++;
   fit+=x.effects.length||x.support.length?weight:Number(all.some(y=>x.refs.includes(y.c.name)));
  }
  if(body)offense+=(x.warning ? .55:1)*Math.min(1,Math.max(0,x.c.atk||0)/1800);
  if(x.tribute&&!x.needs&&x.c.atk>=2300)offense+=.5;
  if(x.disrupt||answers.has(x.c.name))interaction+=weight;
  if(x.guard||x.disrupt||answers.has(x.c.name))defense+=weight;
  else if(body&&x.c.defense>=1800)defense+=.7;
  if(x.draw||recovery.has(x.c.name))resources+=weight;
  if(recovery.has(x.c.name)||x.grave&&x.extend)rebuild+=weight;
  else if(x.extend||x.grave)rebuild+=weight*.45;
  if(x.draw)draws+=weight;
  dead+=(!usable&&body ? .45:1-weight)+(x.needs||x.tribute ? .45:0);
 }
 const synergy=links+extra.length?pct((fit+extra.length)/(links+extra.length)):null;
 return {opening:rate,offense:pct(offense/(n*.61)),defense:pct(defense/(n*.53)),
  resources:pct(resources/(n*.24)),recovery:pct(rebuild/(n*.32)),risk:pct(dead/n),
  interaction,draws,synergy};
}
export function evaluateQuality(m,main){
 const n=main.length,late=n>=40;
 const balance=Math.min(1,m.interaction/(n*(late ? .2:.16)));
 const score=m.offense*.18+m.defense*.13+m.resources*.07+m.recovery*.07+
  (m.synergy??65)*.05-m.risk*.4+balance*(late?9:5);
 return score;
}

// A role is valuable when the chosen cards actually support its game plan.
// Use distinct evidence for attack, stall, interruption and shared themes.
export function strategyFit(main,extra,mode,theme){
 const n=main.length;
 let pressure=0,stall=0,control=0,damage=0,mill=0,shared=0,linked=0;
 const names=new Set(main.map(x=>x.c.name));
 for(const x of main){
  const active=supportedEffect(x,main);
  if(x.starter&&!x.warning&&x.c.atk>=1700)pressure++;
  if(x.starter&&x.c.defense>=1800||active&&x.guard)stall++;
  if(active&&(answers.has(x.c.name)||x.disrupt&&!x.tribute&&!x.needs))control++;
  if(active&&x.burn&&!x.narrow)damage++;
  if(active&&x.mill)mill++;
  if(theme&&x.mon&&x.tags.includes(theme))shared++;
  if(active&&x.refs.some(name=>names.has(name)))linked++;
 }
 const fit={
  Aggressive:pressure/(n*.34),Defensive:stall/(n*.32),Control:control/(n*.35),
  Balanced:Math.min((pressure+stall)/(n*.3),control/(n*.16),.8),
  Archetype:theme?.startsWith('set')?shared/(n*.28):Math.min(shared/(n*.5),(linked+extra.length)/(n*.15)),
  Combo:(linked+Math.min(2,extra.length))/(n*.25),
  Burn:damage/(n*.25),'Deck Out':mill/(n*.2)
 };
 return Math.min(1,fit[mode]||0);
}

// Persistent attack restrictions affect both fields. Keep them for decks
// with ways to win through the restriction, or a manual lock.
export function stallsOwnAttack(x,main){
 const name=x.c.name;
 if(!['Gravity Bind','Level Limit - Area B','Messenger of Peace'].includes(name))return false;
 let blocked=0,free=0,alternate=0;
 for(const y of main){
  if(y===x)continue;
  // A battle-triggered effect is not an exit if the card cannot attack.
  const stopped=y.mon&&(name==='Messenger of Peace'?y.c.atk>=1500:y.c.level>=4);
  if((y.burn&&!y.narrow||y.mill)&&supportedEffect(y,main)&&
     !(stopped&&/inflicts? battle damage|destroys? .*by battle/i.test(y.c.desc)))alternate++;
  if(!y.mon||y.c.atk<1000||y.selfDestruct)continue;
  if(stopped)blocked++;
  else free++;
 }
 return blocked>=3&&blocked>2*free&&alternate<3;
}

const drain=new Map([
 ['Cyber Jar',5],['Morphing Jar',5],['Card Destruction',3],['Graceful Charity',3],
 ['Pot of Greed',2],['Reckless Greed',2],['Painful Choice',5],['Magical Hats',2],
 ['Des Feral Imp',-1],['Outstanding Dog Marron',-1],['Ray of Hope',-2]
]);
export function depletion(x){
 if(drain.has(x.c.name))return drain.get(x.c.name);
 if(x.c.data.type&16)return 0;
 const text=x.c.desc||'';
 if(/(?:add|special summon|send).*from your deck/i.test(text))return 1;
 if(/(?:^|[:;,.] |you )draw (?:\d|a) card/i.test(text))return 1;
 return 0;
}

// Target enough draws for the likely length of this duel. These are planning
// estimates, not knowledge of the hidden enemy deck or the future shuffle.
export function drawReserve(main,hand=5,run={},mode){
 const has=k=>run.challenge_level!==-1&&(run.artifacts?.includes(k)||run.mirror_copy===k);
 const n=main.length;
 const slow=['Defensive','Control','Deck Out'].includes(mode)||main.filter(x=>x.guard).length>=n*.2;
 const rapid=main.filter(x=>x.starter&&!x.warning&&x.c.atk>=1700).length>=n*.3;
 // Once the minimum rises, there is time to use more search and draw effects.
 const turns=n>=30?(slow?23:rapid?18:20):(slow?20:rapid?15:18);
 const perTurn=1+Number(has('cursed_starving_library'))+Number(has('endless_archive'))+2*Number(has('cursed_sands_of_time'));
 const bonus=6*Number(has('grimoire_of_greed'))+2*Number(has('second_wind'))+
   3*Number(has('parting_gift'))+3*Number(has('inkwell'));
 const pulls=main.reduce((a,x)=>a+depletion(x),0);
 return Math.max(0,Math.ceil(hand+turns*perTurn+bonus+pulls*.7+2-n));
}
