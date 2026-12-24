const test = require('node:test');
const assert = require('node:assert');
const { Game, fight, giveHand } = require('./helpers.js');

const uids = (c) => [...c.drawPile, ...c.hand, ...c.discardPile].map((x) => x.uid).sort((a, b) => a - b);

test('a combat opens with 3 energy and 5 cards', () => {
  const c = fight();
  assert.strictEqual(c.energy, 3);
  assert.strictEqual(c.hand.length, 5);
  assert.strictEqual(c.drawPile.length, 5);
});

test('ending the turn discards the hand and draws 5 new cards', () => {
  const c = fight();
  const first = c.hand.map((x) => x.uid);
  Game.endTurn(c);
  assert.strictEqual(c.hand.length, 5);
  assert.deepStrictEqual(c.discardPile.map((x) => x.uid), first);
  assert.strictEqual(c.drawPile.length, 0);
});

test('the discard pile reshuffles when the draw pile runs out, keeping every card', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const all = uids(c);
  for (let i = 0; i < 6; i++) {
    Game.endTurn(c);
    assert.strictEqual(c.hand.length, 5);
    assert.deepStrictEqual(uids(c), all);
  }
});

test('a draw can span a reshuffle', () => {
  const c = fight();
  c.discardPile = c.drawPile.splice(1);
  c.hand = [];
  Game.drawCards(c, 3);
  assert.strictEqual(c.hand.length, 3);
  assert.strictEqual(c.discardPile.length, 0);
});

test('drawing stops at 10 cards and with nothing left to draw', () => {
  const big = fight({ deck: Array(20).fill('basic_strike') });
  Game.drawCards(big, 20);
  assert.strictEqual(big.hand.length, 10);

  const tiny = fight({ deck: ['basic_strike', 'basic_guard'] });
  assert.strictEqual(tiny.hand.length, 2);
  giveHand(tiny);
  Game.drawCards(tiny, 5);
  assert.strictEqual(tiny.hand.length, 0);
});

test('the same seed gives the same shuffle', () => {
  const a = fight({ rng: Game.createRng(42) });
  const b = fight({ rng: Game.createRng(42) });
  assert.deepStrictEqual(a.hand, b.hand);
});

test('an Innate card starts in the opening hand', () => {
  const deck = [{ id: 'momentum', upgraded: true }, ...Array(11).fill('basic_strike')];
  const c = fight({ deck });
  assert.strictEqual(c.hand.length, 5);
  assert.ok(c.hand.some((card) => card.id === 'momentum' && card.upgraded));
});
