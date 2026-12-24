(function (Game) {
  const dmg = (amount, hits = 1) => ({ op: 'damage', amount, hits });
  const dmgAll = (amount, hits = 1) => ({ op: 'damage', amount, hits, all: true });
  const block = (amount) => ({ op: 'block', amount });
  const draw = (amount) => ({ op: 'draw', amount });
  const energy = (amount) => ({ op: 'energy', amount });
  const heal = (amount) => ({ op: 'heal', amount });
  const loseHp = (amount) => ({ op: 'loseHp', amount });
  const self = (status, amount) => ({ op: 'apply', to: 'self', status, amount });
  const foe = (status, amount) => ({ op: 'apply', to: 'enemy', status, amount });

  const CARDS = {};
  function card(id, name, type, cost, rarity, text, effects, extra) {
    const needsTarget = effects.some(
      (e) => (e.op === 'damage' && !e.all) || e.op === 'blockStrike' || e.to === 'enemy'
    );
    CARDS[id] = { id, name, type, cost, rarity, text, effects, needsTarget, ...extra };
  }
  const fade = { fade: true };
  const locked = { locked: true };

  // Attacks (13)
  card('cut', 'Cut', 'attack', 1, 'starter', 'Deal 6 damage.', [dmg(6)]);
  card('shield_rush', 'Shield Rush', 'attack', 2, 'starter', 'Deal 8 damage. Apply 2 Exposed.', [dmg(8), foe('exposed', 2)]);
  card('twin_jab', 'Twin Jab', 'attack', 1, 'common', 'Deal 4 damage twice.', [dmg(4, 2)]);
  card('wide_arc', 'Wide Arc', 'attack', 1, 'common', 'Deal 7 damage to ALL enemies.', [dmgAll(7)]);
  card('great_chop', 'Great Chop', 'attack', 2, 'common', 'Deal 15 damage.', [dmg(15)]);
  card('quick_nick', 'Quick Nick', 'attack', 0, 'common', 'Deal 4 damage.', [dmg(4)]);
  card('guarded_blow', 'Guarded Blow', 'attack', 1, 'common', 'Deal 5 damage. Gain 5 Block.', [dmg(5), block(5)]);
  card('low_sweep', 'Low Sweep', 'attack', 1, 'common', 'Deal 7 damage. Apply 1 Sapped.', [dmg(7), foe('sapped', 1)]);
  card('venom_dart', 'Venom Dart', 'attack', 1, 'uncommon', 'Deal 3 damage. Apply 4 Venom.', [dmg(3), foe('venom', 4)]);
  card('leech_blade', 'Leech Blade', 'attack', 2, 'uncommon', 'Deal 11 damage. Heal 4. Fade.', [dmg(11), heal(4)], { fade: true, locked: true });
  card('bulwark_slam', 'Bulwark Slam', 'attack', 1, 'uncommon', 'Deal damage equal to your Block.', [{ op: 'blockStrike' }], locked);
  card('storm_call', 'Storm Call', 'attack', 2, 'rare', 'Deal 6 damage to ALL enemies twice.', [dmgAll(6, 2)], locked);
  card('meteor_maul', 'Meteor Maul', 'attack', 3, 'rare', 'Deal 32 damage.', [dmg(32)], locked);

  // Skills (9)
  card('brace', 'Brace', 'skill', 1, 'starter', 'Gain 5 Block.', [block(5)]);
  card('stone_footing', 'Stone Footing', 'skill', 2, 'common', 'Gain 13 Block.', [block(13)]);
  card('catch_breath', 'Catch Breath', 'skill', 1, 'common', 'Gain 7 Block. Draw 1 card.', [block(7), draw(1)]);
  card('quick_study', 'Quick Study', 'skill', 0, 'common', 'Draw 2 cards. Fade.', [draw(2)], fade);
  card('hex_mark', 'Hex Mark', 'skill', 1, 'uncommon', 'Apply 2 Exposed and 2 Sapped.', [foe('exposed', 2), foe('sapped', 2)]);
  card('mend', 'Mend', 'skill', 1, 'uncommon', 'Heal 6. Fade.', [heal(6)], fade);
  card('blood_tithe', 'Blood Tithe', 'skill', 0, 'uncommon', 'Lose 3 HP. Gain 2 Energy. Draw 1 card.', [loseHp(3), energy(2), draw(1)]);
  card('second_spark', 'Second Spark', 'skill', 0, 'uncommon', 'Gain 2 Energy. Fade.', [energy(2)], { fade: true, locked: true });
  card('rampart', 'Rampart', 'skill', 2, 'rare', 'Gain 8 Block, then double your Block.', [block(8), { op: 'doubleBlock' }]);

  // Powers (8)
  card('tempered_might', 'Tempered Might', 'power', 1, 'uncommon', 'Gain 2 Might.', [self('might', 2)]);
  card('steady_poise', 'Steady Poise', 'power', 1, 'uncommon', 'Gain 2 Poise.', [self('poise', 2)]);
  card('stone_rite', 'Stone Rite', 'power', 1, 'uncommon', 'At the end of your turn, gain 3 Block.', [self('stoneskin', 3)]);
  card('bramble_coat', 'Bramble Coat', 'power', 1, 'uncommon', 'Gain 3 Thorns.', [self('thorns', 3)], locked);
  card('miasma', 'Miasma', 'power', 1, 'rare', 'At the start of your turn, apply 2 Venom to ALL enemies.', [self('miasma', 2)]);
  card('keen_mind', 'Keen Mind', 'power', 1, 'rare', 'Draw 1 extra card each turn.', [self('insight', 1)], locked);
  card('kindled_heart', 'Kindled Heart', 'power', 3, 'rare', 'Gain 1 extra Energy each turn.', [self('kindled', 1)], locked);
  card('growing_wrath', 'Growing Wrath', 'power', 2, 'rare', 'At the start of your turn, gain 1 Might.', [self('wrath', 1)]);

  Game.CARDS = CARDS;
  Game.STARTER_DECK = [
    'cut', 'cut', 'cut', 'cut', 'cut',
    'brace', 'brace', 'brace', 'brace',
    'shield_rush',
  ];

  Game.STATUSES = {
    might: { name: 'Might', help: 'Each attack hit deals this much extra damage.' },
    poise: { name: 'Poise', help: 'Block from cards is increased by this much.' },
    exposed: { name: 'Exposed', help: 'Takes 50% more attack damage. Drops by 1 each round.' },
    sapped: { name: 'Sapped', help: 'Deals 25% less attack damage. Drops by 1 each round.' },
    venom: { name: 'Venom', help: 'Loses this much HP at the start of its turn (ignores Block), then drops by 1.' },
    thorns: { name: 'Thorns', help: 'Attackers take this much damage per hit.' },
    growth: { name: 'Growth', help: 'Gains this much Might at the end of each turn.' },
    stoneskin: { name: 'Stone Rite', help: 'Gain this much Block at the end of your turn.' },
    miasma: { name: 'Miasma', help: 'Applies this much Venom to all enemies at the start of your turn.' },
    insight: { name: 'Keen Mind', help: 'Draw this many extra cards each turn.' },
    kindled: { name: 'Kindled', help: 'Extra Energy each turn.' },
    wrath: { name: 'Wrath', help: 'Gain this much Might at the start of your turn.' },
  };
})((globalThis.Game = globalThis.Game || {}));
