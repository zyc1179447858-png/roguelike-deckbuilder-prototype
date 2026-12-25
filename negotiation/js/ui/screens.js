(function (Game) {
  const { h, ACTIONS } = Game;

  const panel = (title, ...children) =>
    h('section', { class: 'panel' }, h('h2', null, title), ...children);
  const button = (label, onclick, opts = {}) =>
    h('button', { class: opts.primary ? 'primary' : null, disabled: opts.disabled, title: opts.title, onclick }, label);

  const DAY_NAMES = ['一', '二', '三', '四', '五'];

  function calendar(run) {
    return h(
      'div',
      { class: 'calendar' },
      DAY_NAMES.map((label, index) => {
        const day = index + 1;
        const final = day === Game.DAYS;
        const state = day < run.day ? ' past' : day === run.day ? ' today' : '';
        return h(
          'div',
          { class: `day-cell${state}${final ? ' final' : ''}` },
          h('span', { class: 'day-name' }, `第${label}天`),
          h('small', null, final ? '终局谈判' : day === run.day ? `${run.slots} 行动` : '')
        );
      })
    );
  }

  function actionLabel(kind, run) {
    const target = Game.OPPONENTS[Game.nextOpponent(run)];
    if (kind === 'scout') return `目标：${target.name}`;
    if (kind === 'gift') return run.bonusChips > 0 ? `已备 ${run.bonusChips} 枚` : '下一场 +2 筹码';
    if (kind === 'rest') return `声誉 ${run.reputation} → ${Math.min(run.maxReputation, run.reputation + 1)}`;
    if (kind === 'final') return `${target.name}`;
    return target.name;
  }

  function actionButton(kind, run, actions) {
    const action = ACTIONS[kind];
    const restFull = kind === 'rest' && run.reputation >= run.maxReputation;
    return button(
      h('span', { class: 'action' }, h('strong', null, action.name), h('small', null, action.text), h('small', { class: 'muted' }, actionLabel(kind, run))),
      () => actions.act(kind),
      { primary: kind === 'negotiate' || kind === 'final', disabled: restFull, title: restFull ? '声誉已满' : action.text }
    );
  }

  function intelBook(run) {
    if (run.intel.length === 0) return h('p', { class: 'muted' }, '情报本还是空的。用「打听」或「试探」攒情报，揭短才打得出去。');
    const byClient = {};
    for (const entry of run.intel) (byClient[entry.opponentId] = byClient[entry.opponentId] || []).push(entry.weakness);
    return h(
      'div',
      { class: 'intel-book' },
      Object.entries(byClient).map(([opponentId, weaknesses]) =>
        h(
          'div',
          { class: 'intel-line' },
          h('strong', null, Game.OPPONENTS[opponentId].name),
          h(
            'span',
            null,
            weaknesses.map((weakness) =>
              h('span', { class: 'tag known', title: Game.WEAKNESSES[weakness].text }, Game.WEAKNESSES[weakness].name)
            )
          )
        )
      )
    );
  }

  function rewardLabel(option) {
    if (option.kind === 'card') {
      const def = Game.CARDS[option.cardId];
      return `${Game.rewardLabel(option)}（${Game.CARD_TYPES[def.type]}）：${def.text}`;
    }
    if (option.kind === 'intel') return `情报：${Game.rewardLabel(option)}`;
    return Game.rewardLabel(option);
  }

  Game.screens = {
    title(actions) {
      return panel(
        '谈判肉鸽',
        h('p', null, '五天，五个客户，五次不能开打的仗。把立场推到 75，签下合同。'),
        button('开始新的一局', actions.newRun, { primary: true }),
        h('h3', null, '怎么谈'),
        h(
          'ul',
          { class: 'rules' },
          h('li', null, '每回合只出一张话术牌，然后对方回一张反制牌。对方的下一步会提前亮出来。'),
          h('li', null, '立场到 75 就签约；耐心归零对方就走人。耐心每回合 -1，对方在怒时 -2。'),
          h('li', null, '情绪三档：稳 / 动摇 / 怒。动摇时你的施压 +50%；怒时对方反制翻倍。'),
          h('li', null, '筹码每场 3 枚，带不进下一场。示好要花筹码，让步按筹码换立场。'),
          h('li', null, '揭短最狠（+16），但必须先拿到对方那条破绽的情报。'),
          h('li', null, '每天 2 个行动：谈判、打听、备礼、休息。第五天的终局大客户必须谈下来。')
        ),
        h('p', { class: 'muted' }, '失败一次谈判 -1 声誉，声誉归零这一局就结束了。'),
        h('p', { class: 'muted' }, '地址栏加 ?seed=123 可以复现同一局。')
      );
    },

    topBar(run, actions) {
      const deals = run.results.filter((result) => result.outcome === 'signed').length;
      return h(
        'header',
        { class: 'topbar' },
        h('span', { class: 'stat day' }, `第 ${run.day} 天`),
        h('span', { class: 'stat reputation' }, `声誉 ${run.reputation} / ${run.maxReputation}`),
        h('span', { class: 'stat deals' }, `签约 ${deals}`),
        h('span', { class: 'stat chips' }, `待用筹码 +${run.bonusChips}`),
        button(`牌库 ${run.deck.length}`, actions.toggleDeck),
        button('放弃这一局', actions.toTitle)
      );
    },

    day(run, actions) {
      const upcoming = [...run.queue, Game.FINAL_OPPONENT];
      return panel(
        `第 ${run.day} 天`,
        calendar(run),
        h('p', { class: 'muted' }, `今天还剩 ${run.slots} 个行动。${run.day === Game.DAYS ? '准备好就去见终局大客户。' : ''}`),
        h('div', { class: 'actions' }, Game.availableActions(run).map((kind) => actionButton(kind, run, actions))),
        h('h3', null, '接下来的客户'),
        h('div', { class: 'clients' }, upcoming.map((id) => Game.clientCard(Game.OPPONENTS[id], run.intel))),
        h('h3', null, '情报本'),
        intelBook(run),
        h('h3', null, '最近'),
        h('div', { class: 'log' }, run.log.slice(-4).map((line) => h('p', null, line)))
      );
    },

    negotiation(run, actions) {
      const neg = run.negotiation;
      const opponent = neg.opponent;
      const discarding = neg.pendingDiscard > 0;
      const nothingPlayable = !neg.hand.some((card) => Game.canPlayCard(neg, card));
      const hint = discarding
        ? `对方搬出竞品：请弃掉 ${neg.pendingDiscard} 张手牌。`
        : neg.pressLocked
          ? '对方威胁离席：本回合你的施压无效。'
          : neg.log[neg.log.length - 1] || '';

      return h(
        'div',
        { class: 'negotiation' },
        h(
          'section',
          { class: 'table' },
          h(
            'div',
            { class: 'opponent' },
            h('div', { class: `avatar big ${opponent.shape}`, style: `--color:${opponent.color}` }),
            h('div', null, h('h2', null, opponent.name), h('small', { class: 'muted' }, opponent.role), h('p', { class: 'muted' }, opponent.desc)),
            h('div', { class: 'opponent-tags' }, Game.emotionBadge(neg), h('span', { class: 'tag chips' }, `筹码 ${neg.chips}`))
          ),
          Game.intentPanel(neg),
          Game.positionMeter(neg),
          Game.patienceMeter(neg),
          h(
            'div',
            { class: 'tags' },
            h('small', { class: 'muted' }, '已知破绽'),
            neg.intel.filter((entry) => entry.opponentId === neg.opponentId).length > 0
              ? neg.intel
                  .filter((entry) => entry.opponentId === neg.opponentId)
                  .map((entry) => h('span', { class: 'tag known', title: Game.WEAKNESSES[entry.weakness].text }, Game.WEAKNESSES[entry.weakness].name))
              : h('span', { class: 'tag unknown' }, '还没有')
          )
        ),
        h('div', { class: 'hint' }, hint),
        h(
          'div',
          { class: 'hand' },
          neg.hand.map((card) =>
            Game.cardEl(neg, card, {
              mode: discarding ? 'discard' : 'play',
              onclick: () => (discarding ? actions.discard(card.uid) : actions.play(card.uid)),
            })
          )
        ),
        h(
          'div',
          { class: 'controls' },
          h('span', { class: 'muted' }, `第 ${neg.turn} 回合`),
          nothingPlayable && !discarding && !neg.outcome
            ? button('沉默（无牌可打）', actions.silence, { primary: true })
            : null
        ),
        h('h3', null, '谈判记录'),
        h('div', { class: 'log' }, neg.log.slice(-10).map((line) => h('p', null, line))),
        neg.outcome &&
          h(
            'div',
            { class: 'overlay banner' },
            h(
              'div',
              { class: `verdict ${neg.outcome}` },
              neg.outcome === 'signed' ? '签约成功' : '对方离席',
              neg.outcome === 'signed' && h('small', null, `评级 ${neg.rating} · 立场 ${neg.position} · 耐心 ${neg.patience} · 筹码 ${neg.chips}`),
              neg.outcome === 'failed' && h('small', null, '这一单没了，声誉 -1。')
            ),
            button('继续', actions.close, { primary: true })
          )
      );
    },

    reward(run, actions) {
      const { rating, options } = run.reward;
      const hint = { S: 'S 级：对方几乎没还手。', A: 'A 级：谈得干净。', B: 'B 级：勉强签下。' }[rating];
      return panel(
        `合同签下了 · 评级 ${rating}`,
        h('p', { class: 'muted' }, hint),
        h('div', { class: 'choices' }, options.map((option, index) => button(rewardLabel(option), () => actions.reward(index), { primary: true }))),
        h('p', { class: 'muted' }, '选一样带走。')
      );
    },

    end(run, actions) {
      const won = run.phase === 'won';
      const deals = run.results.filter((result) => result.outcome === 'signed');
      return panel(
        won ? '终局大客户签了' : '这一局到此为止',
        h('p', null, won ? '五天的谈判结束，你拿到了那份合同。' : run.results.at(-1)?.isFinal ? '终局大客户没有签。' : '声誉耗尽，没有人再接你的电话。'),
        h('p', { class: 'muted' }, `签约 ${deals.length} 单 · 评级 ${deals.map((result) => result.rating).join(' / ') || '无'} · 声誉 ${run.reputation} · 第 ${run.day} 天`),
        h(
          'div',
          { class: 'log' },
          run.results.map((result) =>
            h(
              'p',
              null,
              `第 ${result.day} 天 · ${Game.OPPONENTS[result.opponentId].name} · ${result.outcome === 'signed' ? `签约 ${result.rating}` : '离席'} · ${result.turns} 回合`
            )
          )
        ),
        h('p', { class: 'muted' }, `种子 ${run.seed}`),
        button('再来一局', actions.newRun, { primary: true }),
        button('回到标题', actions.toTitle)
      );
    },

    deck(run, onClose) {
      const count = run.deck.reduce((total, id) => ({ ...total, [id]: (total[id] || 0) + 1 }), {});
      return h(
        'div',
        { class: 'overlay' },
        panel(
          `牌库 ${run.deck.length} 张`,
          button('关闭', onClose),
          h(
            'div',
            { class: 'card-row' },
            Object.entries(count)
              .sort(([a], [b]) => Game.CARDS[a].name.localeCompare(Game.CARDS[b].name, 'zh-Hans-CN'))
              .map(([id, amount]) => h('div', { class: 'card-slot' }, Game.cardEl(null, { id }, {}), h('small', null, `× ${amount}`)))
          )
        )
      );
    },
  };
})((globalThis.Negotiation = globalThis.Negotiation || {}));
