const test = require('node:test');
const assert = require('node:assert');
const { Game, negotiation, giveHand, playTurn, winNow, loseNow } = require('./helpers.js');

test('a negotiation opens at the persona numbers with a five card hand', () => {
  const neg = negotiation('seasoned_buyer');
  assert.strictEqual(neg.position, 18);
  assert.strictEqual(neg.patience, 14);
  assert.strictEqual(neg.maxPatience, 14);
  assert.strictEqual(neg.chips, 3);
  assert.strictEqual(Game.emotionName(neg), '稳');
  assert.strictEqual(neg.hand.length, 5);
  assert.ok(neg.intent, 'an intent is shown before the first move');
  assert.strictEqual(neg.outcome, null);
});

test('pushing position to the signing line signs the deal', () => {
  const neg = negotiation('seasoned_buyer');
  winNow(neg);
  assert.strictEqual(neg.outcome, 'signed');
  assert.ok(neg.position >= Game.RULES.SIGNING_LINE);
  assert.strictEqual(neg.rating, 'S');
  assert.match(neg.log.join('\n'), /合同签下了/);
});

test('a signed deal never takes another counter or patience tick', () => {
  const neg = negotiation('seasoned_buyer');
  winNow(neg);
  const patience = neg.patience;
  assert.strictEqual(Game.playCard(neg, 12345).ok, false);
  assert.strictEqual(neg.patience, patience);
});

test('a negotiation fails when patience runs out', () => {
  const neg = negotiation('seasoned_buyer');
  loseNow(neg);
  assert.strictEqual(neg.patience, 0);
  assert.strictEqual(neg.outcome, 'failed');
  assert.strictEqual(neg.rating, null);
  assert.match(neg.log.join('\n'), /对方失去了耐心/);
});

test('patience drains one a turn, two while the opponent is 怒', () => {
  const calm = negotiation('seasoned_buyer');
  playTurn(calm, 'slow_squeeze', 'outburst');
  assert.strictEqual(calm.patience, calm.maxPatience - 1);

  const angry = negotiation('seasoned_buyer');
  angry.emotion = 2;
  playTurn(angry, 'slow_squeeze', 'outburst');
  assert.strictEqual(angry.patience, angry.maxPatience - 2);
});

test('施压 walks the mood 稳 → 动摇 → 怒 and stops there', () => {
  const neg = negotiation('seasoned_buyer');
  const base = Game.CARDS.hard_offer.effects[0].amount;
  playTurn(neg, 'hard_offer');
  assert.strictEqual(Game.emotionName(neg), '动摇');
  assert.strictEqual(neg.position, 18 + base);

  playTurn(neg, 'hard_offer');
  assert.strictEqual(Game.emotionName(neg), '怒');
  assert.strictEqual(neg.position, 18 + base + Math.floor(base * 1.5), 'a 施压 card is 50% better while the opponent is 动摇');

  playTurn(neg, 'hard_offer');
  assert.strictEqual(Game.emotionName(neg), '怒');
  assert.strictEqual(neg.position, 18 + base * 2 + Math.floor(base * 1.5), 'no bonus once the opponent is already 怒');
});

test('the 50% bonus applies to 施压 only', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 1;
  assert.strictEqual(Game.positionGain(neg, Game.CARDS.slow_squeeze), 12);
  assert.strictEqual(Game.positionGain(neg, Game.CARDS.expose_price), 16);
  assert.strictEqual(Game.positionGain(neg, Game.CARDS.blueprint), 3);
});

test('示好 cools the mood one step and buys a point of patience', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 2;
  neg.patience = 5;
  const result = playTurn(neg, 'warm_open', 'outburst');
  assert.strictEqual(result.ok, true);
  assert.strictEqual(Game.emotionName(neg), '动摇');
  assert.strictEqual(neg.patience, 5, 'one point from the card, one from the clock');
  assert.strictEqual(neg.chips, 2);
});

test('patience from 示好 cannot climb above the persona maximum', () => {
  const neg = negotiation('seasoned_buyer');
  playTurn(neg, 'warm_open', 'markup');
  assert.strictEqual(neg.patience, neg.maxPatience - 1, 'capped, then the clock takes its point');
});

test('chips are spent by 示好 and 让步, and never go below zero', () => {
  const neg = negotiation('seasoned_buyer');
  playTurn(neg, 'small_gift', 'outburst');
  assert.strictEqual(neg.chips, 2);
  assert.strictEqual(neg.position, 20);

  playTurn(neg, 'small_concession', 'outburst');
  assert.strictEqual(neg.chips, 1);
  assert.strictEqual(neg.position, 26);

  playTurn(neg, 'full_concession', 'outburst');
  assert.strictEqual(neg.chips, 0);
  assert.strictEqual(neg.position, 32);

  giveHand(neg, 'warm_open', 'small_concession', 'full_concession');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.warm_open), '筹码不足');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.small_concession), '筹码不足');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.full_concession), '筹码不足');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.hard_offer), null);
});

test('unspent chips do not carry into the next negotiation', () => {
  const first = negotiation('seasoned_buyer');
  playTurn(first, 'small_concession', 'outburst');
  assert.strictEqual(first.chips, 2);
  assert.strictEqual(negotiation('seasoned_buyer').chips, 3);
  assert.strictEqual(negotiation('seasoned_buyer', { bonusChips: 2 }).chips, 5);
});

test('全面让步 pays six position per chip it spends', () => {
  const neg = negotiation('rookie', { bonusChips: 2 });
  neg.chips = 5;
  playTurn(neg, 'full_concession', 'outburst');
  assert.strictEqual(neg.chips, 0);
  assert.strictEqual(neg.position, 15 + 30);
});

test('揭短 spends exactly one matching piece of intel', () => {
  const intel = [
    { opponentId: 'seasoned_buyer', weakness: 'price_bottom' },
    { opponentId: 'seasoned_buyer', weakness: 'price_bottom' },
  ];
  const neg = negotiation('seasoned_buyer', { intel });
  playTurn(neg, 'expose_price', 'outburst');
  assert.strictEqual(neg.position, 18 + 16);
  assert.strictEqual(intel.length, 1, 'one copy was eaten');
  giveHand(neg, 'expose_price');
  assert.strictEqual(Game.playCard(neg, neg.hand[0].uid).ok, true);
  assert.strictEqual(intel.length, 0);
  giveHand(neg, 'expose_price');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.expose_price), '缺少对应情报');
});

test('intel about another opponent is worthless, and the wrong weakness does not fit', () => {
  const other = negotiation('seasoned_buyer', { intel: [{ opponentId: 'rookie', weakness: 'price_bottom' }] });
  giveHand(other, 'expose_price');
  assert.strictEqual(Game.playableReason(other, Game.CARDS.expose_price), '缺少对应情报');

  const wrong = negotiation('seasoned_buyer', { intel: [{ opponentId: 'seasoned_buyer', weakness: 'cash_flow' }] });
  giveHand(wrong, 'expose_price');
  assert.strictEqual(Game.playableReason(wrong, Game.CARDS.expose_price), '缺少对应情报');
  giveHand(wrong, 'expose_cash');
  assert.strictEqual(Game.playableReason(wrong, Game.CARDS.expose_cash), null);
});

test('直击要害 eats any intel about this opponent', () => {
  const neg = negotiation('final_client', { intel: [{ opponentId: 'final_client', weakness: 'inner_politics' }] });
  playTurn(neg, 'expose_core');
  assert.strictEqual(neg.position, 12 + 20);
  assert.strictEqual(neg.intel.length, 0);
  assert.strictEqual(Game.emotionName(neg), '动摇');
});

test('试探 reveals this opponent weaknesses, at most two of them', () => {
  const neg = negotiation('smiling_tiger');
  playTurn(neg, 'small_probe', 'outburst');
  assert.strictEqual(neg.intel.length, 1);
  assert.strictEqual(neg.intel[0].opponentId, 'smiling_tiger');
  assert.ok(Game.OPPONENTS.smiling_tiger.weaknesses.includes(neg.intel[0].weakness));
  playTurn(neg, 'small_probe', 'outburst');
  assert.strictEqual(neg.intel.length, 2);
  assert.notStrictEqual(neg.intel[0].weakness, neg.intel[1].weakness);
  playTurn(neg, 'small_probe', 'outburst');
  assert.strictEqual(neg.intel.length, 2, 'nothing left to find');
  assert.match(neg.log.join('\n'), /没有什么新东西可挖/);
});

test('画饼 carries a head start into the next negotiation', () => {
  const neg = negotiation('seasoned_buyer');
  playTurn(neg, 'blueprint', 'outburst');
  assert.strictEqual(neg.promiseBonus, 5);
  playTurn(neg, 'blueprint', 'outburst');
  assert.strictEqual(neg.promiseBonus, 10);
});

test('a markup doubles to twelve while the opponent is 怒 and the shown intent says so', () => {
  const neg = negotiation('seasoned_buyer');
  neg.position = 50;
  neg.emotion = 2;
  neg.intent = Game.COUNTERS.markup;
  assert.match(Game.describeIntent(neg).text, /-12/);
  playTurn(neg, 'blueprint', 'markup');
  assert.strictEqual(neg.position, 50 + 3 - 12);
});

test('a stall costs two extra patience while the opponent is 怒', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 2;
  neg.intent = Game.COUNTERS.stall;
  assert.match(Game.describeIntent(neg).text, /-2/);
  playTurn(neg, 'blueprint', 'stall');
  assert.strictEqual(neg.patience, neg.maxPatience - 2 - 2);
});

test('威胁离席 drags the mood toward 怒 and mutes 施压 for one turn', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 1;
  playTurn(neg, 'blueprint', 'walkout');
  assert.strictEqual(Game.emotionName(neg), '怒');
  giveHand(neg, 'hard_offer', 'slow_squeeze', 'blueprint');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.hard_offer), '对方威胁离席，本回合施压无效');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.slow_squeeze), '对方威胁离席，本回合施压无效');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.blueprint), null);
  const card = neg.hand[2];
  neg.intent = Game.COUNTERS.outburst;
  assert.strictEqual(Game.playCard(neg, card.uid).ok, true);
  giveHand(neg, 'hard_offer');
  assert.strictEqual(Game.playableReason(neg, Game.CARDS.hard_offer), null, 'the mute lasted one turn');
});

test('威胁离席 at 怒 pushes two steps but the mood caps at 怒', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 2;
  playTurn(neg, 'blueprint', 'walkout');
  assert.strictEqual(Game.emotionName(neg), '怒');
});

test('搬出竞品 forces discards before the next turn', () => {
  const neg = negotiation('seasoned_buyer');
  giveHand(neg, 'blueprint', 'blueprint', 'blueprint', 'blueprint', 'blueprint');
  neg.intent = Game.COUNTERS.competitor;
  Game.playCard(neg, neg.hand[0].uid);
  assert.strictEqual(neg.pendingDiscard, 1);
  assert.strictEqual(neg.hand.length, 4);
  assert.strictEqual(Game.playCard(neg, neg.hand[0].uid).ok, false, 'the turn waits for the discard');
  assert.strictEqual(Game.forcedDiscard(neg, neg.hand[0].uid).ok, true);
  assert.strictEqual(neg.pendingDiscard, 0);
  assert.strictEqual(neg.hand.length, 5, 'the hand is refilled once the discards are done');
  assert.strictEqual(neg.turn, 2);
});

test('搬出竞品 at 怒 demands two cards', () => {
  const neg = negotiation('seasoned_buyer');
  neg.emotion = 2;
  giveHand(neg, 'blueprint', 'blueprint', 'blueprint', 'blueprint', 'blueprint');
  neg.intent = Game.COUNTERS.competitor;
  Game.playCard(neg, neg.hand[0].uid);
  assert.strictEqual(neg.pendingDiscard, 2);
  const uids = neg.hand.map((card) => card.uid);
  Game.forcedDiscard(neg, uids[0]);
  assert.strictEqual(neg.turn, 1, 'still waiting for the second discard');
  Game.forcedDiscard(neg, uids[1]);
  assert.strictEqual(neg.turn, 2);
});

test('情绪爆发 only lands while the opponent is 怒', () => {
  const angry = negotiation('hothead_boss');
  angry.emotion = 2;
  angry.position = 50;
  playTurn(angry, 'blueprint', 'outburst');
  assert.strictEqual(angry.position, 50 + 3 - 10);

  const calm = negotiation('hothead_boss');
  calm.position = 50;
  calm.intent = Game.COUNTERS.outburst;
  assert.match(Game.describeIntent(calm).text, /落空/);
  playTurn(calm, 'blueprint', 'outburst');
  assert.strictEqual(calm.position, 53);
});

test('a hand with nothing playable can only pass, and passing still costs patience', () => {
  const neg = negotiation('seasoned_buyer');
  neg.chips = 0;
  neg.hand = [
    { uid: 1, id: 'warm_open' },
    { uid: 2, id: 'expose_price' },
    { uid: 3, id: 'small_concession' },
  ];
  neg.intent = Game.COUNTERS.outburst;
  assert.strictEqual(Game.playCard(neg, 1).ok, false);
  assert.strictEqual(Game.passTurn(neg).ok, true);
  assert.strictEqual(neg.patience, neg.maxPatience - 1);
  assert.strictEqual(neg.turn, 2);

  const busy = negotiation('seasoned_buyer');
  assert.strictEqual(Game.passTurn(busy).ok, false, 'you may not pass with a playable card');
});

test('the played card is discarded and the hand refills to five', () => {
  const neg = negotiation('seasoned_buyer');
  neg.intent = Game.COUNTERS.outburst;
  const [first] = neg.hand;
  Game.playCard(neg, first.uid);
  assert.strictEqual(neg.hand.length, 5);
  assert.ok(neg.discardPile.some((card) => card.uid === first.uid));
});

test('the draw pile recycles the discard pile', () => {
  const deck = Array.from({ length: 6 }, () => 'blueprint');
  const neg = negotiation('seasoned_buyer', { deck });
  for (let i = 0; i < 8 && !neg.outcome; i++) {
    neg.intent = Game.COUNTERS.outburst;
    neg.patience = 40;
    Game.playCard(neg, neg.hand[0].uid);
  }
  assert.match(neg.log.join('\n'), /洗回牌库/);
  assert.strictEqual(neg.hand.length + neg.drawPile.length + neg.discardPile.length, 6);
});

test('deal rating reads the chips and patience left on the table', () => {
  const grade = (chips, patience) => {
    const neg = negotiation('seasoned_buyer');
    neg.chips = chips;
    neg.patience = patience;
    return Game.ratingFor(neg);
  };
  assert.strictEqual(grade(3, 13), 'S');
  assert.strictEqual(grade(3, 4), 'A');
  assert.strictEqual(grade(2, 13), 'A');
  assert.strictEqual(grade(1, 3), 'A');
  assert.strictEqual(grade(0, 13), 'B');
  assert.strictEqual(grade(3, 2), 'B');
});

test('the intent shown is the counter that lands, for every opponent', () => {
  for (const opponent of Object.values(Game.OPPONENTS)) {
    for (const emotion of [0, 1, 2]) {
      for (const id of Object.keys(opponent.counters)) {
        if (id === 'outburst' && emotion !== 2) continue;
        const neg = negotiation(opponent.id);
        neg.emotion = emotion;
        neg.patience = 20;
        neg.position = 40;
        const shown = Game.describeIntent(Object.assign(neg, { intent: Game.COUNTERS[id] }));
        neg.intent = Game.COUNTERS[id];
        giveHand(neg, 'blueprint', 'blueprint', 'blueprint', 'blueprint', 'blueprint');
        Game.playCard(neg, neg.hand[0].uid);
        assert.ok(neg.history.includes(id), `${opponent.id} ${id}`);
        if (id === 'markup') {
          const lost = 40 + 3 - neg.position;
          assert.strictEqual(shown.text, `立场 -${lost}`);
        }
        if (id === 'competitor') {
          assert.ok(shown.text.includes(String(neg.pendingDiscard)), `${opponent.id} ${shown.text}`);
        }
      }
    }
  }
});
