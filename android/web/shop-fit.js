import {supportedEffect} from './deck-quality.js';
import {buildDeck,profile,legal,include} from './auto-build.js';
import {makePlanner,dependencyKinds} from './deck-requirements.js';
import {coverage} from './card-support.js';
import {cardLimit,deckMaximum,extraMaximum} from './deck-minimum.js';

const singles=item=>item.kind==='single'?(item.bundle?.length?item.bundle:[item.id]):[];
const total=(xs,f)=>xs.reduce((s,x)=>s+f(x),0);
const empty=()=>({main:[],extra:[],used:new Map()});

// Build a hypothetical package without mutating the equipped deck or purchasing anything.
function evaluator(run,data,card,cart,character){
 const make=(id,i)=>{
  const x=profile(card(id),i,data);
  x.limit=cardLimit(working,x.c)??Infinity;
  return x;
 };
 const working={...run,artifacts:[...(run.artifacts||[])]};
 for(const i of cart)if(run.shop[i].kind==='artifact'&&!run.shop[i].sold)working.artifacts.push(run.shop[i].id);
 const stock=run.pool.map(make),active=run.selected.map(i=>stock[i]);
 for(const i of cart){
  const item=run.shop[i];
  if(item.sold)continue;
  for(const id of singles(item)){
   const x=make(id,stock.length);
   stock.push(x);active.push(x);
  }
 }
 const owned=new Map();
 stock.forEach(x=>include(x,owned));
 const max=deckMaximum(working,character),extras=extraMaximum(working);
 function routes(cards){
  const plan=makePlanner(working,cards,legal,include,extras);
  return x=>plan(empty(),[x],max);
 }
 const existing=routes(stock),selected=routes(active);
 const unresolved=stock.filter(x=>(x.extra||x.support.length||x.needs||x.refs.length)&&!existing(x));
 const protectedCards=active.filter(x=>dependencyKinds(x).length&&selected(x));
 // Only count an upgrade if the outgoing card can actually be spared.
 const spare=active.filter(x=>{
  const after=routes(active.filter(y=>y!==x));
  return protectedCards.every(y=>y===x||after(y));
 }).sort((a,b)=>a.base-b.base);

 const memo=new Map();
 function evaluate(ids){
  const key=ids.join(',');
  if(memo.has(key))return memo.get(key);
  const trial=new Map(owned),added=[];
  for(const id of ids){
   if(!card(id))continue;
   const x=make(id,stock.length+added.length);
   if(legal(x,trial)){include(x,trial);added.push(x)}
  }
  const pool=stock.concat(added),equipped=active.concat(added);
  const withDeck=routes(equipped),withPool=routes(pool);
  let best={value:0},benefits=0;
  for(const x of added){
   if(x.narrow||x.selfDestruct||!supportedEffect(x,equipped))continue;
   const now=withDeck(x);
   const plan=now||withPool(x);
   if(!plan)continue;
   const used=plan.main.concat(plan.extra);
   const partners=used.filter(y=>!equipped.includes(y));
   const simulated=[...new Set([...active,...used])];
   const removable=spare.filter(y=>!used.includes(y));
   const excess=Math.max(0,simulated.filter(y=>!y.extra).length-max);
   const extraExcess=Math.max(0,simulated.filter(y=>y.extra).length-extras);
   if(excess||extraExcess){
    const cuts=removable.filter(y=>!y.extra).slice(0,excess).concat(removable.filter(y=>y.extra).slice(0,extraExcess));
    if(cuts.length!==excess+extraExcess)continue;
    const after=routes(simulated.filter(y=>!cuts.includes(y)));
    if(protectedCards.some(y=>!cuts.includes(y)&&!after(y)))continue;
   }
   const unlocked=unresolved.find(y=>{
    const match=withPool(y);
    return match&&match.main.concat(match.extra).includes(x);
   });
   const replace=removable.find(y=>y.mon===x.mon&&y.extra===x.extra);
   const improvement=replace?Math.min(3,Math.max(0,x.base-replace.base)):0;
   let [value,reason]=data.fits[x.c.id]||[0,''];
   const fit=coverage(x,now?equipped:[...new Set([...equipped,...used])]);
   if(x.support.length&&fit<.35&&!unlocked)continue;
   if(!unlocked&&replace&&replace.base>x.base+1&&value<4&&!x.support.length)continue;
   if(improvement>1.5&&now){
    value+=improvement;
    if(!reason)reason='Stronger option for a slot in your deck.';
   }
   if(unlocked){
    value+=active.includes(unlocked)?8:6;
    reason='Completes support for '+unlocked.c.name+(active.includes(unlocked)?'.':' in your collection.');
   }else if(!now){
    if(!partners.length)continue;
    // An off-deck combination needs a real payoff to justify rebuilding.
    value=partners.length<=2&&value>=4?3:0;
    reason='Needs '+partners[0].c.name+' from your collection.';
   }else if(x.support.length){
    value=(value+3)*fit;
    const count=equipped.filter(y=>x!==y&&x.support.some(r=>r.test(y.c))).length;
    reason=count?'Fits '+count+' target'+(count===1?'':'s')+' in your deck.':'Supports an existing combination.';
   }else if(x.extra||x.c.data.type&128||['Polymerization','Fusion Gate'].includes(x.c.name)){
    value+=5;reason='Your deck supports this summon.';
   }else if(!reason&&dependencyKinds(x).length){
    reason='Your deck has the required support.';
   }
   if(!reason||value<=2)continue;
   benefits++;
   if(value>best.value)best={value,reason,completion:!!unlocked};
  }
  const result={...best,value:best.value+Math.max(0,benefits-1)*1.5};
  memo.set(key,result);
  return result;
 }
 return evaluate;
}

function packFit(odds,evaluate){
 let lower=0,expected=0,value=0;
 for(const [id,chance] of Object.entries(odds)){
  const fit=evaluate([+id]);
  if(fit.value<4)continue;
  lower=Math.max(lower,chance);
  expected+=chance;value+=chance*fit.value;
 }
 // Marginal probabilities give an expectation and a lower bound, not a joint probability.
 return {value:Math.min(8,Math.sqrt(value)*1.45),reason:'At least '+Math.floor(100*lower)+'% for a potential fit · '+expected.toFixed(1)+' expected per pack.'};
}

function testPack(samples,before,run,data,card,character,basket){
 const artifacts=[...run.artifacts];
 for(const i of basket)if(run.shop[i].kind==='artifact'&&!run.shop[i].sold)artifacts.push(run.shop[i].id);
 let hits=0,count=0;
 const settings={sizeMode:'Custom',customSize:before.monsters+before.spells+before.traps};
 for(const draw of samples){
  const pool=before.pool.concat(draw);
  let after;
  try{
   after=buildDeck({...run,pool,artifacts},character,pool.map(card),data,before.mode,[],settings);
  }catch(error){
   if(!/Not enough legal|Too few matching/.test(error.message))throw error;
   return null;
  }
  const used=after.selected.filter(i=>i>=before.pool.length).length;
  if(used)hits++;
  count+=used;
 }
 // A pack which repeatedly upgrades several slots is often a better
 // first purchase than a single which those upgrades would replace.
 const depth=Math.min(1.35,1+Math.max(0,count/samples.length-1)*.15);
 return {factor:depth*Math.sqrt(hits/samples.length),reason:hits+' of '+samples.length+' sample packs made the test deck · '+(count/samples.length).toFixed(1)+' cards per pack on average. Pulls vary.'};
}

// Use the same pool order, copy identities, opening size and relic weights as
// the editor. Random pack contents are unknown and cannot be banked as support.
function forecast(run,data,card,character,basket,draw=[]){
 const pool=run.pool.slice(),artifacts=[...run.artifacts];
 for(const i of basket){
  const item=run.shop[i];
  if(item.sold)continue;
  pool.push(...singles(item));
  if(item.kind==='artifact')artifacts.push(item.id);
 }
 pool.push(...draw);
 try{
  const build=buildDeck({...run,pool,artifacts},character,pool.map(card),data);
  return {...build,pool};
 }catch(e){
  if(!/Not enough legal|read-only/.test(e.message))throw e;
  return null;
 }
}

function verifyChoice(before,after,items,card,rank){
 if(!after)return null;
 let at=before?before.pool.length:after.pool.length-total(items,i=>singles(i).length);
 for(const item of items){
  const end=at+singles(item).length;
  if(!after.selected.some(i=>i>=at&&i<end))return null;
  at=end;
 }
 if(!before)return 'Helps complete a legal deck.';
 const improvement=after.utility-before.utility;
 // A marginal upgrade is worth less after other purchases. A confirmed
 // summon route can still earn a place in a close comparison.
 const complete=after.extra>before.extra;
 if(!complete&&improvement<.4+rank*.65)return null;
 const removed=before.selected.filter(i=>!after.selected.includes(i));
 if(complete)return 'Adds a playable Extra Deck option.';
 if(removed.length===1)return 'Projected swap for '+card(before.pool[removed[0]]).name+'.';
 if(removed.length)return 'Projected to replace '+removed.length+' cards.';
 return 'Fits the expanded deck.';
}

// Protect each suggested single (including both halves of a pair) against
// later replacements. Existing cart choices belong to the player.
function retainsSingles(indices,cartSize,run,data,card,character,preview){
 const slots=[],packs=[];
 let at=run.pool.length;
 for(const [pos,i] of indices.entries()){
  const item=run.shop[i];
  if(item.sold)continue;
  const count=singles(item).length;
  if(pos>=cartSize&&count)slots.push([at,at+count]);
  at+=count;
  if(data.samples?.[i]?.length)packs.push(data.samples[i]);
 }
 if(!slots.length)return true;
 // A pack already in the cart may have no preview data. Open it before committing to singles.
 if(indices.slice(0,cartSize).some(i=>run.shop[i].kind==='pack'&&!run.shop[i].sold&&!data.samples?.[i]?.length))return false;
 const retains=build=>build&&slots.every(([a,b])=>build.selected.some(i=>i>=a&&i<b));
 const before=preview(indices);
 if(!retains(before))return false;
 if(!packs.length)return true;
 const rounds=Math.min(4,...packs.map(p=>p.length));
 let misses=0;
 for(let k=0;k<rounds;k++){
  const draw=packs.flatMap(p=>p[Math.floor(k*p.length/rounds)]);
  const after=forecast(run,data,card,character,indices,draw);
  if(!retains(after)&&++misses>rounds/4)return false;
  if(k+1-misses>=Math.ceil(rounds*.75))return true;
 }
 return true;
}

export function rankOffers(run,data,card,cart=[],character={}){
 if(!data.stock)return [];
 // Unopened packs do not change the deterministic deck or card inventory.
 // Cache only for this invocation so a cart edit or restock starts fresh.
 const forecasts=new Map(),evaluators=new Map();
 const known=indices=>indices.filter(i=>run.shop[i].kind!=='pack');
 const preview=indices=>{
  const key=known(indices).join(',');
  if(!forecasts.has(key))forecasts.set(key,forecast(run,data,card,character,indices));
  return forecasts.get(key);
 };
 const stock=new Set(data.stock),result=[],basket=[...cart];
 let {budget,blocked}=data;
 while(stock.size&&result.length<3){
  const eligible=[...stock].filter(i=>run.shop[i].price<=budget&&(!blocked||run.shop[i].greed));
  if(!eligible.length)break;
  const inventory=known(basket),key=inventory.join(',');
  if(!evaluators.has(key))evaluators.set(key,evaluator(run,data,card,inventory,character));
  const evaluate=evaluators.get(key);
  const choices=[];
  function offer(indices,fit){
   const price=total(indices,i=>run.shop[i].price);
   if(!fit||fit.value<=2||price>budget||data.one&&indices.filter(i=>!run.shop[i].greed).length>1)return;
   const score=fit.value/Math.sqrt(10+price);
   if(score>[.52,.86,1.35][result.length])choices.push({indices,score,price,reason:fit.reason});
  }
  for(const i of eligible){
   const item=run.shop[i];
   if(data.relics[i]){
    const [value,reason]=data.relics[i];offer([i],{value,reason});
   }else if(data.odds[i])offer([i],packFit(data.odds[i],evaluate));
   else if(singles(item).length)offer([i],evaluate(singles(item)));
  }
  // Compare affordable pairs against individual purchases before spending the budget.
  const items=eligible.filter(i=>singles(run.shop[i]).length);
  if(result.length<2)for(const [pos,i] of items.entries())for(const j of items.slice(pos+1)){
   const a=singles(run.shop[i]),b=singles(run.shop[j]);
   if(run.shop[i].price+run.shop[j].price>budget)continue;
   const both=evaluate(a.concat(b));
   if(both.value>evaluate(a).value+evaluate(b).value+1)
    offer([i,j],{value:both.value,reason:'Buy together · '+both.reason});
  }
  let top,attempts=0;
  while(choices.length){
   choices.sort((a,b)=>b.score-a.score);
   const candidate=choices.shift(), index=candidate.indices[0];
   const samples=data.samples?.[index];
   if(samples?.length&&!candidate.tested&&preview(basket)){
    const trial=testPack(samples,preview(basket),run,data,card,character,basket);
    if(trial){
     candidate.reason=trial.reason;
     candidate.score*=trial.factor;
    }
    candidate.tested=true;
    if(candidate.score>[.52,.86,1.35][result.length])choices.push(candidate);
    continue;
   }
   const items=candidate.indices.map(i=>run.shop[i]);
   if(items.every(item=>item.kind==='single')){
    if(++attempts>4)continue;
    const why=verifyChoice(preview(basket),preview(basket.concat(candidate.indices)),items,card,result.length);
    if(!why)continue;
    candidate.reason=(items.length>1?'Buy together · ':'')+why;
   }
   if(!retainsSingles(basket.concat(candidate.indices),cart.length,run,data,card,character,preview))continue;
   top=candidate;break;
  }
  if(!top)break;
  budget-=top.price;
  for(const index of top.indices){
   stock.delete(index);basket.push(index);
   blocked ||= data.one&&!run.shop[index].greed;
   result.push({index,reason:top.reason});
  }
 }
 return result;
}
