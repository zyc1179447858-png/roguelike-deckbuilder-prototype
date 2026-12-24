(function (Game) {
  const { h } = Game;

  Game.cardEl = function (id, opts = {}) {
    const def = Game.CARDS[id];
    return h(
      'button',
      {
        class: `card ${def.type} ${def.rarity}${opts.selected ? ' selected' : ''}`,
        disabled: opts.disabled,
        onclick: opts.onclick,
        'data-card': id,
      },
      h('span', { class: 'cost' }, String(def.cost)),
      h('span', { class: 'card-name' }, def.name),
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

  function vitals(unit) {
    return [
      h(
        'div',
        { class: 'hpbar' },
        h('div', { class: 'hpfill', style: `width:${(100 * unit.hp) / unit.maxHp}%` }),
        h('span', null, `${unit.hp} / ${unit.maxHp}`)
      ),
      unit.block > 0 && h('div', { class: 'block-badge', title: 'Block absorbs damage.' }, `Block ${unit.block}`),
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

  Game.combatView = function (combat, selectedUid, actions) {
    const living = combat.enemies.filter((e) => e.hp > 0);
    const selected = combat.hand.find((c) => c.uid === selectedUid);

    const clickCard = (card) => {
      const def = Game.CARDS[card.id];
      if (!def.needsTarget) return actions.play(card.uid);
      if (living.length === 1) return actions.play(card.uid, combat.enemies.indexOf(living[0]));
      actions.select(selectedUid === card.uid ? null : card.uid);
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

    return h(
      'div',
      { class: 'combat' },
      h(
        'div',
        { class: 'arena' },
        h('div', { class: 'unit player' }, h('div', { class: 'sprite hero' }), h('div', { class: 'name' }, 'Wayfarer'), vitals(combat.player)),
        h('div', { class: 'enemies' }, combat.enemies.map((enemy, i) => enemy.hp > 0 && enemyEl(enemy, i)))
      ),
      h('div', { class: 'hint' }, selected ? `Choose a target for ${Game.CARDS[selected.id].name}.` : combat.log.slice(-3).join('  ·  ')),
      h(
        'div',
        { class: 'controls' },
        h('div', { class: 'energy', title: 'Energy' }, String(combat.energy)),
        h(
          'div',
          { class: 'piles' },
          h('span', null, `Draw ${combat.drawPile.length}`),
          h('span', null, `Discard ${combat.discardPile.length}`),
          h('span', null, `Faded ${combat.fadedPile.length}`)
        ),
        h('button', { class: 'primary end-turn', onclick: actions.endTurn }, 'End turn')
      ),
      h(
        'div',
        { class: 'hand' },
        combat.hand.map((card) =>
          Game.cardEl(card.id, {
            selected: card.uid === selectedUid,
            disabled: !Game.canPlay(combat, card),
            onclick: () => clickCard(card),
          })
        )
      )
    );
  };
})((globalThis.Game = globalThis.Game || {}));
