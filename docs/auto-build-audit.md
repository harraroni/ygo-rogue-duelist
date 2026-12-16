# Auto Build summon audit

The builder checks the selected cards before showing a result. It can add missing pieces from the collection while there is room. A locked card with no supported route produces an error. Unsupported optional cards are skipped. A player can still build manually.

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

- `node android/test_auto_build.mjs` covers strategies, locks, copy limits, incomplete collections and final deck selection.
- `node android/test_deck_requirements.mjs` covers 78 Fusion recipes, 20 Ritual Monsters, 22 Ritual Spells, 60 restricted monsters in isolation and additional fixtures.
- `python3 tools/test_auto_build_campaign.py` exercises six seeded starts per character, excluding fixed decks. All 204 editable starts produced a Best Available result. Of 1,836 attempts, the campaign validator accepted 1,488 generated decks. The remaining 348 were unavailable specialist styles with too few matching cards.

## Limits

These checks establish structural support. They do not simulate draw order, field access, timing, graveyard setup, opponent actions or resource reuse across multiple turns. The search tries up to 16 alternatives per package and can miss unusual legal combinations. Custom text and card scripts can introduce requirements beyond these patterns. The campaign validator checks deck legality independently of the fixture tests. It cannot prove that a summon will resolve. Shop and relic suggestions remain separate estimates.
