# Auto Build summon and effect audit

The builder checks the selected cards before showing a result. It can add missing pieces from the collection while there is room. A locked card with no supported route produces an error. Unsupported optional cards are skipped. A player can still build manually.

## Catalogue audit

The stock campaign contains 2,137 era entries and 7 custom cards. The 2,144 distinct IDs comprise 1,397 monsters, 442 spells and 305 traps. The campaign uses the cutoff and exceptions in `data/content-era.json`. No cards were added or removed.

[Open the per-card audit](card-audit.csv). The audit attempts each card alone and then in a stock pool with three physical copies of each card, no relics, a 60-card Main Deck ceiling and a 15-card Extra Deck ceiling. It checks the resulting package again using only those selected copies. The test isolates prerequisites, so minimum deck size is checked separately in the campaign suite.

| Result | Cards | Meaning |
| --- | ---: | --- |
| Rule checked | 751 | A planner rule or target weighting applies. This can be a preference, such as a Field Spell with few beneficiaries. |
| Contextual | 817 | The text mentions circumstances such as an opponent action, a cost or the Graveyard. These flags alone do not force deck inclusions. |
| No dependency detected | 575 | No dependency rule or contextual pattern matched. |
| Unresolved | 1 | Amphibious Bugroth lacks Defender of the Sea in the standard pool. |

This is an automated structural audit with targeted checks of card wording. A pass does not establish that every effect works under every board state. Dark Scorpion Combination uses an older name for Cliff in its text. The rule uses the actual catalogue name.

## Card effects

The CSV records printed effects, script filenames, duel API calls, effect codes and warnings. The audit checks 1,558 scripts and 586 normal monsters without scripts. It cross-checks the damage list against script calls, separating seven controller-only cases. It also checks deck discards against reviewed exceptions. The 115 potential damage sources and 19 deck depletion sources include conditional effects. Timing, who controls the card, opponent actions and the state of the field can still matter.

Burn excludes piercing, reflected battle damage and prevention. Deck Out distinguishes forced draws and opposing deck removal from hand discard. Both styles need two qualifying physical cards in the selected Main Deck. Highly situational effects such as a specific opposing discard trigger receive less weight. The 12 Union monsters require compatible partners, with an exception for Y-Dragon Head used to make YZ-Tank Dragon. Armor Exe needs a counter source. A source in the deck does not guarantee counters at both Standby Phases.

## Deck size and suggestions

Automatic starts with the best compact candidate found. It scores expansions against the cost of diluting the deck. The usual search ranges are 20–26, 30–38 and 40–50. Extra draw relics, self-discard from the deck, large opening hands and slower play can raise the expansion window to 14 extra cards. A complete package or locked cards can exceed those ranges within the legal cap. Expansion skips cards whose identified optional effects have no support. The initial legal deck can still use a monster for its stats alone. The search is greedy and can miss combinations. Minimum and Custom enforce exact Main Deck sizes. Turning off the spell and trap filter relaxes the new target checks while preserving mandatory summon checks.

Every style tries monster targets of 40%, 50% and 60%. Identical selections share the same opening-hand sample. Best Available scores evidence for each style in the selected cards, including links between themed cards. A shared Attribute alone gives no archetype bonus. Below 5,000 LP, the builder increasingly favours common battle protection and sturdy starters.

The builder gives extra weight to efficient attackers, removal and selected combat effects. When choosing additional cards, it discounts repeated situational effects, support cards and expensive summons. This affects ranking only. Locks and required materials still follow the normal copy limits.

The summary uses only the final selection, including the Extra Deck. Each section can highlight one card. It avoids repeating the same card or pairing cards that name each other. Hints draw on printed stats, selected card effects and deck composition. They omit material lists and play sequences. A deck-wide observation fills in when there is no suitable card to highlight.

A playable start is a heuristic based on 1,000 deterministic hands drawn without replacement. It checks starters, answers, costly summons and several target and material conditions. Synergy measures target coverage and matching references among dependent cards. Neither figure predicts win rate.

Cyan ranks show the last shop suggestion. Checking or unchecking an item preserves the numbers. Press Suggest again to account for the updated cart and remaining budget. A stock change resets the list. Sold or locked items lose their badges.

The shop uses the same planner, plus the campaign’s prices, purchase restrictions, pack odds and relic scores. It considers available singles, affordable pairs, bundles and items already in the cart. It checks whether an existing card can be spared and recognises support in the unused collection. Recommendations do not purchase items. Pack ranking starts with individual inclusion chances. Before recommending a pack, the shop tests eight independent samples using the actual pack generator and an isolated random stream. Each rebuild holds the baseline style and Main Deck size fixed. The shop counts samples with a newly selected card, reports the average number selected and discounts packs that often miss. This does not predict the next pull. Where samples or a legal baseline are unavailable, the fallback uses the largest individual fit probability as a lower bound for any potential fit.

The shop rebuilds before and after shortlisted single-card purchases and pairs, checking up to four options per step. It requires a selected physical copy from each item, then looks for improved utility or a new Extra Deck route. Deals later in the basket need stronger evidence. Forecasts use Best Available with default settings. The shop rechecks suggested singles and pairs after later additions. For a mixed basket it requires the singles to survive at least three of four sampled rebuilds. An unopened cart pack without samples defers single recommendations until it is opened. A different strategy, manual locks or opening a pack can change the result.

Optional monster effects are scored separately from legal summons. The builder discounts unsupported searches, discard costs, Counter Traps and field requirements. This coverage is not exhaustive. Ratings for offense, defense, recovery, resources and dead-card risk are relative indices. The opening measure looks for a useful starter and follow-up rather than a win.

### Late-game survival and preview speed

From the fourth duel onward, Auto Build gives more weight to attack protection, removal and recovery. This increases after the second boss. Low LP also reduces the appeal of costly attacks and upkeep. Healing bonuses take Zombie’s Bargain and Reversed Remedy into account. Shop advice distinguishes immediate LP, survival at lethal damage and healing after a victory. It discounts post-victory healing before the ninth duel.

Automatic sizing checks the chosen deck again for repeated draws, excavation and attack restrictions that block its own threats. At risk, it can add up to four supported cards without lowering the estimated reliable start rate by more than three percentage points from the first expansion. The deck limit still applies. Minimum and Custom bypass this step. The summary can flag the risk even when no suitable replacement is available.

After the second boss, a player below 3,000 LP gets more cautious advice on shadow relics that weaken defenders, reduce opening options or cost LP. A healthier run retains the usual scoring.

The opening-hand sampler reuses only the shuffled slot indices for a given deck and hand size. It recomputes card properties and dependencies for each deck. Shop forecasts and offer evaluations are local to a single Suggest request. Unopened packs share a deterministic inventory, but still receive separate random pack trials. Mixed baskets can stop early as soon as the three-of-four retention test is decided.

## Optional CPU trials

Select **Test against CPU** on a preview. A separate worker compares up to three distinct legal candidates, giving each six games against three tier-appropriate opponents with both seats represented. A win earns one point, a draw half a point, and ties favour the initial choice. A challenger needs a two-point lead and must stay within five ranking points and eight percentage points of the original opening-hand estimate. The same random seeds are used for each candidate. Games are neutral with 8,000 LP and no campaign passives. The recommendation can differ from a live campaign. Cancel, timeout or an incomplete trial leaves the original preview intact. No practice outcome is submitted to the campaign.

## Coverage

| Family | Checks and limits |
| --- | --- |
| Fusion | Named materials, repeated physical copies, generic Dragons, contact recipes, nested Fusions, Fusion Gate, Polymerization and selected relics. In the stock catalogue, Amphibious Bugroth lacks Defender of the Sea. The normal recipe is skipped. |
| Ritual | Named or randomized pairing, DARK and EARTH exact sums, minimum tribute Levels and relic exceptions. A monster cannot tribute itself. |
| Tribute and Special Summons | Starter counts, named monsters, equip prerequisites, several Level chains, Toon World, graveyard attributes and monster types. |
| Xyz | Common printed counts, Levels and type or attribute filters. No rank-up routes. |
| Synchro | One Tuner plus matching non-Tuners with the exact total Level. No multi-Tuner or variable-Level effects. |
| Link | Direct materials matching the rating, minimum count, traits and different names where specified. No reuse of a lower Link and its materials. |
| Pendulum | Ordinary Main Deck monsters can still be Normal Summoned. Compulsory Pendulum Summons are skipped. Scale effects are outside the model. |
| Support | Selected named spells and traps, Ritual and Fusion support, Destiny Board, Exodia and Sarcophagi. Incidental references in effect text do not automatically require a card. |

Xyz, Synchro, Link and Pendulum tests use synthetic cards. These checks do not add new cards, change import support or implement duel mechanics. The material checks follow the general conventions in [Konami's rulebook](https://img.yugioh-card.com/en/downloads/rulebook/SD_RuleBook_EN_10.pdf) and the game's own card and relic text.

## Reproduction

Run from the repository root after generating Android content.

- `node android/audit_cards.mjs` regenerates the per-card audit.
- `node android/test_support.mjs` checks target matching, automatic and exact sizes, shopping pairs, spare cards, budgets, pack estimates and limits.
- `python3 tools/test_deck_advice.py` checks read-only shop data, cart costs, unlocks and relic choices.
- `node android/test_auto_build.mjs` covers strategies, locks, copy limits, incomplete collections and final deck selection.
- `node android/test_deck_requirements.mjs` covers 78 Fusion recipes, 20 Ritual Monsters, 22 Ritual Spells, 60 restricted monsters in isolation and additional fixtures.
- `python3 tools/test_auto_build_campaign.py` exercises six seeded starts per character, excluding fixed decks. All 204 editable starts produced a Best Available result. Of 1,836 attempts, the campaign validator accepted 1,508 generated decks. Of these, 1,432 exceeded the minimum and sizes ranged from 20 to 31. The remaining 328 were unavailable specialist styles with too few matching cards.

## Limits

These checks establish structural support. They do not simulate draw order, field access, timing, graveyard setup, opponent actions or resource reuse across multiple turns. The search tries up to 16 alternatives per package and can miss unusual legal combinations. Custom text and card scripts can introduce requirements beyond these patterns. The campaign validator checks deck legality independently of the fixture tests. It cannot prove that a summon will resolve. Relic ratings and estimates of future draws remain heuristic.
