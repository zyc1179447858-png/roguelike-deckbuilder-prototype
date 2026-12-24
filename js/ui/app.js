(function (Game) {
  const root = document.getElementById('app');
  let selected = null;
  let combat;

  function start() {
    combat = Game.createCombat({
      player: { hp: 70, maxHp: 70 },
      deck: Game.STARTER_DECK,
      enemies: ['cave_rat', 'moss_slug'],
      rng: Game.createRng(Date.now()),
    });
    render();
  }

  const actions = {
    select(uid) {
      selected = uid;
      render();
    },
    play(uid, target) {
      selected = null;
      Game.playCard(combat, uid, target);
      render();
    },
    endTurn() {
      selected = null;
      Game.endTurn(combat);
      render();
    },
  };

  function render() {
    const done =
      combat.outcome &&
      Game.h(
        'div',
        { class: 'banner' },
        combat.outcome === 'won' ? 'Victory!' : 'Defeated.',
        Game.h('button', { class: 'primary', onclick: start }, 'Fight again')
      );
    root.replaceChildren(Game.combatView(combat, selected, actions), ...(done ? [done] : []));
  }

  start();
})((globalThis.Game = globalThis.Game || {}));
