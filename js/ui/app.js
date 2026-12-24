(function (Game) {
  const { h, screens } = Game;
  const root = document.getElementById('app');
  const meta = Game.createMeta(window.localStorage);
  const freshUi = () => ({ selected: null, picker: null, showDeck: false, unlocked: [] });
  let run = null;
  let ui = freshUi();

  const removeBy = { shop: Game.buyRemoval, rest: Game.restForget, event: Game.eventRemove };

  const handlers = {
    newRun() {
      // ?seed=123 replays the same map and shuffles, which helps when reporting bugs.
      const seed = new URLSearchParams(location.search).get('seed');
      run = Game.createRun({ seed: seed === null ? Date.now() : Number(seed), unlocked: meta.data.unlocked });
      ui = freshUi();
    },
    toTitle() {
      run = null;
      ui = freshUi();
    },
    toggleDeck() {
      ui.showDeck = !ui.showDeck;
    },
    enterNode(id) {
      ui = freshUi();
      Game.enterNode(run, id);
    },
    select(uid) {
      ui.selected = uid;
    },
    play(uid, target) {
      ui.selected = null;
      Game.playCard(run.combat, uid, target);
    },
    endTurn() {
      ui.selected = null;
      Game.endTurn(run.combat);
    },
    discardCard(uid) {
      Game.discardForPending(run.combat, uid);
    },
    finishDiscard() {
      Game.finishDiscard(run.combat);
    },
    activateRelic(id) {
      Game.activateRelic(run.combat, id);
    },
    finishCombat() {
      const won = run.combat.outcome === 'won';
      Game.finishCombat(run);
      if (!won) return;
      ui.unlocked = meta.recordBattleWon();
      if (run.phase === 'won') ui.unlocked.push(...meta.recordVictory());
    },
    takeCard: (id) => Game.takeCard(run, id),
    buyCard: (index) => Game.buyCard(run, index),
    buyRelic: (index) => Game.buyRelic(run, index),
    restHeal: () => Game.restHeal(run),
    chooseOption: (index) => Game.chooseOption(run, index),
    leaveNode: () => Game.leaveNode(run),
    openPicker(mode) {
      ui.picker = mode;
    },
    closeOverlay() {
      ui.picker = null;
      ui.showDeck = false;
    },
    pickRemoval(deckIndex) {
      removeBy[ui.picker](run, deckIndex);
      ui.picker = null;
    },
  };

  const actions = Object.fromEntries(
    Object.entries(handlers).map(([name, handler]) => [
      name,
      (...args) => {
        handler(...args);
        render();
      },
    ])
  );

  function combatBanner() {
    const won = run.combat.outcome === 'won';
    return h(
      'div',
      { class: 'overlay banner' },
      won ? 'Victory!' : 'You have fallen.',
      h('button', { class: 'primary', onclick: actions.finishCombat }, 'Continue')
    );
  }

  function screen() {
    switch (run.phase) {
      case 'combat':
        return Game.combatView(run.combat, ui, actions);
      case 'reward':
        return screens.reward(run, ui.unlocked, actions);
      case 'won':
      case 'lost':
        return screens.end(run, ui.unlocked, actions);
      default:
        return screens[run.phase](run, actions);
    }
  }

  function render() {
    if (!run) return root.replaceChildren(screens.title(meta, actions));
    const overlays = [
      run.combat?.outcome && combatBanner(),
      ui.showDeck && screens.deck(run, 'Your deck', null, actions.closeOverlay),
      ui.picker && screens.deck(run, 'Choose a card to remove', actions.pickRemoval, actions.closeOverlay),
    ].filter(Boolean);
    root.replaceChildren(screens.topBar(run, actions), screen(), ...overlays);
  }

  render();
})((globalThis.Game = globalThis.Game || {}));
