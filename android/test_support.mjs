import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {buildDeck,profile} from './web/auto-build.js';
import {coverage} from './web/card-support.js';
import {rankOffers} from './web/shop-fit.js';
const {cards}=JSON.parse(readFileSync(new URL('./web/content.json',import.meta.url)));
const named=n=>{const c=cards.find(c=>c.name===n);assert.ok(c,n);return c};
const id=n=>named(n).id;
const stock=cards.filter(c=>c.attribute!=='DARK'&&c.race==='Warrior'&&c.data.type===17&&c.level<=4).slice(0,30);
const dragon='Baby Dragon',warrior='Axe Raider',equip='Dragon Treasure',search='Reinforcement of the Army';
const make=pool=>({pool:pool.map(x=>x.id),selected:[],artifacts:[],round:0});
function build(names,settings={},locks=[0],fill=stock){
 const pool=names.map(named).concat(fill);
 const result=buildDeck(make(pool),{},pool,{},'Balanced',locks,settings);
 return result.selected.map(i=>pool[i].name);
}
for(const n of [equip,'A Wingbeat of Giant Dragon','Fish Depth Charge','Limiter Removal','Salvage','Dark Magic Attack','Crush Card Virus','Terraforming','Fusion Weapon','Machine Duplication']){
 assert.throws(()=>build([n]),/Missing|Needs/,n);
 assert.ok(!build([n],{},[]).includes(n));
}
assert.ok(build([equip,dragon]).includes(dragon));
assert.ok(build([equip],{avoid:false}).includes(equip));
assert.ok(build(['Arsenal Robber']).includes('Arsenal Robber'));
assert.ok(build(['Trap Jammer']).includes('Trap Jammer'));
assert.ok(build([search]).includes(search));
assert.throws(()=>build([search,'Gaia The Fierce Knight'],{},[0],Array(2).fill(named(dragon))),/Warrior/);
assert.throws(()=>build(['A Wingbeat of Giant Dragon',dragon]),/Dragon/);
assert.ok(build(['A Wingbeat of Giant Dragon','Curse of Dragon']).includes('Curse of Dragon'));
assert.throws(()=>build(['Machine Duplication','Bokoichi the Freightening Car','Bat']),/Machines/);
assert.equal(build(['Machine Duplication','Bokoichi the Freightening Car','Bokoichi the Freightening Car']).filter(n=>n==='Bokoichi the Freightening Car').length,2);
const stats=n=>coverage(profile(named(equip),0),[...Array(n).fill(named(dragon)),...stock.slice(0,20-n)].map((c,i)=>profile(c,i)));
assert.ok(stats(1)<stats(3)&&stats(3)<stats(6));
const locks=Array.from({length:20},(_,i)=>i);
assert.equal(build([equip,dragon],{sizeMode:'Custom',customSize:24}).length,24);
assert.equal(build([equip,dragon],{sizeMode:'Minimum'}).length,20);
assert.throws(()=>build([equip,dragon],{sizeMode:'Custom',customSize:61}),/20 to 60/);
const held=[...stock.slice(0,20),named('Mirror Force')];
const auto=build([],{},locks,held);
assert.equal(auto.length,21);
assert.equal(build([],{sizeMode:'Minimum'},locks,held).length,20);
assert.equal(build([],{sizeMode:'Minimum'},[],held).length,20);
console.log('PASS spell and trap targets, density, physical duplicates, flexible sizes and settings');

function shop(deck,offers,{budget=40,cart=[],reserve=[],one=false,samples={},odds={},fits={},rules={}}={}){
 const run={...make([...deck,...reserve].map(named)),deck_rules:rules,selected:deck.map((_,i)=>i),
  shop:offers.map(n=>n==='Pack'?{kind:'pack',price:20}:{kind:'single',id:id(n),price:10})};
 const data={budget,stock:offers.map((_,i)=>i).filter(i=>!cart.includes(i)),samples,odds,one,blocked:false,relics:{},
  fits:Object.fromEntries(Object.entries(fits).map(([n,v])=>[id(n),[v,'Fits the deck.']]))};
 const snapshot=JSON.stringify(run);
 const picks=rankOffers(run,data,i=>cards.find(c=>c.id===i),cart);
 assert.equal(JSON.stringify(run),snapshot);
 return picks;
}
const warriors=stock.slice(0,20).map(c=>c.name);
assert.deepEqual(shop(warriors,[equip],{fits:{[equip]:10}}),[]);
assert.deepEqual(shop(warriors,['A Wingbeat of Giant Dragon'],{fits:{'A Wingbeat of Giant Dragon':10}}),[]);
assert.equal(shop([...warriors.slice(0,14),dragon,dragon,'Lesser Dragon','Koumori Dragon','Fairy Dragon','Lizard Soldier'],[equip],{fits:{[equip]:4}}).length,1);
const partial=['Gaia The Fierce Knight','Curse of Dragon',...warriors];
const gaia='Gaia the Dragon Champion',poly='Polymerization';
assert.equal(shop(partial,[poly],{reserve:[gaia]}).length,1);
assert.equal(shop(partial,[poly,gaia]).length,2);
assert.equal(shop(partial,[poly,gaia],{budget:10}).length,0);
assert.equal(shop(partial,[poly,gaia],{one:true}).length,0);
assert.equal(shop(partial,[poly,gaia],{cart:[0]}).length,1);
assert.equal(shop(partial,[poly,gaia],{rules:{extra:0}}).length,0);
assert.equal(shop(warriors,['Pack'],{odds:{0:{[id(equip)]:1}},fits:{[equip]:10}}).length,0);
assert.match(shop(partial,['Pack'],{reserve:[gaia],odds:{0:{[id(poly)]:.8}}})[0].reason,/80%/);
console.log('PASS unsupported shop offers, pairs, collection, cart, budget, restock, caps and pack odds');
// A new Dragon would need to displace a Main Deck card. Neither named material
// can be cut while keeping the existing contact Fusion in the Extra Deck.
const xy=['X-Head Cannon','Y-Dragon Head','XY-Dragon Cannon'];
assert.deepEqual(shop(xy,[dragon],{rules:{min:2,max:2},fits:{[dragon]:7}}),[]);
assert.equal(shop([...xy,warrior],[dragon],{rules:{min:3,max:3},fits:{[dragon]:7}}).length,0);
assert.equal(shop([...xy,warrior],['Luster Dragon'],{rules:{min:3,max:3},fits:{'Luster Dragon':7}}).length,1);
assert.deepEqual(shop([...warriors,dragon,dragon,dragon],[dragon],{fits:{[dragon]:7}}),[]);
console.log('PASS protected materials at deck capacity and duplicate purchases');

const {supportedEffect}=await import('./web/deck-quality.js');
for(const [monster,target] of [['Levia-Dragon - Daedalus','A Legendary Ocean'],
 ["Van'Dalgyon the Dark Dragon Lord",'Magic Jammer'],['Freezing Beast','Burning Beast'],
 ['Pitch-Dark Dragon','Dark Blade'],['Lady Ninja Yae','Harpie Lady']]){
 const x=profile(named(monster),0);
 assert.equal(supportedEffect(x,[x]),false,monster);
 assert.ok(supportedEffect(x,[x,profile(named(target),1)]),monster);
 assert.deepEqual(shop(warriors,[monster],{fits:{[monster]:12}}),[]);
}
console.log('PASS optional monster effects and unsupported purchase penalties');

const {drawReserve,strategyFit}=await import('./web/deck-quality.js');
const beaters=Array.from({length:20},(_,i)=>profile(named('Luster Dragon'),i));
assert.ok(strategyFit(beaters,[],'Aggressive')>strategyFit(beaters,[],'Defensive'));
const baseReserve=drawReserve(beaters);
assert.ok(drawReserve(beaters,5,{artifacts:['cursed_sands_of_time']})>baseReserve);
assert.ok(drawReserve([profile(named('Pot of Greed'),0),...beaters.slice(1)])>baseReserve);
const upgrade=id('Raigeki');
const booster={fits:{Raigeki:12},odds:{0:{[upgrade]:.75,[id(equip)]:.25}},
 samples:{0:[[upgrade],[upgrade],[upgrade],[id(equip)]]}};
assert.match(shop(partial,['Pack'],booster)[0].reason,/3 of 4 sample packs/);
assert.deepEqual(shop(partial,['Pack'],{...booster,samples:{0:[[id(equip)]]}}),[]);
console.log('PASS style fit, draw reserve and whole-pack rebuilds');
const {survivalValue}=await import('./web/deck-quality.js');
const mirror=profile(named('Mirror Force'),0);
assert.equal(survivalValue(mirror,8000),0);
assert.ok(survivalValue(mirror,2000)>survivalValue(mirror,4000));
assert.equal(strategyFit(beaters,[],'Archetype','Dragon'),0);

const {redundancy,individual}=await import('./web/deck-quality.js');
const payoff=profile(named('Dark Magic Attack'),0);
const situational=profile(named('Time Wizard'),1);
assert.equal(redundancy(payoff,[]),0);
assert.ok(redundancy(payoff,[payoff])>0);
assert.ok(redundancy(payoff,[payoff,payoff])>redundancy(payoff,[payoff]));
assert.equal(redundancy(mirror,[mirror]),0);
assert.equal(redundancy(beaters[0],beaters.slice(1,3)),0);
assert.ok(individual(mirror)>individual(situational));
console.log('PASS combat priorities and diminishing returns on situational duplicates');

// Card-effect audit regressions. Normal monster lore, piercing, reflected
// battle damage, self-damage and prevention cannot anchor a Burn deck.
for(const n of ['Spear Dragon','Airknight Parshath','Card of Demise','Meteorain','Big Bang Shot',
 'Amazoness Swords Woman','Time Wizard','Dicephoon','Prepare to Strike Back']){
 assert.equal(profile(named(n)).burn,false,n);
}
for(const n of ['Magic Cylinder','Ookazi','Bowganian','Ring of Destruction'])assert.ok(profile(named(n)).burn,n);
for(const n of ['Royal Tribute','The Law of the Normal','Magical Merchant','Reasoning'])assert.equal(profile(named(n)).mill,false,n);
for(const n of ['Don Zaloog','Needle Worm','Vampire Lady','The Bistro Butcher'])assert.ok(profile(named(n)).mill,n);
for(const n of ['Nuvia the Wicked','Boar Soldier','Armor Exe']){
 const x=profile(named(n));
 assert.ok(!x.starter&&x.warning,n);
}
assert.throws(()=>build(['Dark Room of Nightmare','Spear Dragon']),/Missing|Needs/);
assert.ok(build(['Dark Room of Nightmare','Ookazi']).includes('Ookazi'));
assert.throws(()=>build(['Armor Exe']),/Spell Counter/);
assert.ok(build(['Armor Exe','Pitch-Black Power Stone']).includes('Pitch-Black Power Stone'));
assert.throws(()=>build(['Zombie Tiger']),/Union partner/);
assert.ok(build(['Zombie Tiger','Decayed Commander']).includes('Decayed Commander'));
assert.throws(()=>build(['Y-Dragon Head']),/Union partner/);
const specialist=(style,names,locks=[])=>{
 const pool=names.map(named).concat(stock);
 return buildDeck(make(pool),{},pool,{},style,locks);
};
assert.throws(()=>specialist('Burn',['Meteorain','Spear Dragon']),/Too few/);
assert.throws(()=>specialist('Deck Out',['Royal Tribute','The Law of the Normal']),/Too few/);
assert.ok(specialist('Deck Out',['Don Zaloog','Needle Worm']).selected.includes(0));
for(const n of ['Zombyra the Dark','Giant Rex','Nuvia the Wicked','Boar Soldier']){
 const b=specialist('Aggressive',[n],[0]);
 assert.notEqual(b.report.names.plan,n);
 assert.match(b.report.weakness,/cannot attack directly|destroys itself/);
}
assert.deepEqual(shop(warriors,['Gryphon Wing'],{fits:{'Gryphon Wing':15}}),[]);
assert.deepEqual(shop(warriors,['Nuvia the Wicked'],{fits:{'Nuvia the Wicked':15}}),[]);
assert.deepEqual(shop(warriors,['Pack','Raigeki'],{cart:[0],fits:{Raigeki:15}}),[]);
console.log('PASS damage and depletion sources, risky attackers, Union and counter support, shop exclusions');
// A stronger sampled pull can displace a previously suggested single.
// Retain both only if the single still makes the same two-card deck.
const mixed={rules:{min:2,max:2},fits:{'Axe Raider':8,Raigeki:10,'Luster Dragon':8,'Mirror Force':8},
 odds:{0:{[id('Raigeki')]:1,[id('Luster Dragon')]:1}},
 samples:{0:Array(4).fill([id('Raigeki'),id('Luster Dragon')])}};
const two=warriors.slice(0,2);
assert.deepEqual(shop(two,['Pack','Axe Raider'],mixed).map(p=>p.index),[1]);
assert.deepEqual(shop(two,['Pack','Axe Raider'],{...mixed,cart:[0]}),[]);
assert.equal(shop(two,['Pack','Mirror Force'],mixed).length,2);
console.log('PASS simulated pack displacement in both shopping orders');

// Reusing the shuffle must reproduce the original seeded hand scores, even
// after a different deck with the same size was evaluated.
const {consistency}=await import('./web/auto-build.js');
const sample=Array.from({length:31},(_,i)=>({starter:i<14,guard:i>=14&&i<19,needs:i>26}));
assert.deepEqual([1,4,5,6,7,10].map(n=>consistency(sample,n)),[47.3,64.7,75.1,88.9,93.4,100]);
assert.equal(consistency(sample.map(()=>({starter:false})),5),0);
assert.equal(consistency(sample,5),75.1);
assert.ok(survivalValue(mirror,6000,6)>survivalValue(mirror,6000,3));
assert.ok(survivalValue(profile(named('Dark Elf'),0),1500,6)<0);
const momonga=profile(named('Nimble Momonga'),0);
assert.ok(survivalValue(momonga,1800,6)>survivalValue(momonga,1800,6,['cursed_zombies_bargain']));
console.log('PASS seeded hand reuse, late-game protection, LP costs and blocked healing');
assert.ok(survivalValue(momonga,1800,6,['cursed_reversed_remedy'])<0);

const {stallsOwnAttack}=await import('./web/deck-quality.js');
for(const name of ['Gravity Bind','Level Limit - Area B','Messenger of Peace']){
 const lock=profile(named(name),20);
 assert.ok(stallsOwnAttack(lock,[...beaters,lock]));
 const burn=['Sparks','Ookazi','Hinotama'].map((n,i)=>profile(named(n),21+i));
 assert.ok(!stallsOwnAttack(lock,[...beaters,lock,...burn]));
 assert.ok(build([name],{sizeMode:'Minimum'}).includes(name),'Respect a deliberate lock');
}
assert.equal(stallsOwnAttack(mirror,beaters),false);
console.log('PASS attack restrictions, alternative damage and manual locks');

// A draw-heavy list gets a small reserve only in Automatic. Fixed sizes,
// locks and a campaign ceiling always take precedence.
const drawPool=[named('Royal Magical Library'),named('Royal Magical Library'),
 ...cards.filter(c=>c.data.type===17&&c.atk>=1400&&c.level<=4).slice(0,40)];
function reserveBuild(settings={},max=60){
 const run={...make(drawPool),round:3,deck_rules:{max}};
 const b=buildDeck(run,{},drawPool,{},'Aggressive',[0,1],settings);
 assert.ok(b.selected.includes(0)&&b.selected.includes(1));
 return b;
}
const compact=reserveBuild({sizeMode:'Minimum'});
const buffered=reserveBuild();
assert.equal(compact.selected.length,30);
assert.ok(buffered.selected.length>30&&buffered.selected.length<=34);
assert.ok(buffered.rate>=compact.rate-3);
assert.equal(reserveBuild({},31).selected.length,31);
assert.equal(reserveBuild({sizeMode:'Custom',customSize:33}).selected.length,33);
console.log('PASS automatic draw reserve, opening floor, exact sizes and deck cap');
