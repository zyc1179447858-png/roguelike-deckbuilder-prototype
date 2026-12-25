const test = require('node:test');
const assert = require('node:assert');
const { Game, negotiation, giveHand } = require('./helpers.js');

test('the bot plays a whole negotiation without breaking any rule', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const neg = negotiation(Object.values(Game.OPPONENTS)[seed % 5].id, { rng: Game.createRng(seed) });
    Game.botNegotiation(neg);
    assert.ok(['signed', 'failed'].includes(neg.outcome), `seed ${seed} stopped at ${neg.outcome}`);
    assert.ok(neg.position >= 0 && neg.position <= Game.RULES.POSITION_MAX);
    assert.ok(neg.patience >= 0);
    assert.ok(neg.chips >= 0);
    assert.ok(neg.hand.length <= Game.RULES.HAND_SIZE);
  }
});

test('the bot always finds a legal move, even with a dead hand', () => {
  const neg = negotiation('seasoned_buyer');
  neg.chips = 0;
  giveHand(neg, 'warm_open', 'expose_price', 'small_concession');
  neg.intent = Game.COUNTERS.stall;
  assert.strictEqual(Game.passTurn(neg).ok, true);
  assert.strictEqual(neg.turn, 2);
});

test('200 simulated runs land inside the 30–60% target band', () => {
  const result = Game.simulate(200, 1);
  assert.strictEqual(result.runs, 200);
  assert.ok(result.winRate >= 0.3, `win rate ${result.winRate}`);
  assert.ok(result.winRate <= 0.6, `win rate ${result.winRate}`);
});

test('a simulated run respects the calendar, the queue and the reputation', () => {
  for (let seed = 1; seed <= 25; seed++) {
    const run = Game.playRun(seed);
    assert.ok(['won', 'lost'].includes(run.phase), `seed ${seed} ended at ${run.phase}`);
    assert.ok(run.day >= 1 && run.day <= Game.DAYS, `seed ${seed} day ${run.day}`);
    assert.ok(run.results.length <= 5, `seed ${seed} had ${run.results.length} negotiations`);
    assert.ok(run.reputation >= 0 && run.reputation <= 3);
    if (run.phase === 'won') {
      assert.strictEqual(run.results.at(-1).opponentId, Game.FINAL_OPPONENT);
      assert.strictEqual(run.results.at(-1).outcome, 'signed');
    }
    for (const result of run.results) assert.ok(result.day >= 1 && result.day <= Game.DAYS);
    assert.ok(run.deck.length >= 10);
  }
});

test('the simulation is reproducible', () => {
  const first = Game.simulate(30, 500);
  const second = Game.simulate(30, 500);
  assert.deepStrictEqual(first, second);
  const other = Game.simulate(30, 900);
  assert.notDeepStrictEqual(first, other);
});

test('the bot wins the final client often enough to stay out of the 1% range', () => {
  const finals = [];
  for (let seed = 1; seed <= 60; seed++) {
    const run = Game.playRun(seed);
    const final = run.results.find((result) => result.opponentId === Game.FINAL_OPPONENT);
    if (final) finals.push(final.outcome);
  }
  const rate = finals.filter((outcome) => outcome === 'signed').length / finals.length;
  assert.ok(rate > 0.3 && rate <= 1, `final client win rate ${rate}`);
});
