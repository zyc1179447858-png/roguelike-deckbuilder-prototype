const test = require('node:test');
const assert = require('node:assert');
const { Game, fight, giveHand, play } = require('./helpers.js');

const newRun = (options) => Game.createRun({ seed: 7, ...options });

test('there are 8 relics, split across the three rarities', () => {
  const relics = Object.values(Game.RELICS);
  assert.strictEqual(relics.length, 8);
  const rarities = relics.map((r) => r.rarity).sort();
  assert.deepStrictEqual(rarities, ['common', 'common', 'common', 'rare', 'rare', 'rare', 'uncommon', 'uncommon']);
  for (const relic of relics) assert.ok(relic.text.length > 0, relic.id);
});

test('Ember Sigil pays 2 Block for a 0 cost Skill', () => {
  const c = fight({ relics: ['ember_sigil'] });
  play(c, 'fuel_spray');
  assert.strictEqual(c.player.block, 2);
  play(c, 'basic_guard');
  assert.strictEqual(c.player.block, 7, 'a 1 cost Skill pays nothing extra');
});

test('Star Shard Flask adds 4 gold to every gain', () => {
  const run = newRun();
  const before = run.gold;
  assert.strictEqual(Game.gainGold(run, 10), 10);
  assert.strictEqual(run.gold, before + 10);
  run.relics.push('star_shard_flask');
  assert.strictEqual(Game.gainGold(run, 10), 14);
  assert.strictEqual(run.gold, before + 24);
});

test('Shattered Blade adds 1 damage per heavy card this turn', () => {
  const c = fight({ relics: ['shattered_blade'] });
  const enemy = c.enemies[0];
  play(c, 'charged_blade');
  assert.strictEqual(c.attackBonus, 1);
  const hp = enemy.hp;
  play(c, 'basic_strike');
  assert.strictEqual(enemy.hp, hp - 7);
  Game.endTurn(c);
  assert.strictEqual(c.attackBonus, 0, 'the bonus lasts one turn');
});

test('Ring of the Dark Tide arms once below 30% HP', () => {
  const c = fight({ relics: ['dark_tide_ring'] });
  c.player.hp = 23;
  c.enemies[0].move = 'bite';
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, 19);
  assert.strictEqual(c.darkTide, 6);
  const enemy = c.enemies[0];
  const hp = enemy.hp;
  play(c, 'basic_strike');
  assert.strictEqual(enemy.hp, hp - 12);
  assert.strictEqual(c.darkTide, 0);
});

test('Lantern of Stillness heals 2 HP three times per combat', () => {
  const c = fight({ relics: ['lantern_of_stillness'] });
  c.player.hp = 50;
  for (let i = 0; i < 5; i++) {
    c.enemies[0].move = 'lurk';
    Game.endTurn(c);
  }
  assert.strictEqual(c.player.hp, 56);
  assert.strictEqual(c.relicState.lantern_of_stillness, 3);

  const fought = fight({ relics: ['lantern_of_stillness'] });
  fought.player.hp = 50;
  fought.enemies[0].move = 'lurk';
  play(fought, 'basic_strike');
  Game.endTurn(fought);
  assert.strictEqual(fought.player.hp, 50, 'no heal after an attack card');
});

test('Whisperwind Feather draws after the last card in hand', () => {
  const c = fight({ relics: ['whisperwind_feather'], deck: Array(20).fill('basic_guard') });
  giveHand(c, 'basic_guard');
  c.energy = 3;
  Game.playCard(c, c.hand[0].uid, 0);
  assert.strictEqual(c.hand.length, 1);
  assert.strictEqual(c.hand[0].id, 'basic_guard');
});

test("Priest's Sigil trades discards for energy once per combat", () => {
  const c = fight({ relics: ['priest_sigil'], deck: Array(20).fill('basic_strike') });
  giveHand(c, 'basic_strike', 'basic_strike', 'basic_strike', 'basic_strike');
  c.energy = 0;
  assert.strictEqual(Game.activateRelic(c, 'priest_sigil'), true);
  assert.strictEqual(c.pending.max, 3);
  Game.discardForPending(c, c.hand[0].uid);
  Game.discardForPending(c, c.hand[0].uid);
  assert.strictEqual(c.energy, 2);
  Game.discardForPending(c, c.hand[0].uid);
  assert.strictEqual(c.energy, 3);
  assert.strictEqual(c.pending, null);
  assert.strictEqual(Game.activateRelic(c, 'priest_sigil'), false);
});

test('Ancient Scroll opens the fight with an Echo in hand', () => {
  const c = fight({ relics: ['ancient_scroll'] });
  assert.strictEqual(c.hand.length, 6);
  assert.ok(c.hand.some((card) => card.id === 'echo'));
});
