(function (Game) {
  const { h } = Game;

  const chipCost = (card, neg) => {
    if (card.chips === 'all') return neg && neg.chips > 0 ? `全部 ${neg.chips} 筹码` : '全部筹码';
    if (card.chips > 0) return `${card.chips} 筹码`;
    if (card.intel === 'any') return '任意情报';
    if (card.intel) return `「${Game.WEAKNESSES[card.intel].name}」情报`;
    return '';
  };

  // How much position the card is worth right now, chips included.
  Game.cardGain = function (neg, def) {
    const gain = Game.positionGain(neg, def);
    const chips = def.chips === 'all' ? neg.chips : def.chips;
    return gain + def.effects.filter((e) => e.op === 'concede').reduce((sum, e) => sum + chips * e.perChip, 0);
  };

  // `mode: 'discard'` is used while 搬出竞品 waits for the player to throw
  // cards away: then every card is clickable and none of them is played.
  Game.cardEl = function (neg, card, opts = {}) {
    const def = Game.CARDS[card.id];
    const discarding = opts.mode === 'discard';
    const gain = neg && !discarding ? Game.cardGain(neg, def) : 0;
    const reason = discarding ? null : opts.reason || (neg ? Game.playableReason(neg, def) : null);
    return h(
      'button',
      {
        class: `card ${def.type} ${def.tier}${opts.selected ? ' selected' : ''}`,
        disabled: reason,
        title: reason || def.text,
        'data-card': def.id,
        onclick: opts.onclick,
      },
      h('span', { class: 'card-type' }, Game.CARD_TYPES[def.type]),
      h('span', { class: 'card-name' }, def.name),
      h('span', { class: 'card-art' }),
      h('span', { class: 'card-text' }, def.text),
      discarding
        ? h('span', { class: 'card-gain discard' }, '弃掉这张')
        : neg && h('span', { class: 'card-gain' }, gain > 0 ? `立场 +${gain}` : '不推立场'),
      chipCost(def, neg) && h('span', { class: 'card-cost' }, chipCost(def, neg)),
      reason && h('span', { class: 'card-lock' }, reason)
    );
  };

  Game.emotionBadge = function (neg) {
    const mood = Game.emotionName(neg);
    return h('span', { class: `mood mood-${neg.emotion}` }, `情绪 ${mood}`);
  };

  Game.positionMeter = function (neg) {
    return h(
      'div',
      { class: 'meter position', title: '立场到 75 即签下合同' },
      h('div', { class: 'fill', style: `width:${neg.position}%` }),
      h('div', { class: 'sign-line', style: `left:${Game.RULES.SIGNING_LINE}%` }, h('span', null, '签约线')),
      h('span', { class: 'meter-label' }, `立场 ${neg.position} / ${Game.RULES.SIGNING_LINE}`)
    );
  };

  Game.patienceMeter = function (neg) {
    const pct = (neg.patience / neg.maxPatience) * 100;
    return h(
      'div',
      { class: `meter patience${neg.patience <= 2 ? ' low' : ''}`, title: '耐心归零，对方就会离席' },
      h('div', { class: 'fill', style: `width:${pct}%` }),
      h('span', { class: 'meter-label' }, `耐心 ${neg.patience} / ${neg.maxPatience}`)
    );
  };

  Game.intentPanel = function (neg) {
    const intent = Game.describeIntent(neg);
    return h(
      'div',
      { class: `intent${intent.urgent ? ' urgent' : ''}` },
      h('small', null, '对方下一步'),
      h('strong', null, intent.name),
      h('span', null, intent.text)
    );
  };

  Game.clientCard = function (opponent, intel, extra) {
    const known = intel.filter((entry) => entry.opponentId === opponent.id).map((entry) => entry.weakness);
    return h(
      'div',
      { class: 'client' },
      h('div', { class: `avatar ${opponent.shape}`, style: `--color:${opponent.color}` }),
      h(
        'div',
        { class: 'client-body' },
        h('strong', null, opponent.name),
        h('small', { class: 'muted' }, opponent.role),
        h(
          'div',
          { class: 'tags' },
          known.length > 0
            ? known.map((weakness) => h('span', { class: 'tag known', title: Game.WEAKNESSES[weakness].text }, Game.WEAKNESSES[weakness].name))
            : h('span', { class: 'tag unknown' }, '破绽未知')
        ),
        extra
      )
    );
  };
})((globalThis.Negotiation = globalThis.Negotiation || {}));
