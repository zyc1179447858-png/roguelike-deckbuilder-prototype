const Game = require('./load.js');

function negotiation(opponentId = 'seasoned_buyer', options = {}) {
  return Game.createNegotiation({
    opponentId,
    deck: Game.STARTER_DECK,
    intel: [],
    rng: Game.createRng(1),
    ...options,
  });
}

// Replaces the hand so a test decides exactly which cards are available.
function giveHand(neg, ...ids) {
  neg.hand = ids.map((id, index) => ({ uid: 2000 + index, id }));
  return neg.hand;
}

// Plays one card while forcing the counter the opponent has shown, so card math
// is not at the mercy of the drawn intent.
function playTurn(neg, id, intent = 'stall') {
  giveHand(neg, id);
  neg.intent = Game.COUNTERS[intent];
  return Game.playCard(neg, neg.hand[0].uid);
}

// Signs the deal on the spot: one 缓压 short of the line.
function winNow(neg) {
  neg.position = Game.RULES.SIGNING_LINE - 8;
  neg.intent = Game.COUNTERS.outburst;
  playTurn(neg, 'slow_squeeze');
  return neg;
}

// Runs the opponent's patience out.
function loseNow(neg) {
  neg.patience = 1;
  neg.position = 10;
  playTurn(neg, 'slow_squeeze', 'stall');
  return neg;
}

module.exports = { Game, negotiation, giveHand, playTurn, winNow, loseNow };
