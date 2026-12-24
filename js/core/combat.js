(function (Game) {
  const HAND_LIMIT = 10;
  const BASE_ENERGY = 3;
  const BASE_DRAW = 5;
  const DECAYING = ['exposed', 'sapped'];
  const DEBUFFS = ['exposed', 'sapped', 'venom'];

  const status = (unit, name) => unit.status[name] || 0;
  const alive = (c) => c.enemies.filter((e) => e.hp > 0);
  const log = (c, text) => c.log.push(text);

  function addStatus(unit, name, amount) {
    unit.status[name] = status(unit, name) + amount;
    if (unit.status[name] === 0) delete unit.status[name];
  }

  function attackValue(base, attacker, target) {
    let value = base + status(attacker, 'might');
    if (status(attacker, 'sapped') > 0) value = Math.floor(value * 0.75);
    if (target && status(target, 'exposed') > 0) value = Math.floor(value * 1.5);
    return Math.max(0, value);
  }

  function absorb(unit, amount) {
    const blocked = Math.min(unit.block, amount);
    unit.block -= blocked;
    const lost = Math.min(unit.hp, amount - blocked);
    unit.hp -= lost;
    return lost;
  }

  function loseHp(unit, amount) {
    unit.hp = Math.max(0, unit.hp - amount);
  }

  function attack(c, attacker, target, base, hits) {
    for (let i = 0; i < hits; i++) {
      if (attacker.hp <= 0 || target.hp <= 0) return;
      const value = attackValue(base, attacker, target);
      const lost = absorb(target, value);
      log(c, `${attacker.name} hits ${target.name} for ${value} (${lost} HP).`);
      if (status(target, 'thorns') > 0) absorb(attacker, status(target, 'thorns'));
    }
  }

  function updateOutcome(c) {
    if (c.player.hp <= 0) c.outcome = 'lost';
    else if (alive(c).length === 0) c.outcome = 'won';
    return c.outcome;
  }

  function drawCards(c, count) {
    for (let i = 0; i < count; i++) {
      if (c.hand.length >= HAND_LIMIT) return;
      if (c.drawPile.length === 0) {
        if (c.discardPile.length === 0) return;
        c.drawPile = c.rng.shuffle(c.discardPile);
        c.discardPile = [];
        log(c, 'Discard pile shuffled into the draw pile.');
      }
      c.hand.push(c.drawPile.pop());
    }
  }

  function spawnEnemy(id, rng) {
    const def = Game.ENEMIES[id];
    const hp = rng.int(def.hp[0], def.hp[1]);
    return { id, name: def.name, hp, maxHp: hp, block: 0, status: {}, history: [], flags: {}, move: null };
  }

  function chooseMove(c, enemy) {
    enemy.move = Game.ENEMIES[enemy.id].next(enemy, c.rng, c);
  }

  function describeIntent(c, enemy) {
    const move = Game.ENEMIES[enemy.id].moves[enemy.move];
    const intent = { name: move.name, kinds: [], damage: 0, hits: 0, block: 0, details: [] };
    const add = (kind) => intent.kinds.includes(kind) || intent.kinds.push(kind);
    for (const e of move.effects) {
      if (e.op === 'damage') {
        add('attack');
        intent.damage = attackValue(e.amount, enemy, c.player);
        intent.hits = e.hits || 1;
      } else if (e.op === 'block') {
        add('block');
        intent.block = e.amount;
      } else if (e.op === 'apply') {
        add(e.to === 'self' ? 'buff' : 'debuff');
        intent.details.push(`${Game.STATUSES[e.status].name} ${e.amount}`);
      } else {
        add('buff');
        intent.details.push(e.op === 'cleanse' ? 'Sheds debuffs' : `Heals allies ${e.amount}`);
      }
    }
    if (intent.kinds.length === 0) intent.kinds.push('charge');
    return intent;
  }

  function startPlayerTurn(c) {
    const p = c.player;
    c.turn += 1;
    // Turn 1 keeps Block granted by relics at combat start.
    if (c.turn > 1) p.block = 0;
    if (status(p, 'venom') > 0) {
      loseHp(p, status(p, 'venom'));
      addStatus(p, 'venom', -1);
      if (updateOutcome(c)) return;
    }
    if (status(p, 'wrath') > 0) addStatus(p, 'might', status(p, 'wrath'));
    if (status(p, 'miasma') > 0) {
      for (const e of alive(c)) addStatus(e, 'venom', status(p, 'miasma'));
    }
    const first = c.turn === 1;
    c.energy = BASE_ENERGY + status(p, 'kindled') + (first ? c.firstTurn.energy : 0);
    drawCards(c, BASE_DRAW + status(p, 'insight') + (first ? c.firstTurn.draw : 0));
  }

  function createCombat({ player, deck, enemies, relics = [], rng }) {
    const c = {
      rng,
      player: { name: 'You', hp: player.hp, maxHp: player.maxHp, block: 0, status: {} },
      enemies: enemies.map((id) => spawnEnemy(id, rng)),
      drawPile: rng.shuffle(deck.map((id, i) => ({ uid: i + 1, id }))),
      hand: [],
      discardPile: [],
      fadedPile: [],
      powers: [],
      energy: 0,
      turn: 0,
      firstTurn: { energy: 0, draw: 0 },
      outcome: null,
      log: [],
    };
    for (const id of relics) Game.RELICS[id].onCombatStart?.(c, addStatus);
    for (const enemy of c.enemies) chooseMove(c, enemy);
    startPlayerTurn(c);
    return c;
  }

  const cardEffects = {
    damage(c, e, target) {
      const targets = e.all ? alive(c) : [target];
      for (const t of targets) attack(c, c.player, t, e.amount, e.hits || 1);
    },
    blockStrike(c, e, target) {
      attack(c, c.player, target, c.player.block, 1);
    },
    block(c, e) {
      c.player.block += e.amount + status(c.player, 'poise');
    },
    doubleBlock(c) {
      c.player.block *= 2;
    },
    draw(c, e) {
      drawCards(c, e.amount);
    },
    energy(c, e) {
      c.energy += e.amount;
    },
    heal(c, e) {
      c.player.hp = Math.min(c.player.maxHp, c.player.hp + e.amount);
    },
    loseHp(c, e) {
      loseHp(c.player, e.amount);
    },
    apply(c, e, target) {
      const unit = e.to === 'self' ? c.player : target;
      if (unit.hp > 0) addStatus(unit, e.status, e.amount);
    },
  };

  function canPlay(c, card) {
    return !c.outcome && Game.CARDS[card.id].cost <= c.energy;
  }

  function playCard(c, uid, targetIndex) {
    const index = c.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return { ok: false, reason: 'Card is not in hand.' };
    const card = c.hand[index];
    const def = Game.CARDS[card.id];
    if (!canPlay(c, card)) return { ok: false, reason: 'Not enough energy.' };
    let target = null;
    if (def.needsTarget) {
      target = c.enemies[targetIndex];
      if (!target || target.hp <= 0) return { ok: false, reason: 'Choose a living enemy.' };
    }
    c.energy -= def.cost;
    c.hand.splice(index, 1);
    log(c, `You play ${def.name}.`);
    for (const effect of def.effects) {
      cardEffects[effect.op](c, effect, target);
      if (updateOutcome(c) === 'lost') break;
    }
    if (def.type === 'power') c.powers.push(card);
    else if (def.fade) c.fadedPile.push(card);
    else c.discardPile.push(card);
    return { ok: true };
  }

  function executeMove(c, enemy, fresh) {
    const move = Game.ENEMIES[enemy.id].moves[enemy.move];
    log(c, `${enemy.name} uses ${move.name}.`);
    for (const e of move.effects) {
      if (e.op === 'damage') attack(c, enemy, c.player, e.amount, e.hits || 1);
      else if (e.op === 'block') enemy.block += e.amount;
      else if (e.op === 'healAllies') {
        for (const ally of alive(c)) ally.hp = Math.min(ally.maxHp, ally.hp + e.amount);
      } else if (e.op === 'cleanse') {
        for (const name of DEBUFFS) delete enemy.status[name];
      } else if (e.op === 'apply' && e.to === 'self') addStatus(enemy, e.status, e.amount);
      else if (e.op === 'apply') {
        if (status(c.player, e.status) === 0) fresh.add(e.status);
        addStatus(c.player, e.status, e.amount);
      }
      if (enemy.hp <= 0 || c.player.hp <= 0) return;
    }
  }

  function decay(unit, skip) {
    for (const name of DECAYING) {
      if (status(unit, name) > 0 && !skip?.has(name)) addStatus(unit, name, -1);
    }
  }

  function endTurn(c) {
    if (c.outcome) return;
    const p = c.player;
    p.block += status(p, 'stoneskin');
    c.discardPile.push(...c.hand);
    c.hand = [];

    const fresh = new Set();
    for (const enemy of c.enemies) {
      if (enemy.hp <= 0) continue;
      enemy.block = 0;
      if (status(enemy, 'venom') > 0) {
        loseHp(enemy, status(enemy, 'venom'));
        log(c, `${enemy.name} suffers from Venom.`);
        addStatus(enemy, 'venom', -1);
        if (enemy.hp <= 0) continue;
      }
      executeMove(c, enemy, fresh);
      if (p.hp <= 0) break;
      if (enemy.hp <= 0) continue;
      enemy.history.push(enemy.move);
      if (status(enemy, 'growth') > 0) addStatus(enemy, 'might', status(enemy, 'growth'));
    }
    if (updateOutcome(c)) return;

    decay(p, fresh);
    for (const enemy of alive(c)) {
      decay(enemy);
      chooseMove(c, enemy);
    }
    startPlayerTurn(c);
  }

  Object.assign(Game, { createCombat, playCard, canPlay, endTurn, drawCards, describeIntent, attackValue, addStatus });
})((globalThis.Game = globalThis.Game || {}));
