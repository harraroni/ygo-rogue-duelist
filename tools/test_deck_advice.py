"""Run with python3 tools/test_deck_advice.py. No profile or save writes."""
from copy import deepcopy
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import campaign as g
from deck_advice import suggest

dragon = g.BY_NAME['Blue-Eyes White Dragon']['id']
pot = g.BY_NAME['Pot of Greed']['id']
hole = g.BY_NAME['Dark Hole']['id']


class AdviceTest(unittest.TestCase):
    def setUp(self):
        self.run = dict(character=0, round=1, artifacts=[], gold=60, lp=8000,
                        pool=[dragon]*3+[pot], selected=[0,1,2],
                        shop=[dict(kind='single',id=pot,price=15),
                              dict(kind='single',id=hole,price=20),
                              dict(kind='artifact',id='dragon',price=40),
                              dict(kind='pack',id='EN-LOB',price=35)])

    def test_damage_sources_and_starters(self):
        from deck_advice import Deck
        names = ['Spear Dragon', 'Card of Demise', 'Magic Cylinder', 'Ookazi',
                 'Armor Exe', 'Nuvia the Wicked', 'Boar Soldier']
        deck = Deck(dict(self.run, pool=[g.BY_NAME[n]['id'] for n in names],
                         selected=list(range(len(names)))))
        self.assertEqual(deck.roles['burn'], 2)
        self.assertEqual(deck.starters, 1)

    def picks(self, visible=(0,1,2,3), cart=()):
        before = deepcopy(self.run)
        result = suggest(self.run,dict(source='shop',visible=visible,cart=cart),{})
        self.assertEqual(before,self.run)
        return [r['index'] for r in result]

    def test_late_recovery(self):
        from deck_advice import Deck
        def score(key, **changes):
            run = dict(self.run, round=6, lp=1300)
            run.update(changes)
            return Deck(run).relic(key, (False,0))[0]
        self.assertGreater(score('ankh'), score('scarab'))
        self.assertGreater(score('phoenix_rebirth'), score('cursed_blood_crown'))
        self.assertLessEqual(score('scarab', round=8), 0)
        self.assertLessEqual(score('ankh', artifacts=['cursed_glass_treasury']), 0)
        self.assertLessEqual(score('spring', artifacts=['cursed_reversed_remedy']), 0)
        self.assertLessEqual(score('spring', artifacts=['cursed_zombies_bargain']), 0)

    def test_final_act_tradeoffs(self):
        from deck_advice import Deck
        late = Deck(dict(self.run, round=6, lp=1800))
        mid = Deck(dict(self.run, round=3, lp=1800))
        for key in ('cursed_golden_grave', 'cursed_blood_toll', 'cursed_blind_fortune'):
            self.assertLess(late.relic(key, (False,0))[0], mid.relic(key, (False,0))[0])
        healthy = Deck(dict(self.run, round=6, lp=8000))
        self.assertGreater(healthy.relic('cursed_premature_triumph', (False,0))[0],
                           late.relic('cursed_premature_triumph', (False,0))[0])
        offer = dict(self.run, round=6, lp=1800, cursed_offer=dict(options=['cursed_golden_grave','cursed_warriors_vow']))
        self.assertEqual(suggest(offer,dict(source='cursed_offer'),{})[0]['key'], 'cursed_warriors_vow')

    def test_budget_and_sold(self):
        self.run['shop'][0]['sold'] = True
        self.assertEqual(set(self.picks([0,1,2])),{1,2})
        self.assertEqual(self.picks([0,1,2],cart=[2]),[1])
        self.run['gold'] = 59
        self.assertEqual(self.picks([0,1,2],cart=[2]),[])
        self.assertEqual(self.picks([]),[])

    def test_payment_and_restock(self):
        self.run.update(artifacts=['cursed_blood_toll'],lp=150)
        self.assertEqual(self.picks(),[])
        self.run['lp'] = 151
        self.assertEqual(self.picks(),[0])
        self.run.update(artifacts=['cursed_cursed_restock'])
        self.assertEqual(len(self.picks()),1)
        self.assertEqual(self.picks(cart=[0]),[])
        self.run['restock_bought'] = True
        self.assertEqual(self.picks(),[])

    def test_collection_and_limits(self):
        self.run['shop'].append(dict(kind='deck',id=10,price=1))
        self.run['artifacts'] = ['cursed_singleton_pact']
        self.assertEqual(self.picks([0,4]),[])
        self.run['selected'] = []
        self.assertEqual(self.picks(),[])

    def test_selected_only_and_choices(self):
        self.run.update(cursed_offer=dict(options=['cursed_singleton_pact','cursed_giants_oath']),
                        relic_offer=dict(options=['dragon','ankh']))
        self.assertEqual(suggest(self.run,dict(source='cursed_offer'),{})[0]['key'],'cursed_giants_oath')
        self.assertEqual(suggest(self.run,dict(source='relic_offer'),{})[0]['key'],'dragon')
        self.run.update(selected=[3],card_marks={str(dragon):1})
        self.assertEqual(suggest(self.run,dict(source='relic_offer'),{})[0]['key'],'ankh')

    def test_planner_snapshot(self):
        request = dict(source='shop',visible=[0,1,2,3],cart=[0],preview=True)
        before = deepcopy(self.run)
        with patch('pack_odds.inspect_pack',return_value=[dict(id=pot,chance=.75),dict(id=hole,chance=.5,locked=True)]):
            data = suggest(self.run,request,{})
        self.assertEqual(data['budget'],45)
        self.assertEqual(data['stock'],[1,2,3])
        self.assertEqual(data['odds'],{3:{pot:.75}})
        self.assertIn(2,data['relics'])
        self.assertEqual(data['identities'][dragon],g.limit_identity(dragon))
        self.assertEqual(before,self.run)
        self.run.update(artifacts=['cursed_blood_toll','cursed_cursed_restock'],lp=350)
        data = suggest(self.run,request,{})
        self.assertTrue(data['blocked'])
        self.assertEqual(data['budget'],19)

    def test_whole_pack_preview(self):
        import random
        request = dict(source='shop',visible=[3],cart=[],preview=True)
        state = random.getstate()
        rolls = suggest(self.run,request,{})['samples'][3]
        self.assertEqual(rolls,suggest(self.run,request,{})['samples'][3])
        self.assertEqual(state,random.getstate())
        self.assertEqual(len(rolls),8)
        for roll in rolls:
            self.assertEqual(len(roll),9)
            self.assertEqual(len(set(map(g.print_identity,roll))),9)

    def test_pack_odds(self):
        with patch('pack_odds.inspect_pack',return_value=[dict(id=pot,chance=1,locked=True)]):
            self.assertEqual(self.picks([3]),[])
        with patch('pack_odds.inspect_pack',return_value=[dict(id=pot,chance=1)]):
            self.assertEqual(self.picks([3]),[3])


if __name__=='__main__':
    unittest.main()
