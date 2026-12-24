const Game = require('./load.js');

function fight(options = {}) {
  return Game.createCombat({
    player: { hp: 75, maxHp: 75 },
    deck: Game.STARTER_DECK,
    enemies: ['plague_flea'],
    rng: Game.createRng(1),
    ...options,
  });
}

// Replaces the hand so a test controls exactly which cards are available.
// Entries are card ids or partial instances such as { id: 'detonate', upgraded: true }.
function giveHand(combat, ...cards) {
  combat.hand = cards.map((card, i) => {
    const instance = typeof card === 'string' ? { id: card } : card;
    return { uid: 1000 + i, ...instance };
  });
  return combat.hand;
}

function play(combat, id, target = 0, energy = 10) {
  combat.energy = energy;
  const [card] = giveHand(combat, id);
  return Game.playCard(combat, card.uid, target);
}

module.exports = { Game, fight, giveHand, play };
