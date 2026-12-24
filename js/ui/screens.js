(function (Game) {
  const { h } = Game;
  const NODE_LABELS = { battle: 'Fight', elite: 'Elite', event: '?', shop: 'Shop', rest: 'Rest', boss: 'Boss' };

  const panel = (title, ...children) => h('section', { class: 'panel' }, h('h2', null, title), ...children);
  const button = (label, onclick, opts = {}) =>
    h('button', { class: opts.primary ? 'primary' : null, disabled: opts.disabled, onclick }, label);
  const cardRow = (ids, options) => h('div', { class: 'card-row' }, ids.map((id, i) => Game.cardEl(id, options(id, i))));
  const relicChip = (id) => h('span', { class: 'relic', title: Game.RELICS[id].text }, Game.RELICS[id].name);
  const unlockNotice = (ids) =>
    ids.length > 0 &&
    h('p', { class: 'unlock' }, `New cards unlocked for future runs: ${ids.map((id) => Game.CARDS[id].name).join(', ')}`);

  function connectors(map, position, x, y) {
    const svgNode = (tag, attrs) => {
      const el = document.createElementNS('http://www.w3.org/2000/svg', tag);
      for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
      return el;
    };
    const svg = svgNode('svg', { viewBox: '0 0 100 100', preserveAspectRatio: 'none' });
    for (const node of Object.values(map.nodes)) {
      for (const id of node.next) {
        const to = map.nodes[id];
        svg.append(
          svgNode('line', {
            x1: x(node), y1: y(node), x2: x(to), y2: y(to),
            class: node.id === position ? 'open' : '',
          })
        );
      }
    }
    return svg;
  }

  Game.screens = {
    title(meta, actions) {
      const { victories, battlesWon, unlocked } = meta.data;
      const next = meta.battlesToNextUnlock();
      return panel(
        'Emberdeep',
        h('p', null, 'Climb one floor of the deep, build your deck, and topple the Cinder Regent.'),
        button('Start a new run', actions.newRun, { primary: true }),
        h('h3', null, 'Progress'),
        h('p', { class: 'muted' }, `Battles won: ${battlesWon} · Runs won: ${victories} · Cards unlocked: ${unlocked.length} / ${Game.UNLOCK_ORDER.length}`),
        h('p', { class: 'muted' }, next ? `Next card unlocks after ${next} more won battle(s).` : 'Every card is unlocked.'),
        unlocked.length > 0 && cardRow(unlocked, () => ({}))
      );
    },

    topBar(run, actions) {
      return h(
        'header',
        { class: 'topbar' },
        h('span', { class: 'stat hp' }, `HP ${run.combat ? run.combat.player.hp : run.hp} / ${run.maxHp}`),
        h('span', { class: 'stat gold' }, `Gold ${run.gold}`),
        h('span', { class: 'relics' }, run.relics.map(relicChip)),
        button(`Deck (${run.deck.length})`, actions.toggleDeck),
        button('Abandon run', actions.toTitle)
      );
    },

    map(run, actions) {
      const { map } = run;
      const open = Game.availableNodes(run);
      const x = (node) => ((node.col + 0.5) / map.cols) * 100;
      const y = (node) => ((map.rows - node.row - 0.5) / map.rows) * 100;
      return panel(
        'Choose your path',
        h('p', { class: 'muted' }, 'Start at the bottom and climb. Highlighted rooms can be entered now.'),
        h(
          'div',
          { class: 'map' },
          connectors(map, run.position, x, y),
          Object.values(map.nodes).map((node) => {
            const isOpen = open.includes(node.id);
            const state = run.position === node.id ? ' current' : run.visited.includes(node.id) ? ' visited' : '';
            return h(
              'button',
              {
                class: `node ${node.type}${isOpen ? ' open' : ''}${state}`,
                style: `left:${x(node)}%;top:${y(node)}%`,
                disabled: !isOpen,
                'data-node': node.id,
                onclick: () => actions.enterNode(node.id),
              },
              NODE_LABELS[node.type]
            );
          })
        )
      );
    },

    reward(run, unlocked, actions) {
      const { gold, relic, cards } = run.reward;
      return panel(
        'Spoils of battle',
        h('p', null, `You collect ${gold} gold.`),
        relic && h('p', null, 'Relic found: ', relicChip(relic), ` ${Game.RELICS[relic].text}`),
        unlockNotice(unlocked),
        h('p', null, 'Choose one card to add to your deck:'),
        cardRow(cards, (id) => ({ onclick: () => actions.takeCard(id) })),
        h('p', null, button('Skip the card', () => actions.takeCard(null)))
      );
    },

    shop(run, actions) {
      const { cards, relics, removalUsed } = run.shop;
      const cost = (base) => Game.shopPrice(run, base);
      return panel(
        'The Lantern Market',
        cardRow(cards.map((c) => c.id), (id, i) => ({
          footer: cards[i].sold ? 'Sold' : `${cost(cards[i].price)} gold`,
          disabled: cards[i].sold || run.gold < cost(cards[i].price),
          onclick: () => actions.buyCard(i),
        })),
        h(
          'div',
          { class: 'choices' },
          relics.map((item, i) =>
            button(
              `${Game.RELICS[item.id].name}: ${Game.RELICS[item.id].text} (${item.sold ? 'sold' : `${cost(item.price)} gold`})`,
              () => actions.buyRelic(i),
              { disabled: item.sold || run.gold < cost(item.price) }
            )
          ),
          button(
            removalUsed ? 'Card removal used' : `Remove a card from your deck (${cost(Game.REMOVAL_PRICE)} gold)`,
            () => actions.openPicker('shop'),
            { disabled: removalUsed || run.gold < cost(Game.REMOVAL_PRICE) }
          )
        ),
        h('p', null, button('Leave the market', actions.leaveNode, { primary: true }))
      );
    },

    rest(run, actions) {
      return panel(
        'A sheltered camp',
        h('p', null, 'The fire is warm. You have time for one thing.'),
        h(
          'div',
          { class: 'choices' },
          button(`Rest (heal ${Game.restAmount(run)} HP)`, actions.restHeal),
          button('Reflect (remove a card from your deck)', () => actions.openPicker('rest'))
        )
      );
    },

    event(run, actions) {
      const event = Game.EVENTS[run.event.id];
      const { result, removing } = run.event;
      return panel(
        event.title,
        h('p', null, event.text),
        result
          ? [
              h('p', { class: 'result' }, result),
              removing
                ? button('Choose a card', () => actions.openPicker('event'), { primary: true })
                : button('Continue', actions.leaveNode, { primary: true }),
            ]
          : h(
              'div',
              { class: 'choices' },
              event.options.map((option, i) =>
                button(option.label, () => actions.chooseOption(i), { disabled: option.can && !option.can(run) })
              )
            )
      );
    },

    end(run, unlocked, actions) {
      const won = run.phase === 'won';
      return panel(
        won ? 'The Regent falls. You win!' : 'Your run has ended',
        h('p', null, won ? 'The deep grows quiet, for now.' : 'You were slain. The deep keeps what it takes.'),
        h('p', { class: 'muted' }, `Rooms visited: ${run.visited.length} · Deck size: ${run.deck.length} · Relics: ${run.relics.length}`),
        unlockNotice(unlocked),
        button('Back to title', actions.toTitle, { primary: true })
      );
    },

    // Lists the deck; with `onPick` each card becomes selectable.
    deck(run, title, onPick, onClose) {
      const order = run.deck.map((id, index) => ({ id, index })).sort((a, b) => a.id.localeCompare(b.id));
      return h(
        'div',
        { class: 'overlay' },
        panel(
          title,
          button('Close', onClose),
          cardRow(order.map((c) => c.id), (id, i) => ({ onclick: onPick && (() => onPick(order[i].index)) }))
        )
      );
    },
  };
})((globalThis.Game = globalThis.Game || {}));
