(function (Game) {
  const hit = (amount, hits = 1) => ({ op: 'damage', amount, hits });
  const guard = (amount) => ({ op: 'block', amount });
  const mend = (amount) => ({ op: 'healAllies', amount });
  const buff = (status, amount) => ({ op: 'apply', to: 'self', status, amount });
  const debuff = (status, amount) => ({ op: 'apply', to: 'player', status, amount });
  const cleanse = () => ({ op: 'cleanse' });
  const move = (name, ...effects) => ({ name, effects });

  // Pattern helpers. `enemy.history` holds the keys of the moves already performed.
  const loop = (...keys) => (enemy) => keys[enemy.history.length % keys.length];
  const openThen = (opener, ...keys) => (enemy) =>
    enemy.history.length === 0 ? opener : keys[(enemy.history.length - 1) % keys.length];
  // Weighted random choice that never repeats one move more than `maxRepeat` times in a row.
  const weighted = (weights, maxRepeat) => (enemy, rng) => {
    const recent = enemy.history.slice(-maxRepeat);
    const banned = recent.length === maxRepeat && recent.every((k) => k === recent[0]) ? recent[0] : null;
    const options = Object.entries(weights).filter(([key]) => key !== banned);
    let roll = rng.next() * options.reduce((sum, [, w]) => sum + w, 0);
    return options.find(([, w]) => (roll -= w) < 0)[0];
  };

  Game.ENEMIES = {
    cave_rat: {
      name: 'Cave Rat', hp: [20, 25], color: '#8d7b68', shape: 'blob',
      pattern: 'Bites twice, then sharpens its teeth.',
      moves: { bite: move('Bite', hit(6)), gnash: move('Gnash', buff('might', 2)) },
      next: loop('bite', 'bite', 'gnash'),
    },
    moss_slug: {
      name: 'Moss Slug', hp: [30, 35], color: '#5f8d4e', shape: 'dome',
      pattern: 'Alternates between curling up and slamming.',
      moves: { curl: move('Curl Up', guard(8)), slam: move('Slam', hit(9)) },
      next: loop('curl', 'slam'),
    },
    thorn_imp: {
      name: 'Thorn Imp', hp: [24, 29], color: '#b5546a', shape: 'spike',
      pattern: 'Unpredictable: flurries or saps your strength.',
      moves: {
        flurry: move('Flurry', hit(3, 3)),
        jeer: move('Jeer', debuff('sapped', 2), guard(4)),
      },
      next: weighted({ flurry: 2, jeer: 1 }, 2),
    },
    bone_archer: {
      name: 'Bone Archer', hp: [28, 32], color: '#d9d2bc', shape: 'arrow',
      pattern: 'Takes aim for a turn before a heavy shot.',
      moves: {
        aim: move('Take Aim', guard(5)),
        loose: move('Loose', hit(14)),
        snap: move('Snap Shot', hit(5)),
      },
      next: loop('aim', 'loose', 'snap'),
    },
    ember_wisp: {
      name: 'Ember Wisp', hp: [18, 22], color: '#e8843d', shape: 'diamond',
      pattern: 'Kindles itself once, then grows stronger every turn.',
      moves: { kindle: move('Kindle', buff('growth', 1)), scorch: move('Scorch', hit(4)) },
      next: openThen('kindle', 'scorch'),
    },
    mire_shaman: {
      name: 'Mire Shaman', hp: [30, 34], color: '#3f8f86', shape: 'hex',
      pattern: 'Heals its band when anyone is badly hurt, otherwise hexes and zaps.',
      moves: {
        hex: move('Mire Hex', debuff('exposed', 2)),
        zap: move('Bog Bolt', hit(7), debuff('venom', 2)),
        rite: move('Mud Rite', mend(8)),
      },
      next(enemy, rng, combat) {
        const hurt = combat.enemies.some((e) => e.hp > 0 && e.hp < e.maxHp / 2);
        if (hurt && enemy.history.at(-1) !== 'rite') return 'rite';
        return enemy.history.filter((k) => k !== 'rite').length % 2 === 0 ? 'hex' : 'zap';
      },
    },
    stone_sentry: {
      name: 'Stone Sentry', hp: [40, 45], color: '#8a8f9c', shape: 'tower',
      pattern: 'Guards while healthy. Below half HP it goes berserk.',
      moves: {
        watch: move('Watch', guard(10)),
        jab: move('Stone Jab', hit(7), guard(4)),
        rampage: move('Rubble Storm', hit(6, 2)),
      },
      next: (enemy) =>
        enemy.hp < enemy.maxHp / 2 ? 'rampage' : loop('watch', 'jab')(enemy),
    },

    // Elites
    iron_warden: {
      name: 'Iron Warden', hp: [76, 82], color: '#6d7f95', shape: 'tower', elite: true,
      pattern: 'Shield bash, crushing blow, then reforges its armor.',
      moves: {
        bash: move('Shield Bash', hit(9), guard(9)),
        crush: move('Crushing Blow', hit(17)),
        reforge: move('Reforge', guard(12), buff('might', 2)),
      },
      next: loop('bash', 'crush', 'reforge'),
    },
    fang_stalker: {
      name: 'Fang Stalker', hp: [68, 74], color: '#9c4f96', shape: 'fang', elite: true,
      pattern: 'Marks its prey first, then pounces or rakes.',
      moves: {
        mark: move('Mark Prey', debuff('exposed', 2)),
        rake: move('Rake', hit(5, 3)),
        pounce: move('Pounce', hit(13)),
      },
      next: (enemy, rng) =>
        enemy.history.length % 4 === 0 ? 'mark' : weighted({ rake: 1, pounce: 1 }, 2)(enemy, rng),
    },
    grave_colossus: {
      name: 'Grave Colossus', hp: [90, 96], color: '#7a6a55', shape: 'hex', elite: true,
      pattern: 'Slowly winds up an enormous slam.',
      moves: {
        stir: move('Stir', hit(6)),
        heave: move('Heave', guard(14)),
        quake: move('Grave Quake', hit(26)),
      },
      next: loop('stir', 'heave', 'quake'),
    },

    // Boss
    cinder_regent: {
      name: 'The Cinder Regent', hp: [180, 180], color: '#d4562f', shape: 'crown', boss: true,
      pattern: 'Below half HP the crown ignites: debuffs burn away and the attacks change.',
      moves: {
        decree: move('Royal Decree', debuff('sapped', 2), debuff('exposed', 2)),
        sceptre: move('Sceptre Strike', hit(13)),
        court: move('Ashen Ward', guard(15), buff('might', 2)),
        ignite: move('Crown Ablaze', cleanse(), buff('might', 2), guard(10)),
        barrage: move('Spark Barrage', hit(4, 4)),
        inferno: move('Inferno', hit(20)),
        smoulder: move('Smoulder', guard(12), debuff('venom', 3)),
      },
      next(enemy) {
        if (enemy.flags.ablaze) {
          const since = enemy.history.length - enemy.history.indexOf('ignite') - 1;
          return ['barrage', 'smoulder', 'inferno'][since % 3];
        }
        if (enemy.hp <= enemy.maxHp / 2) {
          enemy.flags.ablaze = true;
          return 'ignite';
        }
        return loop('decree', 'sceptre', 'court', 'sceptre')(enemy);
      },
    },
  };

  Game.ENCOUNTERS = {
    early: [['cave_rat'], ['moss_slug'], ['thorn_imp'], ['ember_wisp', 'cave_rat'], ['bone_archer']],
    late: [
      ['cave_rat', 'cave_rat'],
      ['moss_slug', 'thorn_imp'],
      ['bone_archer', 'cave_rat'],
      ['ember_wisp', 'ember_wisp'],
      ['stone_sentry'],
      // The shaman acts last so its Exposed cannot change an ally's already displayed damage.
      ['moss_slug', 'mire_shaman'],
      ['thorn_imp', 'mire_shaman'],
    ],
    elite: [['iron_warden'], ['fang_stalker'], ['grave_colossus']],
    boss: [['cinder_regent']],
  };
})((globalThis.Game = globalThis.Game || {}));
