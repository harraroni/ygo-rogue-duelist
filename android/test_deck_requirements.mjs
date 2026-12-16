import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDeck} from './web/auto-build.js';

const {cards}=JSON.parse(readFileSync(new URL('./web/content.json',import.meta.url)));
const byName=new Map(cards.map(c=>[c.name,c]));
function build(items,options={},locks=[0]){
 const pool=items.map(c=>typeof c==='string'?byName.get(c):c);
 for(const [i,c] of pool.entries())assert.ok(c,'Unknown fixture '+items[i]);
 const run={pool:pool.map(c=>c.id),selected:[],artifacts:[],...options,deck_rules:{min:1,...options.deck_rules}};
 const result=buildDeck(run,{},pool,{},'Balanced',locks);
 return result.selected.map(i=>pool[i].name);
}
function reject(items,options){
 assert.throws(()=>build(items,options),/Missing a legal copy|Needs |Cannot verify|No room|Tokens cannot/,items[0].name||items[0]);
}
let id=100000000;
function mod(type,level,desc='',race='Warrior',attribute='LIGHT'){
 return {id:++id,name:'Fixture '+id,level,desc,race,attribute,atk:1500,defense:1000,data:{type:type|1,level}};
}
const a=mod(32,4),b=mod(32,4),c=mod(16,3),d=mod(16,2);
const rituals=cards.filter(x=>x.data.type&128);
const spells=rituals.filter(x=>x.data.type&2);
const monsters=rituals.filter(x=>x.data.type&1);
assert.equal(monsters.length,20);
assert.equal(spells.length,22);
for(const m of monsters){
 const s=spells.find(x=>x.desc.includes('"'+m.name+'"'));
 assert.ok(s,m.name);
 for(const [x,y] of [[m,s],[s,m]]){
  reject([x,a,b]);
  assert.ok(build([x,y,a,b]).includes(y.name));
  assert.ok(!build([x,a,b],{},[]).includes(x.name));
 }
 reject([m,s]);
}
const bls='Black Luster Soldier',rite='Black Luster Ritual',abyss='Contract with the Abyss',earth='Earth Chant';
reject([bls,abyss,a,b]);
reject([bls,'Hamburger Recipe',a,b]);
reject([bls,rite,a,c]);
reject(['Chakra',abyss,a,b]);
reject(['Chakra',earth,a,c]);
build(['Chakra',abyss,a,c]);
build([earth,bls,a,b]);
build([bls,a,b],{artifacts:['silent_rite']});
reject([bls,a],{artifacts:['silent_rite']});
reject([bls,a,b],{challenge_level:-1,artifacts:['silent_rite']});
build([bls],{artifacts:['thousand_hand_rite']});
build([bls,abyss],{artifacts:['unbound_rite']});
build([bls,{...byName.get(abyss),ritual_for:byName.get(bls).id},a,b]);
console.log('PASS all Ritual pairs, mismatches, tribute sums, mod overrides and relics');

const poly='Polymerization',gate='Fusion Gate';
const fusions=cards.filter(x=>x.data.type&64);
assert.equal(fusions.length,78);
function parts(x){
 if(x.name==='Five-Headed Dragon')return Array.from({length:5},()=>mod(16,4,'','Dragon'));
 return [...x.desc.split('\n')[0].matchAll(/"([^"]+)"/g)].flatMap(([,name])=>{
  const part=byName.get(name);
  return part?.data.type&64?[part,...parts(part)]:[name];
 });
}
for(const x of fusions){
 const materials=parts(x);
 if(x.name==='Amphibious Bugroth'){
  assert.equal(byName.has('Defender of the Sea'),false);
  reject([x,gate,materials[0],a,b]);
  continue;
 }
 const extras=[gate,a,b,...(materials.includes('Relinquished')?['Black Illusion Ritual']:[]),...(x.name==='Dragon Master Knight'?[rite]:[])];
 build([x,...materials,...extras]);
 reject([x,...materials.slice(1),...extras]);
}
const fish=['Rare Fish',...parts(byName.get('Rare Fish'))];
reject([...fish,poly]);
build([...fish,poly,poly]);
reject([...fish,gate],{deck_rules:{extra:1}});
assert.ok(build([poly,'Blue-Eyes Ultimate Dragon',...fish.slice(1)]).includes('Fusionist'));
console.log('PASS all 78 Fusion recipes, nested spell costs, missing materials and fallback targets');

const xyz=mod(0x800000,4,'2 Level 4 Warrior monsters');
build([xyz,a,a]);
reject([xyz,a,a],{deck_rules:{copies:1}});
reject([xyz,a,b],{deck_rules:{cards:{[b.id]:0}}});
reject([xyz,a,c]);
reject([xyz,a,mod(32,4,'','Dragon')]);
reject([mod(0x800000,4,'2 Level 4 monsters with different names'),a,a]);
const tuner=mod(0x1000|32,3),sync=mod(0x2000,7,'1 Tuner + 1+ non-Tuner monsters');
build([sync,tuner,a]);
build([sync,tuner,d,d]);
reject([sync,tuner,c]);
reject([sync,c,a]);
reject([sync,tuner,mod(0x1000,4)]);
reject([mod(0x2000,7,'1 Tuner + 1 non-Tuner monster'),tuner,d,d]);
const link=mod(0x4000000,2,'2 Effect Monsters with different names');
build([link,a,b]);
reject([link,a,a]);
reject([link,a,c]);
reject([mod(0x4000000,3,'2+ Effect Monsters'),a,b]);
build([mod(0x4000000,3,'2+ Effect Monsters'),a,b,tuner]);
for(const flag of [64,0x2000,0x800000,0x4000000])reject([mod(flag,4,'Unrecognized method'),a,b,poly]);
build([mod(0x1000000|32,4)]);
reject([mod(0x4000,1)]);
console.log('PASS synthetic Xyz, Synchro, Link, Pendulum, Token and unsupported mod cases');

reject(['Blue-Eyes White Dragon',a]);
build(['Blue-Eyes White Dragon',a,b]);
reject(['Gate Guardian','Sanga of the Thunder','Suijin',a,b]);
build(['Gate Guardian','Sanga of the Thunder','Suijin','Kazejin',a,b]);
reject(['Chaos Sorcerer',a,b]);
build(['Chaos Sorcerer',a,mod(16,4,'','Warrior','DARK')]);
reject(['Dark Necrofear',a,b]);
reject(['Burst Stream of Destruction',a,b]);
build(['Burst Stream of Destruction','Blue-Eyes White Dragon',a,b]);
reject(['The Flute of Summoning Dragon','Lord of D.',a,b]);
reject(['Destiny Board',a,b]);
reject(['Exodia the Forbidden One',a,b]);
reject(['Spiral Spear Strike',a,b]);
console.log('PASS tribute, Special Summon, support and win-condition checks');
reject(['Masked Beast Des Gardius','Grand Tiki Elder']);
build(['Masked Beast Des Gardius','Grand Tiki Elder',a]);
build(['Gaia the Dragon Champion',a,b,poly],{artifacts:['fusion_gate']});
reject(['Gaia the Dragon Champion',a,b,poly],{challenge_level:-1,artifacts:['fusion_gate']});
reject([mod(0x1000000|32,4,'Must first be Pendulum Summoned.')]);
build(['Blue-Eyes White Dragon',a],{artifacts:['titans_covenant']});

// Check every campaign monster with the standard restriction text in isolation.
// Cave Dragon can be summoned on an empty field, Lava Golem uses the opponent's
// monsters, and Mystic Swordsman LV4 can be Set normally.
const restricted=cards.filter(x=>(x.data.type&1)&&!(x.data.type&0xc0)&&
 /cannot be normal summoned|must (?:first )?be special summoned/i.test(x.desc));
assert.equal(restricted.length,60);
for(const x of restricted){
 if(['Cave Dragon','Lava Golem','Mystic Swordsman LV4'].includes(x.name))build([x]);
 else reject([x]);
}
console.log('PASS 60 stock monsters with Normal or Special Summon restrictions in isolation');
