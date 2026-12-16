"""Cross-check seeded solo builds against the campaign's own legal-deck validator."""
import json
import random
from pathlib import Path
import subprocess
import sys
from unittest.mock import patch

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root))
import campaign as game
import content
import storage

runs = []
profile = dict(storage.profile(), unlocked=list(content.PLAYABLE_IDS))
with patch.object(storage, 'profile', return_value=profile), patch.object(storage, 'write'), patch.object(game, 'save'):
    for character in content.PLAYABLE_IDS:
        for seed in range(6):
            run = game.new_run(character, rng=random.Random(1000*character+seed))
            if not content.fixed_deck(run):
                runs.append(run)

script = """
import {readFileSync} from 'node:fs';
import {deckMinimum} from './android/web/deck-minimum.js';
import {buildDeck,styles} from './android/web/auto-build.js';
const {cards,characters}=JSON.parse(readFileSync('android/web/content.json'));
const byId=new Map(cards.map(c=>[c.id,c]));
const runs=JSON.parse(readFileSync(0,'utf8'));
let expanded=0;
const sizes=new Set();
const results=runs.map(r=>styles.map(style=>{
 const pool=r.pool.map(id=>byId.get(id));
 try{
  const {selected,extra}=buildDeck(r,characters[r.character],pool,{},style);
  if(new Set(selected).size!==selected.length)throw Error('A pool index was selected twice');
  if(selected.length-extra>deckMinimum(r,characters[r.character]))expanded++;
  sizes.add(selected.length-extra);
  return selected;
 }catch(e){
  if(style!==styles[0]&&e.message.startsWith('Too few matching cards'))return null;
  throw Error('Character '+r.character+', '+style+': '+e.message);
 }
}));
console.error('Larger than minimum:',expanded,'Main Deck sizes:',Array.from(sizes).sort((a,b)=>a-b));
console.log(JSON.stringify(results));
"""
result = subprocess.run(['node','--input-type=module','-e',script], cwd=root,
                        input=json.dumps(runs), text=True, stdout=subprocess.PIPE, check=True)
tested = 0
for run, candidates in zip(runs, json.loads(result.stdout), strict=True):
    for selection in candidates:
        if selection is None:
            continue
        error = game.validate(dict(run,selected=selection))
        assert not error, (run['character'], error)
        tested += 1
print(f'PASS {tested} legal decks from {len(runs)} editable solo starts, all nine options attempted')
