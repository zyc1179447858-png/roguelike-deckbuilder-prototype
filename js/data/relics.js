(function (Game) {
  const relic = (id, name, text, hooks) => ({ id, name, text, ...hooks });

  Game.RELICS = Object.fromEntries(
    [
      relic('warding_stone', 'Warding Stone', 'Start each combat with 8 Block.', {
        onCombatStart: (c) => (c.player.block += 8),
      }),
      relic('war_totem', 'War Totem', 'Start each combat with 1 Might.', {
        onCombatStart: (c, addStatus) => addStatus(c.player, 'might', 1),
      }),
      relic('swift_quill', 'Swift Quill', 'Draw 2 extra cards on the first turn of combat.', {
        onCombatStart: (c) => (c.firstTurn.draw += 2),
      }),
      relic('spark_flask', 'Spark Flask', 'Gain 1 extra Energy on the first turn of combat.', {
        onCombatStart: (c) => (c.firstTurn.energy += 1),
      }),
      relic('mossheart', 'Mossheart', 'Heal 5 HP after winning a combat.', {
        onCombatWon: (run) => (run.hp = Math.min(run.maxHp, run.hp + 5)),
      }),
      relic('lucky_purse', 'Lucky Purse', 'Combats award 40% more gold.', { goldMultiplier: 1.4 }),
      relic('guild_seal', 'Guild Seal', 'Shop prices are 25% lower.', { priceMultiplier: 0.75 }),
      relic('camp_kettle', 'Camp Kettle', 'Resting heals 15 extra HP.', { restBonus: 15 }),
    ].map((r) => [r.id, r])
  );
})((globalThis.Game = globalThis.Game || {}));
