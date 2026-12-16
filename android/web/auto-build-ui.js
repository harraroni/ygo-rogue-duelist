import {styles,styleDescriptions,buildDeck} from './auto-build.js';
import {deckMinimum,deckMaximum} from './deck-minimum.js';

// Keep locks and undo tied to physical pool positions, including duplicate and golden copies.
let session;
export function openBuilder({run,character,cards,relics,dialog,modal,esc,load,content}){
 const signature=JSON.stringify([run.started_at,run.character,run.pool]);
 if(session?.signature!==signature)session={signature,locks:new Set(),style:styles[0],prefs:{sizeMode:"Automatic",risk:"Balanced",combos:true,avoid:true,relicPriority:true,customSize:deckMinimum(run,character)}};
 const s=session,old=new Set(run.selected);
 const label=i=>esc(cards[i].name);
 const quantity=(n,type)=>n+' '+type+(n===1?'':'s');
 const list=ids=>ids.map(i=>'<li>'+label(i)+'</li>').join('');
 const button=(id,text)=>'<button type="button" data-build="'+id+'">'+text+'</button>';
 function show(){
  const options=styles.map(name=>'<option value="'+esc(name)+'" '+(name===s.style?'selected':'')+'>'+esc(name)+'</option>').join('');
  const description=mode=>'<p class="style-description">'+esc(styleDescriptions[mode])+'</p>';
  const prefs=s.prefs;
  const select=(key,choices)=>'<select name="'+key+'">'+choices.map(t=>'<option '+(t===prefs[key]?'selected':'')+'>'+t+'</option>').join('')+'</select>';
  const toggle=(key,label)=>'<label><input type="checkbox" name="'+key+'" '+(prefs[key]?'checked':'')+'> '+label+'</label>';
  dialog('Auto Build',`<section class="auto-build">
   <div class="build-actions"><select aria-label="Strategy" aria-describedby="playstyle-help">${options}</select>
   ${button('locks','Lock cards ('+s.locks.size+')')}${s.undo?button('undo','Undo Auto Build'):''}</div>
   <div id="playstyle-help">${description(s.style)}</div>
   <details class="build-settings" ${s.expanded?'open':''}><summary>Advanced options</summary>
    <label>Deck size ${select('sizeMode',['Automatic','Minimum','Custom'])}</label>
    ${prefs.sizeMode==='Custom'?'<label>Main Deck cards <input type="number" name="customSize" min="'+deckMinimum(run,character)+'" max="'+deckMaximum(run,character)+'" value="'+prefs.customSize+'"></label>':''}
    <label>Consistency ${select('risk',['Reliable','Balanced','Risky'])}</label>
    ${toggle('relicPriority','Prioritise relic synergy')}${toggle('combos','Prioritise combinations')}${toggle('avoid','Avoid unsupported spells and traps')}
   </details>
   <div class="build-result" aria-live="polite">Evaluating decks…</div></section>`);
  const root=modal.querySelector('.auto-build'),output=root.querySelector('.build-result');
  root.querySelector('select').onchange=e=>{stop();s.style=e.target.value;show()};
  const panel=root.querySelector('.build-settings');
  panel.ontoggle=()=>{if(panel.isConnected)s.expanded=panel.open};
  panel.onchange=({target:t})=>{
   if(!t.name)return;
   prefs[t.name]=t.type==='checkbox'?t.checked:t.type==='number'?Number(t.value):t.value;
   stop();s.expanded=true;show();
  };
  let result;
  let worker,timer;
  function stop(){
   clearTimeout(timer);worker?.terminate();worker=null;
   modal.removeEventListener('close',stop);
  }
  const abort=()=>{stop();if(root.isConnected)preview()};
  function trials(){
   if(worker||!result)return;
   const original=result;
   output.innerHTML='<p>Preparing CPU matches…</p>'+button('stop','Stop testing');
   try{
    worker=new Worker(new URL('./deck-trial-worker.js',import.meta.url),{type:'module'});
    modal.addEventListener('close',stop,{once:true});
    const current=worker;
    timer=setTimeout(()=>{stop();preview('Trials timed out. Kept your original preview.')},45000);
    worker.onerror=()=>{if(current!==worker)return;stop();preview('Trials unavailable. Kept your original deck preview.')};
    worker.onmessage=async ({data})=>{
     if(current!==worker)return;
     if(!root.isConnected){stop();return}
     if(data.ready){
      try{
       const {loadDuelResources}=await import('./engine.js');
       const resources=await loadDuelResources();
       if(current!==worker)return;
       current.postMessage({run,character,cards,relics,style:s.style,locks:[...s.locks],settings:prefs,baseline:result,
        resources,catalog:content.cpuDecks,allCards:[...content.cards,...content.tokenCards]});
      }catch(e){if(current===worker){stop();preview('Could not load practice duels. Kept your original preview.')}}
      return;
     }
     if(data.done){output.querySelector('p').textContent='CPU matches · '+data.done+' / '+data.total;return}
     stop();result=data.result||original;preview(data.notice);
    };

   }catch(e){stop();preview('Could not start trials. Kept your original preview.')}
  }
  function metrics(){
   return '<p>'+ (result.monsters+result.spells+result.traps)+' Main · '+result.extra+' Extra</p><p>'+result.rate+'% reliable starts'+
    (result.synergy==null?'':' · '+result.synergy+'% synergy')+'<br><small>Estimates from 1,000 hands and deck support</small></p>';
  }
  function breakdown(){
   const m=result.metrics;
   return '<details><summary>Deck ratings</summary><p>Offense '+m.offense+' · Defense '+m.defense+
    '<br>Resources '+m.resources+' · Recovery '+m.recovery+'<br>Dead-card risk '+m.risk+
    '</p><small>Estimated scores out of 100. Lower risk is better.</small></details>';
  }
  function summary(){
   const line=key=>{
    const text=result.report[key],name=result.report.names[key];
    return name?'<strong class="hint-card">'+esc(name)+'</strong>'+esc(text.slice(name.length)):esc(text);
   };
   dialog(result.mode+' · Deck summary',`<section class="auto-build deck-summary">
    ${description(result.mode)}
    ${metrics()}<p><b>Strategy</b> ${line('plan')}</p><p><b>Strength</b> ${line('strength')}</p>
    <p><b>Watch for</b> ${line('weakness')}</p>${breakdown()}</section>`);
  }
  root.onclick=e=>{
   const action=e.target.closest('[data-build]')?.dataset.build;
   if(action==='trials')trials();
   if(action==='stop')abort();
   if(action==='locks'){stop();lockScreen()}
   if(action==='summary')summary();
   if(action==='undo'||action==='apply'&&result){
    stop();root.querySelectorAll('button,select,input').forEach(b=>b.disabled=true);
    load(action==='undo'?s.undo:result.selected).then(()=>{
     s.undo=action==='undo'?null:[...old];
     if(action==='apply')summary();
    }).catch(err=>{show();modal.querySelector('.build-result').textContent=err.message});
   }
  };
  setTimeout(()=>{
   if(!root.isConnected)return;
   try{
    result=buildDeck(run,character,cards,relics,s.style,[...s.locks],prefs);
    preview();
   }catch(err){output.textContent=err.message}
  },20);
  function preview(notice=''){
    const t=result.trials;
    const next=new Set(result.selected),added=result.selected.filter(i=>!old.has(i)),removed=run.selected.filter(i=>!next.has(i));
    output.innerHTML=`<h3>${result.mode} · Strength ${result.score}/100</h3>
     ${result.mode!==s.style?description(result.mode):''}
     ${metrics()}
     <p>${quantity(result.monsters,'Monster')} · ${quantity(result.spells,'Spell')} · ${quantity(result.traps,'Trap')}</p>
     <div class="build-actions">${added.length||removed.length?button('apply','Apply Deck'):button('summary','Already selected · Summary')} ${button('cancel','Cancel')}</div>
     <details><summary>View changes · +${added.length} / −${removed.length}</summary>
     <div class="build-lists"><div>Added<ul>${list(added)}</ul></div><div>Removed<ul>${list(removed)}</ul></div></div></details>
     <details><summary>Full deck</summary><ul>${list(result.selected)}</ul></details>
     ${breakdown()}
     ${notice?'<p>'+esc(notice)+'</p>':''}
     ${t?'<p>Compared '+t.count+' builds · '+(t.changed?'Switched from '+t.initial+' to '+t.wins+' points':'Kept the original at '+t.wins+' points')+' in '+t.games+' games against Tier '+t.tier+' CPUs. Draws count half.</p>':button('trials','Test against CPU')}
     <small class="trial-hint">Up to 18 practice duels. Both sides start with 8,000 LP and no relics. Your run is unchanged.</small>`;
    output.querySelector('[data-build="cancel"]').onclick=()=>modal.close();
  }
 }
 function lockScreen(){
  dialog('Lock cards',`<section class="auto-build"><div class="build-actions">
   ${button('done','Preview')}${button('clear','Clear locks')}<input placeholder="Find a card" aria-label="Find a card"></div>
   <p>Checked copies stay in every build for this pool. ★ marks your current deck.</p>
   <div class="build-locks"></div></section>`);
  const root=modal.querySelector('.auto-build'),input=root.querySelector('input'),rows=root.querySelector('.build-locks');
  function refresh(){
   const order=new Set([...s.locks,...old,...cards.keys()]);
   rows.innerHTML=[...order].filter(i=>cards[i].name.toLowerCase().includes(input.value.toLowerCase())).map(i=>
    `<label><input type="checkbox" value="${i}" ${s.locks.has(i)?'checked':''}> ${old.has(i)?'★ ':''}${label(i)}</label>`).join('');
  }
  input.oninput=refresh;
  rows.onchange=e=>s.locks[e.target.checked?'add':'delete'](+e.target.value);
  root.querySelector('[data-build="done"]').onclick=show;
  root.querySelector('[data-build="clear"]').onclick=()=>{s.locks.clear();refresh()};
  refresh();
 }
 show();
}
