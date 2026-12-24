const test = require('node:test');
const assert = require('node:assert');
const { Game } = require('./helpers.js');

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
  const pool = Object.values(Game.CARDS).filter((c) => ['common', 'uncommon', 'rare'].includes(c.rarity));
  assert.strictEqual(pool.length, 30);
  for (const type of ['attack', 'skill', 'power']) {
    assert.strictEqual(pool.filter((c) => c.type === type).length, 10, type);
  }
  assert.deepStrictEqual([...new Set(pool.map((c) => c.type))].sort(), ['attack', 'power', 'skill']);
  assert.strictEqual(Object.keys(Game.RELICS).length, 8);
  assert.strictEqual(Object.keys(Game.EVENTS).length, 6);
  assert.strictEqual(Game.STARTER_DECK.length, 10);
});

test('every card can be played', () => {
  for (const def of Object.values(Game.CARDS)) {
    if (def.rarity === 'curse') {
      const cursed = Game.createCombat({
        player: { hp: 75, maxHp: 75 }, deck: Game.STARTER_DECK, enemies: ['plague_flea'], rng: Game.createRng(1),
      });
      cursed.hand = [{ uid: 1, id: def.id }];
      assert.strictEqual(Game.canPlay(cursed, cursed.hand[0]), false, def.id);
      continue;
    }
    for (const upgraded of def.upgrade ? [false, true] : [false]) {
      const c = Game.createCombat({
        player: { hp: 75, maxHp: 75 }, deck: Game.STARTER_DECK, enemies: ['plague_flea'], rng: Game.createRng(1),
      });
      c.energy = 5;
      c.hand = [{ uid: 999, id: def.id, ...(upgraded ? { upgraded: true } : {}) }];
      assert.strictEqual(Game.playCard(c, 999, 0).ok, true, `${def.id}${upgraded ? '+' : ''}`);
    }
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

test('a run starts with 75 HP and the 10 card starter deck', () => {
  const run = newRun();
  assert.strictEqual(run.maxHp, 75);
  assert.strictEqual(run.hp, 75);
  assert.deepStrictEqual(run.deck, Game.STARTER_DECK);
});

test('a won battle carries HP over, pays 15-25 gold and offers 3 distinct cards', () => {
  const run = newRun();
  enter(run, 'battle');
  run.combat.player.hp = 50;
  winCombat(run);
  assert.strictEqual(run.hp, 50);
  assert.ok(run.reward.gold >= 15 && run.reward.gold <= 25, `gold ${run.reward.gold}`);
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

test('elites pay 35-50 gold and also award a relic', () => {
  const run = newRun();
  enter(run, 'elite');
  assert.ok(run.combat.enemies.every((e) => Game.ENEMIES[e.id].elite));
  winCombat(run);
  assert.ok(run.reward.gold >= 35 && run.reward.gold <= 50, `gold ${run.reward.gold}`);
  assert.deepStrictEqual(run.relics, [run.reward.relic]);
});

test('death ends the run', () => {
  const run = newRun();
  enter(run, 'battle');
  run.combat.player.hp = 1;
  run.combat.player.status = { poison: 5 };
  Game.endTurn(run.combat);
  Game.finishCombat(run);
  assert.strictEqual(run.phase, 'lost');
  assert.throws(() => Game.enterNode(run, 'boss'), /Expected phase/);
});

test('beating the boss wins the run and pays 100 gold', () => {
  const run = newRun();
  enter(run, 'boss');
  assert.strictEqual(run.combat.enemies[0].id, 'giant_worm_lord');
  const gold = run.gold;
  winCombat(run);
  assert.strictEqual(run.phase, 'won');
  assert.strictEqual(run.gold, gold + 100);
});

test('the shop prices sit in the pack bands', () => {
  const run = newRun();
  enter(run, 'shop');
  for (const item of run.shop.cards) {
    const [low, high] = Game.CARD_PRICES[Game.CARDS[item.id].rarity];
    assert.ok(item.price >= low && item.price <= high, `${item.id} costs ${item.price}`);
  }
  for (const item of run.shop.relics) {
    const [low, high] = Game.RELIC_PRICES[Game.RELICS[item.id].rarity];
    assert.ok(item.price >= low && item.price <= high, `${item.id} costs ${item.price}`);
  }
  assert.strictEqual(Game.REMOVAL_PRICE, 75);
});

test('the shop sells cards, relics and one card removal', () => {
  const run = newRun();
  enter(run, 'shop');
  run.gold = 2000;
  const gold = run.gold;
  assert.strictEqual(Game.buyCard(run, 0), true);
  assert.strictEqual(Game.buyCard(run, 0), false);
  assert.strictEqual(Game.buyRelic(run, 0), true);
  assert.strictEqual(Game.buyRemoval(run, 0), true);
  assert.strictEqual(Game.buyRemoval(run, 0), false);
  assert.strictEqual(run.deck.length, 10);
  assert.strictEqual(run.gold, gold - run.shop.cards[0].price - run.shop.relics[0].price - 75);
  run.gold = 0;
  assert.strictEqual(Game.buyCard(run, 1), false);
  Game.leaveNode(run);
  assert.strictEqual(run.phase, 'map');
});

test('resting either heals 30% or removes a card', () => {
  const run = newRun();
  enter(run, 'rest');
  run.hp = 10;
  Game.restHeal(run);
  assert.strictEqual(run.hp, 10 + Math.round(75 * 0.3));
  enter(run, 'rest');
  Game.restForget(run, 0);
  assert.strictEqual(run.deck.length, 9);
});

test('every event option resolves and can only be chosen once', () => {
  for (const [id, event] of Object.entries(Game.EVENTS)) {
    assert.ok(event.title && event.text, id);
    event.options.forEach((option, index) => {
      const run = newRun();
      enter(run, 'event');
      run.event.id = id;
      run.event.result = null;
      run.event.removing = 0;
      run.gold = 200;
      run.hp = 60;
      assert.strictEqual(Game.chooseOption(run, index), true, `${id} ${index}`);
      assert.strictEqual(Game.chooseOption(run, index), false);
      while (run.event.removing) Game.eventRemove(run, 0);
      assert.ok(run.event.result);
      Game.leaveNode(run);
    });
  }
});

test('the still lake gives its gift with no choice at all', () => {
  const run = newRun();
  run.hp = 40;
  const text = Game.EVENTS.still_lake.onEnter(run);
  assert.strictEqual(run.hp, 45);
  assert.ok(run.deck.includes('echo'));
  assert.ok(text);
  assert.deepStrictEqual(Game.EVENTS.still_lake.options, []);
});

test('entering an event resolves an event with no options', () => {
  const run = newRun();
  const node = Object.values(run.map.nodes).find((n) => n.type === 'event');
  const parent = Object.values(run.map.nodes).find((n) => n.next.includes(node.id));
  run.position = parent.id;
  run.hp = 40;
  run.seenEvents = Object.keys(Game.EVENTS).filter((id) => id !== 'still_lake');
  Game.enterNode(run, node.id);
  assert.strictEqual(run.event.id, 'still_lake');
  assert.strictEqual(run.hp, 45);
  assert.ok(run.event.result);
});

test('unaffordable event options are refused', () => {
  const run = newRun();
  enter(run, 'event');
  run.event = { id: 'lost_bazaar', result: null, removing: 0 };
  run.gold = 0;
  run.hp = 5;
  assert.strictEqual(Game.chooseOption(run, 0), false);
  assert.strictEqual(Game.chooseOption(run, 1), false);
  assert.strictEqual(Game.chooseOption(run, 2), true);
});

test('the same seed reproduces the same run', () => {
  assert.deepStrictEqual(newRun().map, newRun().map);
});

test('locked cards are only offered once unlocked', () => {
  const locked = Object.values(Game.CARDS).filter((c) => c.locked).map((c) => c.id);
  assert.strictEqual(locked.length, 8);
  assert.deepStrictEqual([...locked].sort(), [...Game.UNLOCK_ORDER].sort());
  const before = Game.cardPool(newRun()).map((c) => c.id);
  assert.ok(locked.every((id) => !before.includes(id)));
  const after = Game.cardPool(newRun({ unlocked: ['footwork'] })).map((c) => c.id);
  assert.ok(after.includes('footwork'));
  assert.strictEqual(after.length, before.length + 1);
});

test('the card pool never offers curses, tokens or starters', () => {
  const run = newRun({ unlocked: [...Game.UNLOCK_ORDER] });
  const pool = Game.cardPool(run);
  assert.strictEqual(pool.length, 30);
  for (const def of pool) assert.ok(['common', 'uncommon', 'rare'].includes(def.rarity), def.id);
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
