(function (Game) {
  const RULES = {
    SIGNING_LINE: 75,
    POSITION_MAX: 100,
    HAND_SIZE: 5,
    START_CHIPS: 3,
    PRESS_BONUS: 1.5,
    PATIENCE_DRAIN: 1,
    ANGRY_PATIENCE_DRAIN: 2,
  };
  Game.RULES = RULES;

  const EMOTIONS = ['稳', '动摇', '怒'];
  Game.EMOTIONS = EMOTIONS;
  const CALM = 0;
  const WAVERING = 1;
  const ANGRY = 2;

  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const log = (neg, text) => neg.log.push(text);

  Game.emotionName = (neg) => EMOTIONS[neg.emotion];

  // Position a card is worth right now. 施压 cards gain 50% while the
  // opponent is 动摇; the mood the card itself pushes does not count yet.
  Game.positionGain = function (neg, def) {
    const raw = def.effects
      .filter((effect) => effect.op === 'position')
      .reduce((total, effect) => total + effect.amount, 0);
    if (def.type !== 'press' || neg.emotion !== WAVERING) return raw;
    return Math.floor(raw * RULES.PRESS_BONUS);
  };

  function findIntel(neg, wanted) {
    return (
      neg.intel.find(
        (entry) => entry.opponentId === neg.opponentId && (wanted === 'any' || entry.weakness === wanted)
      ) || null
    );
  }

  // Returns null when the card can be played, otherwise the reason it cannot.
  Game.playableReason = function (neg, def) {
    if (neg.outcome) return '谈判已经结束';
    if (neg.pendingDiscard > 0) return '先弃牌';
    if (def.type === 'press' && neg.pressLocked) return '对方威胁离席，本回合施压无效';
    const chipsNeeded = def.chips === 'all' ? 1 : def.chips;
    if (chipsNeeded > neg.chips) return '筹码不足';
    if (def.intel && !findIntel(neg, def.intel)) return '缺少对应情报';
    return null;
  };

  Game.canPlayCard = (neg, card) => Game.playableReason(neg, Game.CARDS[card.id]) === null;

  // Deal quality: chips saved plus patience survived.
  Game.ratingFor = function (neg) {
    if (neg.chips >= 3 && neg.patience >= 5) return 'S';
    if (neg.chips >= 1 && neg.patience >= 3) return 'A';
    return 'B';
  };

  function addPosition(neg, amount) {
    const before = neg.position;
    neg.position = clamp(neg.position + amount, 0, RULES.POSITION_MAX);
    if (amount !== 0) log(neg, `立场 ${amount > 0 ? '+' : ''}${amount} → ${neg.position}`);
    return neg.position - before;
  }

  function changeEmotion(neg, steps) {
    const before = neg.emotion;
    neg.emotion = clamp(neg.emotion + steps, CALM, ANGRY);
    if (neg.emotion !== before) log(neg, `对方情绪：${EMOTIONS[before]} → ${EMOTIONS[neg.emotion]}`);
  }

  // Picks one unknown weakness of this opponent for each point of intel.
  function gainIntel(neg, count) {
    const known = neg.intel.filter((entry) => entry.opponentId === neg.opponentId).map((entry) => entry.weakness);
    const unknown = neg.opponent.weaknesses.filter((weakness) => !known.includes(weakness));
    const gained = [];
    for (let i = 0; i < count && unknown.length > 0; i++) {
      const weakness = unknown.splice(neg.rng.int(0, unknown.length - 1), 1)[0];
      neg.intel.push({ opponentId: neg.opponentId, weakness });
      gained.push(weakness);
      log(neg, `你摸到一条情报：${Game.WEAKNESSES[weakness].name}。`);
    }
    if (gained.length === 0) log(neg, '对方守得很紧，没有什么新东西可挖。');
    return gained;
  }

  Game.gainIntel = gainIntel;

  function applyCard(neg, def, chipsSpent) {
    addPosition(neg, Game.positionGain(neg, def));
    for (const effect of def.effects) {
      if (effect.op === 'position') continue;
      if (effect.op === 'emotion') changeEmotion(neg, effect.steps);
      if (effect.op === 'patience') {
        neg.patience = Math.min(neg.maxPatience, neg.patience + effect.amount);
        log(neg, `对方耐心 ${effect.amount > 0 ? '+' : ''}${effect.amount} → ${neg.patience}`);
      }
      if (effect.op === 'promise') {
        neg.promiseBonus += effect.amount;
        log(neg, `你许下一张蓝图：下一场谈判起始立场 +${effect.amount}。`);
      }
      if (effect.op === 'probe') gainIntel(neg, effect.count);
      if (effect.op === 'concede') addPosition(neg, chipsSpent * effect.perChip);
    }
  }

  function sign(neg) {
    neg.outcome = 'signed';
    neg.rating = Game.ratingFor(neg);
    log(neg, `合同签下了！评级 ${neg.rating}。`);
  }

  function walkOut(neg) {
    neg.outcome = 'failed';
    log(neg, '对方失去了耐心，收拾文件离开了。');
  }

  // The next counter card, revealed one turn in advance.
  function drawIntent(neg) {
    const entries = Object.entries(neg.opponent.counters).filter(
      ([id, weight]) => weight > 0 && (id !== 'outburst' || neg.emotion === ANGRY)
    );
    const fresh = entries.filter(([id]) => id !== neg.lastCounter);
    const options = fresh.length > 0 ? fresh : entries;
    let roll = neg.rng.next() * options.reduce((total, [, weight]) => total + weight, 0);
    const [id] = options.find(([, weight]) => (roll -= weight) < 0);
    neg.lastCounter = id;
    neg.intent = Game.COUNTERS[id];
    return neg.intent;
  }

  Game.intentOf = (neg) => neg.intent;

  // What the shown intent will actually do if nothing changes.
  Game.describeIntent = function (neg) {
    const counter = neg.intent;
    const angry = neg.emotion === ANGRY;
    const mult = angry && counter.id !== 'outburst' ? 2 : 1;
    switch (counter.id) {
      case 'markup':
        return { id: counter.id, name: counter.name, text: `立场 -${counter.amount * mult}`, urgent: angry };
      case 'stall':
        return { id: counter.id, name: counter.name, text: `额外耐心 -${counter.amount * mult}`, urgent: angry };
      case 'walkout':
        return {
          id: counter.id,
          name: counter.name,
          text: `情绪向怒 ${counter.steps * mult} 步，你下回合的施压无效`,
          urgent: true,
        };
      case 'competitor':
        return { id: counter.id, name: counter.name, text: `你须弃 ${counter.amount * mult} 张手牌`, urgent: false };
      default:
        return {
          id: counter.id,
          name: counter.name,
          text: angry ? `立场 -${counter.amount}` : '对方不在怒，此招会落空',
          urgent: angry,
        };
    }
  };

  function resolveCounter(neg) {
    const counter = neg.intent;
    const angry = neg.emotion === ANGRY;
    const mult = angry && counter.id !== 'outburst' ? 2 : 1;
    log(neg, `对方打出「${counter.name}」${mult === 2 ? '，情绪激动，效果翻倍' : ''}。`);
    switch (counter.id) {
      case 'markup':
        addPosition(neg, -counter.amount * mult);
        break;
      case 'stall':
        neg.patience -= counter.amount * mult;
        log(neg, `耐心 -${counter.amount * mult} → ${Math.max(0, neg.patience)}`);
        break;
      case 'walkout':
        changeEmotion(neg, counter.steps * mult);
        neg.pressLocked = true;
        log(neg, '对方威胁离席：你下回合的施压无效。');
        break;
      case 'competitor':
        neg.pendingDiscard = Math.min(neg.hand.length, neg.pendingDiscard + counter.amount * mult);
        log(neg, `对方搬出竞品：你须弃掉 ${counter.amount * mult} 张手牌。`);
        break;
      case 'outburst':
        if (angry) addPosition(neg, -counter.amount);
        else log(neg, '对方压住了火气，情绪爆发落空。');
        break;
    }
    neg.history.push(counter.id);
  }

  function drainPatience(neg) {
    const amount = neg.emotion === ANGRY ? RULES.ANGRY_PATIENCE_DRAIN : RULES.PATIENCE_DRAIN;
    neg.patience -= amount;
    log(neg, `耐心 -${amount} → ${Math.max(0, neg.patience)}`);
  }

  function refillHand(neg) {
    while (neg.hand.length < RULES.HAND_SIZE) {
      if (neg.drawPile.length === 0) {
        if (neg.discardPile.length === 0) return;
        neg.drawPile = neg.rng.shuffle(neg.discardPile);
        neg.discardPile = [];
        log(neg, '弃牌堆洗回牌库。');
      }
      neg.hand.push(neg.drawPile.pop());
    }
  }

  function advanceTurn(neg) {
    refillHand(neg);
    neg.turn += 1;
    drawIntent(neg);
    log(neg, `—— 第 ${neg.turn} 回合 ——`);
  }

  // Everything that happens after the player's card: the counter, the patience
  // clock, then the refill.
  function answerTurn(neg) {
    resolveCounter(neg);
    drainPatience(neg);
    if (neg.patience <= 0) {
      neg.patience = 0;
      walkOut(neg);
      return;
    }
    if (neg.pendingDiscard > 0) return;
    advanceTurn(neg);
  }

  function createNegotiation({ opponentId, deck, intel = [], rng, bonusChips = 0, startPositionBonus = 0, isFinal = false }) {
    const opponent = Game.OPPONENTS[opponentId];
    if (!opponent) throw new Error(`Unknown opponent: ${opponentId}`);
    const patience = opponent.patience;
    const neg = {
      opponentId,
      opponent,
      isFinal,
      position: clamp(opponent.startPosition + startPositionBonus, 0, RULES.POSITION_MAX),
      patience,
      maxPatience: patience,
      emotion: CALM,
      chips: RULES.START_CHIPS + bonusChips,
      // Shared with the run on purpose: scouting stores intel for later and a
      // played 揭短 card must spend it everywhere.
      intel,
      rng,
      drawPile: rng.shuffle(deck.map((id, index) => ({ uid: index + 1, id }))),
      hand: [],
      discardPile: [],
      deckIds: [...deck],
      turn: 1,
      outcome: null,
      rating: null,
      promiseBonus: 0,
      pressLocked: false,
      pendingDiscard: 0,
      lastCounter: null,
      intent: null,
      history: [],
      log: [],
    };
    log(neg, `与「${opponent.name}」的谈判开始：立场 ${neg.position}，耐心 ${neg.patience}，筹码 ${neg.chips}。`);
    refillHand(neg);
    drawIntent(neg);
    return neg;
  }

  // Plays the single card of this turn, then the opponent answers.
  function playCard(neg, uid) {
    if (neg.outcome) return { ok: false, reason: '谈判已结束' };
    if (neg.pendingDiscard > 0) return { ok: false, reason: '先弃掉要求的手牌' };
    const index = neg.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return { ok: false, reason: '手牌里没有这张牌' };
    const card = neg.hand[index];
    const def = Game.CARDS[card.id];
    const reason = Game.playableReason(neg, def);
    if (reason) return { ok: false, reason };

    neg.pressLocked = false;
    neg.hand.splice(index, 1);
    log(neg, `你打出「${def.name}」。`);

    let chipsSpent = 0;
    if (def.chips === 'all') {
      chipsSpent = neg.chips;
      neg.chips = 0;
    } else if (def.chips) {
      chipsSpent = def.chips;
      neg.chips -= def.chips;
    }
    if (chipsSpent > 0) log(neg, `筹码 -${chipsSpent} → ${neg.chips}`);

    if (def.intel) {
      const entry = findIntel(neg, def.intel);
      neg.intel.splice(neg.intel.indexOf(entry), 1);
      log(neg, `你甩出关于「${Game.WEAKNESSES[entry.weakness].name}」的情报，对方一时语塞。`);
    }

    applyCard(neg, def, chipsSpent);
    neg.discardPile.push(card);

    if (neg.position >= RULES.SIGNING_LINE) {
      sign(neg);
      return { ok: true };
    }

    answerTurn(neg);
    return { ok: true };
  }

  // Only legal when the hand holds nothing the rules allow: the opponent still
  // takes its counter, so a turn is never free.
  function passTurn(neg) {
    if (neg.outcome) return { ok: false, reason: '谈判已结束' };
    if (neg.pendingDiscard > 0) return { ok: false, reason: '先弃掉要求的手牌' };
    if (neg.hand.some((card) => Game.canPlayCard(neg, card))) return { ok: false, reason: '手上还有能打的牌' };
    neg.pressLocked = false;
    log(neg, '你选择沉默，没有出牌。');
    answerTurn(neg);
    return { ok: true };
  }

  // 搬出竞品 forces the player to throw cards away before the next turn.
  function forcedDiscard(neg, uid) {
    if (neg.pendingDiscard <= 0) return { ok: false, reason: '现在不需要弃牌' };
    const index = neg.hand.findIndex((card) => card.uid === uid);
    if (index < 0) return { ok: false, reason: '手牌里没有这张牌' };
    const [card] = neg.hand.splice(index, 1);
    neg.discardPile.push(card);
    neg.pendingDiscard -= 1;
    log(neg, `你弃掉「${Game.CARDS[card.id].name}」。`);
    if (neg.pendingDiscard === 0) advanceTurn(neg);
    return { ok: true };
  }

  Object.assign(Game, {
    createNegotiation,
    playCard,
    passTurn,
    forcedDiscard,
  });
})((globalThis.Negotiation = globalThis.Negotiation || {}));
