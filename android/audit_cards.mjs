// Run after tools/build_android.py --sync-only. Uses campaign data, never player saves.
import {readFileSync,writeFileSync} from 'node:fs';
import {supportedEffect} from './web/deck-quality.js';
import {profile,legal,include} from './web/auto-build.js';
import {makePlanner,dependencyKinds} from './web/deck-requirements.js';
import {isExtraDeckCard} from './web/extra-deck.js';
import assert from 'node:assert/strict';
const {cards}=JSON.parse(readFileSync(new URL('./web/content.json',import.meta.url)));
const scripts=JSON.parse(readFileSync(new URL('./web/scripts.json',import.meta.url)));
const damage=JSON.parse(readFileSync(new URL('../data/effect-damage.json',import.meta.url)));
const selfDamage=new Set(['Dicephoon','Falling Down','Granadora','Graverobber','Mist Archfiend','Prepare to Strike Back','Time Wizard']);
const otherDiscard={
 'Fiend Comedian':'self mill','Magical Merchant':'own excavation','Monster Gate':'own excavation',
 'Morphing Jar #2':'both decks reshuffled before excavation','Muko':'replaces a draw',
 'Reasoning':'own excavation','Sixth Sense':'self mill'
};
const names=new Map(cards.map(c=>[c.id,c.name]));
assert.equal(cards.length,names.size);
const stock=cards.flatMap(c=>[c,c,c]).map((c,i)=>({
 ...profile(c,i),key:(names.get(c.data.alias)||c.name).toLowerCase(),limit:3
}));
const full=makePlanner({},stock,legal,include,15);
const empty={main:[],extra:[],used:new Map()};
const rows=[['ID','Card','Category','Dependencies checked','Alone','Full pool','Effect review','Notes',
 'Script','Duel functions','Effect codes','Burn','Deck Out','Source review','Warnings','Effect text']];
const totals={},counts={scripts:0,burn:0,mill:0,unions:0,warnings:0};
assert.deepEqual(cards.filter(c=>profile(c).burn).map(c=>c.name).sort(),damage);
function signals(lua,pattern){
 return [...new Set(Array.from(lua.matchAll(pattern),m=>m[1]))].sort().join(' / ');
}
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
 const key='c'+c.id+'.lua',lua=(scripts[key]||'').replace(/--[^\n]*/g,'');
 assert.ok(lua.trim()||c.data.type&16,'Missing script for '+c.name);
 const calls=signals(lua,/\bDuel\.(\w+)\s*\(/g);
 const effects=signals(lua,/\bEFFECT_(\w+)\b/g);
 const review=[];
 const deals=/\bDuel\.Damage\s*\(/.test(lua);
 assert.equal(x.burn,deals&&!selfDamage.has(c.name),'Damage recipient review needed for '+c.name);
 if(deals)review.push(x.burn?'opponent damage possible':'controller damage only');
 if(/\bDuel\.DiscardDeck\s*\(/.test(lua)){
  assert.equal(x.mill,!Object.hasOwn(otherDiscard,c.name),'Deck destination review needed for '+c.name);
  review.push(otherDiscard[c.name]||'opposing deck depletion');
 }else if(x.mill)review.push(x.forcedDraw?'forced draw':'selected cards from opposing deck');
 if(c.data.type&1024){
  counts.unions++;
  assert.ok(!alone&&result&&supportedEffect(x,result.main.concat(result.extra)),c.name);
 }
 counts.scripts+=Number(!!lua);
 counts.burn+=Number(x.burn);
 counts.mill+=Number(x.mill);
 counts.warnings+=Number(!!x.warning);
 const flags=[];
 if(/opponent/i.test(text))flags.push('opponent');
 if(/GY\b|Graveyard|banish/i.test(text))flags.push('graveyard or banishment');
 if(/if |when |while |unless |during |only |tribute |discard |pay |equip |you control|your (?:hand|deck)|"/i.test(text))flags.push('condition or cost');
 const status=issue?'Unresolved':checks.length||!alone?'Rule checked':flags.length?'Contextual':'No dependency detected';
 totals[status]=(totals[status]||0)+1;
 rows.push([c.id,c.name,kind,checks.join(' / '),alone?'Yes':'No',result?'Pass':'Skip',status,issue||flags.join(' / '),
  lua?key:'Normal monster',calls,effects,x.burn?'Yes':'',x.mill?'Yes':'',review.join(' / '),
  x.warning,text.replace(/\s+/g,' ').trim()]);
}
const quote=s=>'"'+String(s).replaceAll('"','""')+'"';
writeFileSync(new URL('../docs/card-audit.csv',import.meta.url),rows.map(row=>row.map(quote).join(',')).join('\n')+'\n');
console.log(cards.length,totals,counts);
for(const row of rows.filter(r=>r[5]==='Skip'))console.log(row[7]);
