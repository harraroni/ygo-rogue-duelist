// Run outside the live duel. Draw and seat order are paired across candidates.
import {buildDeck} from './auto-build.js';
import {isExtraDeckCard} from './extra-deck.js';
import {shuffleCPUDeck} from './cpu-deck-model.js';

export function candidates({run,character,cards,relics,style,locks,settings,baseline}){
 const list=[],seen=new Set();
 function add(result){
  const key=result.selected.map(i=>cards[i].id).sort((a,b)=>a-b).join(',');
  if(seen.has(key))return;
  seen.add(key);
  const deck={main:[],extra:[]};
  for(const i of result.selected){
   const c=cards[i];deck[isExtraDeckCard(c)?'extra':'main'].push(c.id);
  }
  list.push({deck,result});
 }
 add(baseline);
 const variants=style==='Best Available'?['Control','Aggressive','Balanced','Defensive','Combo']:[style];
 for(const mode of variants)for(const risk of [settings.risk,'Reliable','Risky']){
  if(list.length>=3)return list;
  try{add(buildDeck(run,character,cards,relics,mode,locks,{...settings,risk}))}
  catch(e){if(!/Too few matching|Not enough legal/.test(e.message))throw e}
 }
 return list;
}

export function compareDecks(engine,list,catalog,round,progress=()=>{}){
 const tier=Math.min(3,1+Math.floor(round/3));
 const enemies=Object.values(catalog).flat().filter(d=>d.tier===tier&&d.main?.length);
 if(!enemies.length)throw Error('No opponents at this tier.');
 const wins=list.map(()=>0),games=6;
 for(let game=0;game<games;game++){
  const seat=game%2,seed=7349+game+round*17;
  const enemy=enemies[(Math.floor(game/2)*17+round)%enemies.length];
  for(const [i,{deck}] of list.entries()){
   const [a,b]=seat?[enemy,deck]:[deck,enemy];
   try{
    let state=engine.start(shuffleCPUDeck(a.main,seed,0),shuffleCPUDeck(b.main,seed,1),
     8000,8000,5,seed,a.extra||[],b.extra||[],'-- SHADOW_RUN_RNG 2\n');
    let steps=0;
    while(!state.finished&&state.turn<100&&steps++<3500)state=engine.respond(engine.auto());
    if(engine.errors.length||!state.finished)throw Error('Incomplete trial duel.');
    const winner=state.finished.player;
    wins[i]+=winner===seat?1:winner===1-seat?0:.5;
   }finally{engine.destroy()}
   progress(game*list.length+i+1,games*list.length);
  }
 }
 // Six games are noisy. A small lead or a major loss of consistency
 // should not displace the existing recommendation.
 let best=0;
 for(let i=1;i<list.length;i++){
  if(wins[i]-wins[0]<2||wins[i]<=wins[best])continue;
  if(list[i].result.utility<list[0].result.utility-5||list[i].result.rate<list[0].result.rate-8)continue;
  best=i;
 }
 return {...list[best].result,trials:{wins:wins[best],initial:wins[0],changed:!!best,games,count:list.length,tier}};
}
