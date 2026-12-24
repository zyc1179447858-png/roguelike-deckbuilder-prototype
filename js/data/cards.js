(function (Game) {
  const dmg = (amount, hits = 1, extra) => ({ op: 'damage', amount, hits, ...extra });
  const dmgAll = (amount, extra) => ({ op: 'damage', amount, hits: 1, all: true, ...extra });
  const block = (amount) => ({ op: 'block', amount });
  const draw = (amount) => ({ op: 'draw', amount });
  const energy = (amount) => ({ op: 'energy', amount });
  const loseHp = (amount) => ({ op: 'loseHp', amount });
  const foe = (status, amount) => ({ op: 'apply', to: 'enemy', status, amount });
  const afterimage = (amount) => ({ op: 'afterimage', amount });

  const CARDS = {};

  function targetsFor(effects) {
    return effects.some(
      (e) =>
        (e.op === 'damage' && !e.all) ||
        e.op === 'blockStrike' ||
        e.op === 'detonate' ||
        (e.op === 'apply' && e.to === 'enemy')
    );
  }

  // `extra.upgrade` holds only the values that change; everything else carries over.
  function card(id, name, type, cost, rarity, text, effects, extra = {}) {
    const needsTarget = targetsFor(effects) || (extra.upgrade && targetsFor(extra.upgrade.effects || []));
    CARDS[id] = { id, name, type, cost, rarity, text, effects, needsTarget, ...extra };
  }

  const locked = { locked: true };
  // Powers keep their numbers in `power` so a card instance in play is all the state needed.
  const power = (key, value, extra) => ({ key, value, ...extra });

  // Attacks (10)
  card('armor_split', 'Armor Split', 'attack', 1, 'common',
    'Deal 7 damage. Apply 1 Exposed.',
    [dmg(7), foe('exposed', 1)],
    { upgrade: { text: 'Deal 10 damage. Apply 2 Exposed.', effects: [dmg(10), foe('exposed', 2)] } });

  card('flying_blades', 'Flying Blades', 'attack', 1, 'common',
    'Deal 3 damage twice. If you discarded a card this turn, hit once more.',
    [dmg(3, 2, { extraHitIfDiscarded: 1 })],
    { upgrade: { text: 'Deal 4 damage twice. If you discarded a card this turn, hit once more.', effects: [dmg(4, 2, { extraHitIfDiscarded: 1 })] } });

  card('ember_stab', 'Ember Stab', 'attack', 1, 'common',
    'Deal 6 damage. Apply 3 Burn.',
    [dmg(6), foe('burn', 3)],
    { upgrade: { text: 'Deal 8 damage. Apply 4 Burn.', effects: [dmg(8), foe('burn', 4)] } });

  card('shield_slam', 'Shield Slam', 'attack', 1, 'common',
    'Deal damage equal to your Block, up to 18.',
    [{ op: 'blockStrike', cap: 18 }],
    { upgrade: { text: 'Deal damage equal to your Block, up to 26.', effects: [{ op: 'blockStrike', cap: 26 }] } });

  card('charged_blade', 'Charged Blade', 'attack', 2, 'common',
    'Deal 14 damage. If you have 1 or more Energy left, gain 1 Energy.',
    [dmg(14), { op: 'refund', amount: 1, ifEnergy: 1 }],
    { upgrade: { text: 'Deal 18 damage. If you have 1 or more Energy left, gain 1 Energy.', effects: [dmg(18), { op: 'refund', amount: 1, ifEnergy: 1 }] } });

  card('flame_surge', 'Flame Surge', 'attack', 2, 'uncommon',
    'Deal 10 damage to ALL enemies. Each enemy takes 1 more damage per Burn on it.',
    [dmgAll(10, { burnBonus: 1 })],
    { upgrade: { text: 'Deal 13 damage to ALL enemies. Each enemy takes 1 more damage per Burn on it.', effects: [dmgAll(13, { burnBonus: 1 })] } });

  card('returning_blade', 'Returning Blade', 'attack', 1, 'uncommon',
    'Deal 8 damage. Discard 1 random card. If it was a Skill, draw 1 card.',
    [dmg(8), { op: 'discardRandom', amount: 1, drawIfSkill: 1 }],
    { upgrade: { text: 'Deal 11 damage. Discard 1 random card. If it was a Skill, draw 2 cards.', effects: [dmg(11), { op: 'discardRandom', amount: 1, drawIfSkill: 2 }] } });

  card('mountain_breaker', 'Mountain Breaker', 'attack', 3, 'uncommon',
    'Deal 22 damage. Costs 1 less for each card costing 2 or more that you played this combat (minimum 1).',
    [dmg(22)],
    { costRule: { kind: 'mountain', min: 1 }, upgrade: { text: 'Deal 28 damage. Costs 1 less for each card costing 2 or more that you played this combat (minimum 0).', effects: [dmg(28)], costRule: { kind: 'mountain', min: 0 } } });

  card('riposte_echo', 'Riposte Echo', 'attack', 1, 'uncommon',
    'Deal 7 damage. Gain Block equal to the Block enemy attacks wore down this turn, up to 10.',
    [dmg(7), { op: 'blockFromLost', cap: 10 }],
    { upgrade: { text: 'Deal 10 damage. Gain Block equal to the Block enemy attacks wore down this turn, up to 15.', effects: [dmg(10), { op: 'blockFromLost', cap: 15 }] } });

  card('final_verdict', 'Final Verdict', 'attack', null, 'rare',
    'Spend all your Energy. Deal 8 damage X times. If X is 3 or more, apply 2 Exposed to ALL enemies.',
    [{ op: 'damage', amount: 8, hits: 'X' }, { op: 'apply', to: 'all', status: 'exposed', amount: 2, whenXAtLeast: 3 }],
    { xcost: true, ...locked, upgrade: { text: 'Spend all your Energy. Deal 11 damage X times. If X is 3 or more, apply 2 Exposed to ALL enemies.', effects: [{ op: 'damage', amount: 11, hits: 'X' }, { op: 'apply', to: 'all', status: 'exposed', amount: 2, whenXAtLeast: 3 }] } });

  // Skills (10)
  card('tight_guard', 'Tight Guard', 'skill', 1, 'common',
    'Gain 7 Block. Draw 1 extra card next turn.',
    [block(7), { op: 'nextTurnDraw', amount: 1 }],
    { upgrade: { text: 'Gain 10 Block. Draw 1 extra card next turn.', effects: [block(10), { op: 'nextTurnDraw', amount: 1 }] } });

  card('swift_sidestep', 'Swift Sidestep', 'skill', 1, 'common',
    'Draw 2 cards. Discard 1 card of your choice. Gain 4 Afterimage.',
    [draw(2), { op: 'discardChoice', amount: 1 }, afterimage(4)],
    { upgrade: { text: 'Draw 3 cards. Discard 1 card of your choice. Gain 6 Afterimage.', effects: [draw(3), { op: 'discardChoice', amount: 1 }, afterimage(6)] } });

  card('fuel_spray', 'Fuel Spray', 'skill', 0, 'common',
    'Apply 4 Burn to an enemy. The next attack card to hit it deals 4 more damage.',
    [foe('burn', 4), foe('fuel', 4)],
    { upgrade: { text: 'Apply 6 Burn to an enemy. The next attack card to hit it deals 6 more damage.', effects: [foe('burn', 6), foe('fuel', 6)] } });

  card('steady_bulwark', 'Steady Bulwark', 'skill', 2, 'common',
    'Gain 14 Block. Enemy attacks wear down 2 less Block this turn.',
    [block(14), { op: 'blockReduction', amount: 2 }],
    { upgrade: { text: 'Gain 18 Block. Enemy attacks wear down 3 less Block this turn.', effects: [block(18), { op: 'blockReduction', amount: 3 }] } });

  card('pulse_siphon', 'Pulse Siphon', 'skill', 0, 'common',
    'Gain 1 Energy. Lose 3 HP.',
    [energy(1), loseHp(3)],
    { upgrade: { text: 'Gain 1 Energy. Lose 2 HP. Draw 1 card.', effects: [energy(1), loseHp(2), draw(1)] } });

  card('detonate', 'Detonate', 'skill', 1, 'uncommon',
    'Detonate an enemy\'s Burn: deal N+(N-1)+... damage for N Burn, then halve its Burn, rounded down.',
    [{ op: 'detonate' }],
    { ...locked, upgrade: { text: 'Detonate an enemy\'s Burn: deal N+(N-1)+... damage for N Burn. Its Burn is not reduced.', effects: [{ op: 'detonate', keep: true }] } });

  card('wait_for_it', 'Wait for the Moment', 'skill', 0, 'uncommon',
    'Discard any number of cards. For each, gain 4 Block and 1 Afterimage.',
    [{ op: 'discardChoice', any: true, reward: [block(4), afterimage(1)] }],
    { upgrade: { text: 'Discard any number of cards. For each, gain 6 Block and 1 Afterimage.', effects: [{ op: 'discardChoice', any: true, reward: [block(6), afterimage(1)] }] } });

  card('battle_rhythm', 'Battle Rhythm', 'skill', 1, 'uncommon',
    'If you hold more Attacks than Skills, gain 1 Energy. If you hold more Skills than Attacks, gain 8 Block.',
    [{ op: 'battleRhythm', energy: 1, block: 8 }],
    { upgrade: { text: 'If you hold more Attacks than Skills, gain 2 Energy. If you hold more Skills than Attacks, gain 11 Block.', effects: [{ op: 'battleRhythm', energy: 2, block: 11 }] } });

  card('piercing_recoil', 'Piercing Recoil', 'skill', 2, 'uncommon',
    'Gain 12 Block. This turn, each time you fully block an attack, apply 1 Exposed to the attacker and deal 5 damage to it.',
    [block(12), { op: 'riposte', exposed: 1, damage: 5 }],
    { upgrade: { text: 'Gain 16 Block. This turn, each time you fully block an attack, apply 2 Exposed to the attacker and deal 8 damage to it.', effects: [block(16), { op: 'riposte', exposed: 2, damage: 8 }] } });

  card('phantom_finale', 'Phantom Finale', 'skill', 1, 'rare',
    'Exhaust every non-Attack card in your hand and gain 1 Energy for each. Put a Flying Blades+ on top of your draw pile. Exhaust.',
    [{ op: 'phantomFinale', to: 'draw' }],
    { exhaust: true, ...locked, upgrade: { text: 'Exhaust every non-Attack card in your hand and gain 1 Energy for each. Put a Flying Blades+ into your hand; it costs 0 this turn. Exhaust.', effects: [{ op: 'phantomFinale', to: 'hand' }] } });

  // Powers (10)
  card('heat_field', 'Heat Field', 'power', 1, 'uncommon',
    'At the start of your turn, apply 2 Burn to ALL enemies.',
    [],
    { power: power('heatField', 2), upgrade: { text: 'At the start of your turn, apply 3 Burn to ALL enemies.', power: power('heatField', 3) } });

  card('footwork', 'Footwork', 'power', 1, 'uncommon',
    'Whenever a card makes you discard, deal 3 damage to the enemy with the lowest HP.',
    [],
    { power: power('footwork', 3), ...locked, upgrade: { text: 'Whenever a card makes you discard, deal 5 damage to the enemy with the lowest HP.', power: power('footwork', 5) } });

  card('thorned_plate', 'Thorned Plate', 'power', 1, 'uncommon',
    'At the end of your turn, if you still have Block, deal 5 damage to every enemy that intends to attack.',
    [],
    { power: power('thornedPlate', 5), upgrade: { text: 'At the end of your turn, if you still have Block, deal 8 damage to every enemy that intends to attack.', power: power('thornedPlate', 8) } });

  card('energy_resonance', 'Energy Resonance', 'power', 2, 'uncommon',
    'Once per turn, when the cards you played cost 4 or more Energy in total, gain 1 Energy and draw 1 card at the start of your next turn.',
    [],
    { power: power('energyResonance', 1), ...locked, upgrade: { text: 'Once per turn, when the cards you played cost 4 or more Energy in total, gain 1 Energy and draw 1 card at the start of your next turn.', cost: 1 } });

  card('ash_rebirth', 'Ash Rebirth', 'power', 1, 'uncommon',
    'Whenever a burning enemy dies, heal 3 HP and gain 6 Block.',
    [],
    { power: power('ashRebirth', 3, { block: 6 }), ...locked, upgrade: { text: 'Whenever a burning enemy dies, heal 5 HP and gain 9 Block.', power: power('ashRebirth', 5, { block: 9 }) } });

  card('momentum', 'Momentum', 'power', 1, 'uncommon',
    'At the end of your turn, gain 1 Afterimage for every 2 cards discarded from your hand.',
    [],
    { power: power('momentum', 1), upgrade: { text: 'Innate. At the end of your turn, gain 1 Afterimage for every 2 cards discarded from your hand.', innate: true } });

  card('immovable_stance', 'Immovable Stance', 'power', 2, 'rare',
    'Your Block no longer clears at the start of your turn. Instead it decays by 30%.',
    [],
    { power: power('immovable', 30), ...locked, upgrade: { text: 'Your Block no longer clears at the start of your turn. Instead it decays by 30%.', cost: 1 } });

  card('inferno_mastery', 'Inferno Mastery', 'power', 2, 'rare',
    'Burn applied by any source is 1 stack stronger. Burn on enemies no longer fades.',
    [],
    { power: power('infernoMastery', 1), upgrade: { text: 'Burn applied by any source is 2 stacks stronger. Burn on enemies no longer fades.', cost: 1, power: power('infernoMastery', 2) } });

  card('shadow_cascade', 'Shadow Cascade', 'power', 2, 'rare',
    'Whenever you discard your 3rd card in a turn, gain 1 Energy and draw 1 card.',
    [],
    { power: power('shadowCascade', 3, { every: false, max: 1 }), ...locked, upgrade: { text: 'Whenever you discard a card, gain 1 Energy and draw 1 card. Twice per turn at most.', power: power('shadowCascade', 1, { every: true, max: 2 }) } });

  card('overload_core', 'Overload Core', 'power', 3, 'rare',
    'At the start of your turn, gain 2 Energy. The first card you play each turn costs 1 more.',
    [],
    { power: power('overload', 2), upgrade: { text: 'At the start of your turn, gain 2 Energy. The first card you play each turn costs 1 more.', cost: 2 } });

  // Starter deck (10)
  card('basic_strike', 'Basic Strike', 'attack', 1, 'starter',
    'Deal 6 damage.',
    [dmg(6)],
    { upgrade: { text: 'Deal 9 damage.', effects: [dmg(9)] } });

  card('basic_guard', 'Basic Guard', 'skill', 1, 'starter',
    'Gain 5 Block.',
    [block(5)],
    { upgrade: { text: 'Gain 8 Block.', effects: [block(8)] } });

  card('tactical_shove', 'Tactical Shove', 'attack', 1, 'starter',
    'Deal 5 damage. Draw 1 card. Discard 1 card of your choice.',
    [dmg(5), draw(1), { op: 'discardChoice', amount: 1 }],
    { upgrade: { text: 'Deal 7 damage. Draw 2 cards. Discard 1 card of your choice.', effects: [dmg(7), draw(2), { op: 'discardChoice', amount: 1 }] } });

  card('spark_toss', 'Spark Toss', 'skill', 1, 'starter',
    'Apply 2 Burn. Gain 4 Block.',
    [foe('burn', 2), block(4)],
    { upgrade: { text: 'Apply 4 Burn. Gain 6 Block.', effects: [foe('burn', 4), block(6)] } });

  // Event and curse cards. They never enter the reward or shop pools.
  card('echo', 'Echo', 'attack', 1, 'token', 'Deal 8 damage.', [dmg(8)]);

  card('starfire_shield', 'Starfire Shield', 'skill', 0, 'token', 'Gain 8 Block.', [block(8)]);

  card('flame_impact', 'Flame Impact', 'attack', 2, 'token', 'Deal 15 damage.', [dmg(15)]);

  card('corrosive_grasp', 'Corrosive Grasp', 'curse', null, 'curse',
    'Unplayable. At the end of your turn, if this is in your hand, lose 1 HP.',
    [],
    { unplayable: true, curse: { op: 'loseHp', amount: 1 } });

  card('bloodthirst', 'Bloodthirst', 'curse', null, 'curse',
    'Unplayable. While this is in your hand, your Attack cards deal 2 less damage.',
    [],
    { unplayable: true, curse: { op: 'attackPenalty', amount: 2 } });

  Game.CARDS = CARDS;

  // A card instance is { uid, id, upgraded? }. Upgraded values live in the same definition.
  Game.cardDef = function (card) {
    const def = CARDS[typeof card === 'string' ? card : card.id];
    if (typeof card === 'string' || !card.upgraded || !def.upgrade) return def;
    return {
      ...def,
      ...def.upgrade,
      effects: def.upgrade.effects || def.effects,
      cost: def.upgrade.cost === undefined ? def.cost : def.upgrade.cost,
      upgraded: true,
    };
  };

  Game.STARTER_DECK = [
    'basic_strike', 'basic_strike', 'basic_strike', 'basic_strike',
    'basic_guard', 'basic_guard', 'basic_guard', 'basic_guard',
    'tactical_shove', 'spark_toss',
  ];

  Game.STATUSES = {
    strength: { name: 'Strength', help: 'Each attack hit deals this much extra damage.' },
    weak: { name: 'Weak', help: 'Deals 25% less attack damage. Drops by 1 at the end of the holder\'s turn.' },
    exposed: { name: 'Exposed', help: 'Takes 50% more attack damage. Each attack it takes consumes 1 stack.' },
    burn: { name: 'Burn', help: 'Takes this much damage at the end of its turn, then loses 1 stack.' },
    poison: { name: 'Poison', help: 'You take this much damage at the end of your turn, then lose 1 stack.' },
    entangle: { name: 'Entangle', help: 'Draw 1 fewer card next turn per stack, then it clears.' },
    afterimage: { name: 'Afterimage', help: 'Turns into Block at the end of your turn, then clears.' },
    fuel: { name: 'Fuel Soaked', help: 'The next attack card to hit this enemy deals extra damage.' },
  };
})((globalThis.Game = globalThis.Game || {}));
