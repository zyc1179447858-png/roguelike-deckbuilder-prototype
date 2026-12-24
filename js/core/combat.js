(function (Game) {
  const HAND_LIMIT = 10;
  const BASE_ENERGY = 3;
  const BASE_DRAW = 5;

  const status = (unit, name) => unit.status[name] || 0;
  const alive = (c) => c.enemies.filter((e) => e.hp > 0);
  const log = (c, text) => c.log.push(text);

  function addStatus(unit, name, amount) {
    unit.status[name] = status(unit, name) + amount;
    if (unit.status[name] <= 0) delete unit.status[name];
  }

  // Sums one field of every copy of a power in play. `value` is the default field.
  function powerSum(c, key, field = 'value') {
    return c.powers.reduce((total, card) => {
      const def = Game.cardDef(card);
      if (!def.power || def.power.key !== key) return total;
      return total + (def.power[field] || 0);
    }, 0);
  }

  const powerCount = (c, key) =>
    c.powers.filter((card) => Game.cardDef(card).power?.key === key).length;

  // Burn is the one status every source strengthens.
  function applyStatus(c, unit, name, amount) {
    if (amount > 0 && name === 'burn') amount += powerSum(c, 'infernoMastery');
    addStatus(unit, name, amount);
  }

  function attackValue(base, attacker, target) {
    let value = base + status(attacker, 'strength');
    if (status(attacker, 'weak') > 0) value = Math.floor(value * 0.75);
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

  function loseHp(c, unit, amount) {
    unit.hp = Math.max(0, unit.hp - amount);
    if (unit === c.player) Game.relicHook(c, 'onPlayerHpChanged');
  }

  const nextUid = (c) => (c.uidSeq += 1);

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

  function addCardToHand(c, id, upgraded = false) {
    c.hand.push({ uid: nextUid(c), id, ...(upgraded ? { upgraded: true } : {}) });
  }

  function spawnEnemy(id, rng) {
    const def = Game.ENEMIES[id];
    const hp = rng.int(def.hp[0], def.hp[1]);
    return { id, name: def.name, hp, maxHp: hp, block: 0, status: {}, history: [], flags: {}, move: null };
  }

  function chooseMove(c, enemy) {
    enemy.move = Game.ENEMIES[enemy.id].next(enemy, c.rng, c);
  }

  const moveBase = (e, c) =>
    e.swap && status(c.player, e.swap.status) > 0 ? e.swap.amount : e.amount;

  function describeIntent(c, enemy) {
    const move = Game.ENEMIES[enemy.id].moves[enemy.move];
    const intent = { name: move.name, kinds: [], damage: 0, hits: 0, block: 0, details: [] };
    const add = (kind) => intent.kinds.includes(kind) || intent.kinds.push(kind);
    for (const e of move.effects) {
      if (e.op === 'damage') {
        add('attack');
        const value = attackValue(moveBase(e, c), enemy, c.player);
        intent.damage = Math.max(0, value - c.blockReduction);
        intent.hits = e.hits || 1;
        if (e.pierce) intent.details.push('Ignores Block');
        if (e.swap && status(c.player, e.swap.status) > 0) {
          intent.details.push(`Stronger while you are ${Game.STATUSES[e.swap.status].name}`);
        }
      } else if (e.op === 'block') {
        add('block');
        intent.block = e.amount;
      } else if (e.op === 'heal') {
        add('buff');
        const name = Game.STATUSES[e.whenStatus]?.name;
        intent.details.push(name ? `Heals ${e.amount} while you are ${name}` : `Heals ${e.amount}`);
      } else if (e.op === 'apply') {
        add(e.to === 'self' ? 'buff' : 'debuff');
        intent.details.push(`${Game.STATUSES[e.status].name} ${e.amount}`);
      }
    }
    if (intent.kinds.length === 0) intent.kinds.push('charge');
    return intent;
  }

  // --- damage -------------------------------------------------------------

  function onEnemyDeath(c, enemy) {
    if (enemy.flags.deathHandled) return;
    enemy.flags.deathHandled = true;
    log(c, `${enemy.name} falls.`);
    if (powerSum(c, 'ashRebirth') > 0 && status(enemy, 'burn') > 0) {
      c.player.hp = Math.min(c.player.maxHp, c.player.hp + powerSum(c, 'ashRebirth'));
      c.player.block += powerSum(c, 'ashRebirth', 'block');
      log(c, 'Ash Rebirth returns part of the fire.');
    }
  }

  // Damage that is not an attack: Block does not stop it.
  function damageEnemy(c, enemy, amount, source) {
    enemy.hp = Math.max(0, enemy.hp - amount);
    log(c, `${source} deals ${amount} to ${enemy.name}.`);
    if (enemy.hp <= 0) onEnemyDeath(c, enemy);
  }

  const bloodthirstPenalty = (c) =>
    c.hand.reduce((total, card) => {
      const def = Game.cardDef(card);
      return total + (def.curse?.op === 'attackPenalty' ? def.curse.amount : 0);
    }, 0);

  function playerHit(c, target, base, bonus = 0) {
    let value = base + bonus + status(c.player, 'strength');
    if (status(c.player, 'weak') > 0) value = Math.floor(value * 0.75);
    if (status(target, 'exposed') > 0) value = Math.floor(value * 1.5);
    value = Math.max(0, value);
    const lost = absorb(target, value);
    log(c, `You hit ${target.name} for ${value} (${lost} HP).`);
    if (target.hp <= 0) onEnemyDeath(c, target);
  }

  function enemyHit(c, enemy, e) {
    const hits = e.hits || 1;
    for (let i = 0; i < hits; i++) {
      if (enemy.hp <= 0 || c.player.hp <= 0) return;
      const value = Math.max(0, attackValue(moveBase(e, c), enemy, c.player) - c.blockReduction);
      const blockBefore = c.player.block;
      let lost;
      if (e.pierce) {
        lost = Math.min(c.player.hp, value);
        c.player.hp -= lost;
      } else {
        lost = absorb(c.player, value);
        c.blockLost += Math.min(blockBefore, value);
      }
      log(c, `${enemy.name} hits ${c.player.name} for ${value} (${lost} HP).`);
      if (lost === 0 && value > 0 && c.riposte) {
        applyStatus(c, enemy, 'exposed', c.riposte.exposed);
        damageEnemy(c, enemy, c.riposte.damage, 'Piercing Recoil');
      }
      if (c.player.hp <= 0) return;
      Game.relicHook(c, 'onPlayerHpChanged');
    }
    if (status(c.player, 'exposed') > 0) addStatus(c.player, 'exposed', -1);
  }

  // --- player turn --------------------------------------------------------

  function startPlayerTurn(c) {
    const p = c.player;
    c.turn += 1;
    if (c.turn > 1) {
      const decay = powerSum(c, 'immovable');
      p.block = decay > 0 ? Math.floor((p.block * (100 - decay)) / 100) : 0;
    }

    c.attackBonus = 0;
    c.blockReduction = 0;
    c.riposte = null;
    c.cardsPlayed = 0;
    c.energySpent = 0;
    c.attackPlayedThisTurn = 0;
    c.discardsThisTurn = 0;
    c.cascadeTriggers = 0;
    c.firstCardPlayed = false;

    const entangle = status(p, 'entangle');
    if (entangle > 0) delete p.status.entangle;

    c.energy = BASE_ENERGY + powerSum(c, 'overload');
    let extraDraw = c.nextTurnDraw;
    c.nextTurnDraw = 0;
    if (c.resonancePending) {
      c.resonancePending = false;
      c.energy += 1;
      extraDraw += 1;
    }

    const innate = c.turn === 1 ? c.innateCount : 0;
    drawCards(c, Math.max(0, BASE_DRAW + extraDraw - entangle - innate));

    const heat = powerSum(c, 'heatField');
    if (heat > 0) {
      for (const enemy of alive(c)) applyStatus(c, enemy, 'burn', heat);
      log(c, 'Heat Field sears every enemy.');
    }
    updateOutcome(c);
  }

  function createCombat({ player, deck, enemies, relics = [], rng }) {
    const c = {
      rng,
      player: { name: 'You', hp: player.hp, maxHp: player.maxHp, block: 0, status: {} },
      enemies: enemies.map((id) => spawnEnemy(id, rng)),
      drawPile: rng.shuffle(
        deck.map((entry, i) => ({ uid: i + 1, ...(typeof entry === 'string' ? { id: entry } : entry) }))
      ),
      hand: [],
      discardPile: [],
      exhaustPile: [],
      powers: [],
      relics: [...relics],
      relicState: {},
      energy: 0,
      turn: 0,
      outcome: null,
      log: [],
      uidSeq: deck.length,
      innateCount: 0,
      attackBonus: 0,
      darkTide: 0,
      blockReduction: 0,
      riposte: null,
      blockLost: 0,
      poisonBonus: 0,
      cardsPlayed: 0,
      energySpent: 0,
      attackPlayedThisTurn: 0,
      discardsThisTurn: 0,
      cascadeTriggers: 0,
      heavyCardsPlayed: 0,
      nextTurnDraw: 0,
      resonancePending: false,
      firstCardPlayed: false,
      xValue: 0,
      pending: null,
    };

    const innate = [];
    c.drawPile = c.drawPile.filter((card) => {
      if (!Game.cardDef(card).innate) return true;
      innate.push(card);
      return false;
    });
    c.innateCount = innate.length;
    c.hand.push(...innate);

    Game.relicHook(c, 'onCombatStart');
    for (const enemy of c.enemies) chooseMove(c, enemy);
    startPlayerTurn(c);
    return c;
  }

  // --- card effects -------------------------------------------------------

  function discardOne(c, card) {
    c.discardPile.push(card);
    c.discardsThisTurn += 1;
    const foot = powerSum(c, 'footwork');
    if (foot > 0) {
      const target = alive(c).sort((a, b) => a.hp - b.hp)[0];
      if (target) damageEnemy(c, target, foot, 'Footwork');
    }
    const cascade = powerSum(c, 'shadowCascade');
    if (cascade > 0) {
      const every = powerSum(c, 'shadowCascade', 'every') > 0;
      const max = powerSum(c, 'shadowCascade', 'max') || 1;
      if ((every || c.discardsThisTurn === cascade) && c.cascadeTriggers < max) {
        c.cascadeTriggers += 1;
        c.energy += 1;
        drawCards(c, 1);
        log(c, 'Shadow Cascade answers.');
      }
    }
  }

  function finishPending(c) {
    c.pending = null;
  }

  function beginDiscard(c, { amount, any, max, reward, label }) {
    const limit = any ? Math.min(max ?? c.hand.length, c.hand.length) : Math.min(amount, c.hand.length);
    if (limit <= 0) return false;
    c.pending = {
      kind: 'discard',
      label: label || 'Discard',
      any: Boolean(any),
      remaining: limit,
      max: limit,
      discarded: 0,
      reward: reward || [],
    };
    return true;
  }

  function discardForPending(c, uid) {
    if (!c.pending) return false;
    const index = c.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return false;
    const [card] = c.hand.splice(index, 1);
    discardOne(c, card);
    log(c, `You discard ${Game.cardDef(card).name}.`);
    for (const effect of c.pending.reward) cardEffects[effect.op](c, effect);
    c.pending.discarded += 1;
    c.pending.remaining -= 1;
    if (c.pending.remaining <= 0 || c.pending.discarded >= c.pending.max || c.hand.length === 0) {
      finishPending(c);
    }
    updateOutcome(c);
    return true;
  }

  const cardEffects = {
    damage(c, e, target) {
      const targets = e.all ? alive(c) : [target];
      let hits = e.hits === 'X' ? c.xValue : e.hits || 1;
      if (e.extraHitIfDiscarded && c.discardsThisTurn > 0) hits += e.extraHitIfDiscarded;
      for (const unit of targets) {
        const flat = (e.burnBonus ? e.burnBonus * status(unit, 'burn') : 0) + c.attackBonus;
        let first = true;
        for (let i = 0; i < hits; i++) {
          if (unit.hp <= 0 || c.player.hp <= 0) break;
          let bonus = 0;
          if (first && status(unit, 'fuel') > 0) {
            bonus += status(unit, 'fuel');
            delete unit.status.fuel;
          }
          if (first && c.darkTide > 0) {
            bonus += c.darkTide;
            c.darkTide = 0;
          }
          playerHit(c, unit, Math.max(0, e.amount + flat - bloodthirstPenalty(c)), bonus);
          first = false;
        }
        if (status(unit, 'exposed') > 0) addStatus(unit, 'exposed', -1);
      }
    },
    blockStrike(c, e, target) {
      playerHit(c, target, Math.min(c.player.block, e.cap));
    },
    block(c, e) {
      c.player.block += e.amount;
    },
    blockFromLost(c, e) {
      c.player.block += Math.min(e.cap, c.blockLost);
    },
    blockReduction(c, e) {
      c.blockReduction += e.amount;
    },
    draw(c, e) {
      drawCards(c, e.amount);
    },
    energy(c, e) {
      c.energy += e.amount;
    },
    loseHp(c, e) {
      loseHp(c, c.player, e.amount);
    },
    afterimage(c, e) {
      addStatus(c.player, 'afterimage', e.amount);
    },
    nextTurnDraw(c, e) {
      c.nextTurnDraw += e.amount;
    },
    refund(c, e) {
      if (c.energy >= e.ifEnergy) c.energy += e.amount;
    },
    riposte(c, e) {
      c.riposte = {
        exposed: (c.riposte?.exposed || 0) + e.exposed,
        damage: (c.riposte?.damage || 0) + e.damage,
      };
    },
    apply(c, e, target) {
      if (e.whenXAtLeast && c.xValue < e.whenXAtLeast) return;
      const units = e.to === 'self' ? [c.player] : e.to === 'all' ? alive(c) : [target];
      for (const unit of units) {
        if (!unit || unit.hp <= 0) continue;
        applyStatus(c, unit, e.status, e.amount);
      }
    },
    discardRandom(c, e) {
      for (let i = 0; i < e.amount && c.hand.length > 0; i++) {
        const [card] = c.hand.splice(c.rng.int(0, c.hand.length - 1), 1);
        const def = Game.cardDef(card);
        discardOne(c, card);
        log(c, `You discard ${def.name}.`);
        if (e.drawIfSkill && def.type === 'skill') drawCards(c, e.drawIfSkill);
      }
    },
    discardChoice(c, e) {
      beginDiscard(c, { amount: e.amount, any: e.any, reward: e.reward });
    },
    detonate(c, e, target) {
      const stacks = status(target, 'burn');
      if (stacks <= 0) {
        log(c, `${target.name} has no Burn to detonate.`);
        return;
      }
      damageEnemy(c, target, (stacks * (stacks + 1)) / 2, 'Detonate');
      if (!e.keep) addStatus(target, 'burn', -(stacks - Math.floor(stacks / 2)));
    },
    battleRhythm(c, e) {
      const count = (type) => c.hand.filter((card) => Game.cardDef(card).type === type).length;
      const attacks = count('attack');
      const skills = count('skill');
      if (attacks > skills) c.energy += e.energy;
      else if (skills > attacks) c.player.block += e.block;
    },
    phantomFinale(c, e) {
      const nonAttacks = c.hand.filter((card) => Game.cardDef(card).type !== 'attack');
      for (const card of nonAttacks) {
        c.hand = c.hand.filter((held) => held.uid !== card.uid);
        c.exhaustPile.push(card);
        c.energy += 1;
      }
      log(c, `Phantom Finale consumes ${nonAttacks.length} card(s).`);
      const token = { uid: nextUid(c), id: 'flying_blades', upgraded: true };
      if (e.to === 'hand') {
        token.freeThisTurn = c.turn;
        c.hand.push(token);
      } else {
        c.drawPile.push(token);
      }
    },
  };

  // --- playing cards ------------------------------------------------------

  function cardCost(c, card) {
    const def = Game.cardDef(card);
    if (def.unplayable) return Infinity;
    if (card.freeThisTurn === c.turn) return 0;
    if (def.xcost) return c.energy;
    let cost = def.cost;
    if (def.costRule?.kind === 'mountain') {
      cost = Math.max(def.costRule.min, cost - c.heavyCardsPlayed);
    }
    if (!c.firstCardPlayed) cost += powerCount(c, 'overload');
    return Math.max(0, cost);
  }

  function canPlay(c, card) {
    return !c.outcome && !c.pending && cardCost(c, card) <= c.energy;
  }

  function playCard(c, uid, targetIndex) {
    if (c.pending) return { ok: false, reason: 'Finish discarding first.' };
    const index = c.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return { ok: false, reason: 'Card is not in hand.' };
    const card = c.hand[index];
    const def = Game.cardDef(card);
    if (def.unplayable) return { ok: false, reason: 'This card cannot be played.' };
    const cost = cardCost(c, card);
    if (c.outcome || cost > c.energy) return { ok: false, reason: 'Not enough energy.' };
    let target = null;
    if (def.needsTarget) {
      target = c.enemies[targetIndex];
      if (!target || target.hp <= 0) return { ok: false, reason: 'Choose a living enemy.' };
    }

    const lastCardInHand = c.hand.length === 1;
    c.energy -= cost;
    c.hand.splice(index, 1);
    log(c, `You play ${def.name}${def.upgraded ? '+' : ''}.`);

    c.cardsPlayed += 1;
    c.energySpent += cost;
    if (def.type === 'attack') c.attackPlayedThisTurn += 1;
    c.heavyCardsPlayed += cost >= 2 ? 1 : 0;
    c.firstCardPlayed = true;
    c.xValue = def.xcost ? cost : 0;

    for (const effect of def.effects) {
      cardEffects[effect.op](c, effect, target);
      if (updateOutcome(c) === 'lost') break;
    }
    c.xValue = 0;

    if (def.exhaust) c.exhaustPile.push(card);
    else if (def.type === 'power') c.powers.push(card);
    else c.discardPile.push(card);

    c.lastCardInHand = lastCardInHand;
    Game.relicHook(c, 'onCardPlayed', card, def, cost);
    c.lastCardInHand = false;

    if (powerSum(c, 'energyResonance') > 0 && c.energySpent >= 4) c.resonancePending = true;
    updateOutcome(c);
    return { ok: true };
  }

  // --- enemy turn ---------------------------------------------------------

  function executeMove(c, enemy, fresh) {
    const move = Game.ENEMIES[enemy.id].moves[enemy.move];
    log(c, `${enemy.name} uses ${move.name}.`);
    for (const e of move.effects) {
      if (e.op === 'damage') enemyHit(c, enemy, e);
      else if (e.op === 'block') enemy.block += e.amount;
      else if (e.op === 'heal') {
        if (!e.whenStatus || status(c.player, e.whenStatus) > 0) {
          enemy.hp = Math.min(enemy.maxHp, enemy.hp + e.amount);
        }
      } else if (e.op === 'apply' && e.to === 'self') applyStatus(c, enemy, e.status, e.amount);
      else if (e.op === 'apply') {
        if (status(c.player, e.status) === 0) fresh.add(e.status);
        applyStatus(c, c.player, e.status, e.amount);
      }
      if (enemy.hp <= 0 || c.player.hp <= 0) return;
    }
  }

  function endTurn(c) {
    if (c.outcome) return;
    if (c.pending) finishPending(c);
    const p = c.player;

    for (const card of c.hand) {
      const curse = Game.cardDef(card).curse;
      if (curse?.op === 'loseHp') {
        loseHp(c, p, curse.amount);
        log(c, `${Game.cardDef(card).name} drains you.`);
      }
    }
    if (updateOutcome(c)) return;

    if (status(p, 'afterimage') > 0) {
      p.block += status(p, 'afterimage');
      delete p.status.afterimage;
    }

    const thorns = powerSum(c, 'thornedPlate');
    if (thorns > 0 && p.block > 0) {
      for (const enemy of alive(c)) {
        if (describeIntent(c, enemy).kinds.includes('attack')) damageEnemy(c, enemy, thorns, 'Thorned Plate');
      }
    }

    Game.relicHook(c, 'onTurnEnd');

    const discarded = c.hand.length;
    c.discardPile.push(...c.hand);
    c.hand = [];
    const momentum = powerSum(c, 'momentum');
    if (momentum > 0) addStatus(p, 'afterimage', Math.floor(discarded / 2) * momentum);

    if (status(p, 'poison') > 0) {
      const damage = status(p, 'poison') + c.poisonBonus;
      loseHp(c, p, damage);
      log(c, `Poison deals ${damage} to you.`);
      addStatus(p, 'poison', -1);
      if (updateOutcome(c)) return;
    }

    c.blockLost = 0;
    const fresh = new Set();
    for (const enemy of c.enemies) {
      if (enemy.hp <= 0) continue;
      enemy.block = 0;
      if (status(enemy, 'burn') > 0) {
        damageEnemy(c, enemy, status(enemy, 'burn'), 'Burn');
        if (powerSum(c, 'infernoMastery') === 0) addStatus(enemy, 'burn', -1);
        if (enemy.hp <= 0) continue;
      }
      executeMove(c, enemy, fresh);
      if (p.hp <= 0) break;
      if (enemy.hp <= 0) continue;
      enemy.history.push(enemy.move);
      if (status(enemy, 'weak') > 0) addStatus(enemy, 'weak', -1);
    }
    if (status(p, 'weak') > 0 && !fresh.has('weak')) addStatus(p, 'weak', -1);
    if (updateOutcome(c)) return;

    for (const enemy of alive(c)) chooseMove(c, enemy);
    startPlayerTurn(c);
  }

  function activateRelic(c, id) {
    const relic = Game.RELICS[id];
    if (!relic?.activate || c.outcome || c.pending) return false;
    const text = relic.activate(c);
    if (text === null) return false;
    log(c, text);
    return true;
  }

  Game.relicHook = function (c, name, ...args) {
    for (const id of c.relics) Game.RELICS[id][name]?.(c, ...args);
  };

  Object.assign(Game, {
    createCombat, playCard, canPlay, cardCost, endTurn, drawCards, describeIntent, attackValue,
    addCardToHand, beginDiscard, discardForPending, finishDiscard: finishPending, activateRelic,
    powerSum,
  });
})((globalThis.Game = globalThis.Game || {}));
