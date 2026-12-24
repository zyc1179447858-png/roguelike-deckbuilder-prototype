(function (Game) {
  const relic = (id, name, rarity, text, hooks) => ({ id, name, rarity, text, ...hooks });

  // Hooks a relic may define:
  //   onCombatStart(c)                  once, before the first hand is drawn
  //   onCardPlayed(c, card, def, cost)  after a card resolves
  //   onPlayerHpChanged(c)              after any HP loss the player takes
  //   onTurnEnd(c)                      when the player ends a turn
  //   activate(c)                       a once-per-combat button; returns a log line
  //   goldBonus                         extra gold on every gold gain
  Game.RELICS = Object.fromEntries(
    [
      relic('ember_sigil', 'Ember Sigil', 'common',
        'Whenever you play a Skill costing 0, gain 2 Block.', {
          onCardPlayed(c, card, def, cost) {
            if (def.type === 'skill' && cost === 0) c.player.block += 2;
          },
        }),
      relic('star_shard_flask', 'Star Shard Flask', 'common',
        'Whenever you gain gold, gain 4 more.', { goldBonus: 4 }),
      relic('shattered_blade', 'Shattered Blade', 'common',
        'Whenever you play a card costing 2 or more, your attacks deal 1 more damage this turn. This stacks.', {
          onCardPlayed(c, card, def, cost) {
            if (cost >= 2) c.attackBonus += 1;
          },
        }),
      relic('dark_tide_ring', 'Ring of the Dark Tide', 'uncommon',
        'Once per combat: when your HP falls to 30% or less, your next Attack card deals 6 more damage.', {
          onPlayerHpChanged(c) {
            if (c.relicState.dark_tide_ring) return;
            if (c.player.hp > Math.floor(c.player.maxHp * 0.3)) return;
            c.relicState.dark_tide_ring = true;
            c.darkTide = 6;
            c.log.push('Ring of the Dark Tide awakens.');
          },
        }),
      relic('lantern_of_stillness', 'Lantern of Stillness', 'uncommon',
        'At the end of your turn, if you played no Attack card, heal 2 HP. Three times per combat.', {
          onTurnEnd(c) {
            const used = c.relicState.lantern_of_stillness || 0;
            if (c.attackPlayedThisTurn > 0 || used >= 3) return;
            c.relicState.lantern_of_stillness = used + 1;
            c.player.hp = Math.min(c.player.maxHp, c.player.hp + 2);
            c.log.push('The Lantern of Stillness steadies you.');
          },
        }),
      relic('whisperwind_feather', 'Whisperwind Feather', 'rare',
        'Whenever you play the last card in your hand, draw 1 card.', {
          onCardPlayed(c) {
            if (c.lastCardInHand) Game.drawCards(c, 1);
          },
        }),
      relic('priest_sigil', "Priest's Sigil", 'rare',
        'Once per combat: discard any number of cards and gain 1 Energy for each, up to 3.', {
          active: true,
          activate(c) {
            if (c.relicState.priest_sigil) return null;
            const started = Game.beginDiscard(c, {
              any: true,
              max: 3,
              reward: [{ op: 'energy', amount: 1 }],
              label: "Priest's Sigil",
            });
            if (!started) return null;
            c.relicState.priest_sigil = true;
            return "The Priest's Sigil offers its bargain.";
          },
        }),
      relic('ancient_scroll', 'Ancient Scroll', 'rare',
        'At the start of combat, add an Echo to your hand.', {
          onCombatStart(c) {
            Game.addCardToHand(c, 'echo');
          },
        }),
    ].map((r) => [r.id, r])
  );
})((globalThis.Game = globalThis.Game || {}));
