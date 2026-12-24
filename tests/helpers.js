const Game = require('./load.js');

function fight(options = {}) {
  return Game.createCombat({
    player: { hp: 70, maxHp: 70 },
    deck: Game.STARTER_DECK,
    enemies: ['cave_rat'],
    rng: Game.createRng(1),
    ...options,
  });
}

// Replaces the hand so a test controls exactly which cards are available.
function giveHand(combat, ...ids) {
  combat.hand = ids.map((id, i) => ({ uid: 1000 + i, id }));
  return combat.hand;
}

function play(combat, id, target = 0, energy = 10) {
  combat.energy = energy;
  const [card] = giveHand(combat, id);
  return Game.playCard(combat, card.uid, target);
}

module.exports = { Game, fight, giveHand, play };
