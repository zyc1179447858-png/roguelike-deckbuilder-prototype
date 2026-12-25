const test = require('node:test');
const assert = require('node:assert');
const { Game } = require('./helpers.js');

test('the pool holds 20 rhetoric cards across the six types', () => {
  const cards = Object.values(Game.CARDS);
  assert.strictEqual(cards.length, 20);
  assert.deepStrictEqual([...new Set(cards.map((card) => card.type))].sort(), Object.keys(Game.CARD_TYPES).sort());
  const counts = {};
  for (const card of cards) counts[card.type] = (counts[card.type] || 0) + 1;
  assert.deepStrictEqual(counts, { press: 5, goodwill: 3, expose: 5, promise: 3, probe: 2, concede: 2 });
  for (const card of cards) {
    assert.ok(card.name && card.text, card.id);
    assert.ok(Game.CARD_TIERS[card.tier], card.id);
  }
});

test('every card is playable and its numbers match its text', () => {
  for (const card of Object.values(Game.CARDS)) {
    const neg = Game.createNegotiation({
      opponentId: 'seasoned_buyer',
      deck: Game.STARTER_DECK,
      intel: [{ opponentId: 'seasoned_buyer', weakness: card.intel && card.intel !== 'any' ? card.intel : 'price_bottom' }],
      rng: Game.createRng(1),
    });
    neg.position = 20;
    neg.chips = 3;
    const gain = Game.positionGain(neg, card);
    assert.ok(gain >= 0, card.id);
    const chipsSpent = card.chips === 'all' ? neg.chips : card.chips;
    const conceded = card.effects
      .filter((effect) => effect.op === 'concede')
      .reduce((total, effect) => total + chipsSpent * effect.perChip, 0);
    const before = neg.position;
    neg.intent = Game.COUNTERS.stall;
    Game.playCard(neg, (neg.hand = [{ uid: 1, id: card.id }])[0].uid);
    assert.strictEqual(neg.position, before + gain + conceded, card.id);
    assert.ok(neg.log.length > 0, card.id);
  }
});

test('each type does its own thing', () => {
  const press = Game.CARDS.hard_offer;
  assert.deepStrictEqual(press.effects, [
    { op: 'position', amount: 8 },
    { op: 'emotion', steps: 1 },
  ]);
  assert.deepStrictEqual(Game.CARDS.slow_squeeze.effects, [{ op: 'position', amount: 8 }]);
  assert.strictEqual(Game.CARDS.warm_open.chips, 1);
  assert.strictEqual(Game.CARDS.warm_open.effects.find((e) => e.op === 'patience').amount, 1);
  assert.strictEqual(Game.CARDS.warm_open.effects.find((e) => e.op === 'emotion').steps, -1);
  assert.strictEqual(Game.CARDS.expose_price.effects[0].amount, 16);
  assert.strictEqual(Game.CARDS.expose_price.intel, 'price_bottom');
  assert.strictEqual(Game.CARDS.expose_core.intel, 'any');
  assert.strictEqual(Game.CARDS.expose_core.effects[0].amount, 20);
  assert.strictEqual(Game.CARDS.blueprint.effects.find((e) => e.op === 'promise').amount, 5);
  assert.strictEqual(Game.CARDS.small_probe.effects.find((e) => e.op === 'probe').count, 1);
  assert.strictEqual(Game.CARDS.small_concession.effects[0].perChip, 6);
  assert.strictEqual(Game.CARDS.full_concession.chips, 'all');
});

test('there are 5 opponents, each with two exploitable weaknesses', () => {
  const opponents = Object.values(Game.OPPONENTS);
  assert.strictEqual(opponents.length, 5);
  assert.deepStrictEqual(
    opponents.map((opponent) => opponent.name).sort(),
    ['新手', '笑面虎', '终局大客户', '暴躁老板', '老练采购'].sort()
  );
  const exposeTargets = Object.values(Game.CARDS)
    .filter((card) => card.type === 'expose' && card.intel !== 'any')
    .map((card) => card.intel);
  for (const opponent of opponents) {
    assert.strictEqual(opponent.weaknesses.length, 2, opponent.id);
    for (const weakness of opponent.weaknesses) {
      assert.ok(Game.WEAKNESSES[weakness], `${opponent.id} ${weakness}`);
      assert.ok(exposeTargets.includes(weakness), `${weakness} has no 揭短 card`);
    }
    assert.ok(opponent.startPosition >= 10 && opponent.startPosition <= 25, opponent.id);
    assert.ok(opponent.patience >= 8, opponent.id);
    for (const [id, weight] of Object.entries(opponent.counters)) {
      assert.ok(Game.COUNTERS[id], `${opponent.id} ${id}`);
      assert.ok(weight > 0);
    }
    assert.ok(opponent.role && opponent.desc, opponent.id);
  }
  assert.strictEqual(Game.OPPONENTS[Game.FINAL_OPPONENT].final, true);
});

test('the rules of the negotiation are the numbers in the design', () => {
  assert.strictEqual(Game.RULES.SIGNING_LINE, 75);
  assert.strictEqual(Game.RULES.START_CHIPS, 3);
  assert.strictEqual(Game.RULES.HAND_SIZE, 5);
  assert.strictEqual(Game.RULES.PRESS_BONUS, 1.5);
  assert.deepStrictEqual(Game.EMOTIONS, ['稳', '动摇', '怒']);
  assert.deepStrictEqual(Object.keys(Game.COUNTERS).sort(), [
    'competitor', 'markup', 'outburst', 'stall', 'walkout',
  ]);
  assert.strictEqual(Game.COUNTERS.markup.amount, 6);
  assert.strictEqual(Game.COUNTERS.outburst.amount, 10);
});

test('the starter deck is ten known cards', () => {
  assert.strictEqual(Game.STARTER_DECK.length, 10);
  for (const id of Game.STARTER_DECK) assert.ok(Game.CARDS[id], id);
  assert.strictEqual(Game.STARTER_DECK.filter((id) => Game.CARDS[id].type === 'press').length, 6);
});
