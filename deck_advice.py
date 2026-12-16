"""Read-only recommendations for the solo shop and relic choices."""
from collections import Counter
import campaign as game
import content
import approved_relics as rules
import relic_affinity as affinity
import shop_rewards as rewards
import payment
import pack_odds
import random


def relic_tests(run):
    # The same matching rules apply to Auto Build and to offers outside the pool.
    import archetype_relics
    keys = list(run.get('artifacts',[]))
    if run.get('mirror_copy'):
        keys.append(run['mirror_copy'])
    if run.get('challenge_level') == -1:
        return []
    tests = []
    for key in keys:
        test = archetype_relics.weight_test(key,run)
        if callable(test):
            tests.append(test)
        groups = list(affinity.EXTRA_RULES.get(key,()))
        if test is None and key in affinity.RULES:
            groups.append(affinity.RULES[key])
        for tags,_ in groups:
            tests.append(lambda c,tags=tags:bool(affinity.card_tags(c).intersection(tags)))
    return tests


class Deck:
    def __init__(self, run):
        # Shop generation also counts Yes marks. Advice should reflect only the equipped deck.
        self.run = dict(run, card_marks={})
        self.ids = affinity.deck_cards(self.run)
        self.cards = [game.BY_ID[i] for i in self.ids.elements() if not game.is_extra(i)]
        self.monsters = [c for c in self.cards if c['data']['type'] & 1]
        self.owned = Counter(game.limit_identity(i) for i in run['pool'] if i in game.BY_ID)
        self.tags = Counter(t for c in self.cards for t in affinity.card_tags(c))
        self.roles = Counter(k for c in self.cards for k in
                             ('draw','monster_removal','spelltrap_removal','burn','stall','heal')
                             if rewards.matches(c,k))
        self.starters = sum(game.normal_starter(c['id']) for c in self.monsters)
        self.memo = {}
        self.tests = relic_tests(run)
        self.features = Counter(t for c in self.cards for t in affinity.card_weight_tags(c))

    def cards_for_sale(self, ids, owned):
        ids = {i for i in ids if i in game.BY_ID}
        weights = affinity.card_multipliers([game.BY_ID[i] for i in sorted(ids)], self.run, self.memo)
        related = self.memo.get('related', set())
        fits = {}
        for i in ids:
            card = game.BY_ID[i]
            limit = rules.card_limit(self.run, i)
            if limit is not None and owned[game.limit_identity(i)] >= limit:
                continue
            shared = sorted(set(affinity.card_weight_tags(card)).intersection(self.features))
            value = min(4,weights[i]) if shared else 0
            reason = 'Shares traits with your selected cards.'
            if shared:
                feature = max(shared,key=self.features.get)
                label = feature.partition(':')[2] if feature.startswith(('race:','attr:')) else ''
                if label:
                    reason = f'Your deck already uses {label} monsters.'
                elif feature.startswith('set:'):
                    reason = 'Shares an archetype with your selected cards.'
            if any(test(card) for test in self.tests):
                value += 3
                reason = 'Matches a relic you already own.'
            if affinity.canonical_id(i) in related:
                value += 4
                reason = 'Links directly to a card in your deck.'
            elif self.roles['burn'] >= 2 and rewards.matches(card,'burn'):
                value += 3
                reason = 'Adds direct damage to your burn plan.'
            elif self.tags['high_def'] >= 3 and 'high_def' in affinity.card_tags(card):
                value += 2
                reason = 'Reinforces your defensive line.'
            for key, label in [('draw','draw power'), ('monster_removal','monster removal'),
                               ('spelltrap_removal','Spell and Trap removal')]:
                if rewards.matches(card,key):
                    scarce = self.roles[key] < max(2,len(self.cards)/12)
                    value += 4 if scarce else 2
                    reason = ('You have little ' if scarce else 'Adds more ') + label + '.'
                    break
            if game.normal_starter(i) and self.starters < len(self.cards)*.3:
                value += 2 + min(1,max(card.get('atk') or 0,card.get('defense') or 0)/2000)
                reason = 'You could use more early summons.'
            if game.is_extra(i) and affinity.canonical_id(i) not in related:
                continue
            if card['data']['type'] & 1 and (card.get('level') or 0) >= 7 and not game.is_extra(i):
                if self.tags['level:high'] >= len(self.cards)*.2 and not rules.has(self.run,'cursed_anime_rule_3'):
                    value -= 2
            if value >= 2:
                fits[i] = (value,reason)
        return fits

    def relic(self, key, match):
        specific, hits = match
        info = content.ART_INFO.get(key,{})
        tag = info.get('tag')
        n = len(self.cards)
        m = len(self.monsters)
        walls = self.tags['high_def']
        high = self.tags['level:high']
        burn = self.roles['burn']
        spells = sum(bool(c['data']['type'] & 2) for c in self.cards)
        low_lp = self.run.get('lp',8000) < 3000
        if specific:
            score = min(9,3+hits) if hits else -2
            why = f'Matches {hits} selected card{"s" if hits != 1 else ""}.'
        elif info.get('effect') == 'opening' or key == 'destiny_draw':
            score,why = 7,'More opening options help you find playable cards.'
        elif tag == 'healing' and low_lp:
            score,why = 6,'Your LP are low heading into the next duel.'
        elif tag == 'offense' and m >= n*.45:
            score,why = 4,'Your deck leans on monsters for pressure.'
        elif tag == 'defense' and (walls >= 3 or self.roles['stall'] >= 2):
            score,why = 4,'Supports your defensive cards.'
        else:
            score,why = 2,'General utility. No strong deck match detected.'

        # Rate both sides of common shadow bargains. The full terms stay visible beside the hint.
        shadow = key.removeprefix('cursed_')
        if key.startswith('cursed_'):
            duplicates = sum(self.ids.values())-len({game.limit_identity(i) for i in self.ids})
            normal = self.tags['normal']
            attack = sum((c.get('atk') or 0)>=1600 for c in self.monsters)
            tradeoffs = {
                'singleton_pact': (6-duplicates*2, f'{duplicates} duplicate copies would have to come out.'),
                'giants_oath': (high*2-(m-high)*.5, f'Boosts {high} high-level monsters but hurts your smaller ones.'),
                'ashen_nursery': (self.tags['level:low']-high, 'Favors small monsters over tribute monsters.'),
                'commoners_chain': (normal-(m-normal), f'{normal} of your {m} monsters are Normal Monsters.'),
                'iron_silence': (normal-(m-normal)*2, 'Negating effects is costly for effect-heavy decks.'),
                'shield_bash': (walls*1.5-attack*.4, f'{walls} high-DEF monsters could turn defense into pressure.'),
                'brittle_armor': (walls-attack*.4, 'Trades attack power for a stronger defense.'),
                'cracked_sword': (attack-walls, 'Favors attacking over defending.'),
                'zombies_bargain': (attack-self.roles['heal']*3, 'Rewards attackers but shuts off LP gain.'),
                'blood_crown': (attack-(6 if low_lp else 1), 'Boosts your attackers at a recurring LP cost.'),
                'reversed_remedy': (2-3*(burn+self.roles['heal']), 'Reverses effect damage and healing.'),
                'defense_proficiency': (burn+walls-attack*.5, 'Buys time but cuts your battle damage.'),
                'anime_rule_3': (high*2-m*.4, f'{high} high-level monsters could bypass tributes.'),
                'fusion_fever': (self.tags['fusion']*2-high, 'Favors Fusion plays over tribute summons.'),
                'spell_sanctuary': (spells*.7, f'Changes the timing of your {spells} Spells.'),
                'trapbound_idol': (self.tags['trap_monster']*2-spells, 'Protects Trap Monsters but taxes every Spell.'),
                'blood_toll': (-4 if low_lp else 2, 'Future spending will come out of your LP.'),
                'heartstrings': (self.roles['heal']*2, 'Turns LP recovery into monster boosts.'),
                'berserkers_pact': (attack-self.tags['flip']*3, 'Extra attacks cost you the ability to Set monsters.'),
                'speed_duelist': (attack-self.roles['stall']*3, 'Pays off if you can finish duels quickly.'),
            }
            score,why = tradeoffs.get(shadow,(score,why))
        return score,why


def suggest(run, request, profile):
    deck = Deck(run)
    if not deck.cards:
        return []
    source = request['source']
    if source in ('cursed_offer','relic_offer'):
        keys = (run.get(source) or {}).get('options',[])
        matches = affinity.details(keys,deck.run)
        ranked = [(key,*deck.relic(key,matches[key])) for key in keys]
        if not ranked:
            return []
        key,score,reason = max(ranked,key=lambda row:row[1])
        return [dict(key=key,reason=reason,weak=score<=2)]

    shop = run.get('shop',[])
    cart = set(request.get('cart',[]))
    visible = set(request.get('visible',[]))
    spent = 0
    owned = deck.owned.copy()
    one = rules.has(run,'cursed_cursed_restock')
    blocked = False
    def reserve(item):
        nonlocal spent,blocked
        spent += item['price']
        blocked |= one and not item.get('greed')
        if item['kind']=='single':
            owned.update(game.limit_identity(i) for i in item.get('bundle') or [item['id']])
    for i,item in enumerate(shop):
        if i in cart and not item.get('sold'):
            reserve(item)
    stock = {i:x for i,x in enumerate(shop) if i in visible-cart and not x.get('sold')
             and not rules.restock_locked(run,x) and payment.can_pay(run,spent+x['price'])}
    matches = affinity.details([x['id'] for x in stock.values() if x['kind']=='artifact'],deck.run)
    odds = {}
    ids = set()
    for i,x in stock.items():
        if x['kind']=='pack' and x['id'] in content.PACK_BY_ID:
            odds[i] = {r['id']:r['chance'] for r in pack_odds.inspect_pack(x['id'],profile)
                       if not r.get('locked') and r['chance']>0}
            ids.update(odds[i])
        elif x['kind']=='single':
            ids.update(x.get('bundle') or [x['id']])

    # The mobile/web client applies the same physical-card planner as Auto Build.
    # Keep payment, unlocks, pack inclusion odds and relic scoring authoritative here.
    if request.get('preview'):
        budget = (run['lp']-1)//payment.LP_PER_COIN if payment.in_lp(run) else run['gold']
        relics = {i:deck.relic(x['id'],matches[x['id']]) for i,x in stock.items() if x['kind']=='artifact'}
        import challenge_levels
        opening = 1 if rules.has(run,'rulebook') else 5+game.amount(run,'opening')
        hand = challenge_levels.curse_opening_hand(run,rules.opening(run,opening))
        candidates = ids.union(run['pool'])
        # Independent preview stream. Never consume the campaign RNG or inspect future pulls.
        samples = {}
        for i in odds:
            pid = stock[i]['id']
            try:
                draw = game.pack_sampler(pid,profile)
                rng = random.Random(f"preview/{pid}/{run.get('round',0)}")
                rolls = [draw(rng) for _ in range(8)]
                if all(cid in odds[i] for roll in rolls for cid in roll):
                    samples[i] = rolls
            except ValueError:
                continue
        return dict(stock=list(stock), odds=odds, samples=samples, fits=deck.cards_for_sale(ids,owned), hand=hand,
                    affinity={i:sum(bool(t(game.BY_ID[i])) for t in deck.tests) for i in candidates if i in game.BY_ID},
                    identities={i:game.limit_identity(i) for i in ids.union(run['pool']) if i in game.BY_ID},
                    budget=budget-spent, relics=relics, one=one, blocked=blocked)

    # Greedy shortlist. Reprice the remaining choices after each pick, without buying or opening anything.
    result = []
    fits = deck.cards_for_sale(ids,owned)
    while stock and len(result)<3:
        choices = []
        for i,x in stock.items():
            if (blocked and not x.get('greed')) or not payment.can_pay(run,spent+x['price']):
                continue
            if x['kind']=='artifact':
                value,why = deck.relic(x['id'],matches[x['id']])
            elif x['kind']=='single':
                value,why = max((fits.get(cid,(0,'')) for cid in x.get('bundle') or [x['id']]))
            elif i in odds:
                good = [(p,fits[cid][0]) for cid,p in odds[i].items() if cid in fits and fits[cid][0]>=4]
                value = min(9,sum(p*v for p,v in good)*.55)
                why = f'About {sum(p for p,_ in good):.1f} strong fits per pack on average. Pulls vary.'
            else:
                continue  # Collection-only decks and unknown mod items do not have a known run benefit.
            if value>2:
                choices.append((value/(10+x['price'])**.5,i,why))
        if not choices:
            break
        _,index,why = max(choices)
        chosen = stock.pop(index)
        reserve(chosen)
        if chosen['kind']=='single':
            for cid in list(fits):
                limit = rules.card_limit(run,cid)
                if limit is not None and owned[game.limit_identity(cid)] >= limit:
                    del fits[cid]
        result.append(dict(index=index,reason=why))
    return result
