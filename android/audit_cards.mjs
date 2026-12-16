// Run after tools/build_android.py --sync-only. Uses campaign data, never player saves.
import {readFileSync,writeFileSync} from 'node:fs';
import {supportedEffect} from './web/deck-quality.js';
import {profile,legal,include} from './web/auto-build.js';
import {makePlanner,dependencyKinds} from './web/deck-requirements.js';
import {isExtraDeckCard} from './web/extra-deck.js';
import assert from 'node:assert/strict';
const {cards}=JSON.parse(readFileSync(new URL('./web/content.json',import.meta.url)));
const names=new Map(cards.map(c=>[c.id,c.name]));
assert.equal(cards.length,names.size);
const stock=cards.flatMap(c=>[c,c,c]).map((c,i)=>({
 ...profile(c,i),key:(names.get(c.data.alias)||c.name).toLowerCase(),limit:3
}));
const full=makePlanner({},stock,legal,include,15);
const empty={main:[],extra:[],used:new Map()};
const rows=[['ID','Card','Category','Dependencies checked','Alone','Full pool','Effect review','Notes']];
const totals={};
for(let i=0;i<stock.length;i+=3){
 const x=stock[i],{c}=x,kind=x.mon?'Monster':c.data.type&2?'Spell':'Trap';
 assert.equal(isExtraDeckCard(c),x.extra);
 const checks=dependencyKinds(x);
 if(x.effects.length){
  checks.push('conditional monster effect');
  assert.ok(!supportedEffect(x,[x]),c.name);
  assert.ok(supportedEffect(x,stock),c.name);
 }
 const alone=makePlanner({},[x],legal,include,15)(empty,[x],60);
 let issue='',result;
 try{result=full(empty,[x],60,true)}catch(e){
  if(e.constructor.name!=='Unsupported')throw e;
  issue=e.message;
 }
 if(result){
  const picked=result.main.concat(result.extra);
  assert.equal(picked.length,new Set(picked).size);
  assert.ok(full(result,picked,60,false,true),c.name);
 }
 const text=c.data.type&16?'':c.desc;
 const flags=[];
 if(/opponent/i.test(text))flags.push('opponent');
 if(/GY\b|Graveyard|banish/i.test(text))flags.push('graveyard or banishment');
 if(/if |when |while |unless |during |only |tribute |discard |pay |equip |you control|your (?:hand|deck)|"/i.test(text))flags.push('condition or cost');
 const status=issue?'Unresolved':checks.length||!alone?'Rule checked':flags.length?'Contextual':'No dependency detected';
 totals[status]=(totals[status]||0)+1;
 rows.push([c.id,c.name,kind,checks.join(' / '),alone?'Yes':'No',result?'Pass':'Skip',status,issue||flags.join(' / ')]);
}
const quote=s=>'"'+String(s).replaceAll('"','""')+'"';
writeFileSync(new URL('../docs/card-audit.csv',import.meta.url),rows.map(row=>row.map(quote).join(',')).join('\n')+'\n');
console.log(cards.length,totals);
for(const row of rows.filter(r=>r[5]==='Skip'))console.log(row[7]);
