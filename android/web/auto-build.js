import {makePlanner} from './deck-requirements.js';
import {deckMinimum,deckMaximum,extraMaximum,cardLimit,fixedDeck} from './deck-minimum.js';
import {isExtraDeckCard} from './extra-deck.js';

export const styles=['Best Available','Aggressive','Defensive','Balanced','Control','Burn','Combo','Archetype','Deck Out'];
const sum=(xs,f)=>xs.reduce((n,x)=>n+Number(f(x)),0);
const pieces=['Exodia the Forbidden One',...['Right Arm','Left Arm','Right Leg','Left Leg'].map(x=>x+' of the Forbidden One')];
const count=(xs,key)=>{
 const m=new Map();
 for(const x of xs)m.set(key(x),(m.get(key(x))||0)+1);
 return m;
};
function profile(c,i,{affinity={},identities={}}){
 const d=c.data,t=d.type,mon=!!(t&1),level=(d.level??c.level)&255,text=t&16?'':c.desc||'';
 const extra=isExtraDeckCard(c),tribute=mon&&level>4&&!extra;
 const needs=mon&&(/cannot be normal summoned|must (?:first )?be special summoned/i.test(text)||!!(t&128));
 const starter=mon&&!tribute&&!needs&&!extra&&level>0&&!/cannot be summoned unless/i.test(text);
 const draw=/draw (?:\d|a card)|add .*from your deck to your hand/i.test(text);
 const disrupt=/negate|destroy .*?(?:monster|card|spell|trap)|banish .*?(?:monster|card)|return .*?to the hand/i.test(text);
 const guard=/cannot be destroyed|cannot attack|negate the attack|end the battle phase|prevent .*damage/i.test(text);
 const burn=/inflict .*?damage to your opponent|your opponent takes .*damage/i.test(text);
 const mill=/send .*top .*opponent.s deck|opponent discards .*deck|opponent.*sends .*deck to .*graveyard|both players discard .*hands/i.test(text);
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
 return {i,c,mon,extra,starter,tribute,needs,draw,disrupt,guard,burn,mill,extend,refs,tags,base,
  grave,banishes,key:identities[c.id]||d.alias||c.id,style:{Aggressive:atk*1.4+starter+extend+disrupt,Defensive:def*1.35+guard*3,
   Balanced:starter*.6+draw+disrupt,Control:disrupt*3+draw+guard,Burn:burn*6+guard*2,
   Combo:extend*2+draw*2+!!refs.length,Archetype:0,'Deck Out':mill*7+guard*2}};
}

// Sample without replacement. The same seed makes comparisons and repeated previews stable.
export function consistency(deck,hand=5){
 let seed=37,ok=0;
 const cards=deck.slice(),size=Math.min(hand,cards.length);
 for(let trial=0;trial<1000;trial++){
  let start=false,answers=0,heavy=0;
  for(let j=0;j<size;j++){
   seed=(Math.imul(1664525,seed)+1013904223)>>>0;
   const k=j+Math.floor(seed/4294967296*(cards.length-j));
   [cards[j],cards[k]]=[cards[k],cards[j]];
   const x=cards[j];
   start ||= x.starter;
   answers+=Number(!!(x.disrupt||x.guard||x.draw));
   heavy+=Number(!!(x.tribute||x.needs));
  }
  if((start||answers>=2)&&heavy<3)ok++;
 }
 return ok/10;
}

function themeKeys(pool){
 const counts=count(pool.filter(x=>x.mon&&!x.extra).flatMap(x=>x.tags),x=>x);
 return [...counts].filter(([,n])=>n>=3).sort(([a,m],[b,n])=>
  Math.min(n,12)+(b.startsWith('set')?6:0)-Math.min(m,12)-(a.startsWith('set')?6:0)).slice(0,5).map(([k])=>k);
}

export function buildDeck(run,character,cards,relics={},style=styles[0],locks=[]){
 if(fixedDeck(run,character))throw Error('This deck is read-only.');
 const pool=cards.map((c,i)=>profile(c,i,relics)),locked=new Set(locks),old=new Set(run.selected);
 const pinned=[...locked].map(i=>pool[i]),held=pinned.filter(x=>!x.extra);
 const size=Math.max(held.length,deckMinimum(run,character)),extras=extraMaximum(run);
 for(const x of pool)x.limit=cardLimit(run,x.c)??Infinity;
 const legal=(x,used)=>(used.get(x.key)?.copies||0)<Math.min(x.limit,used.get(x.key)?.limit??Infinity);
 function include(x,used){
  const prev=used.get(x.key);
  used.set(x.key,{copies:(prev?.copies||0)+1,limit:Math.min(x.limit,prev?.limit??Infinity)});
 }
 if(size>deckMaximum(run,character)||pinned.length-held.length>extras)throw Error('Too many locked cards. Unlock some to continue.');
 // A limited alias also restricts subsequent copies of the same name.
 const reserved=new Map();
 for(const x of pinned){
  if(!legal(x,reserved))throw Error('Locked cards exceed a copy limit.');
  include(x,reserved);
 }
 const options=pool.filter(x=>!locked.has(x.i)&&legal(x,reserved));
 const available=[...pinned,...options],themes=themeKeys(available);
 const names=new Set(available.map(x=>x.c.name));
 const plan=makePlanner(run,available,legal,include,extras);
 const seed=plan({main:held,extra:pinned.filter(x=>x.extra),used:reserved},pinned,deckMaximum(run,character),true);
 const targetSize=Math.max(size,seed.main.length);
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
  if(s==='Burn'||s==='Deck Out')return sum(available,x=>s==='Burn'?x.burn:x.mill)>=2;
  if(s==='Combo')return complete||routes.length||seed.extra.length||available.some(x=>!x.extra&&x.refs.some(n=>names.has(n)));
  return true;
 });
 if(style!==styles[0]&&!supported.includes(style))throw Error('Too few matching cards. Try Best Available or another style.');
 let best;
 for(const mode of style===styles[0]?supported:[style]){
  for(const theme of mode==='Archetype'?themes:[null]){
   const starts=mode==='Combo'&&routes.length?routes:[seed,...routes.slice(0,1)];
   for(const start of starts)for(const ratio of mode==='Aggressive'?[.5,.6]:[.4,.5]){
    let state=start,deck=state.main;
    const chosen=new Set(deck.map(x=>x.c.name));
    const target=Math.round(targetSize*ratio);
    let monsters=sum(deck,x=>x.mon),heavy=sum(deck,x=>x.tribute||x.needs);
    const wanted=new Set(deck.flatMap(x=>x.refs));
    const taken=new Set(deck.map(x=>x.i));
    let grave=deck.some(x=>x.grave),banishes=deck.some(x=>x.banishes);
    const ranks=options.filter(x=>!x.extra).map(x=>{
     const focus=theme&&x.tags.includes(theme)?4:0;
     const combo=mode==='Combo'&&x.refs.some(n=>names.has(n))?3:0;
     const score=x.base+x.style[mode]+focus+combo+(old.has(x.i) ? .08 : 0);
     return {x,score};
    });
    while(deck.length<targetSize){
     let pick,value=-Infinity;
     for(const {x,score} of ranks){
      if(taken.has(x.i)||!legal(x,state.used))continue;
      const name=x.c.name;
      const conflict=(grave&&x.banishes)||(banishes&&x.grave);
      const synergy=x.refs.some(n=>chosen.has(n))?2:x.refs.length&&!x.refs.some(n=>names.has(n))?-3:0;
      const s=score+synergy-(conflict?4:0)
        -(['Polymerization','Fusion Gate'].includes(name)?6:0)
        +(complete&&mode==='Combo'&&pieces.includes(name)&&!chosen.has(name)?12:0)
        +(wanted.has(x.c.name)?2:0)
        +(x.mon===(monsters<target)?2.3:0)
        -(x.mon&&monsters>=target||!x.mon&&deck.length-monsters>=targetSize-target?3:0)
        -((x.tribute||x.needs)&&heavy>=targetSize*.15?5:0)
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
    const rate=consistency(deck,relics.hand);
    const quality=sum(deck,x=>x.base+(x.refs.some(n=>chosen.has(n))?1.5:x.refs.length?-1:0)
      +(x.burn&&mode==='Burn'||x.mill&&mode==='Deck Out'?1:0)
      +(theme&&x.tags.includes(theme) ? .45 : 0))/targetSize;
    for(const x of extraOptions){
     if(state.extra.length>=extras)break;
     if(state.extra.includes(x)||!legal(x,state.used))continue;
     state=plan(state,[x],targetSize)||state;
    }
    const extra=state.extra;
    const score=quality*8+rate*.35+(extra.length||deck.some(x=>x.c.data.type&128)?5:0)-(grave&&banishes?5:0)+Math.min(8,sum(deck,x=>x.disrupt))
       -Math.max(0,heavy-targetSize*.15)*2+(pieces.every(n=>chosen.has(n))?12:0);
    if(best&&score<=best.score)continue;
    if(!plan(state,[...deck,...extra],targetSize,false,true))continue;
    best={score,mode,rate,report:scoutingReport(deck,mode,rate),selected:[...deck,...extra].map(x=>x.i),monsters,
      spells:sum(deck,x=>!!(x.c.data.type&2)),traps:sum(deck,x=>!!(x.c.data.type&4)),extra:extra.length};
   }
  }
 }
 if(!best)throw Error('Not enough legal Main Deck cards with verified support. Try unlocking cards or building manually.');
 best.score=Math.max(0,Math.min(100,Math.round(best.score)));
 return best;
}

function scoutingReport(deck,mode,rate){
 const plan={
  Aggressive:'Press for early damage before the board fills up.',
  Defensive:'Weather the first attacks and wait for a safe opening.',
  Balanced:'Trade cards early, then switch to attacking when the board clears.',
  Control:'Slow their strongest plays and win a few small trades.',
  Burn:'Chip away at Life Points outside battle.',
  Combo:'Give your support cards time to come together.',
  Archetype:'Let monsters with shared traits support each other.',
  'Deck Out':'Stretch the duel and put pressure on their remaining draws.'
 };
 const n=deck.length,answers=sum(deck,x=>x.disrupt),draws=sum(deck,x=>x.draw);
 const traits=[
  [answers,'Several cards can interrupt an opposing play.'],
  [draws,'You have ways to refill your hand.'],
  [sum(deck,x=>x.guard||x.c.defense>=1900),'A sturdy defensive line can buy time.'],
  [sum(deck,x=>x.starter&&x.c.atk>=1600),'Your early monsters can apply pressure.'],
  [sum(deck,x=>x.burn),'You can deal damage through a crowded board.'],
  [sum(deck,x=>x.extend&&!x.needs),'Extra summons can help rebuild your field.']
 ].sort((a,b)=>b[0]-a[0]);
 const strength=traits[0][0]?traits[0][1]:sum(deck,x=>x.starter)?'Some monsters can get going without tributes.':'Your power is concentrated in the later turns.';
 const weakness=rate<80?'Some opening hands may be slow to get going.':
  answers<n*.12?'Few answers if a threat sticks.':
  draws<n*.1?'Recovering from an empty hand may be difficult.':
  sum(deck,x=>x.tribute||x.needs)>=n*.15?'Demanding summons can clog your hand.':
  sum(deck,x=>x.guard)<n*.1?'Limited protection against a sudden attack.':
  'Trading too many cards at once can leave your field exposed.';
 return {plan:plan[mode],strength,weakness};
}
