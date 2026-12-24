(function (Game) {
  const canPay = (amount) => (run) => run.gold >= amount;
  const canSpendHp = (amount) => (run) => run.hp > amount;
  const nameOf = (id) => Game.CARDS[id].name;

  const addCard = (run, id) => {
    run.deck.push(id);
    return nameOf(id);
  };

  const grantRelic = (run, id) => {
    if (run.relics.includes(id)) return `You already carry the ${Game.RELICS[id].name}.`;
    run.relics.push(id);
    return `You receive the ${Game.RELICS[id].name}.`;
  };

  const beginRemoval = (count) => (run) => {
    run.event.removing = count;
    return count === 1 ? 'Choose a card to forget.' : `Choose ${count} cards to forget.`;
  };

  const leave = (label, text, gold = 0) => ({
    label,
    apply(run) {
      if (gold) Game.gainGold(run, gold);
      return text;
    },
  });

  Game.EVENTS = {
    lost_bazaar: {
      title: 'The Lost Bazaar',
      text: 'Stalls of grey cloth stand in a ring, tended by no one. Coins still sit in the trays.',
      options: [
        {
          label: 'Pay 35 gold for a card (gain a random common card)',
          can: canPay(35),
          apply(run) {
            run.gold -= 35;
            const [id] = Game.rollCards(run, 1, { common: 1 });
            return `A stallkeeper hands you ${addCard(run, id)}.`;
          },
        },
        {
          label: 'Offer 8 HP (gain Starfire Shield)',
          can: canSpendHp(8),
          apply(run) {
            run.hp -= 8;
            return `Warmth leaves you, and ${addCard(run, 'starfire_shield')} remains.`;
          },
        },
        leave('Take nothing and leave (gain 5 gold)', 'You pocket 5 loose coins on the way out.', 5),
      ],
    },
    shattered_stele: {
      title: 'The Shattered Stele',
      text: 'A cracked stone stands in a ring of ash. Something under it is still awake.',
      options: [
        {
          label: 'Sacrifice 25 gold (gain 2 random common cards and Corrosive Grasp)',
          can: canPay(25),
          apply(run) {
            run.gold -= 25;
            const ids = Game.rollCards(run, 2, { common: 1 });
            for (const id of ids) addCard(run, id);
            addCard(run, 'corrosive_grasp');
            return `${ids.map(nameOf).join(' and ')} come to you, and Corrosive Grasp clings to your deck.`;
          },
        },
        leave('Refuse the offering (gain 8 gold)', 'You take 8 gold from the ash and walk on.', 8),
        {
          label: 'Break the stele with 5 HP (gain Ring of the Dark Tide)',
          can: canSpendHp(5),
          apply(run) {
            run.hp -= 5;
            return grantRelic(run, 'dark_tide_ring');
          },
        },
      ],
    },
    still_lake: {
      title: 'The Still Lake',
      text: 'The water holds your reflection perfectly. It breathes when you breathe.',
      // No choice at all: the lake simply gives and takes.
      onEnter(run) {
        Game.healRun(run, 5);
        addCard(run, 'echo');
        return 'You drink, and rise steadier. An Echo follows you out of the water.';
      },
      options: [],
    },
    ember_altar: {
      title: 'The Ember Altar',
      text: 'Coals glow in a bowl of black iron. The heat leans toward you like a patient animal.',
      options: [
        {
          label: 'Pay 45 gold for a card (gain Flame Impact)',
          can: canPay(45),
          apply(run) {
            run.gold -= 45;
            return `The coals flare, and ${addCard(run, 'flame_impact')} is yours.`;
          },
        },
        {
          label: 'Offer 12 HP (gain Ember Sigil)',
          can: canSpendHp(12),
          apply(run) {
            run.hp -= 12;
            return grantRelic(run, 'ember_sigil');
          },
        },
        leave('Walk away from the altar', 'The coals dim behind you.'),
      ],
    },
    mist_caravan: {
      title: 'The Mist Caravan',
      text: 'A trader in layered veils taps a heavy ledger. "Forgetting costs, but I am fair."',
      options: [
        {
          label: 'Pay 50 gold to remove 1 card',
          can: canPay(50),
          apply(run) {
            run.gold -= 50;
            return beginRemoval(1)(run);
          },
        },
        {
          label: 'Pay 85 gold to remove 2 cards',
          can: canPay(85),
          apply(run) {
            run.gold -= 85;
            return beginRemoval(2)(run);
          },
        },
        leave('Wave the caravan on', 'The veiled trader folds the ledger shut and leaves.'),
      ],
    },
    wasteland_ruins: {
      title: 'The Wasteland Ruins',
      text: 'A strongbox sits in the rubble, banded in dull iron and humming faintly.',
      options: [
        {
          label: 'Open the strongbox (gain 25 gold and a random uncommon card)',
          apply(run) {
            Game.gainGold(run, 25);
            const [id] = Game.rollCards(run, 1, { uncommon: 1 });
            return `25 gold, and ${addCard(run, id)}.`;
          },
        },
        {
          label: 'Stay wary (heal 10 HP)',
          apply(run) {
            Game.healRun(run, 10);
            return 'You rest against the rubble and recover 10 HP.';
          },
        },
        {
          label: 'Force it open with 5 HP (gain 40 gold, a random rare card and Bloodthirst)',
          can: canSpendHp(5),
          apply(run) {
            run.hp -= 5;
            Game.gainGold(run, 40);
            const [id] = Game.rollCards(run, 1, { rare: 1 });
            addCard(run, id);
            addCard(run, 'bloodthirst');
            return `40 gold and ${nameOf(id)}. Bloodthirst takes hold of your deck.`;
          },
        },
      ],
    },
  };
})((globalThis.Game = globalThis.Game || {}));
