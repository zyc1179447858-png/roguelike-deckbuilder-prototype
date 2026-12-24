(function (Game) {
  const START_HP = 72;
  const START_GOLD = 50;
  const REST_FRACTION = 0.3;
  const REMOVAL_PRICE = 60;
  const CARD_PRICES = { common: 45, uncommon: 70, rare: 115 };
  const RELIC_PRICE = 130;
  const RARITY_WEIGHTS = { common: 60, uncommon: 32, rare: 8 };
  const ELITE_RARITY_WEIGHTS = { common: 40, uncommon: 40, rare: 20 };
  const GOLD = { battle: [12, 20], elite: [30, 40] };
  const EARLY_ROWS = 3;

  function requirePhase(run, phase) {
    if (run.phase !== phase) throw new Error(`Expected phase "${phase}", got "${run.phase}".`);
  }

  function relicValue(run, key, initial, combine) {
    return run.relics.reduce((total, id) => {
      const value = Game.RELICS[id][key];
      return value === undefined ? total : combine(total, value);
    }, initial);
  }

  function healRun(run, amount) {
    run.hp = Math.min(run.maxHp, run.hp + amount);
  }

  function cardPool(run) {
    return Object.values(Game.CARDS).filter(
      (c) => c.rarity !== 'starter' && (!c.locked || run.unlocked.includes(c.id))
    );
  }

  // Returns up to `count` distinct card ids, weighted by rarity.
  function rollCards(run, count, weights = RARITY_WEIGHTS) {
    const picked = [];
    while (picked.length < count) {
      const remaining = cardPool(run).filter((c) => weights[c.rarity] && !picked.includes(c.id));
      if (!remaining.length) break;
      const rarities = Object.entries(weights).filter(([r]) => remaining.some((c) => c.rarity === r));
      let roll = run.rng.next() * rarities.reduce((sum, [, w]) => sum + w, 0);
      const rarity = rarities.find(([, w]) => (roll -= w) < 0)[0];
      picked.push(run.rng.pick(remaining.filter((c) => c.rarity === rarity)).id);
    }
    return picked;
  }

  const unownedRelics = (run) => Object.keys(Game.RELICS).filter((id) => !run.relics.includes(id));

  function gainRandomRelic(run) {
    const options = unownedRelics(run);
    if (!options.length) return null;
    const id = run.rng.pick(options);
    run.relics.push(id);
    return id;
  }

  function createRun({ seed, unlocked = [] }) {
    const rng = Game.createRng(seed);
    return {
      rng,
      unlocked: [...unlocked],
      hp: START_HP,
      maxHp: START_HP,
      gold: START_GOLD,
      deck: [...Game.STARTER_DECK],
      relics: [],
      map: Game.generateMap(rng),
      position: null,
      visited: [],
      seenEvents: [],
      lastEncounter: null,
      phase: 'map',
      combat: null,
      reward: null,
      shop: null,
      event: null,
    };
  }

  function availableNodes(run) {
    if (run.position) return run.map.nodes[run.position].next;
    return Object.values(run.map.nodes).filter((n) => n.row === 0).map((n) => n.id);
  }

  function startCombat(run, node) {
    let tier = node.type;
    if (tier === 'battle') tier = node.row < EARLY_ROWS ? 'early' : 'late';
    const options = Game.ENCOUNTERS[tier];
    const fresh = options.filter((e) => e !== run.lastEncounter);
    const encounter = run.rng.pick(fresh.length ? fresh : options);
    run.lastEncounter = encounter;
    run.combat = Game.createCombat({
      player: { hp: run.hp, maxHp: run.maxHp },
      deck: run.deck,
      enemies: encounter,
      relics: run.relics,
      rng: run.rng,
    });
    run.phase = 'combat';
  }

  function openShop(run) {
    const jitter = (base) => Math.round(base * (0.9 + run.rng.next() * 0.2));
    run.shop = {
      cards: rollCards(run, 5).map((id) => ({ id, price: jitter(CARD_PRICES[Game.CARDS[id].rarity]), sold: false })),
      relics: run.rng
        .shuffle(unownedRelics(run))
        .slice(0, 2)
        .map((id) => ({ id, price: jitter(RELIC_PRICE), sold: false })),
      removalUsed: false,
    };
    run.phase = 'shop';
  }

  function openEvent(run) {
    const all = Object.keys(Game.EVENTS);
    const unseen = all.filter((id) => !run.seenEvents.includes(id));
    const id = run.rng.pick(unseen.length ? unseen : all);
    run.seenEvents.push(id);
    run.event = { id, result: null, removing: false };
    run.phase = 'event';
  }

  function enterNode(run, nodeId) {
    requirePhase(run, 'map');
    if (!availableNodes(run).includes(nodeId)) throw new Error(`Node ${nodeId} is not reachable.`);
    const node = run.map.nodes[nodeId];
    run.position = nodeId;
    run.visited.push(nodeId);
    if (node.type === 'shop') openShop(run);
    else if (node.type === 'event') openEvent(run);
    else if (node.type === 'rest') run.phase = 'rest';
    else startCombat(run, node);
  }

  function finishCombat(run) {
    requirePhase(run, 'combat');
    const { combat } = run;
    if (!combat.outcome) throw new Error('Combat is still in progress.');
    run.hp = combat.player.hp;
    run.combat = null;
    if (combat.outcome === 'lost') {
      run.phase = 'lost';
      return;
    }
    for (const id of run.relics) Game.RELICS[id].onCombatWon?.(run);
    const type = run.map.nodes[run.position].type;
    if (type === 'boss') {
      run.phase = 'won';
      return;
    }
    const base = run.rng.int(...GOLD[type]);
    const gold = Math.round(base * relicValue(run, 'goldMultiplier', 1, (a, b) => a * b));
    run.gold += gold;
    const elite = type === 'elite';
    run.reward = {
      gold,
      relic: elite ? gainRandomRelic(run) : null,
      cards: rollCards(run, 3, elite ? ELITE_RARITY_WEIGHTS : RARITY_WEIGHTS),
    };
    run.phase = 'reward';
  }

  // Pass null to skip the card.
  function takeCard(run, cardId) {
    requirePhase(run, 'reward');
    if (cardId !== null) {
      if (!run.reward.cards.includes(cardId)) throw new Error(`${cardId} was not offered.`);
      run.deck.push(cardId);
    }
    run.reward = null;
    run.phase = 'map';
  }

  const shopPrice = (run, base) => Math.round(base * relicValue(run, 'priceMultiplier', 1, (a, b) => a * b));

  function spend(run, base) {
    requirePhase(run, 'shop');
    const cost = shopPrice(run, base);
    if (run.gold < cost) return false;
    run.gold -= cost;
    return true;
  }

  function buyCard(run, index) {
    const item = run.shop.cards[index];
    if (item.sold || !spend(run, item.price)) return false;
    item.sold = true;
    run.deck.push(item.id);
    return true;
  }

  function buyRelic(run, index) {
    const item = run.shop.relics[index];
    if (item.sold || !spend(run, item.price)) return false;
    item.sold = true;
    run.relics.push(item.id);
    return true;
  }

  function buyRemoval(run, deckIndex) {
    if (run.shop.removalUsed || !spend(run, REMOVAL_PRICE)) return false;
    run.shop.removalUsed = true;
    run.deck.splice(deckIndex, 1);
    return true;
  }

  const restAmount = (run) =>
    Math.round(run.maxHp * REST_FRACTION) + relicValue(run, 'restBonus', 0, (a, b) => a + b);

  function restHeal(run) {
    requirePhase(run, 'rest');
    healRun(run, restAmount(run));
    run.phase = 'map';
  }

  function restForget(run, deckIndex) {
    requirePhase(run, 'rest');
    run.deck.splice(deckIndex, 1);
    run.phase = 'map';
  }

  function chooseOption(run, index) {
    requirePhase(run, 'event');
    const option = Game.EVENTS[run.event.id].options[index];
    if (run.event.result || (option.can && !option.can(run))) return false;
    run.event.result = option.apply(run);
    return true;
  }

  function eventRemove(run, deckIndex) {
    requirePhase(run, 'event');
    if (!run.event.removing) throw new Error('This event is not removing a card.');
    const [id] = run.deck.splice(deckIndex, 1);
    run.event.removing = false;
    run.event.result = `You forget ${Game.CARDS[id].name}.`;
  }

  function leaveNode(run) {
    if (run.phase !== 'shop' && run.phase !== 'event') throw new Error(`Cannot leave during ${run.phase}.`);
    run.shop = null;
    run.event = null;
    run.phase = 'map';
  }

  Object.assign(Game, {
    createRun, availableNodes, enterNode, finishCombat, takeCard, rollCards, cardPool, gainRandomRelic,
    healRun, shopPrice, buyCard, buyRelic, buyRemoval, restAmount, restHeal, restForget,
    chooseOption, eventRemove, leaveNode, REMOVAL_PRICE,
  });
})((globalThis.Game = globalThis.Game || {}));
