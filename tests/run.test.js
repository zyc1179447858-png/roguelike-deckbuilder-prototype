const test = require('node:test');
const assert = require('node:assert');
const { Game, fight } = require('./helpers.js');

// The last four once had no spare battle room to turn into a missing room type.
const SEEDS = [...Array.from({ length: 200 }, (_, i) => i + 1), 13162, 153485, 183876, 197456];
const newRun = (options) => Game.createRun({ seed: 7, ...options });

// Puts the run directly in front of a node of the wanted type and enters it.
function enter(run, type) {
  const node = Object.values(run.map.nodes).find((n) => n.type === type);
  const parent = Object.values(run.map.nodes).find((n) => n.next.includes(node.id));
  run.position = parent ? parent.id : null;
  run.phase = 'map';
  Game.enterNode(run, node.id);
}

function winCombat(run) {
  run.combat.outcome = 'won';
  Game.finishCombat(run);
}

function memoryStorage() {
  const items = new Map();
  return { getItem: (k) => items.get(k) ?? null, setItem: (k, v) => items.set(k, String(v)) };
}

test('the content counts match the design', () => {
  const cards = Object.values(Game.CARDS);
  assert.strictEqual(cards.length, 30);
  assert.deepStrictEqual([...new Set(cards.map((c) => c.type))].sort(), ['attack', 'power', 'skill']);
  assert.strictEqual(Object.keys(Game.RELICS).length, 8);
});

test('every card can be played', () => {
  for (const id of Object.keys(Game.CARDS)) {
    const c = fight();
    c.energy = 3;
    c.hand = [{ uid: 999, id }];
    assert.strictEqual(Game.playCard(c, 999, 0).ok, true, id);
  }
});

test('maps branch, never cross, and every node leads to the boss', () => {
  for (const seed of SEEDS) {
    const { nodes, rows } = Game.generateMap(Game.createRng(seed));
    const list = Object.values(nodes);
    const reached = new Set(list.filter((n) => n.row === 0).map((n) => n.id));
    for (const node of [...list].sort((a, b) => a.row - b.row)) {
      assert.ok(reached.has(node.id), `seed ${seed}: ${node.id} unreachable`);
      if (node.type !== 'boss') assert.ok(node.next.length > 0);
      for (const id of node.next) {
        reached.add(id);
        assert.strictEqual(nodes[id].row, node.row + 1);
        if (id === 'boss') continue;
        for (const other of list.filter((o) => o.row === node.row && o.col > node.col)) {
          for (const otherId of other.next) assert.ok(nodes[otherId].col >= nodes[id].col, `seed ${seed} crosses`);
        }
      }
    }
    assert.ok(list.some((n) => n.next.length > 1), `seed ${seed} has no branch`);
    for (const type of ['battle', 'elite', 'event', 'shop', 'rest', 'boss']) {
      assert.ok(list.some((n) => n.type === type), `seed ${seed} lacks ${type}`);
    }
    assert.ok(list.filter((n) => n.row === rows - 2).every((n) => n.type === 'rest'));
  }
});

test('only connected nodes can be entered', () => {
  const run = newRun();
  assert.throws(() => Game.enterNode(run, 'boss'), /not reachable/);
  const [first] = Game.availableNodes(run);
  Game.enterNode(run, first);
  assert.strictEqual(run.phase, 'combat');
  assert.throws(() => Game.enterNode(run, first), /Expected phase/);
});

test('a won battle carries HP over, pays gold and offers 3 distinct cards', () => {
  const run = newRun();
  enter(run, 'battle');
  run.combat.player.hp = 50;
  winCombat(run);
  assert.strictEqual(run.hp, 50);
  assert.ok(run.gold > 50);
  assert.strictEqual(run.reward.relic, null);
  assert.strictEqual(new Set(run.reward.cards).size, 3);
  Game.takeCard(run, run.reward.cards[0]);
  assert.strictEqual(run.deck.length, 11);
  assert.strictEqual(run.phase, 'map');
});

test('the card reward can be skipped', () => {
  const run = newRun();
  enter(run, 'battle');
  winCombat(run);
  Game.takeCard(run, null);
  assert.strictEqual(run.deck.length, 10);
});

test('elites also award a relic', () => {
  const run = newRun();
  enter(run, 'elite');
  assert.ok(run.combat.enemies.every((e) => Game.ENEMIES[e.id].elite));
  winCombat(run);
  assert.deepStrictEqual(run.relics, [run.reward.relic]);
});

test('death ends the run', () => {
  const run = newRun();
  enter(run, 'battle');
  run.combat.player.hp = 1;
  run.combat.player.status = { venom: 5 };
  Game.endTurn(run.combat);
  Game.finishCombat(run);
  assert.strictEqual(run.phase, 'lost');
  assert.throws(() => Game.enterNode(run, 'boss'), /Expected phase/);
});

test('beating the boss wins the run', () => {
  const run = newRun();
  enter(run, 'boss');
  assert.strictEqual(run.combat.enemies[0].id, 'cinder_regent');
  winCombat(run);
  assert.strictEqual(run.phase, 'won');
});

test('the shop sells cards, relics and one card removal', () => {
  const run = newRun();
  enter(run, 'shop');
  run.gold = 1000;
  assert.strictEqual(Game.buyCard(run, 0), true);
  assert.strictEqual(Game.buyCard(run, 0), false);
  assert.strictEqual(Game.buyRelic(run, 0), true);
  assert.strictEqual(Game.buyRemoval(run, 0), true);
  assert.strictEqual(Game.buyRemoval(run, 0), false);
  assert.strictEqual(run.deck.length, 10);
  run.gold = 0;
  assert.strictEqual(Game.buyCard(run, 1), false);
  Game.leaveNode(run);
  assert.strictEqual(run.phase, 'map');
});

test('resting either heals or removes a card', () => {
  const run = newRun();
  enter(run, 'rest');
  run.hp = 10;
  Game.restHeal(run);
  assert.strictEqual(run.hp, 10 + Math.round(72 * 0.3));
  enter(run, 'rest');
  Game.restForget(run, 0);
  assert.strictEqual(run.deck.length, 9);
});

test('every event option resolves and can only be chosen once', () => {
  for (const [id, event] of Object.entries(Game.EVENTS)) {
    event.options.forEach((option, index) => {
      const run = newRun();
      enter(run, 'event');
      run.event.id = id;
      run.gold = 200;
      assert.strictEqual(Game.chooseOption(run, index), true, `${id} ${index}`);
      assert.strictEqual(Game.chooseOption(run, index), false);
      if (run.event.removing) Game.eventRemove(run, 0);
      assert.ok(run.event.result);
      Game.leaveNode(run);
    });
  }
});

test('unaffordable event options are refused', () => {
  const run = newRun();
  enter(run, 'event');
  run.event.id = 'well';
  run.gold = 0;
  run.hp = 5;
  assert.strictEqual(Game.chooseOption(run, 0), false);
  assert.strictEqual(Game.chooseOption(run, 1), false);
});

test('each of the 8 relics has its effect', () => {
  const combat = (relic) => fight({ relics: [relic] });
  assert.strictEqual(combat('warding_stone').player.block, 8);
  assert.strictEqual(combat('war_totem').player.status.might, 1);
  assert.strictEqual(combat('swift_quill').hand.length, 7);
  const flask = combat('spark_flask');
  assert.strictEqual(flask.energy, 4);
  Game.endTurn(flask);
  assert.strictEqual(flask.energy, 3);

  const run = newRun();
  run.relics = ['mossheart', 'lucky_purse', 'guild_seal', 'camp_kettle'];
  assert.strictEqual(Game.shopPrice(run, 100), 75);
  assert.strictEqual(Game.restAmount(run), Math.round(72 * 0.3) + 15);

  const plain = newRun();
  for (const r of [run, plain]) {
    enter(r, 'battle');
    r.combat.player.hp = 40;
    winCombat(r);
  }
  assert.strictEqual(run.hp, 45);
  assert.strictEqual(run.reward.gold, Math.round(plain.reward.gold * 1.4));
});

test('the same seed reproduces the same run', () => {
  assert.deepStrictEqual(newRun().map, newRun().map);
});

test('locked cards are only offered once unlocked', () => {
  const locked = Object.values(Game.CARDS).filter((c) => c.locked).map((c) => c.id);
  assert.deepStrictEqual([...locked].sort(), [...Game.UNLOCK_ORDER].sort());
  const before = Game.cardPool(newRun()).map((c) => c.id);
  assert.ok(locked.every((id) => !before.includes(id)));
  const after = Game.cardPool(newRun({ unlocked: ['storm_call'] })).map((c) => c.id);
  assert.ok(after.includes('storm_call'));
  assert.strictEqual(after.length, before.length + 1);
});

test('battles and victories unlock cards, and unlocks persist', () => {
  const storage = memoryStorage();
  const meta = Game.createMeta(storage);
  assert.deepStrictEqual(meta.recordBattleWon(), []);
  assert.deepStrictEqual(meta.recordBattleWon(), []);
  assert.deepStrictEqual(meta.recordBattleWon(), [Game.UNLOCK_ORDER[0]]);
  assert.deepStrictEqual(meta.recordVictory(), Game.UNLOCK_ORDER.slice(1, 3));
  assert.deepStrictEqual(Game.createMeta(storage).data.unlocked, Game.UNLOCK_ORDER.slice(0, 3));
  for (let i = 0; i < 30; i++) meta.recordBattleWon();
  assert.deepStrictEqual(meta.data.unlocked, Game.UNLOCK_ORDER);
  assert.strictEqual(meta.battlesToNextUnlock(), 0);
});
