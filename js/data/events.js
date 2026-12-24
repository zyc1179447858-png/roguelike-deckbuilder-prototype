(function (Game) {
  const canSpendHp = (amount) => (run) => run.hp > amount;
  const canPay = (amount) => (run) => run.gold >= amount;
  const relicText = (id) => (id ? `You receive the ${Game.RELICS[id].name}.` : 'Nothing answers.');
  const leave = { label: 'Walk on', apply: () => 'You leave it be.' };

  const beginRemoval = (run) => {
    run.event.removing = true;
    return 'Choose a card to forget.';
  };

  Game.EVENTS = {
    well: {
      title: 'The Murmuring Well',
      text: 'A ring of old stones surrounds water that hums softly to itself.',
      options: [
        {
          label: 'Toss in 30 gold (heal 20 HP)',
          can: canPay(30),
          apply(run) {
            run.gold -= 30;
            Game.healRun(run, 20);
            return 'Warmth rises from the water.';
          },
        },
        {
          label: 'Reach into the depths (lose 9 HP, gain a relic)',
          can: canSpendHp(9),
          apply(run) {
            run.hp -= 9;
            return relicText(Game.gainRandomRelic(run));
          },
        },
        leave,
      ],
    },
    cart: {
      title: 'Overturned Cart',
      text: 'A merchant cart lies on its side. Whoever owned it left in a hurry.',
      options: [
        {
          label: 'Gather the coins (45 gold)',
          apply(run) {
            run.gold += 45;
            return 'Your purse grows heavier.';
          },
        },
        {
          label: 'Take the travel rations (heal 15 HP)',
          apply(run) {
            Game.healRun(run, 15);
            return 'Stale, but filling.';
          },
        },
      ],
    },
    hermit: {
      title: 'The Quiet Hermit',
      text: '"You carry too much," says an old woman tending a tiny fire.',
      options: [
        { label: 'Let her lighten your burden (remove a card)', apply: beginRemoval },
        {
          label: 'Share her stew (gain 6 max HP)',
          apply(run) {
            run.maxHp += 6;
            run.hp += 6;
            return 'You feel sturdier.';
          },
        },
        leave,
      ],
    },
    duelist: {
      title: 'Masked Duelist',
      text: 'A figure in a tin mask offers to teach you something, the hard way.',
      options: [
        {
          label: 'Accept the lesson (lose 12 HP, gain a random rare card)',
          can: canSpendHp(12),
          apply(run) {
            run.hp -= 12;
            const [id] = Game.rollCards(run, 1, { rare: 1 });
            run.deck.push(id);
            return `You learn ${Game.CARDS[id].name}.`;
          },
        },
        leave,
      ],
    },
    idol: {
      title: 'Cracked Idol',
      text: 'A squat clay idol holds a bowl of glittering coins. Its eyes follow you.',
      options: [
        {
          label: 'Grab the coins (80 gold, lose 8 max HP)',
          apply(run) {
            run.gold += 80;
            run.maxHp -= 8;
            run.hp = Math.min(run.hp, run.maxHp);
            return 'The idol grins as your strength ebbs.';
          },
        },
        {
          label: 'Leave an offering (pay 50 gold, gain a relic)',
          can: canPay(50),
          apply(run) {
            run.gold -= 50;
            return relicText(Game.gainRandomRelic(run));
          },
        },
        leave,
      ],
    },
  };
})((globalThis.Game = globalThis.Game || {}));
