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

test('there are 10 regular enemies and 1 boss, all with distinct movesets', () => {
  const all = Object.values(Game.ENEMIES);
  assert.strictEqual(all.filter((e) => !e.boss).length, 10);
  assert.strictEqual(all.filter((e) => e.boss).length, 1);
  assert.strictEqual(new Set(all.map((e) => JSON.stringify(e.moves))).size, 11);
});

test('fixed patterns follow their rotation', () => {
  assert.deepStrictEqual(sequence('cave_rat', 6), ['bite', 'bite', 'gnash', 'bite', 'bite', 'gnash']);
  assert.deepStrictEqual(sequence('moss_slug', 4), ['curl', 'slam', 'curl', 'slam']);
  assert.deepStrictEqual(sequence('bone_archer', 4), ['aim', 'loose', 'snap', 'aim']);
  assert.deepStrictEqual(sequence('ember_wisp', 3), ['kindle', 'scorch', 'scorch']);
  assert.deepStrictEqual(sequence('iron_warden', 4), ['bash', 'crush', 'reforge', 'bash']);
  assert.deepStrictEqual(sequence('grave_colossus', 4), ['stir', 'heave', 'quake', 'stir']);
});

test('random patterns never repeat a move three times in a row', () => {
  for (let seed = 1; seed <= 30; seed++) {
    const c = fight({ player: toughPlayer, enemies: ['thorn_imp'], rng: Game.createRng(seed) });
    assert.doesNotMatch(moves(c, 20).join(','), /(\b\w+\b),\1,\1/);
  }
  const stalker = sequence('fang_stalker', 9);
  assert.deepStrictEqual([stalker[0], stalker[4], stalker[8]], ['mark', 'mark', 'mark']);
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

test('intent damage reflects Might, Sapped and Exposed', () => {
  const c = fight({ enemies: ['moss_slug'] });
  const slug = c.enemies[0];
  slug.move = 'slam';
  slug.status = { might: 3 };
  assert.strictEqual(Game.describeIntent(c, slug).damage, 12);
  c.player.status = { exposed: 1 };
  assert.strictEqual(Game.describeIntent(c, slug).damage, 18);
  slug.status = { might: 3, sapped: 1 };
  assert.strictEqual(Game.describeIntent(c, slug).damage, 13);
});

test('intents name the buffs and debuffs they will apply', () => {
  const c = fight({ enemies: ['cinder_regent'] });
  const intent = Game.describeIntent(c, c.enemies[0]);
  assert.deepStrictEqual(intent.kinds, ['debuff']);
  assert.deepStrictEqual(intent.details, ['Sapped 2', 'Exposed 2']);
});

test('a freshly applied debuff survives the turn it was applied', () => {
  const c = fight({ player: toughPlayer, enemies: ['fang_stalker'] });
  Game.endTurn(c);
  assert.strictEqual(c.player.status.exposed, 2);
  Game.endTurn(c);
  assert.strictEqual(c.player.status.exposed, 1);
});

test('Mire Shaman heals a badly hurt ally', () => {
  const c = fight({ player: toughPlayer, enemies: ['mire_shaman', 'moss_slug'] });
  c.enemies[1].hp = 5;
  Game.endTurn(c);
  assert.strictEqual(c.enemies[0].move, 'rite');
  Game.endTurn(c);
  assert.strictEqual(c.enemies[1].hp, 13);
});

test('Stone Sentry goes berserk below half HP', () => {
  const c = fight({ player: toughPlayer, enemies: ['stone_sentry'] });
  c.enemies[0].hp = 10;
  Game.endTurn(c);
  assert.strictEqual(c.enemies[0].move, 'rampage');
});

test('the boss ignites once below half HP, sheds debuffs and changes pattern', () => {
  const c = fight({ player: toughPlayer, enemies: ['cinder_regent'] });
  const boss = c.enemies[0];
  assert.strictEqual(boss.move, 'decree');
  boss.hp = boss.maxHp / 2;
  Game.endTurn(c);
  assert.strictEqual(boss.move, 'ignite');
  boss.status.exposed = 5;
  boss.status.venom = 2;
  Game.endTurn(c);
  assert.strictEqual(boss.status.exposed, undefined);
  assert.strictEqual(boss.status.venom, undefined);
  assert.deepStrictEqual(moves(c, 4), ['barrage', 'smoulder', 'inferno', 'barrage']);
});
