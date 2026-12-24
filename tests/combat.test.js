const test = require('node:test');
const assert = require('node:assert');
const { Game, fight, giveHand, play } = require('./helpers.js');

test('an attack removes Block before HP', () => {
  const c = fight();
  const enemy = c.enemies[0];
  enemy.block = 4;
  const hp = enemy.hp;
  play(c, 'cut');
  assert.strictEqual(enemy.block, 0);
  assert.strictEqual(enemy.hp, hp - 2);
});

test('Might, Sapped and Exposed modify attack damage per hit', () => {
  const c = fight({ enemies: ['moss_slug'] });
  const enemy = c.enemies[0];
  c.player.status = { might: 2 };
  enemy.status = { exposed: 1 };
  const hp = enemy.hp;
  play(c, 'twin_jab');
  assert.strictEqual(enemy.hp, hp - 2 * Math.floor((4 + 2) * 1.5));
  c.player.status = { sapped: 1 };
  enemy.status = {};
  const before = enemy.hp;
  play(c, 'cut');
  assert.strictEqual(enemy.hp, before - Math.floor(6 * 0.75));
});

test('playing a card spends energy and is refused without enough', () => {
  const c = fight();
  const [card] = giveHand(c, 'shield_rush');
  c.energy = 1;
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, false);
  assert.strictEqual(c.hand.length, 1);
  c.energy = 3;
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, true);
  assert.strictEqual(c.energy, 1);
});

test('a targeted card requires a living enemy', () => {
  const c = fight({ enemies: ['cave_rat', 'cave_rat'] });
  c.enemies[0].hp = 0;
  const [card] = giveHand(c, 'cut');
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, false);
  assert.strictEqual(Game.playCard(c, card.uid).ok, false);
  assert.strictEqual(Game.playCard(c, card.uid, 1).ok, true);
});

test('area attacks hit every enemy and killing all of them wins', () => {
  const c = fight({ enemies: ['cave_rat', 'cave_rat'] });
  c.enemies.forEach((e) => (e.hp = 7));
  play(c, 'wide_arc');
  assert.strictEqual(c.outcome, 'won');
});

test('a killing blow still applies the rest of the card', () => {
  const c = fight({ player: { hp: 30, maxHp: 70 } });
  c.enemies[0].hp = 5;
  play(c, 'leech_blade');
  assert.strictEqual(c.outcome, 'won');
  assert.strictEqual(c.player.hp, 34);
});

test('Block from cards includes Poise and expires at the next turn', () => {
  const c = fight();
  c.player.status = { poise: 2 };
  play(c, 'brace');
  assert.strictEqual(c.player.block, 7);
  Game.endTurn(c);
  assert.strictEqual(c.player.block, 0);
});

test('Venom damages through Block and counts down', () => {
  const c = fight({ enemies: ['moss_slug'] });
  const enemy = c.enemies[0];
  enemy.status = { venom: 3 };
  enemy.block = 50;
  const hp = enemy.hp;
  Game.endTurn(c);
  assert.strictEqual(enemy.hp, hp - 3);
  assert.strictEqual(enemy.status.venom, 2);
});

test('Venom can kill an enemy before it acts', () => {
  const c = fight();
  c.enemies[0].hp = 2;
  c.enemies[0].status = { venom: 5 };
  Game.endTurn(c);
  assert.strictEqual(c.outcome, 'won');
  assert.strictEqual(c.player.hp, 70);
});

test('Thorns hurt the attacker on each hit', () => {
  const c = fight();
  c.player.status = { thorns: 3 };
  const enemy = c.enemies[0];
  const hp = enemy.hp;
  Game.endTurn(c);
  assert.strictEqual(enemy.hp, hp - 3);
});

test('the player dying loses the combat', () => {
  const c = fight({ player: { hp: 3, maxHp: 70 } });
  Game.endTurn(c);
  assert.strictEqual(c.outcome, 'lost');
  assert.strictEqual(c.player.hp, 0);
});

test('Exposed lasts for its number of rounds', () => {
  const c = fight({ enemies: ['moss_slug'] });
  play(c, 'shield_rush');
  const enemy = c.enemies[0];
  assert.strictEqual(enemy.status.exposed, 2);
  Game.endTurn(c);
  assert.strictEqual(enemy.status.exposed, 1);
  Game.endTurn(c);
  assert.strictEqual(enemy.status.exposed, undefined);
});

test('powers leave the deck cycle and fading cards are removed for the combat', () => {
  const c = fight();
  play(c, 'tempered_might');
  play(c, 'quick_study');
  assert.strictEqual(c.player.status.might, 2);
  assert.deepStrictEqual(c.powers.map((x) => x.id), ['tempered_might']);
  assert.deepStrictEqual(c.fadedPile.map((x) => x.id), ['quick_study']);
  assert.ok(!c.discardPile.some((x) => x.id === 'quick_study' || x.id === 'tempered_might'));
});
