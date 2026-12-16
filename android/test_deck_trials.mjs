import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {MobileDuel} from './web/duel.js';
import {buildDeck} from './web/auto-build.js';
import {candidates,compareDecks} from './web/deck-trials.js';

const read=n=>JSON.parse(readFileSync(new URL('./web/'+n+'.json',import.meta.url)));
const meta=read('content'),cards=meta.cards.slice(0,110);
const run={round:0,pool:cards.map(c=>c.id),artifacts:[],selected:[0]};
const settings={sizeMode:'Custom',customSize:22,risk:'Balanced'};
const locks=[0],style='Best Available',character={},relics={};
const before=JSON.stringify(run);
const baseline=buildDeck(run,character,cards,relics,style,locks,settings);
const list=candidates({run,character,cards,relics,style,locks,settings,baseline});
assert.ok(list.length>1);
for(const candidate of list){
 assert.equal(candidate.deck.main.length,22);
 assert.ok(candidate.result.selected.includes(0));
}
const engine=await new MobileDuel([...meta.cards,...meta.tokenCards]).init([read('engine-data'),read('scripts')]);
let completed=0;
const trial=compareDecks(engine,list,meta.cpuDecks,run.round,n=>completed=n);
assert.equal(completed,6*list.length);
assert.equal(trial.trials.games,6);
assert.ok(trial.selected.includes(0));
if(trial.trials.changed){
 assert.ok(trial.trials.wins-trial.trials.initial>=2);
 assert.ok(trial.rate>=baseline.rate-8);
 assert.ok(trial.utility>=baseline.utility-5);
}
assert.equal(JSON.stringify(run),before);
console.log('PASS isolated CPU trials, custom size, locks and unchanged run:',completed,'duels');
