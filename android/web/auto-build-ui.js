import {styles,buildDeck} from './auto-build.js';

// Keep locks and undo tied to physical pool positions, including duplicate and golden copies.
let session;
export function openBuilder({run,character,cards,relics,dialog,modal,esc,load}){
 const signature=JSON.stringify([run.started_at,run.character,run.pool]);
 if(session?.signature!==signature)session={signature,locks:new Set(),style:styles[0]};
 const s=session,old=new Set(run.selected);
 const label=i=>esc(cards[i].name);
 const quantity=(n,type)=>n+' '+type+(n===1?'':'s');
 const list=ids=>ids.map(i=>'<li>'+label(i)+'</li>').join('');
 const button=(id,text)=>'<button type="button" data-build="'+id+'">'+text+'</button>';
 function show(){
  const options=styles.map(name=>'<option '+(name===s.style?'selected':'')+'>'+name+'</option>').join('');
  dialog('Auto Build',`<section class="auto-build">
   <div class="build-actions"><select aria-label="Strategy">${options}</select>
   ${button('locks','Lock cards ('+s.locks.size+')')}${s.undo?button('undo','Undo Auto Build'):''}</div>
   <div class="build-result" aria-live="polite">Evaluating decks…</div></section>`);
  const root=modal.querySelector('.auto-build'),output=root.querySelector('.build-result');
  root.querySelector('select').onchange=e=>{s.style=e.target.value;show()};
  let result;
  function summary(){
   const {plan,strength,weakness}=result.report;
   dialog(result.mode+' · Deck summary',`<section class="auto-build">
    <p><b>Strategy</b> ${plan}</p><p><b>Strength</b> ${strength}</p>
    <p><b>Watch for</b> ${weakness}</p></section>`);
  }
  root.onclick=e=>{
   const action=e.target.closest('[data-build]')?.dataset.build;
   if(action==='locks')lockScreen();
   if(action==='summary')summary();
   if(action==='undo'||action==='apply'&&result){
    root.querySelectorAll('button,select').forEach(b=>b.disabled=true);
    load(action==='undo'?s.undo:result.selected).then(()=>{
     s.undo=action==='undo'?null:[...old];
     if(action==='apply')summary();
    }).catch(err=>{show();modal.querySelector('.build-result').textContent=err.message});
   }
  };
  setTimeout(()=>{
   if(!root.isConnected)return;
   try{
    result=buildDeck(run,character,cards,relics,s.style,[...s.locks]);
    const next=new Set(result.selected),added=result.selected.filter(i=>!old.has(i)),removed=run.selected.filter(i=>!next.has(i));
    output.innerHTML=`<h3>${result.mode} · Strength ${result.score}/100</h3>
     <p>${result.rate}% playable starts in 1,000 sample hands · Estimates only</p>
     <p>${quantity(result.monsters,'Monster')} · ${quantity(result.spells,'Spell')} · ${quantity(result.traps,'Trap')} · ${result.extra}&nbsp;Extra</p>
     <div class="build-actions">${added.length||removed.length?button('apply','Apply Deck'):button('summary','Already selected · Summary')} ${button('cancel','Cancel')}</div>
     <details><summary>View changes · +${added.length} / −${removed.length}</summary>
     <div class="build-lists"><div>Added<ul>${list(added)}</ul></div><div>Removed<ul>${list(removed)}</ul></div></div></details>
     <details><summary>Full deck</summary><ul>${list(result.selected)}</ul></details>`;
    output.querySelector('[data-build="cancel"]').onclick=()=>modal.close();
   }catch(err){output.textContent=err.message}
  },20);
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
