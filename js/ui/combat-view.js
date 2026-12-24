(function (Game) {
  const { h } = Game;

  // `card` is a card instance ({ id, upgraded }) or a bare card id.
  Game.cardEl = function (card, opts = {}) {
    const instance = typeof card === 'string' ? { id: card } : card;
    const def = Game.cardDef(instance);
    const cost = opts.cost === undefined ? def.cost : opts.cost;
    const costLabel = def.unplayable ? '—' : def.xcost ? 'X' : String(cost);
    return h(
      'button',
      {
        class: `card ${def.type} ${def.rarity}${opts.selected ? ' selected' : ''}`,
        disabled: opts.disabled,
        onclick: opts.onclick,
        'data-card': def.id,
      },
      h('span', { class: 'cost' }, costLabel),
      h('span', { class: 'card-name' }, def.name + (def.upgraded ? '+' : '')),
      h('span', { class: 'card-type' }, def.type),
      h('span', { class: 'card-art' }),
      h('span', { class: 'card-text' }, def.text),
      opts.footer && h('span', { class: 'card-footer' }, opts.footer)
    );
  };

  function statusRow(unit) {
    return h(
      'div',
      { class: 'statuses' },
      Object.entries(unit.status).map(([key, value]) =>
        h('span', { class: 'status', title: Game.STATUSES[key].help }, `${Game.STATUSES[key].name} ${value}`)
      )
    );
  }

  function effectChips(combat) {
    const chips = [];
    if (combat.attackBonus) chips.push(['+Damage this turn', combat.attackBonus]);
    if (combat.blockReduction) chips.push(['Guarded', combat.blockReduction]);
    if (combat.riposte) chips.push(['Riposte', `${combat.riposte.damage}/${combat.riposte.exposed}`]);
    if (combat.darkTide) chips.push(['Dark Tide', `+${combat.darkTide}`]);
    if (combat.poisonBonus) chips.push(['Poison surge', `+${combat.poisonBonus}`]);
    return chips.map(([label, value]) => h('span', { class: 'status' }, `${label} ${value}`));
  }

  function vitals(unit) {
    return [
      h(
        'div',
        { class: 'hpbar' },
        h('div', { class: 'hpfill', style: `width:${(100 * unit.hp) / unit.maxHp}%` }),
        h('span', null, `${unit.hp} / ${unit.maxHp}`)
      ),
      unit.block > 0 && h('div', { class: 'block-badge', title: 'Block absorbs attack damage.' }, `Block ${unit.block}`),
      statusRow(unit),
    ];
  }

  function intentEl(combat, enemy) {
    const intent = Game.describeIntent(combat, enemy);
    const parts = intent.kinds.map((kind) => {
      if (kind === 'attack') {
        const hits = intent.hits > 1 ? ` × ${intent.hits}` : '';
        return h('span', { class: 'intent-part attack' }, `Attack ${intent.damage}${hits}`);
      }
      if (kind === 'block') return h('span', { class: 'intent-part block' }, `Block ${intent.block}`);
      const label = { buff: 'Buff', debuff: 'Debuff', charge: 'Charging' }[kind];
      return h('span', { class: `intent-part ${kind}` }, label);
    });
    return h(
      'div',
      { class: 'intent' },
      h('small', null, intent.name),
      h('div', null, parts),
      intent.details.length > 0 && h('small', null, intent.details.join(', '))
    );
  }

  Game.combatView = function (combat, ui, actions) {
    const living = combat.enemies.filter((e) => e.hp > 0);
    const selected = combat.hand.find((c) => c.uid === ui.selected);
    const pending = combat.pending;

    const clickCard = (card) => {
      if (pending) return actions.discardCard(card.uid);
      const def = Game.cardDef(card);
      if (!def.needsTarget) return actions.play(card.uid);
      if (living.length === 1) return actions.play(card.uid, combat.enemies.indexOf(living[0]));
      actions.select(ui.selected === card.uid ? null : card.uid);
    };

    const enemyEl = (enemy, i) => {
      const def = Game.ENEMIES[enemy.id];
      return h(
        'div',
        {
          class: `unit enemy${selected ? ' targetable' : ''}`,
          'data-enemy': i,
          title: def.pattern,
          onclick: selected ? () => actions.play(selected.uid, i) : null,
        },
        intentEl(combat, enemy),
        h('div', { class: `sprite ${def.shape}`, style: `--color:${def.color}` }),
        h('div', { class: 'name' }, enemy.name),
        vitals(enemy)
      );
    };

    const usableRelics = combat.relics.filter(
      (id) => Game.RELICS[id].activate && !combat.relicState[id] && !pending
    );

    const hint = pending
      ? `${pending.label}: click ${pending.remaining === 1 ? 'a card' : `${pending.remaining} cards`} to discard${
          pending.any ? ` (up to ${pending.max})` : ''
        }.`
      : selected
        ? `Choose a target for ${Game.cardDef(selected).name}.`
        : combat.log.slice(-3).join('  ·  ');

    return h(
      'div',
      { class: 'combat' },
      h(
        'div',
        { class: 'arena' },
        h(
          'div',
          { class: 'unit player' },
          h('div', { class: 'sprite hero' }),
          h('div', { class: 'name' }, 'Wayfarer'),
          vitals(combat.player),
          h('div', { class: 'statuses' }, effectChips(combat))
        ),
        h('div', { class: 'enemies' }, combat.enemies.map((enemy, i) => enemy.hp > 0 && enemyEl(enemy, i)))
      ),
      combat.powers.length > 0 &&
        h(
          'div',
          { class: 'statuses powers' },
          combat.powers.map((card) =>
            h('span', { class: 'relic', title: Game.cardDef(card).text }, Game.cardDef(card).name)
          )
        ),
      h('div', { class: 'hint' }, hint),
      h(
        'div',
        { class: 'controls' },
        h('div', { class: 'energy', title: 'Energy' }, String(combat.energy)),
        h(
          'div',
          { class: 'piles' },
          h('span', null, `Draw ${combat.drawPile.length}`),
          h('span', null, `Discard ${combat.discardPile.length}`),
          h('span', null, `Exhaust ${combat.exhaustPile.length}`)
        ),
        usableRelics.map((id) =>
          h('button', { class: 'relic-button', title: Game.RELICS[id].text, onclick: () => actions.activateRelic(id) }, Game.RELICS[id].name)
        ),
        pending && h('button', { class: 'primary', onclick: actions.finishDiscard }, 'Done'),
        !pending && h('button', { class: 'primary end-turn', onclick: actions.endTurn }, 'End turn')
      ),
      h(
        'div',
        { class: 'hand' },
        combat.hand.map((card) =>
          Game.cardEl(card, {
            selected: card.uid === ui.selected,
            cost: Game.cardCost(combat, card),
            disabled: !pending && !Game.canPlay(combat, card),
            onclick: () => clickCard(card),
          })
        )
      )
    );
  };
})((globalThis.Game = globalThis.Game || {}));
