const test = require('node:test');
const assert = require('node:assert');
const { Game, fight, giveHand, play } = require('./helpers.js');

test('an attack removes Block before HP', () => {
  const c = fight();
  const enemy = c.enemies[0];
  enemy.block = 4;
  const hp = enemy.hp;
  play(c, 'basic_strike');
  assert.strictEqual(enemy.block, 0);
  assert.strictEqual(enemy.hp, hp - 2);
});

test('Strength, Weak and Exposed change damage per hit', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  c.player.status = { strength: 2 };
  enemy.status = { exposed: 1 };
  const hp = enemy.hp;
  play(c, 'flying_blades');
  assert.strictEqual(enemy.hp, hp - 2 * Math.floor((3 + 2) * 1.5));

  c.player.status = { weak: 1 };
  enemy.status = {};
  const before = enemy.hp;
  play(c, 'basic_strike');
  assert.strictEqual(enemy.hp, before - Math.floor(6 * 0.75));
});

test('Exposed is consumed one stack per attack, not per hit', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  enemy.status = { exposed: 2 };
  const hp = enemy.hp;
  play(c, 'flying_blades');
  assert.strictEqual(enemy.hp, hp - 2 * Math.floor(3 * 1.5));
  assert.strictEqual(enemy.status.exposed, 1);
  play(c, 'flying_blades');
  assert.strictEqual(enemy.status.exposed, undefined);
});

test('playing a card spends energy and is refused without enough', () => {
  const c = fight();
  const [card] = giveHand(c, 'charged_blade');
  c.energy = 1;
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, false);
  assert.strictEqual(c.hand.length, 1);
  c.energy = 3;
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, true);
  assert.strictEqual(c.energy, 2, 'the 1 Energy left over is refunded');
});

test('a targeted card requires a living enemy', () => {
  const c = fight({ enemies: ['plague_flea', 'plague_flea'] });
  c.enemies[0].hp = 0;
  const [card] = giveHand(c, 'basic_strike');
  assert.strictEqual(Game.playCard(c, card.uid, 0).ok, false);
  assert.strictEqual(Game.playCard(c, card.uid).ok, false);
  assert.strictEqual(Game.playCard(c, card.uid, 1).ok, true);
});

test('area attacks hit every enemy and killing all of them wins', () => {
  const c = fight({ enemies: ['plague_flea', 'plague_flea'] });
  c.enemies.forEach((e) => (e.hp = 9));
  play(c, 'flame_surge');
  assert.strictEqual(c.outcome, 'won');
});

test('a killing blow still applies the rest of the card', () => {
  const c = fight();
  c.enemies[0].hp = 5;
  const result = play(c, 'charged_blade', 0, 3);
  assert.strictEqual(result.ok, true);
  assert.strictEqual(c.outcome, 'won');
  assert.strictEqual(c.energy, 2);
});

test('Block expires at the start of the next turn', () => {
  const c = fight();
  play(c, 'basic_guard');
  assert.strictEqual(c.player.block, 5);
  Game.endTurn(c);
  assert.strictEqual(c.player.block, 0);
});

test('Burn burns through Block at the end of the enemy turn and fades', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  enemy.status = { burn: 3 };
  enemy.block = 50;
  const hp = enemy.hp;
  Game.endTurn(c);
  assert.strictEqual(enemy.hp, hp - 3);
  assert.strictEqual(enemy.status.burn, 2);
});

test('Burn can kill an enemy before it acts', () => {
  const c = fight();
  c.enemies[0].hp = 2;
  c.enemies[0].status = { burn: 5 };
  Game.endTurn(c);
  assert.strictEqual(c.outcome, 'won');
  assert.strictEqual(c.player.hp, 75);
});

test('Poison hurts you at the end of your turn, plus any surge', () => {
  const c = fight();
  c.enemies[0].move = 'lurk';
  c.player.status = { poison: 3 };
  const hp = c.player.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, hp - 3);
  assert.strictEqual(c.player.status.poison, 2);

  c.enemies[0].move = 'lurk';
  c.poisonBonus = 2;
  const before = c.player.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, before - 4, '2 Poison plus a surge of 2');
});

test('the player dying loses the combat', () => {
  const c = fight({ player: { hp: 3, maxHp: 75 } });
  c.enemies[0].move = 'bite';
  Game.endTurn(c);
  assert.strictEqual(c.outcome, 'lost');
  assert.strictEqual(c.player.hp, 0);
});

test('powers stay in play and act at the start of the turn', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  play(c, 'heat_field');
  assert.deepStrictEqual(c.powers.map((x) => x.id), ['heat_field']);
  assert.ok(!c.discardPile.some((x) => x.id === 'heat_field'));
  Game.endTurn(c);
  assert.strictEqual(c.enemies[0].status.burn, 2);
});

test('Entangle costs one draw per stack, then clears', () => {
  const c = fight({ deck: Array(20).fill('basic_strike') });
  c.player.status = { entangle: 2 };
  Game.endTurn(c);
  assert.strictEqual(c.hand.length, 3);
  assert.strictEqual(c.player.status.entangle, undefined);
});

test('Afterimage turns into Block at the end of the turn', () => {
  const c = fight();
  c.enemies[0].move = 'bite';
  c.player.status = { afterimage: 4 };
  const hp = c.player.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, hp, 'the 4 Block absorbs the 4 damage');
});

test('Weak fades at the end of the holder turn', () => {
  const c = fight();
  c.player.status = { weak: 2 };
  Game.endTurn(c);
  assert.strictEqual(c.player.status.weak, 1);
});

test('Shield Slam deals your Block, capped by the card', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  c.player.block = 30;
  const hp = enemy.hp;
  play(c, 'shield_slam');
  assert.strictEqual(enemy.hp, hp - 18);
  c.player.block = 12;
  const before = enemy.hp;
  play(c, 'shield_slam');
  assert.strictEqual(enemy.hp, before - 12);
});

test('Detonate deals the whole decay sequence and halves the Burn', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  enemy.status = { burn: 4 };
  const hp = enemy.hp;
  play(c, 'detonate');
  assert.strictEqual(enemy.hp, hp - 10);
  assert.strictEqual(enemy.status.burn, 2);

  c.energy = 5;
  giveHand(c, { id: 'detonate', upgraded: true });
  enemy.status = { burn: 4 };
  const before = enemy.hp;
  Game.playCard(c, c.hand[0].uid, 0);
  assert.strictEqual(enemy.hp, before - 10);
  assert.strictEqual(enemy.status.burn, 4, 'the upgraded card keeps the Burn');
});

test('Flying Blades hits once more after a discard', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  c.discardsThisTurn = 1;
  const hp = enemy.hp;
  play(c, 'flying_blades');
  assert.strictEqual(enemy.hp, hp - 9);
});

test('Final Verdict spends all Energy and pays out per point', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const enemy = c.enemies[0];
  const hp = enemy.hp;
  play(c, 'final_verdict', 0, 3);
  assert.strictEqual(enemy.hp, hp - 24);
  assert.strictEqual(enemy.status.exposed, 2);
  assert.strictEqual(c.energy, 0);

  const two = fight({ enemies: ['crag_beetle'] });
  const before = two.enemies[0].hp;
  play(two, 'final_verdict', 0, 2);
  assert.strictEqual(two.enemies[0].hp, before - 16);
  assert.strictEqual(two.enemies[0].status.exposed, undefined);
});

test('Mountain Breaker gets cheaper with every heavy card played', () => {
  const c = fight();
  assert.strictEqual(Game.cardCost(c, { id: 'mountain_breaker' }), 3);
  c.heavyCardsPlayed = 2;
  assert.strictEqual(Game.cardCost(c, { id: 'mountain_breaker' }), 1);
  c.heavyCardsPlayed = 5;
  assert.strictEqual(Game.cardCost(c, { id: 'mountain_breaker' }), 1);
  assert.strictEqual(Game.cardCost(c, { id: 'mountain_breaker', upgraded: true }), 0);
});

test('Phantom Finale exhausts non-attacks and makes a Flying Blades+', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  giveHand(c, 'phantom_finale', 'basic_guard', 'basic_strike');
  c.energy = 5;
  assert.strictEqual(Game.playCard(c, c.hand[0].uid, 0).ok, true);
  assert.deepStrictEqual(c.exhaustPile.map((x) => x.id).sort(), ['basic_guard', 'phantom_finale']);
  assert.strictEqual(c.energy, 5);
  const top = c.drawPile[c.drawPile.length - 1];
  assert.strictEqual(top.id, 'flying_blades');
  assert.strictEqual(top.upgraded, true);
  assert.deepStrictEqual(c.hand.map((x) => x.id), ['basic_strike']);
});

test('Battle Rhythm pays out on the larger half of the hand', () => {
  const attacks = fight({ enemies: ['crag_beetle'] });
  giveHand(attacks, 'battle_rhythm', 'basic_strike', 'basic_strike');
  attacks.energy = 5;
  Game.playCard(attacks, attacks.hand[0].uid, 0);
  assert.strictEqual(attacks.energy, 5);

  const skills = fight({ enemies: ['crag_beetle'] });
  giveHand(skills, 'battle_rhythm', 'basic_guard', 'basic_guard');
  skills.energy = 5;
  Game.playCard(skills, skills.hand[0].uid, 0);
  assert.strictEqual(skills.player.block, 8);
});

test('Piercing Recoil punishes every fully blocked attack', () => {
  const c = fight();
  const enemy = c.enemies[0];
  enemy.move = 'bite';
  play(c, 'piercing_recoil');
  const hp = enemy.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, 75);
  assert.strictEqual(enemy.hp, hp - 5);
  assert.strictEqual(enemy.status.exposed, 1);
});

test('curses cannot be played and bite while held', () => {
  const c = fight();
  giveHand(c, 'corrosive_grasp');
  assert.strictEqual(Game.canPlay(c, c.hand[0]), false);
  assert.strictEqual(Game.playCard(c, c.hand[0].uid, 0).ok, false);
  const hp = c.player.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, hp - 1);

  const bloody = fight({ enemies: ['crag_beetle'] });
  giveHand(bloody, 'basic_strike', 'bloodthirst');
  const before = bloody.enemies[0].hp;
  assert.strictEqual(Game.playCard(bloody, bloody.hand[0].uid, 0).ok, true);
  assert.strictEqual(bloody.enemies[0].hp, before - 4);
});

test('a discard you choose resolves before the rest of the card', () => {
  const c = fight({ enemies: ['crag_beetle'], deck: Array(10).fill('basic_strike') });
  giveHand(c, 'swift_sidestep', 'basic_strike', 'basic_guard');
  c.energy = 5;
  assert.strictEqual(Game.playCard(c, c.hand[0].uid, 0).ok, true);
  assert.strictEqual(c.pending.remaining, 1);
  assert.strictEqual(c.player.status.afterimage, 4);
  assert.strictEqual(Game.playCard(c, c.hand[0].uid, 0).ok, false, 'no cards while discarding');

  const uid = c.hand[0].uid;
  assert.strictEqual(Game.discardForPending(c, uid), true);
  assert.strictEqual(c.pending, null);
  assert.ok(c.discardPile.some((x) => x.uid === uid));
});

test('Wait for the Moment rewards every card you throw away', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  giveHand(c, 'wait_for_it', 'basic_strike', 'basic_guard');
  c.energy = 5;
  Game.playCard(c, c.hand[0].uid, 0);
  assert.strictEqual(c.pending.max, 2);
  Game.discardForPending(c, c.hand[0].uid);
  Game.discardForPending(c, c.hand[0].uid);
  assert.strictEqual(c.pending, null);
  assert.strictEqual(c.player.block, 8);
  assert.strictEqual(c.player.status.afterimage, 2);
});

test('Footwork and Shadow Cascade answer discards', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  play(c, 'footwork');
  play(c, 'shadow_cascade');
  const hp = c.enemies[0].hp;
  giveHand(c, 'wait_for_it', 'basic_strike', 'basic_guard', 'basic_strike');
  c.energy = 5;
  Game.playCard(c, c.hand[0].uid, 0);
  const energy = c.energy;
  Game.discardForPending(c, c.hand[0].uid);
  Game.discardForPending(c, c.hand[0].uid);
  Game.discardForPending(c, c.hand[0].uid);
  assert.strictEqual(c.enemies[0].hp, hp - 9, 'Footwork fired on all three discards');
  assert.strictEqual(c.energy, energy + 1, 'Shadow Cascade paid out on the third discard');
});
