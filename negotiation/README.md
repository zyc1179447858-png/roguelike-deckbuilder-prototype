# 谈判肉鸽 — a negotiation roguelike prototype

A standalone prototype in this repo: a roguelike with no combat. Every battle is a business
negotiation. One run is five days; the last day is the final client. All in-game text is Simplified
Chinese.

Plain HTML, CSS and JavaScript. No dependencies, no build step, no art files.

## Run it

Open `negotiation/index.html` in a browser, or serve the folder and open it from the server:

```sh
cd negotiation
python3 -m http.server 8000   # then visit http://localhost:8000
```

Add `?seed=123` to replay the same clients, draws and counters.

## How one negotiation works

| Thing | Rule |
| --- | --- |
| 立场 position | 0–100. Starts at the persona value (~12–22). Reach **75** (签约线) and the deal is signed. |
| 耐心 patience | The opponent walks out at 0. −1 per turn, −2 while they are 怒, plus 拖延. |
| 情绪 emotion | 稳 → 动摇 → 怒. 施压 cards push it up, 示好 pulls it down. At 动摇 your 施压 cards are worth 50% more. At 怒 every counter card doubles (情绪爆发 is 怒-only, so it does not double again) and patience drains twice as fast. |
| 筹码 chips | 3 at the start of each negotiation, plus 备礼 and chip rewards. Never carried over unspent. |
| Turn | Play exactly one card from a hand of 5, then the opponent answers with one counter card. The hand refills to 5 at the end of the turn. |
| Intent | The next counter card is shown one turn ahead. |
| Rating | Signed deals are graded S / A / B from chips and patience left, and that grade picks the reward tier. |

Card types (20 cards in the pool, 10 in the starter deck):

- 施压 — position, and the card pushes the mood toward 怒.
- 示好 — mood down one step, opponent patience +1, costs 1 chip.
- 揭短 — position +16, requires and eats one matching piece of intel about the current opponent.
- 画饼 — a little position now, plus a head start on the next negotiation.
- 试探 — a little position and one random weakness of this opponent.
- 让步 — chips into position, +6 per chip.

Counter cards: 抬价 (−6 position), 拖延 (−1 extra patience), 威胁离席 (mood toward 怒, and your
施压 cards do nothing next turn), 搬出竞品 (you must discard hand cards), 情绪爆发 (only when 怒,
−10 position).

## The run

Five days, two actions a day: 谈判 (negotiate), 打听 (scout), 备礼 (gift), 休息 (rest).
Day five has one preparation action at most and ends with the mandatory 终局谈判.

- A signed deal on days 1–4 offers one of three rewards: a new card, intel, or +1 chip for later
  negotiations. The rating decides card tiers, intel count and chip count.
- A failed negotiation costs 1 声誉 and the client is gone. At 0 声誉 the run ends.
- Signing the day-five final client wins the run; failing it ends the run.

## Rulings this prototype had to make

- **One card, one counter, then the refill.** A played card goes to the discard pile; the opponent
  answers; the hand is then topped back up to 5. The hand therefore rotates instead of being
  redrawn, which is the main mechanical break from deckbuilder combat.
- **Position is read before the mood moves.** A 施压 card played at 动摇 gets its 50% bonus and only
  then pushes the mood, so the card that tips the opponent into 怒 still gets the bonus.
- **Doubling at 怒** applies to 抬价, 拖延, 威胁离席 (two steps) and 搬出竞品 (two cards). 情绪爆发 is
  excluded because it can only happen at 怒 in the first place.
- **情绪爆发 can be defused.** It only enters the intent pool while the opponent is 怒, and it fizzles
  if you calm them down before it resolves. The intent line says so.
- **Patience never rises above the persona start value**, so 示好 cannot loop forever.
- **No immediate counter repeats** unless the persona has only that one counter, so intents read as a
  rhythm you can plan against.
- **A hand with nothing playable may pass (沉默).** The opponent still answers, so a turn is never free.
- **Intel belongs to a specific client.** 打听 scouts the next client, 试探 reveals a weakness of the
  current one, 揭短 needs intel about the client in front of you, and playing it consumes that intel
  everywhere (the negotiation shares the run's intel array).
- **画饼 buffs stack** and are spent when the next negotiation starts; 备礼 chips stack the same way.

## Balance

Numbers live in `js/data/cards.js` and `js/data/opponents.js`. `tests/content.test.js` mirrors them, so
a balance change means editing the data and that test together.

Heuristic-bot simulation, 200 full runs per batch (`node tools/sim.js`):

| Seed base | Run win rate | Negotiation win rate |
| --- | --- | --- |
| 1 | 44.5% | 54.2% |
| 1000 | 51.0% | 57.2% |
| 5000 | 52.0% | 56.1% |

The target band is 30–60%; the first tuning pass started at 0% and moved the economy here (patience
up, 缓压 up, S/A/B thresholds tightened).

## Tests and the simulation

```sh
cd negotiation
node --test          # every suite
node tools/sim.js 200 1   # runs, seed base
```

`tests/` covers the content counts, every card's numbers, the negotiation rules (win, loss by
patience, mood transitions, chips, intel consumption by 揭短, intents, forced discards), the five-day
structure, rewards and ratings, run win and run loss by reputation, and the simulation band.

## Layout

```
index.html           script tags, in load order
css/style.css        all styling and CSS-only art
js/data/             weaknesses, cards, opponents and their counters
js/core/             DOM-free logic: rng, negotiation, run, bot
js/ui/               rendering and input
tests/               node:test suites
tools/sim.js         headless balance report
```

`js/core/bot.js` is the heuristic bot used by the simulation and the tests. It is deliberately not
loaded by `index.html`: the browser game is played by hand.
