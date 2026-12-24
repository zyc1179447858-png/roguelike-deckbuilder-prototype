(function (Game) {
  const KEY = 'emberdeep.meta';
  const WINS_PER_UNLOCK = 3;
  const UNLOCKS_PER_VICTORY = 2;
  // A fixed order, so progression never involves chance.
  const UNLOCK_ORDER = [
    'second_spark', 'bulwark_slam', 'bramble_coat', 'leech_blade',
    'keen_mind', 'storm_call', 'meteor_maul', 'kindled_heart',
  ];

  // `storage` is anything with getItem/setItem, normally window.localStorage.
  function createMeta(storage) {
    const saved = storage.getItem(KEY);
    const data = saved ? JSON.parse(saved) : { victories: 0, battlesWon: 0, unlocked: [] };

    // Unlocks any cards now earned, saves, and returns the newly unlocked ids.
    function settle() {
      const earned = Math.floor(data.battlesWon / WINS_PER_UNLOCK) + data.victories * UNLOCKS_PER_VICTORY;
      const fresh = UNLOCK_ORDER.slice(data.unlocked.length, earned);
      data.unlocked.push(...fresh);
      storage.setItem(KEY, JSON.stringify(data));
      return fresh;
    }

    return {
      data,
      recordBattleWon() {
        data.battlesWon += 1;
        return settle();
      },
      recordVictory() {
        data.victories += 1;
        return settle();
      },
      battlesToNextUnlock: () =>
        data.unlocked.length >= UNLOCK_ORDER.length ? 0 : WINS_PER_UNLOCK - (data.battlesWon % WINS_PER_UNLOCK),
    };
  }

  Object.assign(Game, { createMeta, META_KEY: KEY, UNLOCK_ORDER });
})((globalThis.Game = globalThis.Game || {}));
