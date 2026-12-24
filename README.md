# Emberdeep — a roguelike deckbuilder prototype

A single-page HTML5 card game: climb one floor, build a deck, and defeat the Cinder Regent.
Plain HTML, CSS and JavaScript. No dependencies and no build step. All art is CSS shapes.

## Run it

Open `index.html` in a browser, or serve the folder:

```sh
python3 -m http.server 8000   # then visit http://localhost:8000
```

## How to play

**The run.** Start at the bottom of the map and climb, choosing among connected rooms.
Beat the boss to win. If your HP reaches 0, the run ends. A run is not saved: reloading the page discards it.

| Room | What happens |
| --- | --- |
| Fight | Win gold and pick 1 of 3 cards (or skip) |
| Elite | A tougher enemy. More gold, better cards and a relic |
| ? | An event with a choice |
| Shop | Buy cards and relics, or pay to remove a card |
| Rest | Heal 30% of max HP, or remove a card |
| Boss | The Cinder Regent, who changes tactics below half HP |

**Combat.** Each turn you get 3 Energy and draw 5 cards (hand limit 10).

- Click a card to play it. If there are several enemies, then click a target.
- Each enemy shows its next action above it: attack damage (and number of hits), block, buff or debuff.
- **Block** absorbs damage and expires at the start of your next turn (enemy Block, at the start of theirs).
- **End turn** discards your hand. When the draw pile is empty, the discard pile is shuffled into it.
- **Attack** and **Skill** cards go to the discard pile. **Power** cards stay in effect for the fight.
  Cards marked **Fade** are removed until the fight ends.

**Statuses.** Hover over one to see its rule.

| Status | Effect |
| --- | --- |
| Might | +1 damage per hit for each point |
| Poise | +1 Block from cards for each point |
| Exposed | Takes 50% more attack damage; drops by 1 each round |
| Sapped | Deals 25% less attack damage; drops by 1 each round |
| Venom | Lose that much HP at the start of the turn, ignoring Block; then drops by 1 |
| Thorns | Attackers take that much damage per hit |

**Unlocks.** 8 of the 30 cards start locked. One unlocks for every 3 fights won, and 2 more for each
run won. They join the reward and shop pools from your next run. Progress is kept in `localStorage`
under `emberdeep.meta`; delete that key to reset it.

**Replaying a map.** Add `?seed=123` to the address. The same seed and the same choices give the same run.

## Run the tests

Requires Node.js 18 or later (tested on 24). Nothing to install.

```sh
node --test
```

The tests cover combat resolution, deck cycling, enemy intents and patterns, map generation,
rewards, shop, rest, events, relics and unlocks.

## Layout

```
index.html       script tags, in load order
css/style.css    all styling and placeholder art
js/data/         cards, enemies and encounters, relics, events
js/core/         game logic with no DOM access: rng, combat, map, run, meta
js/ui/           rendering and input
tests/           node:test suites
```
