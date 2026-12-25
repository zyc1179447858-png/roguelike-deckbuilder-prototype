(function (Game) {
  const clamp = (value, low, high) => Math.max(low, Math.min(high, value));
  const ANGRY = 2;

  const intelFor = (neg) => neg.intel.filter((entry) => entry.opponentId === neg.opponentId);

  // How many 揭短 cards in the deck could still be fed by intel we do not have.
  function exposePotential(neg) {
    const known = intelFor(neg).map((entry) => entry.weakness);
    const unknown = neg.opponent.weaknesses.filter((weakness) => !known.includes(weakness));
    return neg.deckIds.filter((id) => {
      const def = Game.CARDS[id];
      return def.type === 'expose' && (def.intel === 'any' || unknown.includes(def.intel));
    }).length;
  }

  // Scores one card for the current turn. Higher is better.
  Game.botScore = function (neg, card) {
    const def = Game.CARDS[card.id];
    const gain = Game.positionGain(neg, def);
    const chipsSpent = def.chips === 'all' ? neg.chips : def.chips || 0;

    if (neg.position + gain >= Game.RULES.SIGNING_LINE) return 1000 + gain - chipsSpent;

    let score = gain;
    const steps = def.effects.filter((effect) => effect.op === 'emotion').reduce((sum, effect) => sum + effect.steps, 0);
    const mood = clamp(neg.emotion + steps, 0, ANGRY);
    const angry = neg.emotion === ANGRY;
    const entersAngry = mood === ANGRY && !angry;
    const outburstThreat = angry && neg.intent.id === 'outburst';
    const doublesIncoming = neg.intent.id !== 'outburst';
    const hasOutburst = (neg.opponent.counters.outburst || 0) > 0;

    if (entersAngry) {
      score -= 7;
      if (hasOutburst) score -= 6;
      if (doublesIncoming) score -= 4;
    }
    if (angry && def.type !== 'goodwill') score -= 3;

    if (def.type === 'goodwill') {
      if (outburstThreat) score += 14;
      else if (angry) score += 9;
      else if (mood === 1) score += 2;
      else score -= 2;
      if (neg.patience <= 2) score += 3;
    }
    if (def.type === 'concede') score -= neg.patience <= 3 ? 0 : 2.5 * chipsSpent;
    if (def.type === 'probe') {
      const unknown = neg.opponent.weaknesses.length - intelFor(neg).length;
      score += unknown > 0 ? Math.min(3, exposePotential(neg)) * 3 : -2;
    }
    if (def.type === 'expose') score += neg.patience <= 4 ? 3 : 0;
    if (def.type === 'promise') score += 4;
    if (def.type !== 'concede' && def.chips) score -= 1.5 * chipsSpent;
    return score;
  };

  function bestCard(neg) {
    let best = null;
    let bestScore = -Infinity;
    for (const card of neg.hand) {
      if (!Game.canPlayCard(neg, card)) continue;
      const score = Game.botScore(neg, card);
      if (score > bestScore) {
        best = card;
        bestScore = score;
      }
    }
    return best;
  }

  // Cards are worth keeping for later when they are the cheapest to lose.
  function worstCard(neg) {
    return neg.hand.reduce((worst, card) => {
      if (!worst) return card;
      return Game.botScore(neg, card) < Game.botScore(neg, worst) ? card : worst;
    }, null);
  }

  // Plays one turn, or a whole negotiation, with the heuristic above.
  Game.botTurn = function (neg) {
    let guard = 0;
    while (neg.pendingDiscard > 0 && neg.hand.length > 0) {
      if (guard++ > 20) break;
      Game.forcedDiscard(neg, worstCard(neg).uid);
    }
    if (neg.outcome) return neg.outcome;
    const card = bestCard(neg);
    if (card) Game.playCard(neg, card.uid);
    else Game.passTurn(neg);
    while (neg.pendingDiscard > 0 && neg.hand.length > 0) {
      if (guard++ > 40) break;
      Game.forcedDiscard(neg, worstCard(neg).uid);
    }
    return neg.outcome;
  };

  Game.botNegotiation = function (neg) {
    let guard = 0;
    while (!neg.outcome) {
      if (guard++ > 80) throw new Error('negotiation did not terminate');
      Game.botTurn(neg);
    }
    return neg.outcome;
  };

  const countType = (deck, type) => deck.filter((id) => Game.CARDS[id].type === type).length;

  function deckNeedsIntel(run, opponentId) {
    const known = run.intel.filter((entry) => entry.opponentId === opponentId).map((entry) => entry.weakness);
    const unknown = Game.OPPONENTS[opponentId].weaknesses.filter((weakness) => !known.includes(weakness));
    if (unknown.length === 0) return false;
    return run.deck.some((id) => {
      const def = Game.CARDS[id];
      return def.type === 'expose' && (def.intel === 'any' || unknown.includes(def.intel));
    });
  }

  Game.botAction = function (run) {
    const actions = Game.availableActions(run);
    const target = Game.nextOpponent(run);
    if (run.day === Game.DAYS) {
      if (run.slots > 1) {
        if (actions.includes('gift') && run.bonusChips < 2) return 'gift';
        if (actions.includes('scout') && deckNeedsIntel(run, target)) return 'scout';
        return 'final';
      }
      return 'final';
    }
    if (run.reputation <= 1 && run.queue.length > 1 && actions.includes('rest')) return 'rest';
    if (actions.includes('scout') && run.slots === Game.SLOTS_PER_DAY && deckNeedsIntel(run, target)) {
      return 'scout';
    }
    if (actions.includes('negotiate')) return 'negotiate';
    return actions[0];
  };

  Game.botReward = function (run) {
    let best = 0;
    let bestScore = -Infinity;
    run.reward.options.forEach((option, index) => {
      let score = 0;
      if (option.kind === 'card') {
        const def = Game.CARDS[option.cardId];
        score = { basic: 3, advanced: 5, premium: 7 }[def.tier];
        if (def.type === 'expose' && countType(run.deck, 'expose') < 2) score += 2;
        if (def.type === 'press' && countType(run.deck, 'press') < 3) score += 1;
      }
      if (option.kind === 'intel') score = countType(run.deck, 'expose') > 0 ? 4 : 1;
      if (option.kind === 'chips') score = option.amount + 2;
      if (score > bestScore) {
        bestScore = score;
        best = index;
      }
    });
    return best;
  };

  // One complete run, decided entirely by the bot. Returns the finished run.
  Game.playRun = function (seed) {
    const run = Game.createRun({ seed });
    let guard = 0;
    while (run.phase !== 'won' && run.phase !== 'lost') {
      if (guard++ > 500) throw new Error('run did not terminate');
      if (run.phase === 'day') Game.doAction(run, Game.botAction(run));
      else if (run.phase === 'negotiation') {
        Game.botNegotiation(run.negotiation);
        Game.finishNegotiation(run);
      } else if (run.phase === 'reward') Game.takeReward(run, Game.botReward(run));
    }
    return run;
  };

  Game.simulate = function (count = 200, seedBase = 1) {
    const runs = [];
    for (let i = 0; i < count; i++) runs.push(Game.playRun(seedBase + i));
    const wins = runs.filter((run) => run.phase === 'won').length;
    const negotiations = runs.flatMap((run) => run.results);
    const signed = negotiations.filter((result) => result.outcome === 'signed').length;
    const ratings = { S: 0, A: 0, B: 0 };
    for (const result of negotiations) if (result.rating) ratings[result.rating] += 1;
    return {
      runs: count,
      wins,
      winRate: wins / count,
      negotiations: negotiations.length,
      signed,
      negotiationWinRate: signed / negotiations.length,
      ratings,
    };
  };
})((globalThis.Negotiation = globalThis.Negotiation || {}));
