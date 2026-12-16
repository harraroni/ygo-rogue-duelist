import {MobileDuel} from './duel.js';
import {candidates,compareDecks} from './deck-trials.js';

self.onmessage=async ({data})=>{
 try{
  const list=candidates(data);
  if(list.length===1){postMessage({notice:'Only one distinct build was available.'});return}
  const engine=await new MobileDuel(data.allCards).init(data.resources);
  const result=compareDecks(engine,list,data.catalog,data.run.round||0,
   (done,total)=>postMessage({done,total}));
  postMessage({result});
 }catch(e){postMessage({notice:'Trial unavailable. Your original preview is ready.'})}
};
// Module imports must finish before the page posts the first job.
postMessage({ready:true});
