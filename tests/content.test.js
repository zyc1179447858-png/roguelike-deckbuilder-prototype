const test = require('node:test');
const assert = require('node:assert');
const { Game } = require('./helpers.js');

// Every number below is taken from docs/content-pack.md. This suite is the guard rail for the
// content pack, so a balance change is only "done" once it is reflected here.
const def = (id, upgraded = false) => Game.cardDef({ id, upgraded });
const fx = (id, upgraded, pred) => def(id, upgraded).effects.find(pred);
const dmg = (id, upgraded = false) => fx(id, upgraded, (e) => e.op === 'damage');
const blockStrike = (id, upgraded = false) => fx(id, upgraded, (e) => e.op === 'blockStrike');
const block = (id, upgraded = false) => fx(id, upgraded, (e) => e.op === 'block');
const applied = (id, upgraded, status) => fx(id, upgraded, (e) => e.op === 'apply' && e.status === status);
const op = (id, upgraded, name) => fx(id, upgraded, (e) => e.op === name);

const CARD_TABLE = {
  armor_split: ['attack', 1, 'common'],
  flying_blades: ['attack', 1, 'common'],
  ember_stab: ['attack', 1, 'common'],
  shield_slam: ['attack', 1, 'common'],
  charged_blade: ['attack', 2, 'common'],
  flame_surge: ['attack', 2, 'uncommon'],
  returning_blade: ['attack', 1, 'uncommon'],
  mountain_breaker: ['attack', 3, 'uncommon'],
  riposte_echo: ['attack', 1, 'uncommon'],
  final_verdict: ['attack', null, 'rare'],
  tight_guard: ['skill', 1, 'common'],
  swift_sidestep: ['skill', 1, 'common'],
  fuel_spray: ['skill', 0, 'common'],
  steady_bulwark: ['skill', 2, 'common'],
  pulse_siphon: ['skill', 0, 'common'],
  detonate: ['skill', 1, 'uncommon'],
  wait_for_it: ['skill', 0, 'uncommon'],
  battle_rhythm: ['skill', 1, 'uncommon'],
  piercing_recoil: ['skill', 2, 'uncommon'],
  phantom_finale: ['skill', 1, 'rare'],
  heat_field: ['power', 1, 'uncommon'],
  footwork: ['power', 1, 'uncommon'],
  thorned_plate: ['power', 1, 'uncommon'],
  energy_resonance: ['power', 2, 'uncommon'],
  ash_rebirth: ['power', 1, 'uncommon'],
  momentum: ['power', 1, 'uncommon'],
  immovable_stance: ['power', 2, 'rare'],
  inferno_mastery: ['power', 2, 'rare'],
  shadow_cascade: ['power', 2, 'rare'],
  overload_core: ['power', 3, 'rare'],
};

test('all 30 pool cards have the pack cost, type and rarity', () => {
  for (const [id, [type, cost, rarity]] of Object.entries(CARD_TABLE)) {
    const card = Game.CARDS[id];
    assert.ok(card, `${id} is missing`);
    assert.strictEqual(card.type, type, `${id} type`);
    assert.strictEqual(card.cost, cost, `${id} cost`);
    assert.strictEqual(card.rarity, rarity, `${id} rarity`);
  }
  assert.strictEqual(Object.keys(CARD_TABLE).length, 30);
});

test('the attack cards carry the pack numbers', () => {
  assert.deepStrictEqual([dmg('armor_split').amount, applied('armor_split', false, 'exposed').amount], [7, 1]);
  assert.deepStrictEqual([dmg('armor_split', true).amount, applied('armor_split', true, 'exposed').amount], [10, 2]);

  assert.deepStrictEqual(
    [dmg('flying_blades').amount, dmg('flying_blades').hits, dmg('flying_blades').extraHitIfDiscarded],
    [3, 2, 1]
  );
  assert.strictEqual(dmg('flying_blades', true).amount, 4);
  assert.strictEqual(dmg('flying_blades', true).extraHitIfDiscarded, 1);

  assert.deepStrictEqual([dmg('ember_stab').amount, applied('ember_stab', false, 'burn').amount], [6, 3]);
  assert.deepStrictEqual([dmg('ember_stab', true).amount, applied('ember_stab', true, 'burn').amount], [8, 4]);

  assert.deepStrictEqual([blockStrike('shield_slam').cap, blockStrike('shield_slam', true).cap], [18, 26]);

  assert.deepStrictEqual(
    [dmg('charged_blade').amount, op('charged_blade', false, 'refund').amount, op('charged_blade', false, 'refund').ifEnergy],
    [14, 1, 1]
  );
  assert.strictEqual(dmg('charged_blade', true).amount, 18);

  assert.deepStrictEqual(
    [dmg('flame_surge').amount, dmg('flame_surge').all, dmg('flame_surge').burnBonus, dmg('flame_surge', true).amount],
    [10, true, 1, 13]
  );

  assert.deepStrictEqual(
    [dmg('returning_blade').amount, op('returning_blade', false, 'discardRandom').drawIfSkill],
    [8, 1]
  );
  assert.deepStrictEqual(
    [dmg('returning_blade', true).amount, op('returning_blade', true, 'discardRandom').drawIfSkill],
    [11, 2]
  );

  assert.deepStrictEqual(
    [dmg('mountain_breaker').amount, Game.CARDS.mountain_breaker.costRule.min],
    [22, 1]
  );
  assert.deepStrictEqual(
    [dmg('mountain_breaker', true).amount, def('mountain_breaker', true).costRule.min],
    [28, 0]
  );

  assert.deepStrictEqual([dmg('riposte_echo').amount, op('riposte_echo', false, 'blockFromLost').cap], [7, 10]);
  assert.deepStrictEqual([dmg('riposte_echo', true).amount, op('riposte_echo', true, 'blockFromLost').cap], [10, 15]);

  assert.strictEqual(def('final_verdict').xcost, true);
  assert.deepStrictEqual([dmg('final_verdict').amount, dmg('final_verdict').hits], [8, 'X']);
  assert.deepStrictEqual(
    [applied('final_verdict', false, 'exposed').amount, applied('final_verdict', false, 'exposed').whenXAtLeast],
    [2, 3]
  );
  assert.strictEqual(dmg('final_verdict', true).amount, 11);
});

test('the skill cards carry the pack numbers', () => {
  assert.deepStrictEqual(
    [block('tight_guard').amount, op('tight_guard', false, 'nextTurnDraw').amount, block('tight_guard', true).amount],
    [7, 1, 10]
  );

  assert.deepStrictEqual(
    [op('swift_sidestep', false, 'draw').amount, op('swift_sidestep', false, 'discardChoice').amount,
      op('swift_sidestep', false, 'afterimage').amount],
    [2, 1, 4]
  );
  assert.deepStrictEqual(
    [op('swift_sidestep', true, 'draw').amount, op('swift_sidestep', true, 'afterimage').amount],
    [3, 6]
  );

  assert.deepStrictEqual(
    [applied('fuel_spray', false, 'burn').amount, applied('fuel_spray', false, 'fuel').amount,
      applied('fuel_spray', true, 'burn').amount, applied('fuel_spray', true, 'fuel').amount],
    [4, 4, 6, 6]
  );

  assert.deepStrictEqual(
    [block('steady_bulwark').amount, op('steady_bulwark', false, 'blockReduction').amount,
      block('steady_bulwark', true).amount, op('steady_bulwark', true, 'blockReduction').amount],
    [14, 2, 18, 3]
  );

  assert.deepStrictEqual(
    [op('pulse_siphon', false, 'energy').amount, op('pulse_siphon', false, 'loseHp').amount],
    [1, 3]
  );
  assert.deepStrictEqual(
    [op('pulse_siphon', true, 'loseHp').amount, op('pulse_siphon', true, 'draw').amount],
    [2, 1]
  );

  assert.strictEqual(op('detonate', false, 'detonate').keep, undefined);
  assert.strictEqual(op('detonate', true, 'detonate').keep, true);

  const wait = op('wait_for_it', false, 'discardChoice');
  assert.deepStrictEqual([wait.any, wait.reward[0].amount, wait.reward[1].amount], [true, 4, 1]);
  assert.strictEqual(op('wait_for_it', true, 'discardChoice').reward[0].amount, 6);

  assert.deepStrictEqual(
    [op('battle_rhythm', false, 'battleRhythm').energy, op('battle_rhythm', false, 'battleRhythm').block],
    [1, 8]
  );
  assert.deepStrictEqual(
    [op('battle_rhythm', true, 'battleRhythm').energy, op('battle_rhythm', true, 'battleRhythm').block],
    [2, 11]
  );

  assert.deepStrictEqual(
    [block('piercing_recoil').amount, op('piercing_recoil', false, 'riposte').damage,
      op('piercing_recoil', false, 'riposte').exposed],
    [12, 5, 1]
  );
  assert.deepStrictEqual(
    [block('piercing_recoil', true).amount, op('piercing_recoil', true, 'riposte').damage,
      op('piercing_recoil', true, 'riposte').exposed],
    [16, 8, 2]
  );

  assert.strictEqual(def('phantom_finale').exhaust, true);
  assert.strictEqual(op('phantom_finale', false, 'phantomFinale').to, 'draw');
  assert.strictEqual(op('phantom_finale', true, 'phantomFinale').to, 'hand');
});

test('the power cards carry the pack numbers', () => {
  const power = (id, upgraded = false) => def(id, upgraded).power;
  assert.deepStrictEqual([power('heat_field').value, power('heat_field', true).value], [2, 3]);
  assert.deepStrictEqual([power('footwork').value, power('footwork', true).value], [3, 5]);
  assert.deepStrictEqual([power('thorned_plate').value, power('thorned_plate', true).value], [5, 8]);
  assert.deepStrictEqual(
    [def('energy_resonance').cost, def('energy_resonance', true).cost],
    [2, 1]
  );
  assert.deepStrictEqual(
    [power('ash_rebirth').value, power('ash_rebirth').block, power('ash_rebirth', true).value, power('ash_rebirth', true).block],
    [3, 6, 5, 9]
  );
  assert.strictEqual(def('momentum', true).innate, true);
  assert.deepStrictEqual(
    [def('immovable_stance').cost, def('immovable_stance', true).cost, power('immovable_stance').value],
    [2, 1, 30]
  );
  assert.deepStrictEqual(
    [power('inferno_mastery').value, power('inferno_mastery', true).value, def('inferno_mastery', true).cost],
    [1, 2, 1]
  );
  assert.deepStrictEqual(
    [power('shadow_cascade').value, power('shadow_cascade', true).value, power('shadow_cascade', true).max,
      power('shadow_cascade', true).every],
    [3, 1, 2, true]
  );
  assert.deepStrictEqual(
    [power('overload_core').value, def('overload_core').cost, def('overload_core', true).cost],
    [2, 3, 2]
  );
});

test('the starter deck is 4 Strikes, 4 Guards, a Shove and a Toss', () => {
  const counts = Game.STARTER_DECK.reduce((all, id) => ({ ...all, [id]: (all[id] || 0) + 1 }), {});
  assert.deepStrictEqual(counts, {
    basic_strike: 4,
    basic_guard: 4,
    tactical_shove: 1,
    spark_toss: 1,
  });
  assert.deepStrictEqual([dmg('basic_strike').amount, dmg('basic_strike', true).amount], [6, 9]);
  assert.deepStrictEqual([block('basic_guard').amount, block('basic_guard', true).amount], [5, 8]);
  assert.deepStrictEqual(
    [dmg('tactical_shove').amount, op('tactical_shove', false, 'draw').amount,
      op('tactical_shove', false, 'discardChoice').amount],
    [5, 1, 1]
  );
  assert.deepStrictEqual(
    [dmg('tactical_shove', true).amount, op('tactical_shove', true, 'draw').amount],
    [7, 2]
  );
  assert.deepStrictEqual(
    [applied('spark_toss', false, 'burn').amount, block('spark_toss').amount,
      applied('spark_toss', true, 'burn').amount, block('spark_toss', true).amount],
    [2, 4, 4, 6]
  );
});

test('the event cards and curses are not part of the 30 card pool', () => {
  assert.deepStrictEqual([def('echo').type, def('echo').cost, dmg('echo').amount], ['attack', 1, 8]);
  assert.deepStrictEqual([def('starfire_shield').type, def('starfire_shield').cost, block('starfire_shield').amount],
    ['skill', 0, 8]);
  assert.deepStrictEqual([def('flame_impact').type, def('flame_impact').cost, dmg('flame_impact').amount],
    ['attack', 2, 15]);
  for (const curse of ['corrosive_grasp', 'bloodthirst']) {
    assert.strictEqual(def(curse).type, 'curse');
    assert.strictEqual(def(curse).rarity, 'curse');
    assert.strictEqual(def(curse).unplayable, true);
  }
  assert.strictEqual(Game.CARDS.corrosive_grasp.curse.op, 'loseHp');
  assert.strictEqual(Game.CARDS.corrosive_grasp.curse.amount, 1);
  assert.strictEqual(Game.CARDS.bloodthirst.curse.op, 'attackPenalty');
  assert.strictEqual(Game.CARDS.bloodthirst.curse.amount, 2);
});

const ENEMY_TABLE = {
  plague_flea: [[28, 35], { lurk: { block: 6 }, bite: { damage: [4], poison: 2 } }],
  crag_beetle: [[38, 45], { harden: { block: 12 }, charge: { damage: [7, 2] } }],
  frost_spider: [[30, 40], { web: { damage: [8], entangle: 1 }, sting: { damage: [6], swap: ['entangle', 11] } }],
  carrion_grub: [[22, 30], { rot: { damage: [3], weak: 1 }, devour: { damage: [5], swap: ['weak', 9] } }],
  soul_wraith: [[25, 33], { charm: { damage: [5], exposed: 1 }, erode: { damage: [7], swap: ['exposed', 10] } }],
  marsh_hound: [[32, 40], { frenzy: { strength: 2 }, bite: { damage: [9] } }],
  bone_spur_ghoul: [[40, 50], { spikes: { damage: [6, 2] }, fracture: { damage: [10], pierce: true } }],
  plague_broodspider: [[35, 45], { venom: { damage: [6], poison: 2 }, leap: { damage: [12] } }],
  ironclad_worm: [[45, 55], { burrow: { damage: [5], block: 8 }, tunnel: { damage: [5, 2] } }],
  dread_ghoul: [[38, 48], { howl: { weak: 2 }, blow: { damage: [11], swap: ['weak', 14] } }],
  twin_crag_hound: [[80, 100], { frenzy: { strength: 2 }, charge: { damage: [12, 2] } }],
  ice_spider_swarm: [[90, 110], {
    webArray: { damage: [10], entangle: 1 },
    venomWeb: { damage: [8], swap: ['entangle', 13] },
    sneer: { weak: 1 },
  }],
  abyssal_carrion_king: [[100, 120], {
    rotWave: { damage: [12], weak: 2 },
    drain: { damage: [8], heal: [10, 'weak'] },
  }],
  giant_worm_lord: [[250, 300], {
    quake: { damage: [18] },
    spitVenom: { poison: 3 },
    coil: { block: 15 },
    charge: { damage: [13, 2] },
    livingVenom: { damage: [9], poison: 2 },
  }],
};

test('every enemy has the pack HP range and move numbers', () => {
  for (const [id, [hp, moves]] of Object.entries(ENEMY_TABLE)) {
    const enemy = Game.ENEMIES[id];
    assert.ok(enemy, `${id} is missing`);
    assert.deepStrictEqual(enemy.hp, hp, `${id} HP`);
    for (const [key, spec] of Object.entries(moves)) {
      const move = enemy.moves[key];
      assert.ok(move, `${id}.${key} is missing`);
      if (spec.damage) {
        const hit = move.effects.find((e) => e.op === 'damage');
        assert.deepStrictEqual([hit.amount, hit.hits || 1], [spec.damage[0], spec.damage[1] || 1], `${id}.${key} damage`);
        if (spec.swap) assert.deepStrictEqual([hit.swap.status, hit.swap.amount], spec.swap, `${id}.${key} swap`);
        if (spec.pierce) assert.strictEqual(hit.pierce, true, `${id}.${key} pierce`);
      }
      if (spec.block) {
        assert.strictEqual(move.effects.find((e) => e.op === 'block').amount, spec.block, `${id}.${key} block`);
      }
      if (spec.strength) {
        const buff = move.effects.find((e) => e.op === 'apply' && e.to === 'self');
        assert.deepStrictEqual([buff.status, buff.amount], ['strength', spec.strength], `${id}.${key} strength`);
      }
      for (const status of ['poison', 'weak', 'exposed', 'entangle']) {
        if (spec[status] === undefined) continue;
        const debuff = move.effects.find((e) => e.op === 'apply' && e.to === 'player' && e.status === status);
        assert.strictEqual(debuff.amount, spec[status], `${id}.${key} ${status}`);
      }
      if (spec.heal) {
        const heal = move.effects.find((e) => e.op === 'heal');
        assert.deepStrictEqual([heal.amount, heal.whenStatus], spec.heal, `${id}.${key} heal`);
      }
    }
  }
});

test('the events charge the pack prices', () => {
  const labels = (id) => Game.EVENTS[id].options.map((o) => o.label).join(' | ');
  assert.match(labels('lost_bazaar'), /35 gold/);
  assert.match(labels('lost_bazaar'), /8 HP/);
  assert.match(labels('lost_bazaar'), /5 gold/);
  assert.match(labels('shattered_stele'), /25 gold/);
  assert.match(labels('shattered_stele'), /8 gold/);
  assert.match(labels('shattered_stele'), /5 HP/);
  assert.match(labels('ember_altar'), /45 gold/);
  assert.match(labels('ember_altar'), /12 HP/);
  assert.match(labels('mist_caravan'), /50 gold to remove 1/);
  assert.match(labels('mist_caravan'), /85 gold to remove 2/);
  assert.match(labels('wasteland_ruins'), /25 gold/);
  assert.match(labels('wasteland_ruins'), /10 HP/);
  assert.match(labels('wasteland_ruins'), /40 gold/);
});

test('the shop bands match the pack price table', () => {
  assert.deepStrictEqual(Game.CARD_PRICES.common, [45, 55]);
  assert.deepStrictEqual(Game.CARD_PRICES.uncommon, [70, 85]);
  assert.deepStrictEqual(Game.CARD_PRICES.rare, [150, 175]);
  assert.deepStrictEqual(Game.RELIC_PRICES.common, [140, 160]);
  assert.deepStrictEqual(Game.RELIC_PRICES.uncommon, [240, 260]);
  assert.deepStrictEqual(Game.RELIC_PRICES.rare, [290, 320]);
  assert.deepStrictEqual(Game.GOLD.battle, [15, 25]);
  assert.deepStrictEqual(Game.GOLD.elite, [35, 50]);
});
