import {effectProfile} from './card-effects.js';
import {scoutingReport} from './deck-hints.js';
import {effectTests,supportedEffect,individual,redundancy,metrics,evaluateQuality,strategyFit,survivalValue,drawReserve,depletion,stallsOwnAttack} from './deck-quality.js';
import {supportFor,coverage} from './card-support.js';
import {makePlanner,fieldNames,fusionMaterials,matchesRitual} from './deck-requirements.js';
import {deckMinimum,deckMaximum,extraMaximum,cardLimit,fixedDeck} from './deck-minimum.js';
import {isExtraDeckCard} from './extra-deck.js';

export const styleDescriptions={
 'Best Available':'Auto Build compares playstyles and picks the strongest deck it finds with your cards and settings.',
 Aggressive:'Summon strong attackers early and push for damage before your opponent builds a defence.',
 Defensive:'Block attacks and protect your Life Points until you have a safe chance to strike back.',
 Balanced:'Mix attackers with protection so you can switch between defending and pushing for damage.',
 Control:'Interrupt key plays and remove threats to limit what your opponent can do each turn.',
 Burn:'Use card effects to drain opposing Life Points, even when you can’t land a direct attack.',
 Combo:'Bring cards together so their effects set up a bigger play than any one card could make alone.',
 Archetype:'Build around a family of monsters that share a name, type or attribute and benefit from the same support.',
 'Deck Out':'Wear down your opponent’s deck. They lose when they have to draw and have no cards left.'
};
export const styles=Object.keys(styleDescriptions);
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0);
const pieces=['Exodia the Forbidden One',...['Right Arm','Left Arm','Right Leg','Left Leg'].map(x=>x+' of the Forbidden One')];
const count=(xs,key)=>{
 const m=new Map();
 for(const x of xs)m.set(key(x),(m.get(key(x))||0)+1);
 return m;
};
export function profile(c,i,{affinity={},identities={}}={}){
 const d=c.data,t=d.type,mon=!!(t&1),level=(d.level??c.level)&255,text=t&16?'':c.desc||'';
 const extra=isExtraDeckCard(c),tribute=mon&&level>4&&!extra;
 const needs=mon&&(/cannot be normal summoned|must (?:first )?be special summoned/i.test(text)||!!(t&128));
 const effect=effectProfile(c,text),{burn,mill}=effect;
 const starter=!effect.selfDestruct&&!['Armor Exe','Archfiend General'].includes(c.name)&&mon&&!tribute&&!needs&&!extra&&level>0&&!/cannot be summoned unless/i.test(text);
 const draw=!effect.narrow&&!['The Bistro Butcher','Solemn Wishes','Sasuke Samurai #3'].includes(c.name)&&/draw (?:\d|a card)|add .*from your deck to your hand/i.test(text);
 const disrupt=!effect.narrow&&/negate|destroy .*?(?:monster|card|spell|trap)|banish .*?(?:monster|card)|return .*?to the hand/i.test(text.replace(/destroy this card/gi,''));
 const guard=!effect.narrow&&!effect.warning&&/cannot be destroyed|cannot attack|negate the attack|end the battle phase|prevent .*damage/i.test(text);
 const extend=/special summon|summon .*token/i.test(text);
 const refs=[...text.matchAll(/["“]([^"”\n]+)["”]/g)].map(m=>m[1]).filter(n=>n!==c.name);
 const tribes=[c.race,c.attribute].filter(Boolean);
 const tags=[...(d.setcodes||[]).filter(Boolean).map(n=>'set'+n),...tribes];
 const relicBonus=Math.min(3,(affinity[c.id]||0)*1.6);
 const grave=/from (?:your |the )?(?:graveyard|gy)/i.test(text);
 const banishes=/sent to the (?:graveyard|gy).*banished instead/i.test(text);
 const atk=Math.max(0,c.atk??d.attack??0)/1000,def=Math.max(0,c.defense??d.defense??0)/1000;
 const base=(mon?atk*1.65+def*.42+!!(t&32)*.6-(tribute?(level>=7?3:1.8):0)-needs*2:2)
   +draw*2.6+disrupt*2+extend*1.35+guard+burn*.45+relicBonus;
 const x={i,c,...effect,support:supportFor(c),mon,extra,starter,tribute,needs,draw,disrupt,guard,extend,refs,tags,base,
  grave,banishes,key:identities[c.id]||d.alias||c.id,style:{Aggressive:atk*1.4+starter+extend+disrupt,Defensive:def*1.35+guard*3,
   Balanced:starter*.6+draw+disrupt,Control:disrupt*3+draw+guard,Burn:(!effect.narrow&&burn)*6+guard*2,
   Combo:extend*2+draw*2+!!refs.length,Archetype:0,'Deck Out':mill*7+guard*2}};
 x.effects=effectTests(x);
 x.effectValue=x.effects.length?draw*2.6+disrupt*2+extend*1.35+guard+burn*.45+.6:0;
 x.base+=individual(x)-(x.narrow?5:0);
 return x;
}

// The shuffle depends only on deck and hand size. Reuse the same 1,000
// permutations across candidates without keeping any run or card data.
const samples=new Map();
function openingIndices(n,size){
 const key=n+'/'+size;
 if(samples.has(key))return samples.get(key);
 const cards=Array.from({length:n},(_,i)=>i),out=new Uint32Array(size*1000);
 let seed=37;
 for(let i=0;i<out.length;i++){
  const j=i%size;
  seed=(Math.imul(1664525,seed)+1013904223)>>>0;
  const k=j+Math.floor(seed/4294967296*(n-j));
  [cards[j],cards[k]]=[cards[k],cards[j]];
  out[i]=cards[j];
 }
 if(samples.size>=16)samples.delete(samples.keys().next().value);
 if(out.length<=32000)samples.set(key,out);
 return out;
}

// Sample without replacement. The same seed makes comparisons and repeated previews stable.
export function consistency(deck,hand=5,extra=[],run={}){
 let ok=0;
 const live=new Set(deck.filter(x=>supportedEffect(x,deck)));
 const strong=new Set(deck.filter(x=>x.starter&&!x.warning&&(!x.c||x.c.atk>=1500||x.c.defense>=1800||
  live.has(x)&&(x.disrupt||x.draw||x.extend))));
 const checks=new Map();
 const has=k=>run.challenge_level!==-1&&(run.artifacts?.includes(k)||run.mirror_copy===k);
 const recipes=extra.filter(x=>x.c.data.type&64&&!/by banishing the above cards you control/i.test(x.c.desc))
  .map(fusionMaterials).filter(recipe=>recipe.length>=2);
 for(const x of deck){
  if(!x.c)continue;
  const needs=(x.support||[]).filter(r=>r.count&&r.zone!=='deck').map(r=>({
   count:r.count,targets:new Set(deck.filter(y=>y!==x&&r.test(y.c)&&(!y.mon||y.starter)))
  }));
  for(const name of fieldNames(x))needs.push({count:1,targets:new Set(deck.filter(y=>y.c.name===name))});
  if(needs.length)checks.set(x,needs);
 }
 const special=new Map();
 for(const x of deck){
  if(!x.c||x.mon)continue;
  if(x.c.data.type&128)special.set(x,draw=>{
   const targets=has('ritual_archive')||has('thousand_hand_rite')||has('unbound_rite')?deck:draw;
   return targets.some(m=>matchesRitual(x,m,has)&&(has('unbound_rite')||
    sum(draw,y=>y.mon&&y!==m?y.c.data.level&255:0)>=(m.c.data.level&255)));
  });
  if(['Polymerization','Fusion Gate'].includes(x.c.name))special.set(x,draw=>recipes.some(recipe=>{
   const materials=draw.filter(y=>y.mon);
   return recipe.every(({match})=>{
    const i=materials.findIndex(y=>has('fusion_gate')||match(y));
    if(i<0)return false;
    materials.splice(i,1);return true;
   });
  }));
 }
 const size=Math.min(hand,deck.length),indices=openingIndices(deck.length,size);
 const traits=deck.map(x=>{
  const playable=live.has(x),pressure=strong.has(x);
  const response=playable&&!x.tribute&&!x.needs&&(x.disrupt||x.guard||x.draw);
  return {checks:checks.get(x),special:special.get(x),starter:+!!x.starter,
   pressure:+pressure,response:+!!response,follow:+!!(pressure||response),
   burden:+!!((!playable&&!x.starter)||x.tribute||x.needs)};
 });
 const handCards=new Array(size);
 for(let trial=0;trial<1000;trial++){
  let starts=0,answers=0,heavy=0,dead=0,pressure=0,follow=0;
  const offset=trial*size;
  if(checks.size||special.size)for(let j=0;j<size;j++)handCards[j]=deck[indices[offset+j]];
  for(let j=0;j<size;j++){
   const t=traits[indices[offset+j]];
   if(t.checks&&t.checks.some(({targets,count})=>{
    for(let k=0;k<size;k++)if(targets.has(handCards[k])&&!--count)return false;
    return true;
   })){dead++;continue}
   if(t.special&&!t.special(handCards)){dead++;continue}
   starts+=t.starter;
   pressure+=t.pressure;
   answers+=t.response;
   follow+=t.follow;
   heavy+=t.burden;
  }
  // A lone weak Normal Summon is not a reliable plan for the next turn.
  if(starts&&pressure&&follow>=Math.min(2,size)&&
    (size<4||answers||pressure>=3)&&heavy+dead<Math.max(2,Math.floor(size/2)))ok++;
 }
 return ok/10;
}

function themeKeys(pool){
 const counts=count(pool.filter(x=>x.mon&&!x.extra).flatMap(x=>x.tags),x=>x);
 return [...counts].filter(([,n])=>n>=3).sort(([a,m],[b,n])=>
  Math.min(n,12)+(b.startsWith('set')?6:0)-Math.min(m,12)-(a.startsWith('set')?6:0)).slice(0,5).map(([k])=>k);
}

export const legal=(x,used)=>(used.get(x.key)?.copies||0)<Math.min(x.limit,used.get(x.key)?.limit??Infinity);
export function include(x,used){
  const prev=used.get(x.key);
  used.set(x.key,{copies:(prev?.copies||0)+1,limit:Math.min(x.limit,prev?.limit??Infinity)});
 }

export function buildDeck(run,character,cards,relics={},style=styles[0],locks=[],settings={}){
 const {sizeMode='Automatic',customSize,risk='Balanced',relicPriority=true,combos=true,avoid=true}=settings;
 const minimum=deckMinimum(run,character),maximum=deckMaximum(run,character);
 const requested=sizeMode==='Custom'?Number(customSize):minimum;
 if(!Number.isInteger(requested)||requested<minimum||requested>maximum)throw Error('Choose a Main Deck size from '+minimum+' to '+maximum+'.');
 const ceiling=sizeMode==='Automatic'?maximum:requested;
 const reliability=risk==='Reliable'?1.6:risk==='Risky' ? .55:1;
 if(fixedDeck(run,character))throw Error('This deck is read-only.');
 const pool=cards.map((c,i)=>profile(c,i,relicPriority?relics:{identities:relics.identities})),locked=new Set(locks),old=new Set(run.selected);
 const pinned=[...locked].map(i=>pool[i]),held=pinned.filter(x=>!x.extra);
 const size=Math.max(held.length,requested),extras=extraMaximum(run);
 for(const x of pool)if(!avoid)x.support=[];
 for(const x of pool)x.limit=cardLimit(run,x.c)??Infinity;
 if(size>ceiling||pinned.length-held.length>extras)throw Error('Too many locked cards. Unlock some to continue.');
 // A limited alias also restricts subsequent copies of the same name.
 const reserved=new Map();
 for(const x of pinned){
  if(!legal(x,reserved))throw Error('Locked cards exceed a copy limit.');
  include(x,reserved);
 }
 const options=pool.filter(x=>!locked.has(x.i)&&legal(x,reserved));
 const available=[...pinned,...options],themes=themeKeys(available);
 const names=new Set(available.map(x=>x.c.name));
 const activeRelics=run.challenge_level===-1?[]:[...(run.artifacts||[]),run.mirror_copy];
 for(const x of available){
  x.live=supportedEffect(x,available);
  x.base+=survivalValue(x,run.lp,run.round,activeRelics)*.75;
  if(x.starter&&!x.warning&&x.c.atk>=1800)x.base+=.8;
  if(run.lp<=2500&&(x.upkeep||['Dark Elf','Jirai Gumo'].includes(x.c.name)))x.base-=3;
  if(!x.live)x.base-=x.effectValue+1;
 }
 const plan=makePlanner(run,available,legal,include,extras);
 const seed=plan({main:held,extra:pinned.filter(x=>x.extra),used:reserved},pinned,ceiling,true);
 const targetSize=Math.max(size,seed.main.length);
 for(const x of available)if(x.support.length)x.base-=reliability*4*(1-coverage(x,available));
 const extraOptions=options.filter(x=>x.extra).sort((a,b)=>b.base-a.base);
 // Compare a complete summon route to an ordinary build, including the cost
 // of the Main Deck slots it takes. All other Extras must use the final deck.
 const routes=[];
 for(const x of [...extraOptions,...options.filter(x=>x.mon&&!x.extra&&(x.c.data.type&128))]){
  if(seed.main.includes(x)||seed.extra.includes(x))continue;
  const candidate=plan(seed,[x],targetSize);
  if(candidate)routes.push(candidate);
  if(routes.length===3)break;
 }
 const complete=pieces.every(n=>names.has(n));
 const supported=styles.slice(1).filter(s=>{
  if(s==='Archetype')return themes.length;
  if(s==='Burn'||s==='Deck Out')return sum(available,x=>s==='Burn'?x.burn&&!x.narrow:x.mill)>=2;
  if(s==='Combo')return complete||routes.length||seed.extra.length||available.some(x=>!x.extra&&x.refs.some(n=>names.has(n)));
  return true;
 });
 if(style!==styles[0]&&!supported.includes(style))throw Error('Too few matching cards. Try Best Available or another style.');
 let best,winner;
 const measured=new Map();
 for(const mode of style===styles[0]?supported:[style]){
  for(const theme of mode==='Archetype'?themes:[null]){
   const starts=!combos?[seed]:mode==='Combo'&&routes.length?routes:[seed,...routes.slice(0,1)];
   for(const start of starts)for(const ratio of [.4,.5,.6]){
    let state=start,deck=state.main;
    const chosen=new Set(deck.map(x=>x.c.name));
    const target=Math.round(targetSize*ratio);
    let monsters=sum(deck,x=>x.mon),heavy=sum(deck,x=>x.tribute||x.needs);
    const wanted=new Set(deck.flatMap(x=>x.refs));
    const taken=new Set(deck.map(x=>x.i));
    let grave=deck.some(x=>x.grave),banishes=deck.some(x=>x.banishes);
    const ranks=options.filter(x=>!x.extra).map(x=>{
     const focus=theme&&x.tags.includes(theme)?4:0;
     const combo=combos&&mode==='Combo'&&x.refs.some(n=>names.has(n))?3:0;
     const score=x.base+(x.live?x.style[mode]:0)+focus+combo+(old.has(x.i) ? .08 : 0);
     return {x,score};
    });
    while(deck.length<targetSize){
     let pick,value=-Infinity;
     for(const {x,score} of ranks){
      if(taken.has(x.i)||!legal(x,state.used))continue;
      const name=x.c.name;
      const conflict=(grave&&x.banishes)||(banishes&&x.grave);
      const synergy=x.refs.some(n=>chosen.has(n))?2:x.refs.length&&!x.refs.some(n=>names.has(n))?-3:0;
      const s=score-(chosen.has(name)?redundancy(x,deck):0)+(combos?synergy:0)-(conflict?4:0)
        -(['Polymerization','Fusion Gate'].includes(name)?6:0)
        +(complete&&mode==='Combo'&&pieces.includes(name)&&!chosen.has(name)?12:0)
        +(combos&&wanted.has(x.c.name)?2:0)
        +(x.mon===(monsters<target)?2.3:0)
        -(x.mon&&monsters>=target||!x.mon&&deck.length-monsters>=targetSize-target?3:0)
        -((x.tribute||x.needs)&&heavy>=targetSize*.15?5*reliability:0)
        -(pieces.includes(x.c.name)&&(!complete||chosen.has(x.c.name))?6:0);
      if(s>value){pick=x;value=s}
     }
     if(!pick)break;
     taken.add(pick.i);
     const next=plan(state,[pick],targetSize);
     if(!next)continue;
     for(const added of next.main.slice(deck.length)){
      chosen.add(added.c.name);taken.add(added.i);
      grave ||= added.grave;banishes ||= added.banishes;
      added.refs.forEach(n=>wanted.add(n));
      monsters+=+added.mon;heavy+=+(added.tribute||added.needs);
     }
     state=next;deck=state.main;
    }
    if(deck.length<targetSize)continue;
    if((mode==='Burn'||mode==='Deck Out')&&sum(deck,x=>(mode==='Burn'?x.burn&&!x.narrow:x.mill)&&supportedEffect(x,deck))<2)continue;
    const quality=sum(deck,x=>x.base-(x.live&&!supportedEffect(x,deck)?x.effectValue+1:0)+(x.refs.some(n=>chosen.has(n))?1.5:x.refs.length?-1:0)
      +(x.burn&&mode==='Burn'||x.mill&&mode==='Deck Out'?1:0)
      +(theme&&x.tags.includes(theme) ? .45 : 0))/targetSize;
    for(const x of extraOptions){
     if(state.extra.length>=extras)break;
     if(state.extra.includes(x)||!legal(x,state.used))continue;
     state=plan(state,[x],targetSize)||state;
    }
    const extra=state.extra;
    // The same physical deck should get the same sampled rating in every style.
    const key=deck.concat(extra).map(x=>x.i).sort((a,b)=>a-b).join(',');
    if(!measured.has(key)){
     const ordered=deck.slice().sort((a,b)=>a.i-b.i);
     measured.set(key,metrics(deck,extra,consistency(ordered,relics.hand,extra,run)));
    }
    const detail=measured.get(key),rate=detail.opening;
    const penalty=sum(deck,x=>x.support.length?1-coverage(x,[...deck,...extra]):0);
    const fit=strategyFit(deck,extra,mode,theme);
    const roleValue=evaluateQuality(detail,deck)+fit*1.5;
    const pressureCost=Math.min(10,drawReserve(deck,relics.hand,run,mode))*.22;
    const score=quality*4.5+roleValue-pressureCost+(rate-75)*.24*reliability+18-penalty*1.4*reliability+(extra.length||deck.some(x=>x.c.data.type&128)?3:0)-(grave&&banishes?5:0)
       -Math.max(0,heavy-targetSize*.15)*2+(pieces.every(n=>chosen.has(n))?12:0);
    if(best&&(score<best.score||score===best.score&&(fit<best.fit||
      fit===best.fit&&mode!=='Balanced')))continue;
    if(!plan(state,[...deck,...extra],targetSize,false,true))continue;
    winner=state;
    best={score,mode,rate,fit};
   }
  }
 }
 // A complete package may exceed the last available slot at minimum size.
 if(!best&&sizeMode==='Automatic'){
  const max=Math.min(ceiling,available.filter(x=>!x.extra).length);
  for(let n=targetSize+1;n<=max;n++){
   try{return buildDeck(run,character,cards,relics,style,locks,{...settings,sizeMode:'Custom',customSize:n})}
   catch(e){if(!e.message.startsWith('Not enough legal'))throw e}
  }
 }
 if(!best&&(style==='Burn'||style==='Deck Out'))throw Error('Too few matching cards in a legal deck. Try Best Available or another style.');
 if(!best)throw Error('Not enough legal Main Deck cards with verified support. Try unlocking cards or building manually.');
 if(sizeMode==='Automatic'){
  const reserve=drawReserve(winner.main,relics.hand,run,best.mode);
  const limit=Math.min(ceiling,targetSize+Math.max(6,Math.ceil(minimum/4),Math.min(14,reserve)));
  winner=expand(winner,options,plan,limit,combos,reliability,relics.hand,best,run,ceiling);
  winner=protectReserve(winner,options,plan,ceiling,relics.hand,best,run);
 }
 const final=winner.main,all=final.concat(winner.extra);
 best.metrics=metrics(final,winner.extra,best.rate);
 best.synergy=best.metrics.synergy;
 best.reserveShortfall=drawReserve(final,relics.hand,run,best.mode);
 best.utility=best.score;
 best.selected=all.map(x=>x.i);
 best.monsters=sum(final,x=>x.mon);
 best.spells=sum(final,x=>!!(x.c.data.type&2));
 best.traps=sum(final,x=>!!(x.c.data.type&4));
 best.extra=winner.extra.length;
 best.report=scoutingReport(final,winner.extra,best);
 // Map the unbounded ranking utility to a display index with diminishing returns.
 best.score=Math.round(100/(1+Math.exp((65-best.utility)/22)));
 return best;
}

// Try complete packages against the best compact deck. Added cards must repay
// dilution through new coverage, useful combinations or more reliable starts.
function expand(state,options,plan,limit,combos,reliability,hand,best,run,deckCap){
 const initial=state.main.length;
 const reserve=drawReserve(state.main,hand,run,best.mode);
 const buffer=Math.min(limit-initial,reserve);
 const demand=state.main.reduce((n,x)=>n+depletion(x),0);
 const value=({main,extra})=>{
  const all=main.concat(extra),names=new Set(all.map(x=>x.c.name));
  const support=sum(main,x=>x.support.length?coverage(x,all)-.55:0);
  const links=sum(main,x=>x.refs.some(n=>names.has(n)));
  const added=main.length-initial;
  // An extra card which immediately draws another gives little protection.
  const spent=main.reduce((n,x)=>n+depletion(x),0)-demand;
  const sustain=Math.min(buffer,added-.75*spent)*(reserve>=4?2.95:2.05);
  const bodies=sum(main,x=>x.starter),answers=sum(main,x=>x.disrupt||x.guard);
  const balance=Math.min(bodies,Math.ceil(initial*.33))+Math.min(answers,Math.ceil(initial*.2));
  const quality=sum(main,x=>x.base+.25*x.style[best.mode]-(x.live&&!supportedEffect(x,all)?x.effectValue+1:0))/main.length;
  return sustain+quality*8+balance*1.8+support*2+(combos?Math.min(extra.length,3)*2+links*1.2:0)
   -(main.length-initial)*1.1*reliability;
 };
 let current=value(state);
 while(state.main.length<limit){
  let next,top=.25,rate;
  const seen=new Set();
  for(const x of options){
   if(state.main.includes(x)||state.extra.includes(x)||seen.has(x.key)||!legal(x,state.used))continue;
   seen.add(x.key);
   // Let a package cross the usual search window when it finishes a combination.
   const cap=combos&&(x.extra||x.refs.length||x.support.length)?deckCap:limit;
   const trial=plan(state,[x],cap);
   if(!trial||trial.main.length===state.main.length)continue;
   if(trial.main.slice(state.main.length).some(y=>y.narrow||y.selfDestruct||y.fragile||!supportedEffect(y,trial.main)))continue;
   const gain=value(trial)-current-redundancy(x,state.main)*.65;
   if(gain<-.8)continue;
   const opening=consistency(trial.main.slice().sort((a,b)=>a.i-b.i),hand,trial.extra,run);
   const delta=gain+(opening-best.rate)*.3*reliability;
   if(delta>top&&plan(trial,trial.main.concat(trial.extra),cap,false,true)){
    next=trial;top=delta;rate=opening;
   }
  }
  if(!next)break;
  state=next;best.rate=rate;best.score+=top;current=value(state);
 }
 return state;
}

// Recheck the actual deck after expansion. A repeated draw or excavation
// can outpace the opening estimate, especially in a defensive stalemate.
function protectReserve(state,options,plan,cap,hand,best,run){
 const initial=state.main;
 if(initial.length>=cap)return state;
 const stall=initial.some(x=>stallsOwnAttack(x,initial));
 const fast=initial.filter(x=>['Reasoning','Monster Gate','Magical Merchant','Des Lacooda',
  'Royal Magical Library','Heart of the Underdog'].includes(x.c.name)).length;
 const shortfall=drawReserve(initial,hand,run,best.mode);
 if(initial.length>=40&&!shortfall)return state;
 if(!stall&&!(fast&&(shortfall>=4||fast>=2)))return state;

 // Prefer an out to a stalled field. Never add a package just to pad
 // the count or relax the opening threshold cumulatively across additions.
 const floor=best.rate-3;
 const defensive=new Set(['Needle Worm','Magician of Faith','Kuriboh','Penguin Soldier','Gale Lizard',
  'Wall of Illusion','Dark Jeroid','Nimble Momonga','Giant Germ','Spirit Reaper']);
 const candidates=options.filter(x=>!x.extra&&!x.warning&&!x.narrow&&!x.needs&&!x.tribute&&
  !initial.includes(x)&&depletion(x)<=0&&supportedEffect(x,initial)&&
  (x.disrupt||x.starter&&(x.c.atk>=1400||x.c.defense>=1800||defensive.has(x.c.name)))&&!stallsOwnAttack(x,initial))
  .sort((a,b)=>(b.base+2*b.disrupt)-(a.base+2*a.disrupt));
 const limit=Math.min(cap,initial.length+Math.min(4,Math.max(2,Math.ceil(shortfall/3))));
 for(const x of candidates){
  if(state.main.length>=limit)break;
  if(!legal(x,state.used))continue;
  const trial=plan(state,[x],state.main.length+1);
  if(!trial||trial.extra.length!==state.extra.length)continue;
  const rate=consistency(trial.main.slice().sort((a,b)=>a.i-b.i),hand,trial.extra,run);
  if(rate<floor||!plan(trial,trial.main.concat(trial.extra),cap,false,true))continue;
  state=trial;
  best.rate=rate;
 }
 return state;
}
