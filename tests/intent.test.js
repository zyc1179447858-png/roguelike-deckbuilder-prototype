const test = require('node:test');
const assert = require('node:assert');
const { Game, fight } = require('./helpers.js');

const toughPlayer = { hp: 9999, maxHp: 9999 };

function moves(combat, turns) {
  const seen = [];
  for (let i = 0; i < turns; i++) {
    seen.push(combat.enemies[0].move);
    Game.endTurn(combat);
  }
  return seen;
}

const sequence = (id, turns) => moves(fight({ player: toughPlayer, enemies: [id] }), turns);

test('there are 10 normal enemies, 3 elites and 1 two-phase boss', () => {
  const all = Object.values(Game.ENEMIES);
  assert.strictEqual(all.length, 14);
  assert.strictEqual(all.filter((e) => e.elite).length, 3);
  assert.strictEqual(all.filter((e) => e.boss).length, 1);
  assert.strictEqual(all.filter((e) => !e.elite && !e.boss).length, 10);
  assert.strictEqual(new Set(all.map((e) => JSON.stringify(e.moves))).size, 14);
});

test('normal enemies follow the pack rotations', () => {
  assert.deepStrictEqual(sequence('plague_flea', 6), ['lurk', 'bite', 'bite', 'lurk', 'bite', 'bite']);
  assert.deepStrictEqual(sequence('crag_beetle', 4), ['harden', 'charge', 'harden', 'charge']);
  assert.deepStrictEqual(sequence('frost_spider', 4), ['web', 'sting', 'web', 'sting']);
  assert.deepStrictEqual(sequence('carrion_grub', 4), ['rot', 'devour', 'rot', 'devour']);
  assert.deepStrictEqual(sequence('soul_wraith', 4), ['charm', 'erode', 'charm', 'erode']);
  assert.deepStrictEqual(sequence('marsh_hound', 4), ['frenzy', 'bite', 'bite', 'bite']);
  assert.deepStrictEqual(sequence('bone_spur_ghoul', 6),
    ['spikes', 'spikes', 'fracture', 'spikes', 'spikes', 'fracture']);
  assert.deepStrictEqual(sequence('ironclad_worm', 4), ['burrow', 'tunnel', 'burrow', 'tunnel']);
  assert.deepStrictEqual(sequence('dread_ghoul', 4), ['howl', 'blow', 'howl', 'blow']);
});

test('the broodspider only leaps once it is half dead', () => {
  const c = fight({ player: toughPlayer, enemies: ['plague_broodspider'] });
  assert.deepStrictEqual(moves(c, 3), ['venom', 'venom', 'venom']);
  c.enemies[0].hp = Math.floor(c.enemies[0].maxHp / 2);
  assert.deepStrictEqual(moves(c, 4), ['venom', 'venom', 'leap', 'venom']);
});

test('elites and the boss follow the pack rotations', () => {
  assert.deepStrictEqual(sequence('twin_crag_hound', 4), ['frenzy', 'charge', 'charge', 'charge']);
  assert.deepStrictEqual(sequence('ice_spider_swarm', 6),
    ['webArray', 'venomWeb', 'sneer', 'webArray', 'venomWeb', 'sneer']);
  assert.deepStrictEqual(sequence('abyssal_carrion_king', 4), ['rotWave', 'drain', 'rotWave', 'drain']);
  assert.deepStrictEqual(sequence('giant_worm_lord', 8),
    ['quake', 'spitVenom', 'quake', 'coil', 'quake', 'spitVenom', 'quake', 'coil']);
});

test('the boss switches to phase 2 at half HP and hastens poison', () => {
  const c = fight({ player: toughPlayer, enemies: ['giant_worm_lord'] });
  const boss = c.enemies[0];
  assert.strictEqual(boss.move, 'quake');
  boss.hp = boss.maxHp / 2;
  Game.endTurn(c);
  assert.strictEqual(boss.move, 'charge');
  assert.strictEqual(c.poisonBonus, 2);
  assert.deepStrictEqual(moves(c, 3), ['charge', 'livingVenom', 'charge']);
});

test('the shown intent is exactly what gets executed', () => {
  const solo = Object.keys(Game.ENEMIES).map((id) => [id]);
  for (const enemies of [...solo, ...Object.values(Game.ENCOUNTERS).flat()]) {
    const c = fight({ player: toughPlayer, enemies });
    for (let turn = 0; turn < 8; turn++) {
      c.log.length = 0;
      const expected = c.enemies.flatMap((enemy) => {
        const intent = Game.describeIntent(c, enemy);
        return Array(intent.hits).fill(intent.damage);
      });
      Game.endTurn(c);
      const dealt = c.log
        .map((line) => line.match(/ hits You for (\d+)/))
        .filter(Boolean)
        .map((match) => Number(match[1]));
      assert.deepStrictEqual(dealt, expected, `${enemies} turn ${turn}`);
    }
  }
});

test('intent damage reflects Strength, Weak, Exposed and Guarded', () => {
  const c = fight({ enemies: ['crag_beetle'] });
  const beetle = c.enemies[0];
  beetle.move = 'charge';
  beetle.status = { strength: 3 };
  assert.strictEqual(Game.describeIntent(c, beetle).damage, 10);
  c.player.status = { exposed: 1 };
  assert.strictEqual(Game.describeIntent(c, beetle).damage, 15);
  beetle.status = { strength: 3, weak: 1 };
  assert.strictEqual(Game.describeIntent(c, beetle).damage, 10);
  c.player.status = {};
  c.blockReduction = 2;
  assert.strictEqual(Game.describeIntent(c, beetle).damage, 5);
});

test('intents name the buffs and debuffs they will apply', () => {
  const c = fight({ enemies: ['giant_worm_lord'] });
  const intent = Game.describeIntent(c, c.enemies[0]);
  assert.deepStrictEqual(intent.kinds, ['attack']);
  assert.strictEqual(intent.damage, 18);

  const howl = fight({ enemies: ['dread_ghoul'] });
  const debuff = Game.describeIntent(howl, howl.enemies[0]);
  assert.deepStrictEqual(debuff.kinds, ['debuff']);
  assert.deepStrictEqual(debuff.details, ['Weak 2']);
});

test('conditional moves name their condition and hit harder', () => {
  const c = fight({ player: toughPlayer, enemies: ['frost_spider'] });
  const spider = c.enemies[0];
  Game.endTurn(c);
  assert.strictEqual(spider.move, 'sting');
  assert.strictEqual(Game.describeIntent(c, spider).damage, 6);
  c.player.status = { entangle: 1 };
  assert.strictEqual(Game.describeIntent(c, spider).damage, 11);

  const grub = fight({ player: toughPlayer, enemies: ['carrion_grub'] });
  grub.enemies[0].move = 'devour';
  grub.player.status = { weak: 1 };
  assert.strictEqual(Game.describeIntent(grub, grub.enemies[0]).damage, 9);

  const swarm = fight({ player: toughPlayer, enemies: ['ice_spider_swarm'] });
  swarm.enemies[0].move = 'venomWeb';
  swarm.player.status = { entangle: 1 };
  assert.strictEqual(Game.describeIntent(swarm, swarm.enemies[0]).damage, 13);
});

test('Bone Fracture ignores Block', () => {
  const c = fight({ enemies: ['bone_spur_ghoul'] });
  const ghoul = c.enemies[0];
  ghoul.move = 'fracture';
  c.player.block = 20;
  const hp = c.player.hp;
  Game.endTurn(c);
  assert.strictEqual(c.player.hp, hp - 10, 'all 10 points get through 20 Block');
});

test('the carrion king heals while you are Weak', () => {
  const c = fight({ player: toughPlayer, enemies: ['abyssal_carrion_king'] });
  const king = c.enemies[0];
  king.move = 'drain';
  king.hp = 60;
  c.player.status = { weak: 2 };
  Game.endTurn(c);
  assert.strictEqual(king.hp, 70);
});

test('the ice spider swarm lands a Sneer every third turn', () => {
  const c = fight({ player: toughPlayer, enemies: ['ice_spider_swarm'] });
  for (let i = 0; i < 3; i++) Game.endTurn(c);
  assert.strictEqual(c.player.status.weak, 1);
});
