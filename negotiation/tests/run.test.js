const test = require('node:test');
const assert = require('node:assert');
const { Game, winNow, loseNow } = require('./helpers.js');

const newRun = (options = {}) => Game.createRun({ seed: 7, ...options });

function sign(run) {
  winNow(run.negotiation);
  Game.finishNegotiation(run);
}

function fail(run) {
  loseNow(run.negotiation);
  Game.finishNegotiation(run);
}

function goToFinalDay(run) {
  run.day = Game.DAYS;
  run.slots = Game.SLOTS_PER_DAY;
  return run;
}

const rewardIndex = (run, kind) => run.reward.options.findIndex((option) => option.kind === kind);

test('a run is five days long, with two actions a day and three reputation', () => {
  const run = newRun();
  assert.strictEqual(run.day, 1);
  assert.strictEqual(run.slots, 2);
  assert.strictEqual(run.reputation, 3);
  assert.strictEqual(run.maxReputation, 3);
  assert.strictEqual(Game.DAYS, 5);
  assert.strictEqual(run.deck.length, 10);
  assert.deepStrictEqual(run.intel, []);
  assert.strictEqual(run.queue.length, 4, 'four ordinary clients before the final one');
  assert.ok(!run.queue.includes(Game.FINAL_OPPONENT));
  assert.strictEqual(run.phase, 'day');
  assert.deepStrictEqual(Game.availableActions(run), ['negotiate', 'scout', 'gift', 'rest']);
});

test('the fifth day only offers preparations, then the final client', () => {
  const run = goToFinalDay(newRun());
  assert.deepStrictEqual(Game.availableActions(run), ['scout', 'gift', 'rest', 'final']);
  Game.doAction(run, 'gift');
  assert.deepStrictEqual(Game.availableActions(run), ['final']);
  assert.throws(() => Game.doAction(run, 'negotiate'), /不能/);
});

test('two actions close a day', () => {
  const run = newRun();
  Game.doAction(run, 'gift');
  assert.strictEqual(run.day, 1);
  assert.strictEqual(run.slots, 1);
  Game.doAction(run, 'gift');
  assert.strictEqual(run.day, 2);
  assert.strictEqual(run.slots, 2);
});

test('谈判 consumes the next client and opens a negotiation with the run deck', () => {
  const run = newRun();
  const next = run.queue[0];
  Game.doAction(run, 'negotiate');
  assert.strictEqual(run.phase, 'negotiation');
  assert.strictEqual(run.negotiation.opponentId, next);
  assert.strictEqual(run.negotiation.deckIds.length, run.deck.length);
  assert.strictEqual(run.negotiation.isFinal, false);
  assert.strictEqual(run.queue.length, 3);
  assert.strictEqual(run.slots, 1);
});

test('打听 reveals a weakness of the next client only', () => {
  const run = newRun();
  const next = run.queue[0];
  Game.doAction(run, 'scout');
  assert.strictEqual(run.intel.length, 1);
  assert.strictEqual(run.intel[0].opponentId, next);
  assert.ok(Game.OPPONENTS[next].weaknesses.includes(run.intel[0].weakness));
  assert.strictEqual(run.day, 1, 'a day has two actions');
});

test('intel found inside a negotiation is kept by the run', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  const neg = run.negotiation;
  neg.hand = [{ uid: 1, id: 'small_probe' }];
  neg.intent = Game.COUNTERS.outburst;
  Game.playCard(neg, 1);
  assert.strictEqual(run.intel.length, 1);
  assert.strictEqual(run.intel[0].opponentId, neg.opponentId);
});

test('备礼 hands the next negotiation two extra chips, once', () => {
  const run = newRun();
  Game.doAction(run, 'gift');
  Game.doAction(run, 'negotiate');
  assert.strictEqual(run.negotiation.chips, Game.RULES.START_CHIPS + 2);
  assert.strictEqual(run.bonusChips, 0);
  sign(run);
  Game.takeReward(run, 0);
  assert.strictEqual(run.day, 2, 'the negotiation used the second slot');
  Game.doAction(run, 'negotiate');
  assert.strictEqual(run.negotiation.chips, Game.RULES.START_CHIPS);
});

test('休息 restores one reputation and never goes past the cap', () => {
  const run = newRun();
  Game.doAction(run, 'rest');
  assert.strictEqual(run.reputation, 3);
  run.reputation = 1;
  Game.doAction(run, 'rest');
  assert.strictEqual(run.reputation, 2);
});

test('a signed negotiation opens a reward of one card, one intel and one chip bundle', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  run.negotiation.chips = 3;
  run.negotiation.patience = 10;
  sign(run);
  assert.strictEqual(run.phase, 'reward');
  assert.strictEqual(run.reward.rating, 'S');
  const kinds = run.reward.options.map((option) => option.kind).sort();
  assert.deepStrictEqual(kinds, ['card', 'chips', 'intel']);
  const card = run.reward.options.find((option) => option.kind === 'card');
  assert.ok(['advanced', 'premium'].includes(Game.CARDS[card.cardId].tier), 'S pays the good cards');
  const intel = run.reward.options.find((option) => option.kind === 'intel');
  assert.strictEqual(intel.count, 2);
  assert.strictEqual(intel.opponentId, run.queue[0] || Game.FINAL_OPPONENT);
  assert.strictEqual(run.reward.options.find((option) => option.kind === 'chips').amount, 2);
});

test('a weak deal pays weaker cards', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  run.negotiation.chips = 0;
  run.negotiation.patience = 2;
  sign(run);
  assert.strictEqual(run.reward.rating, 'B');
  const card = run.reward.options.find((option) => option.kind === 'card');
  assert.strictEqual(Game.CARDS[card.cardId].tier, 'basic');
  assert.strictEqual(run.reward.options.find((option) => option.kind === 'intel').count, 1);
});

test('taking a card reward grows the deck', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  sign(run);
  const before = run.deck.length;
  const index = rewardIndex(run, 'card');
  const cardId = run.reward.options[index].cardId;
  assert.strictEqual(Game.takeReward(run, index), true);
  assert.strictEqual(run.deck.length, before + 1);
  assert.strictEqual(run.deck.at(-1), cardId);
  assert.strictEqual(run.phase, 'day');
  assert.strictEqual(run.reward, null);
});

test('taking an intel reward scouts the next client', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  sign(run);
  const index = rewardIndex(run, 'intel');
  const option = run.reward.options[index];
  Game.takeReward(run, index);
  assert.strictEqual(run.intel.length, option.count);
  for (const entry of run.intel) assert.strictEqual(entry.opponentId, option.opponentId);
});

test('taking a chip reward is a standing gift for later negotiations', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  sign(run);
  const index = rewardIndex(run, 'chips');
  const amount = run.reward.options[index].amount;
  Game.takeReward(run, index);
  assert.strictEqual(run.bonusChips, amount);
  Game.doAction(run, 'negotiate');
  assert.strictEqual(run.negotiation.chips, Game.RULES.START_CHIPS + amount);
});

test('a reward can only be taken once, and only during the reward', () => {
  const run = newRun();
  assert.throws(() => Game.takeReward(run, 0), /报酬/);
  Game.doAction(run, 'negotiate');
  sign(run);
  assert.strictEqual(Game.takeReward(run, 9), false);
  Game.takeReward(run, 0);
  assert.throws(() => Game.takeReward(run, 0), /报酬/);
});

test('a failed negotiation costs one reputation and the run goes on', () => {
  const run = newRun();
  const queueBefore = run.queue.length;
  Game.doAction(run, 'negotiate');
  fail(run);
  assert.strictEqual(run.reputation, 2);
  assert.strictEqual(run.phase, 'day');
  assert.strictEqual(run.queue.length, queueBefore - 1, 'a walked-out client is gone');
  assert.strictEqual(run.results[0].outcome, 'failed');
});

test('at zero reputation the run ends', () => {
  const run = newRun({ reputation: 1 });
  Game.doAction(run, 'negotiate');
  fail(run);
  assert.strictEqual(run.reputation, 0);
  assert.strictEqual(run.phase, 'lost');
});

test('failing the final client ends the run even with reputation left', () => {
  const run = goToFinalDay(newRun());
  Game.doAction(run, 'final');
  assert.strictEqual(run.negotiation.isFinal, true);
  assert.strictEqual(run.negotiation.opponentId, Game.FINAL_OPPONENT);
  fail(run);
  assert.strictEqual(run.reputation, 2);
  assert.strictEqual(run.phase, 'lost');
});

test('signing the final client wins the run', () => {
  const run = goToFinalDay(newRun());
  Game.doAction(run, 'final');
  sign(run);
  assert.strictEqual(run.phase, 'won');
  assert.strictEqual(run.results.at(-1).isFinal, true);
  assert.strictEqual(run.results.at(-1).outcome, 'signed');
});

test('画饼 hands its head start to the following negotiation', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  const neg = run.negotiation;
  neg.hand = [{ uid: 4, id: 'blueprint' }];
  neg.intent = Game.COUNTERS.outburst;
  Game.playCard(neg, 4);
  winNow(neg);
  Game.finishNegotiation(run);
  assert.strictEqual(run.startPositionBonus, 5);
  Game.takeReward(run, 0);
  Game.doAction(run, 'negotiate');
  const opponent = Game.OPPONENTS[run.negotiation.opponentId];
  assert.strictEqual(run.negotiation.position, opponent.startPosition + 5);
  assert.strictEqual(run.startPositionBonus, 0);
});

test('a finished negotiation is required before it can be closed', () => {
  const run = newRun();
  Game.doAction(run, 'negotiate');
  assert.throws(() => Game.finishNegotiation(run), /还没有结束/);
  assert.throws(() => Game.doAction(run, 'gift'), /当前阶段/);
});

test('the same seed lines the clients up the same way', () => {
  assert.deepStrictEqual(newRun().queue, newRun().queue);
  assert.strictEqual(new Set(newRun().queue).size, 4);
  assert.deepStrictEqual(
    [...newRun().queue].sort(),
    Object.values(Game.OPPONENTS).filter((opponent) => !opponent.final).map((opponent) => opponent.id).sort()
  );
});
