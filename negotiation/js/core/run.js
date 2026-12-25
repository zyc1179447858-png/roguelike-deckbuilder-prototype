(function (Game) {
  const DAYS = 5;
  const SLOTS_PER_DAY = 2;
  const MAX_REPUTATION = 3;
  const GIFT_CHIPS = 2;

  const ACTIONS = {
    negotiate: { id: 'negotiate', name: '谈判', text: '和今天的对手谈一次，谈成才算拿下这一单。' },
    scout: { id: 'scout', name: '打听', text: '摸一条下一位对手的破绽，供揭短使用。' },
    gift: { id: 'gift', name: '备礼', text: '下一场谈判多带 2 枚筹码。' },
    rest: { id: 'rest', name: '休息', text: '恢复 1 点声誉（上限 3）。' },
    final: { id: 'final', name: '终局谈判', text: '第五天的终局大客户，必须谈，只能签。' },
  };
  Game.ACTIONS = ACTIONS;

  const REWARD_TIERS = {
    S: ['advanced', 'premium'],
    A: ['basic', 'advanced'],
    B: ['basic'],
  };

  const nextOpponent = (run) => run.queue[0] || Game.FINAL_OPPONENT;

  function createRun({ seed, deck, reputation = MAX_REPUTATION } = {}) {
    const rng = Game.createRng(seed);
    const queue = rng.shuffle(
      Object.values(Game.OPPONENTS).filter((opponent) => !opponent.final).map((opponent) => opponent.id)
    );
    return {
      seed,
      rng,
      day: 1,
      slots: SLOTS_PER_DAY,
      reputation,
      maxReputation: MAX_REPUTATION,
      deck: [...(deck || Game.STARTER_DECK)],
      intel: [],
      bonusChips: 0,
      startPositionBonus: 0,
      queue,
      negotiation: null,
      reward: null,
      phase: 'day',
      results: [],
      log: [],
    };
  }

  Game.createRun = createRun;
  Game.DAYS = DAYS;
  Game.SLOTS_PER_DAY = SLOTS_PER_DAY;
  Game.nextOpponent = nextOpponent;

  function availableActions(run) {
    if (run.phase !== 'day') return [];
    if (run.day === DAYS) return run.slots > 1 ? ['scout', 'gift', 'rest', 'final'] : ['final'];
    const actions = [];
    if (run.queue.length > 0) actions.push('negotiate');
    actions.push('scout', 'gift', 'rest');
    return actions;
  }

  Game.availableActions = availableActions;

  function gainIntel(run, opponentId, count = 1) {
    const opponent = Game.OPPONENTS[opponentId];
    const known = run.intel.filter((entry) => entry.opponentId === opponentId).map((entry) => entry.weakness);
    const unknown = opponent.weaknesses.filter((weakness) => !known.includes(weakness));
    const gained = [];
    for (let i = 0; i < count && unknown.length > 0; i++) {
      const weakness = unknown.splice(run.rng.int(0, unknown.length - 1), 1)[0];
      run.intel.push({ opponentId, weakness });
      gained.push(weakness);
    }
    return gained;
  }

  Game.gainRunIntel = gainIntel;

  function advanceDay(run) {
    if (run.day < DAYS) {
      run.day += 1;
      run.slots = SLOTS_PER_DAY;
      run.log.push(`第 ${run.day} 天开始。`);
    }
  }

  function syncDay(run) {
    if (run.phase === 'day' && run.slots <= 0) advanceDay(run);
  }

  function startNegotiation(run, opponentId, isFinal) {
    run.negotiation = Game.createNegotiation({
      opponentId,
      deck: run.deck,
      intel: run.intel,
      rng: run.rng,
      bonusChips: run.bonusChips,
      startPositionBonus: run.startPositionBonus,
      isFinal,
    });
    run.bonusChips = 0;
    run.startPositionBonus = 0;
    run.phase = 'negotiation';
    return run.negotiation;
  }

  function doAction(run, kind) {
    if (run.phase !== 'day') throw new Error(`当前阶段不能行动：${run.phase}`);
    if (!availableActions(run).includes(kind)) throw new Error(`现在不能${ACTIONS[kind]?.name || kind}`);
    run.slots -= 1;
    if (kind === 'negotiate') return startNegotiation(run, run.queue.shift(), false);
    if (kind === 'final') return startNegotiation(run, Game.FINAL_OPPONENT, true);
    if (kind === 'scout') {
      const target = nextOpponent(run);
      const gained = gainIntel(run, target, 1);
      run.log.push(
        gained.length > 0
          ? `你打听到${Game.OPPONENTS[target].name}的破绽：${Game.WEAKNESSES[gained[0]].name}。`
          : `${Game.OPPONENTS[target].name}身上没什么可打听的了。`
      );
    }
    if (kind === 'gift') {
      run.bonusChips += GIFT_CHIPS;
      run.log.push(`礼物备好了：下一场谈判多 ${GIFT_CHIPS} 枚筹码。`);
    }
    if (kind === 'rest') {
      const before = run.reputation;
      run.reputation = Math.min(run.maxReputation, run.reputation + 1);
      run.log.push(
        run.reputation > before ? `你休息了一天，声誉 +1（${run.reputation}/${run.maxReputation}）。` : '你休息了一天，声誉已经满了。'
      );
    }
    syncDay(run);
    return run;
  }

  Game.doAction = doAction;

  function rollReward(run, rating) {
    const tiers = REWARD_TIERS[rating];
    const pool = Object.values(Game.CARDS).filter((card) => tiers.includes(card.tier));
    const options = [
      { kind: 'card', cardId: run.rng.pick(pool).id },
      { kind: 'intel', opponentId: nextOpponent(run), count: rating === 'S' ? 2 : 1 },
      { kind: 'chips', amount: rating === 'S' ? 2 : 1 },
    ];
    return { rating, options: run.rng.shuffle(options) };
  }

  Game.rollReward = rollReward;

  function finishNegotiation(run) {
    const neg = run.negotiation;
    if (!neg || !neg.outcome) throw new Error('谈判还没有结束。');
    run.startPositionBonus += neg.promiseBonus;
    run.results.push({
      day: run.day,
      opponentId: neg.opponentId,
      outcome: neg.outcome,
      rating: neg.rating,
      turns: neg.turn,
      isFinal: neg.isFinal,
    });
    run.log.push(
      neg.outcome === 'signed'
        ? `${Game.OPPONENTS[neg.opponentId].name}签了合同，评级 ${neg.rating}。`
        : `${Game.OPPONENTS[neg.opponentId].name}离席，声誉 -1。`
    );
    run.negotiation = null;

    if (neg.outcome === 'signed') {
      if (neg.isFinal) {
        run.phase = 'won';
        return run;
      }
      run.reward = rollReward(run, neg.rating);
      run.phase = 'reward';
      return run;
    }

    run.reputation -= 1;
    run.phase = 'day';
    if (neg.isFinal || run.reputation <= 0) {
      run.phase = 'lost';
      return run;
    }
    syncDay(run);
    return run;
  }

  Game.finishNegotiation = finishNegotiation;

  function applyReward(run, option) {
    if (option.kind === 'card') run.deck.push(option.cardId);
    if (option.kind === 'intel') gainIntel(run, option.opponentId, option.count);
    if (option.kind === 'chips') run.bonusChips += option.amount;
  }

  function takeReward(run, index) {
    if (run.phase !== 'reward') throw new Error('现在没有可选的报酬。');
    const option = run.reward.options[index];
    if (!option) return false;
    applyReward(run, option);
    run.log.push(`你收下了报酬：${rewardLabel(option)}。`);
    run.reward = null;
    run.phase = 'day';
    syncDay(run);
    return true;
  }

  function rewardLabel(option) {
    if (option.kind === 'card') return `新卡「${Game.CARDS[option.cardId].name}」`;
    if (option.kind === 'intel') return `${Game.OPPONENTS[option.opponentId].name}的 ${option.count} 条破绽`;
    return `以后每场谈判多 ${option.amount} 枚筹码`;
  }

  Game.rewardLabel = rewardLabel;
  Game.takeReward = takeReward;
  Game.rewardTiers = REWARD_TIERS;
})((globalThis.Negotiation = globalThis.Negotiation || {}));
