(function (Game) {
  const { h, screens } = Game;
  const root = document.getElementById('app');
  const freshUi = () => ({ showDeck: false });
  let run = null;
  let ui = freshUi();

  const handlers = {
    newRun() {
      // ?seed=123 replays the same clients and counters, which helps when reporting bugs.
      const seedParam = new URLSearchParams(location.search).get('seed');
      run = Game.createRun({ seed: seedParam === null ? Date.now() % 1000000 : Number(seedParam) });
      ui = freshUi();
    },
    toTitle() {
      run = null;
      ui = freshUi();
    },
    act(kind) {
      Game.doAction(run, kind);
    },
    play(uid) {
      Game.playCard(run.negotiation, uid);
    },
    discard(uid) {
      Game.forcedDiscard(run.negotiation, uid);
    },
    silence() {
      Game.passTurn(run.negotiation);
    },
    close() {
      Game.finishNegotiation(run);
    },
    reward(index) {
      Game.takeReward(run, index);
    },
    toggleDeck() {
      ui.showDeck = !ui.showDeck;
    },
    closeOverlay() {
      ui.showDeck = false;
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

  function screen() {
    switch (run.phase) {
      case 'negotiation':
        return screens.negotiation(run, actions);
      case 'reward':
        return screens.reward(run, actions);
      case 'won':
      case 'lost':
        return screens.end(run, actions);
      default:
        return screens.day(run, actions);
    }
  }

  function render() {
    if (!run) return root.replaceChildren(screens.title(actions));
    const parts = [screens.topBar(run, actions), screen(), ui.showDeck && screens.deck(run, actions.closeOverlay)];
    root.replaceChildren(...parts.filter(Boolean));
  }

  render();
})((globalThis.Negotiation = globalThis.Negotiation || {}));
