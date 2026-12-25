// The game ships as classic browser scripts that attach to globalThis.Negotiation,
// so requiring them in index.html order is all that is needed to test them in Node.
[
  '../js/core/rng.js',
  '../js/data/weaknesses.js',
  '../js/data/cards.js',
  '../js/data/opponents.js',
  '../js/core/negotiation.js',
  '../js/core/run.js',
  '../js/core/bot.js',
].forEach((file) => require(file));

module.exports = globalThis.Negotiation;
