// The game ships as classic browser scripts that attach to globalThis.Game,
// so requiring them in index.html order is all that is needed to test them in Node.
[
  '../js/core/rng.js',
  '../js/data/cards.js',
  '../js/data/enemies.js',
  '../js/core/combat.js',
].forEach((file) => require(file));

module.exports = globalThis.Game;
