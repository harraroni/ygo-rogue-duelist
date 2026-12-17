// Structural deck checks. These establish that the pieces exist, not a legal sequence of plays.
const type=(x,flag)=>!!(x.c.data.type&flag);
const level=x=>(x.c.data.level??x.c.level)&255;
const fusion=x=>type(x,0x40),ritual=x=>type(x,0x80),tuner=x=>type(x,0x1000);
const named=(x,name)=>x.c.name===name||x.key===name.toLowerCase();
const spell=x=>['Polymerization','Fusion Gate'].includes(x.c.name);
const line=x=>(x.c.desc||'').split(/\r?\n/)[0].trim();
const contact=x=>/by banishing the above cards you control/i.test(x.c.desc);
const monster=x=>x.mon&&!x.extra;
const material=x=>monster(x)&&!type(x,0x4000);
const simple=x=>material(x)&&x.starter;
class Unsupported extends Error {}
const distinct=(a,b)=>a.c.name!==b.c.name;
const repeat=(n,v)=>Array(n).fill(v);
const pieces=['Exodia the Forbidden One',...['Right Arm','Left Arm','Right Leg','Left Leg'].map(n=>n+' of the Forbidden One')];
const messages=['Destiny Board',...['I','N','A','L'].map(n=>'Spirit Message "'+n+'"')];
const sarcophagi=['Spirit of the Pharaoh','The First Sarcophagus','The Second Sarcophagus','The Third Sarcophagus'];
const groups=[pieces,messages,sarcophagi,['Contract with Exodia','Exodia Necross'],['Berserk Dragon','A Deal with Dark Ruler'],
 ['Wall Shadow','Magical Labyrinth'],['Dark Magician Knight',"Knight's Title"],['Release Restraint','Gearfried the Swordmaster']];

// Explicit dependencies avoid treating incidental quotes, tokens or opponent cards as requirements.
const required={
 'Dark Scorpion Combination':['Don Zaloog','Dark Scorpion - Cliff the Trap Remover','Dark Scorpion - Chick the Yellow','Dark Scorpion - Gorg the Strong','Dark Scorpion - Meanae the Thorn'],
 'Mustering of the Dark Scorpions':['Don Zaloog'],
 'Archlord Zerato':['Warrior of Zera','The Sanctuary in the Sky'],
 'Mazera DeVille':['Warrior of Zera','Pandemonium'],
 'Blue-Eyes Shining Dragon':['Blue-Eyes Ultimate Dragon'],'Mirage Knight':['Dark Flare Knight'],
 'Dark Sage':['Dark Magician','Time Wizard'],'Exodia Necross':pieces,
 'Gate Guardian':['Sanga of the Thunder','Kazejin','Suijin'],
 'Valkyrion the Magna Warrior':['Alpha The Magnet Warrior','Beta The Magnet Warrior','Gamma The Magnet Warrior'],
 'Gearfried the Swordmaster':['Gearfried the Iron Knight'],'Fushioh Richie':['Great Dezard'],
 'Dark Magician Knight':['Dark Magician'],'Wall Shadow':['Labyrinth Wall'],
 'Theinen the Great Sphinx':['Andro Sphinx','Sphinx Teleia'],
 'Metalzoa':['Zoa','Metalmorph'],'Red-Eyes Black Metal Dragon':['Red-Eyes Black Dragon','Metalmorph'],
 'Red-Eyes Darkness Dragon':['Red-Eyes Black Dragon'],'Vampire Genesis':['Vampire Lord'],
 'Ocean Dragon Lord - Neo-Daedalus':['Levia-Dragon - Daedalus'],
 'Mystical Beast of Serket':['Temple of the Kings'],"Gradius' Option":['Gradius'],
 'Harpie Lady Sisters':['Elegant Egotist','Harpie Lady'],'Elegant Egotist':['Harpie Lady'],
 'Moth LV2':['Moth LV1'],'Moth LV6':['Moth LV2'],'Moth LV8':['Moth LV6'],
 'Armed Dragon LV7':['Armed Dragon LV5'],'Silent Magician LV8':['Silent Magician LV4'],
 'Silent Swordsman LV7':['Silent Swordsman LV5'],'Horus the Black Flame Dragon LV8':['Horus the Black Flame Dragon LV6'],
 'Burst Stream of Destruction':['Blue-Eyes White Dragon'],'Inferno Fire Blast':['Red-Eyes Black Dragon'],
 'Dark Magic Attack':['Dark Magician'],'Dark Magic Curtain':['Dark Magician'],'Thousand Knives':['Dark Magician'],
 "Sage's Stone":['Dark Magician Girl','Dark Magician'],'Dedication through Light and Darkness':['Dark Magician','Dark Magician of Chaos'],
 'The Flute of Summoning Dragon':['Lord of D.'],'Amplifier':['Jinzo'],'Cyclon Laser':['Gradius'],
 'Emblem of Dragon Destroyer':['Buster Blader'],'Multiply':['Kuriboh'],'Fusion Sage':['Polymerization'],
 'Marshmallon Glasses':['Marshmallon'],'Jam Defender':['Revival Jam'],'Royal Tribute':['Necrovalley'],
 'Ojama Delta Hurricane!!':['Ojama Green','Ojama Yellow','Ojama Black'],
 'Huge Revolution':['People Running About','Oppressed People','United Resistance'],
 'Light of Judgment':['The Sanctuary in the Sky'],'Toon Mask':['Toon World'],'Comic Hand':['Toon World'],
 'Talisman of Spell Sealing':['Sealmaster Meisei'],'Talisman of Trap Sealing':['Sealmaster Meisei'],
 'Triangle Ecstasy Spark':['Harpie Lady Sisters'],'Tricky Spell 4':['The Tricky'],
 'Tornado Wall':['Umi'],'Checkmate':['Terrorking Archfiend'],'Mokey Mokey Smackdown':['Mokey Mokey']
};
for(const n of ['Great Moth','Larvae Moth','Perfectly Ultimate Great Moth'])required[n]=['Petit Moth','Cocoon of Evolution'];
for(const group of groups)for(const n of group)required[n]=[...(required[n]||[]),...group.filter(k=>k!==n)];

const tests={
 'Magic Formula':x=>['Dark Magician','Dark Magician Girl'].includes(x.c.name),
 'Spiral Spear Strike':x=>['Gaia The Fierce Knight','Swift Gaia the Fierce Knight','Gaia the Dragon Champion'].includes(x.c.name),
 'Cyber Shield':x=>named(x,'Harpie Lady')||x.c.name==='Harpie Lady Sisters',
 'Primal Seed':x=>['Black Luster Soldier - Envoy of the Beginning','Chaos Emperor Dragon - Envoy of the End'].includes(x.c.name),
 'Toon Table of Contents':x=>/toon/i.test(x.c.name)||type(x,0x400000),
 'Sonic Bird':x=>ritual(x)&&!x.mon,'Senju of the Thousand Hands':x=>ritual(x)&&x.mon,
 'Manju of the Ten Thousand Hands':ritual,'Ritual Weapon':x=>ritual(x)&&x.mon&&level(x)<=6,
 'Fulfillment of the Contract':x=>ritual(x)&&x.mon,
 'The Flute of Summoning Dragon':x=>monster(x)&&x.c.race==='Dragon'&&!x.needs,
 'Berserk Dragon':x=>monster(x)&&level(x)>=8,
 'Rare Metal Dragon':x=>['Monster Reborn','Call of the Haunted','Premature Burial','Reasoning','Monster Gate'].includes(x.c.name),
 'Exxod, Master of The Guard':x=>monster(x)&&/sphinx/i.test(x.c.name),
 'Terrorking Archfiend':x=>monster(x)&&/archfiend/i.test(x.c.name),
 'Masked Beast Des Gardius':x=>['Grand Tiki Elder','Melchid the Four-Face Beast'].includes(x.c.name),
 'Megarock Dragon':x=>monster(x)&&x.c.race==='Rock',
 'Level Up!':x=>monster(x)&&/ LV\d+/.test(x.c.name)&&x.refs.some(n=>/ LV\d+/.test(n))
};
for(const n of ['De-Fusion','Centrifugal Field','Supply'])tests[n]=fusion;
for(const n of ['Amazoness Archers','Amazoness Spellcaster','Amazoness Village','Dramatic Rescue'])tests[n]=x=>monster(x)&&x.c.name.includes('Amazoness');
for(const n of ['Fuhma Shuriken','Ninjitsu Art of Decoy','Ninjitsu Art of Transformation'])tests[n]=x=>monster(x)&&x.c.name.includes('Ninja');

export function matchesRitual(s,m,has){
 if(!ritual(s)||s.mon||!ritual(m)||!m.mon)return false;
 if(has('unbound_rite'))return true;
 const id=s.c.ritual_for??s.c.randomized?.ritual_for;
 if(id)return Number(id)===m.c.id;
 const attr=s.c.desc?.match(/any (DARK|EARTH|LIGHT|WATER|FIRE|WIND) Ritual Monster/i);
 return attr?m.c.attribute===attr[1].toUpperCase():s.refs.includes(m.c.name);
}

function trait(name){
 if(!name)return ()=>true;
 if(name==='Effect')return x=>type(x,32);
 if(name==='Normal')return x=>type(x,16);
 if(name==='non-Token')return x=>!type(x,0x4000);
 if(name.startsWith('"'))return x=>x.c.name.includes(name.slice(1,-1));
 return x=>x.c.race===name.replace(/-Type$/,'')||x.c.attribute===name;
}

export function fusionMaterials(x){
 const fields=x.c.materials??x.c.randomized?.materials;
 if(fields?.length>=2)return fields.map(({k,v,set})=>{
  const match={
   code:y=>y.c.id===Number(v)||y.c.data.alias===Number(v),mentions:y=>y.c.id===Number(v),
   attr:y=>[y.c.attribute,y.c.data.attribute].map(String).includes(String(v)),
   race:y=>[y.c.race,y.c.data.race].map(String).includes(String(v)),
   arch:y=>set?y.c.data.setcodes?.includes(set):y.c.name.includes(v),
   normal:trait('Normal'),effect:trait('Effect'),low:y=>level(y)<=4,high:y=>level(y)>=5
  }[k];
  return {label:String(v||k),match:y=>material(y)&&!!match?.(y)};
 });
 const result=[];
 for(const token of line(x).split(/\s*\+\s*/)){
  const namedPart=token.match(/^"([^"]+)"$/);
  if(namedPart){
   const name=namedPart[1];
   result.push({label:name,match:y=>y.mon&&named(y,name)});
   continue;
  }
  const generic=token.match(/^([1-5]) (?:(.+) )?[Mm]onsters?$/);
  if(!generic)return [];
  const accepts=trait(generic[2]);
  result.push(...repeat(+generic[1],{label:token,match:y=>material(y)&&accepts(y)}));
 }
 return result;
}

// Select physical copies once each. The bounded sum table handles exact Levels,
// and minimum Levels without enumerating every subset of the pool.
function sumMaterials(options,target,min,max,weights,exact){
 if(!(target>0&&target<=99))return null;
 const paths=new Map([['0/0',{sum:0,items:[]}]]);
 for(const x of options){
  for(const {sum,items} of [...paths.values()]){
   if(items.length>=max)continue;
   for(const w of weights(x)){
    if(!w||exact&&sum+w>target)continue;
    const total=Math.min(target,sum+w),next=[...items,x];
    if(total===target&&next.length>=min)return next;
    const key=total+'/'+next.length;
    if(!paths.has(key))paths.set(key,{sum:total,items:next});
   }
  }
 }
 return null;
}

// Effects with a named card that must be on our side of the field.
export function fieldNames(x){
 if(['Dark Magic Attack','Thousand Knives','Burst Stream of Destruction','Inferno Fire Blast',
  'The Flute of Summoning Dragon','Amplifier','Ojama Delta Hurricane!!','Huge Revolution',
  'Dark Scorpion Combination','Cyclon Laser','Tornado Wall','Royal Tribute'].includes(x.c.name))
  return required[x.c.name];
 return [];
}

function partner(x){
 if(type(x,1024))return 'a compatible Union partner';
 if(x.c.name==='Armor Exe')return 'a Spell Counter source';
 if(x.c.name==='Archfiend General')return 'Pandemonium';
}
export function dependencyKinds(x){
 const n=x.c.name,kinds=[];
 if(partner(x))kinds.push(partner(x));
 if(x.extra)kinds.push('Extra Deck recipe');
 if(ritual(x))kinds.push('Ritual pair');
 if(spell(x))kinds.push('Fusion target');
 if(required[n])kinds.push(...required[n]);
 if(tests[n]||['Insect Imitation','Metamorphosis'].includes(n))kinds.push('specific target');
 if(x.needs&&!ritual(x))kinds.push('restricted summon');
 if(x.tribute&&!x.needs)kinds.push('tribute');
 return kinds.concat(x.support.map(r=>r.count+' × '+r.label));
}

export function makePlanner(run,available,legal,include,extraLimit){
 const has=k=>run.challenge_level!==-1&&(run.artifacts?.includes(k)||run.mirror_copy===k);
 const freeFusion=['fusion_time','soul_fusion','oblivion_fusion_destruction'].some(has);
 const sorted=available.slice().sort((a,b)=>b.base-a.base);
 const fusions=sorted.filter(fusion),recipes=new Map(fusions.map(x=>[x,fusionMaterials(x)]));
 const ritualCards=sorted.filter(ritual);
 function plan(base,requested,max,strict=false,verify=false){
  // A locked searcher or spell can have several targets. Retry alternatives
  // without leaking partial packages or spending unbounded time on large mods.
  let choices=[],retry;
  for(let i=0;i<16;i++){
   retry=null;
   try{return attempt()}catch(e){
    if(!(e instanceof Unsupported))throw e;
    if(!retry||i===15){
     if(strict)throw e;
     return null;
    }
    choices=retry;
   }
  }
  function attempt(){
   const path=[];
   const main=base.main.slice(),extra=base.extra.slice(),used=new Map(base.used);
   const selected=new Set([...main,...extra]),queue=[];
   let current;
   function fail(message){throw new Unsupported(current.c.name+' — '+message)}
   function add(x){
    if(selected.has(x))return;
    if(!legal(x,used))fail('Copy limit reached for '+x.c.name+'.');
    if(verify||x.extra&&extra.length>=extraLimit||!x.extra&&main.length>=max)fail('No room for '+x.c.name+'.');
    include(x,used);selected.add(x);queue.push(x);(x.extra?extra:main).push(x);
   }
   function pick(match,label,exclude=new Set(),from=sorted){
    const fits=y=>y!==current&&!exclude.has(y)&&match(y);
    let y=[...selected].find(fits);
    if(!y&&!verify){
     const index=choices[path.length]||0,seen=new Set();
     for(const option of from){
      if(selected.has(option)||seen.has(option.key)||!fits(option)||!legal(option,used))continue;
      if(y){retry=[...path,index+1];break}
      if(seen.size===index)y=option;
      seen.add(option.key);
     }
     path.push(index);
    }
    if(!y)fail('Missing a legal copy of '+label+'.');
    add(y);exclude.add(y);return y;
   }
   // Respect aliases and limits while assembling a list of possible materials.
   function candidates(match){
    const list=main.filter(y=>y!==current&&match(y)),trial=new Map(used);
    if(!verify)for(const y of sorted){
     if(selected.has(y)||!match(y)||!legal(y,trial))continue;
     include(y,trial);list.push(y);
    }
    return list.sort((a,b)=>Number(selected.has(b))-Number(selected.has(a))||Number(simple(b))-Number(simple(a)));
   }
   function need(items,label){
    if(!items)fail('Needs '+label+'.');
    for(const x of items)add(x);
   }
   function ritualPair(m,s){
    if(s&&has('unbound_rite'))return;
    const exact=!has('thousand_hand_rite')&&/exactly/i.test(s?.c.desc||'');
    const bodies=candidates(y=>material(y)&&y!==m&&level(y)>0&&!(ritual(y)&&has('thousand_hand_rite')));
    need(sumMaterials(bodies,level(m),1,level(m),y=>[level(y)],exact),
     (exact?'exactly ':'at least ')+level(m)+' tribute Levels besides '+m.c.name);
   }
   function extraRoute(x){
    if(fusion(x)){
     const recipe=recipes.get(x);
     if(!recipe||recipe.length<2)fail('Cannot verify the Fusion materials.');
     const consumed=new Set();
     const substitute=has('fusion_gate')&&!contact(x);
     for(const {label,match} of recipe)pick(substitute?material:match,substitute?'a Fusion material':label,consumed);
     if(!contact(x)&&!freeFusion){
      const catalysts=new Set();
      const method=pick(spell,'Polymerization or Fusion Gate',catalysts);
      // A nested Fusion consumes its own spell. Fusion Gate is reusable.
      if(method.c.name!=='Fusion Gate')for(const part of consumed){
       if(fusion(part)&&!contact(part)&&pick(spell,'another Fusion spell',catalysts).c.name==='Fusion Gate')break;
      }
     }
     return;
    }
    const text=line(x).replace(/\.$/,'');
    if(type(x,0x800000)){
     const m=text.match(/^([1-5])\+? Level (\d+) (?:(.+) )?[Mm]onsters?( with different names)?$/);
     if(!m)fail('Cannot verify Xyz materials.');
     const accepts=trait(m[3]),taken=new Set();
     for(let n=0;n<+m[1];n++)pick(y=>material(y)&&level(y)===+m[2]&&accepts(y)&&(!m[4]||[...taken].every(z=>distinct(y,z))),text,taken);
    }else if(type(x,0x2000)){
     const m=text.match(/^1 (?:(.+) )?Tuner\s*\+\s*([1-4])(\+| or more)? non-Tuner (?:(.+) )?[Mm]onsters?$/i);
     if(!m)fail('Cannot verify Synchro materials.');
     const a=trait(m[1]),b=trait(m[4]);
     const non=candidates(y=>material(y)&&!tuner(y)&&b(y));
     for(const t of candidates(y=>material(y)&&tuner(y)&&a(y))){
      const rest=sumMaterials(non,level(x)-level(t),+m[2],m[3]?4:+m[2],y=>[level(y)],true);
      if(rest){add(t);rest.forEach(add);return}
     }
     fail('Needs a Tuner and matching non-Tuners totaling Level '+level(x)+'.');
    }else if(type(x,0x4000000)){
     const m=text.match(/^([1-5])(\+| or more)? (?:(.+) )?[Mm]onsters?( with different names)?$/);
     if(!m)fail('Cannot verify Link materials.');
     const matches=trait(m[3]),rating=level(x)||Number(x.c.link);
     // Count direct materials only. A lower Link may already consume these same cards.
     const bodies=candidates(y=>material(y)&&matches(y));
     const taken=new Set();
     if(rating<+m[1]||rating>(m[2]?5:+m[1]))fail('Cannot verify Link Rating.');
     for(const body of bodies){
      if(m[4]&&[...taken].some(y=>!distinct(body,y)))continue;
      taken.add(body);
      if(taken.size===rating)break;
     }
     if(taken.size!==rating)fail('Needs '+text+' totaling Link '+rating+'.');
     taken.forEach(add);
    }else fail('Unknown Extra Deck requirement.');
   }
   function check(x){
    const name=x.c.name,d=x.c.desc||'';
    if(x.extra)return extraRoute(x);
    if(ritual(x)){
     if(x.mon){
      if(has('thousand_hand_rite'))return;
      const free=has('silent_rite')||has('unbound_rite');
      if(has('unbound_rite')&&ritualCards.some(y=>!y.mon&&(selected.has(y)||!verify&&main.length<max&&legal(y,used)))){
       pick(y=>ritual(y)&&!y.mon,'a Ritual Spell',new Set(),ritualCards);
       return;
      }
      const s=free?null:pick(y=>matchesRitual(y,x,has),'a compatible Ritual Spell',new Set(),ritualCards);
      ritualPair(x,s);
     }else{
      const m=pick(y=>matchesRitual(x,y,has),'a compatible Ritual Monster',new Set(),ritualCards);
      ritualPair(m,x);
     }
     return;
    }
    if(spell(x)){
     pick(y=>fusion(y)&&!contact(y),'a compatible Fusion Monster',new Set(),fusions);
     return;
    }
    if(type(x,0x4000))fail('Tokens cannot start in the deck.');
    const label=partner(x);
    const materialOnly=name==='Y-Dragon Head'&&extra.some(y=>y.c.name==='YZ-Tank Dragon');
    if(label&&!materialOnly)for(const test of x.effects)pick(test,label);
    for(const n of Object.hasOwn(required,name)?required[name]:[])pick(y=>named(y,n),n);
    if(Object.hasOwn(tests,name)){
     const target=pick(tests[name],'a compatible target');
     if(name==='Masked Beast Des Gardius')pick(simple,'a second tribute',new Set([target]));
    }
    for(const rule of x.support||[]){
     const usedTargets=new Set();
     for(let i=0;i<rule.count;i++){
      pick(y=>rule.test(y.c)&&(!['Machine Duplication','Delta Attacker'].includes(name)||!i||y.key===[...usedTargets][0].key),
       rule.label,usedTargets);
     }
    }
    if(name==='Insect Imitation'){
     const target=pick(y=>material(y)&&y.c.race==='Insect'&&available.some(z=>material(z)&&level(z)+1===level(y)),'an Insect one Level higher');
     pick(y=>material(y)&&level(y)+1===level(target),'a tribute one Level lower');
    }
    if(name==='Metamorphosis'){
     const target=pick(y=>fusion(y)&&available.some(z=>material(z)&&level(z)===level(y)),'a matching Fusion');
     pick(y=>material(y)&&level(y)===level(target),'a matching tribute');
    }
    if(!x.mon)return;
    if(/must (?:first )?be Pendulum Summoned/i.test(d))fail('Cannot verify required Pendulum Scales.');
    if(/cannot be summoned unless you control/i.test(d)&&x.refs[0])pick(y=>named(y,x.refs[0]),x.refs[0]);
    if(x.needs){
     const attr=d.match(/(?:banishing|removing from play) (\d) (WATER|EARTH|FIRE|DARK|LIGHT|WIND) monster/);
     const taken=new Set();
     if(/1 LIGHT and 1 DARK/.test(d)){
      for(const a of ['LIGHT','DARK'])pick(y=>material(y)&&y.c.attribute===a,a+' monster',taken);
     }else if(attr){
      for(let i=0;i<+attr[1];i++)pick(y=>material(y)&&y.c.attribute===attr[2],attr[2]+' monster',taken);
     }else if(name==='Dark Necrofear'){
      for(let i=0;i<3;i++)pick(y=>material(y)&&y.c.race==='Fiend','Fiend monster',taken);
     }else if(name==='Sorcerer of Dark Magic'){
      for(let i=0;i<2;i++)pick(y=>material(y)&&level(y)>=6&&y.c.race==='Spellcaster','Level 6+ Spellcaster',taken);
     }else if(/while you control "Toon World"/.test(d))pick(y=>named(y,'Toon World'),'Toon World');
     else if(!required[name]&&!tests[name]&&name!=='Lava Golem'&&!/can be Normal Set|while you control a monster/i.test(d)){
      fail('Cannot verify its Special Summon.');
     }
    }
    // Do not count the tribute monster itself or other tribute-only monsters as starters.
    if(!x.tribute||x.needs&&!/can be Normal Set|while you control a monster|Toon World/.test(d))return;
    const three=/requires 3 tributes|by tributing 3 monsters/i.test(d);
    if(!three&&has('cursed_anime_rule_3'))return;
    const n=(three?3:level(x)>=7?2:1)-(level(x)>=7&&(has('tribute_free')||has('titans_covenant'))?1:0);
    const bodies=new Set();
    for(let i=0;i<n;i++)pick(simple,'early tribute fodder',bodies);
   }
   for(const x of requested){
    current=x;
    if(selected.has(x))queue.push(x);else add(x);
   }
   for(const x of queue){current=x;check(x)}
   return {main,extra,used};
  }
 }
 return plan;
}
