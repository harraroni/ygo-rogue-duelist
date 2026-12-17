import {coverage} from './card-support.js';
import {supportedEffect,stallsOwnAttack} from './deck-quality.js';

// Each observation stands alone. Never quote effect text, recipes or partner names.
const impact=new Map(Object.entries({
 'Mirror Force':'can turn a crowded attack into an empty front line.',
 'Sakuretsu Armor':'gives you an answer to a single attacker, even one your monsters cannot beat.',
 'Waboku':'can keep your whole front line intact through a bad battle phase.',
 'Kuriboh':'can take the sting out of one big hit even with an empty field.',
 'Negate Attack':'can cut a whole Battle Phase short, even against several attackers.',
 'Swords of Revealing Light':'buys up to three opposing turns to rebuild a thin field.',
 'Book of Moon':'can put a dangerous face-up monster on the defensive for a turn.',
 'Fissure':'can clear a lone face-up monster regardless of its ATK.',
 'Raigeki':'can clear a crowded enemy field while leaving your attackers in place.',
 'Trap Hole':'can stop a strong Normal Summon before it gets to attack.',
 'Brain Control':'can turn an opposing threat into a temporary attacker for 800 LP.',
 'Old Vindictive Magician':'can take down a much larger opposing monster when flipped.',
 'Man-Eater Bug':'can trade a small monster for a much larger one when flipped.',
 'Newdoria':'makes attacking into a small monster risky for an opponent with a valuable threat.',
 'Spirit Reaper':'can hold off much bigger monsters in battle, buying time to rebuild.',
 'Dust Tornado':'can clear a troublesome Spell or Trap without using your Normal Summon.',
 'Pot of Greed':'turns one card into two, giving you room to recover from an early trade.',
 'Graceful Charity':'lets you see three fresh cards when your hand lacks options.',
 'Call of the Haunted':'can bring a lost monster back without spending your Normal Summon.',
 'Monster Reborn':'can turn a strong monster in either Graveyard into pressure on your side.',
 'Magic Cylinder':'can make a large opposing attack a threat to their own Life Points.'
}));
const burn=new Map(Object.entries({
 'Des Koala':'punishes a full hand. Watch how many cards your opponent holds.',
 'Magic Cylinder':'makes a big enemy swing a chance to deal damage of your own.',
 'Reflect Bounder':'can make a high-ATK monster think twice about attacking.',
 'Princess of Tsurugi':'turns a crowded enemy back row into a chance for extra damage.',
 'Solar Flare Dragon':'can chip away at LP each turn it stays on the field.',
 'Bowganian':'rewards a long duel with repeated damage.',
 'Fire Princess':'can turn LP recovery into pressure on your opponent.',
 'Blast Sphere':'can make attacking a face-down monster an expensive gamble.',
 'Ookazi':'can close a small LP gap even when the field is blocked.',
 'Sparks':'can finish a duel when the opponent has just a sliver of LP left.'
}));
const risks=new Map(Object.entries({
 'Jirai Gumo':'can cost half your LP on a bad coin toss. A clear attack still carries a risk.',
 'Dark Elf':'costs 1,000 LP per attack. That price matters more as your LP run low.',
 'Giant Orc':'has 0 DEF and switches to Defense Position after attacking. Expect a vulnerable turn.',
 'Goblin Attack Force':'drops into Defense Position after attacking. Its 0 DEF leaves a big opening.',
 'The Bistro Butcher':'can give your opponent two fresh cards for taking battle damage.',
 'Time Wizard':'can wipe out your own monsters on a bad call. A bigger lead means more to lose.',
 'Panther Warrior':'needs a Tribute to attack. Its ATK means little on an otherwise empty field.',
 'Dark Hole':'can clear your side too. A full field makes that reset expensive.',
 'Torrential Tribute':'can take your monsters with theirs. A crowded field raises the cost.',
 'Mystic Box':'gives away one of your monsters. A lone strong attacker is a steep price.',
 'Fissure':'hits the weakest face-up enemy by ATK. A small monster can shield a bigger threat.',
 'Spirit Reaper':'survives battle, but a targeting effect can still bring it down.',
 'Mirror Force':'leaves defenders untouched. A quiet opponent can keep it waiting.',
 'Brain Control':'only borrows a monster for the turn. Budget for its return as well as the LP cost.'
}));

export function scoutingReport(main,extra,{mode,rate,reserveShortfall}){
 const all=main.concat(extra),names={},used=[];
 const live=main.filter(x=>supportedEffect(x,all)&&(!x.support.length||coverage(x,all)>0));
 const strongest=(cards,stat)=>cards.reduce((best,x)=>!best||x.c[stat]>best.c[stat]?x:best,null);
 const starters=main.filter(x=>x.starter&&!x.warning),attackers=starters.filter(x=>x.c.atk>=1600);
 const walls=starters.filter(x=>x.c.defense>=1800);
 const free=x=>used.every(y=>y.c.name!==x.c.name&&y.key!==x.key&&!x.refs.includes(y.c.name)&&!y.refs.includes(x.c.name));
 function hint(section,x,line){
  used.push(x);
  names[section]=x.c.name;
  if(section==='weakness'&&reserveShortfall>=4&&!line.includes('remaining draws')){
   line=line.split('. ')[0].replace(/\.$/,'')+'. Watch your remaining draws in a long duel.';
  }
  return x.c.name+' '+line;
 }
 function strategy(){
  const lead=strongest(attackers.filter(x=>!risks.has(x.c.name)),'atk')||strongest(attackers,'atk');
  if(mode==='Combo'&&extra.length){
   const boss=strongest(extra,'atk');
   return hint('plan',boss,boss.c.atk>=2000?'offers '+boss.c.atk+' ATK from the Extra Deck. Avoid spending your whole hand chasing it.':'is an Extra Deck option. Keep a fallback plan if the opening hand is slow.');
  }
  if(mode==='Combo'){
   const focus=live.find(x=>x.refs.some(name=>main.some(y=>y.c.name===name)));
   if(focus)return hint('plan',focus,'has support in this deck. Keep other options open until the right cards turn up.');
  }
  if(mode==='Archetype'){
   const group=starters.map(x=>main.filter(y=>y.mon&&y.c.race&&y.c.race===x.c.race))
    .sort((a,b)=>b.length-a.length)[0];
   if(group?.length>=3){
    const x=strongest(group.filter(y=>y.starter&&!y.warning),'atk');
    return hint('plan',x,'is one of '+group.length+' '+x.c.race+' monsters. Keep that type on the field when you can.');
   }
  }
  if(mode==='Burn'){
   const x=live.find(y=>burn.has(y.c.name));
   if(x)return hint('plan',x,burn.get(x.c.name));
   const source=live.find(y=>y.burn&&!y.narrow);
   if(source)return hint('plan',source,'can deal effect damage. Watch for its activation window even when attacks are blocked.');
  }
  if(mode==='Deck Out'){
   const x=live.find(y=>y.c.name==='Needle Worm'||y.mill);
   if(x?.forcedDraw)return hint('plan',x,'can speed up their draws, but may give them more options. Compare deck sizes first.');
   if(x?.c.name==='Needle Worm')return hint('plan',x,'can take five cards off their deck. A long duel favours you if you stay ahead on draws.');
   if(x)return hint('plan',x,'puts pressure on their remaining deck. Compare both deck sizes before settling in for a long duel.');
  }
  if(mode==='Control'||mode==='Defensive'||mode==='Balanced'){
   const x=live.find(y=>impact.has(y.c.name)&&(y.guard||y.disrupt||y.c.name==='Waboku'));
   if(x)return hint('plan',x,impact.get(x.c.name)+' '+(mode==='Balanced'?'Look for a chance to counterattack.':'Make them commit first.'));
   const wall=strongest(walls,'defense');
   if(wall)return hint('plan',wall,'has '+wall.c.defense+' DEF. Let it absorb early pressure while you look for a safe attack.');
  }
  if(lead&&risks.has(lead.c.name))return hint('plan',lead,risks.get(lead.c.name));
  if(lead)return hint('plan',lead,'brings '+lead.c.atk+' ATK without a Tribute. '+(mode==='Aggressive'?'Press for damage while their field is thin.':'Look for a gap in their defences.'));
  const card=live.find(x=>impact.has(x.c.name));
  if(card)return hint('plan',card,impact.get(card.c.name));
  if(starters.length)return hint('plan',starters[0],'can get you on the field without a Tribute. Keep something in reserve for the next turn.');
  return 'Your opening depends on setup. Be careful about spending your whole hand on one threat.';
 }
 function strength(){
  const card=live.find(x=>free(x)&&impact.has(x.c.name));
  if(card)return hint('strength',card,impact.get(card.c.name));
  const hitter=strongest(attackers.filter(x=>free(x)&&!risks.has(x.c.name)),'atk');
  if(hitter&&walls.includes(used[0]))return hint('strength',hitter,'gives your defensive line a way to fight back with '+hitter.c.atk+' ATK.');
  const wall=strongest(walls.filter(free),'defense');
  if(wall&&walls.includes(used[0]))return hint('strength',wall,'is one of '+walls.length+' early defenders with at least 1,800 DEF. You have cover if the first one falls.');
  if(wall)return hint('strength',wall,'can hold the line with '+wall.c.defense+' DEF without needing a Tribute.');
  if(hitter)return hint('strength',hitter,attackers.length===1?'can apply early pressure with '+hitter.c.atk+' ATK.':'is one of '+attackers.length+' early attackers with at least 1,600 ATK.');
  const big=strongest(all.filter(x=>free(x)&&x.mon&&!x.warning&&x.c.atk>=2000),'atk');
  if(big)return hint('strength',big,'offers '+big.c.atk+' ATK once established. That can break a defensive stalemate.');
  const x=starters.find(free);
  if(x)return hint('strength',x,'can get you back on the field without a Tribute after a board wipe.');
  return starters.length+' of your '+main.length+' Main Deck cards are potential early monsters.';
 }
 function weakness(){
  const danger=main.find(x=>free(x)&&(x.selfDestruct||x.fragile))||main.find(x=>free(x)&&x.warning);
  if(danger)return hint('weakness',danger,danger.warning);
  const stall=main.find(x=>free(x)&&stallsOwnAttack(x,main));
  if(stall)return hint('weakness',stall,'can hold back most of your attackers too. A long standoff could cost you the duel.');
  if(reserveShortfall>=4){
   const dig=live.find(y=>free(y)&&['Reasoning','Monster Gate','Magical Merchant'].includes(y.c.name));
   if(dig)return hint('weakness',dig,'can go through several cards at once. Count your remaining draws before using it.');
   const repeat=live.find(y=>free(y)&&['Des Lacooda','Royal Magical Library','Heart of the Underdog'].includes(y.c.name));
   if(repeat)return hint('weakness',repeat,'can keep drawing cards. Watch your remaining draws if the field stalls.');
   const x=live.find(y=>free(y)&&/^(Pot of Greed|Graceful Charity|Morphing Jar|Card Destruction|Cyber Jar|Reckless Greed|Painful Choice)$/.test(y.c.name));
   if(x)return hint('weakness',x,'can burn through your '+main.length+'-card deck quickly. Count your remaining draws in a long duel.');
  }
  const thin=main.find(x=>free(x)&&x.support.some(r=>r.count)&&coverage(x,all)<.4);
  if(thin)return hint('weakness',thin,'has few matching cards in this build. It may sit in hand while you wait for support.');
  const risk=main.find(x=>free(x)&&risks.has(x.c.name));
  if(risk)return hint('weakness',risk,risks.get(risk.c.name));
  const heavy=main.filter(x=>x.tribute||x.needs);
  const late=strongest(heavy.filter(free),'atk');
  if(late)return hint('weakness',late,'can be awkward in your opening hand. '+(heavy.length>1?heavy.length+' monsters here need extra setup.':'It may take time to get it onto the field.'));
  const fragile=strongest(attackers.filter(x=>free(x)&&x.c.defense>=0&&x.c.defense<=1000),'atk');
  if(fragile)return hint('weakness',fragile,'has only '+fragile.c.defense+' DEF. A position change could leave it exposed.');
  if(reserveShortfall>=4)return 'Your '+main.length+'-card Main Deck could run out in a long duel. Keep an eye on your remaining draws.';
  const draws=live.filter(x=>x.draw).length;
  if(!draws)return 'This build has little help refilling your hand. Keep a spare threat in case the field gets cleared.';
  if(rate<80)return 'Slow starts are possible. '+starters.length+' of '+main.length+' Main Deck cards are early monsters.';
  return 'A field wipe can erase your lead. Keep a second wave in hand if you already control the board.';
 }
 const plan=strategy(),advantage=strength();
 const warning=weakness();
 return {plan,strength:advantage,weakness:warning,names};
}
