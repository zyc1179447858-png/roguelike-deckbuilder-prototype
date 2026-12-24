(function (Game) {
  const hit = (amount, hits = 1) => ({ op: 'damage', amount, hits });
  // Damage that changes while the player carries a status.
  const hitIf = (amount, status, boosted, hits = 1) => ({ op: 'damage', amount, hits, swap: { status, amount: boosted } });
  const pierce = (amount, hits = 1) => ({ op: 'damage', amount, hits, pierce: true });
  const guard = (amount) => ({ op: 'block', amount });
  const buff = (status, amount) => ({ op: 'apply', to: 'self', status, amount });
  const debuff = (status, amount) => ({ op: 'apply', to: 'player', status, amount });
  const healIf = (amount, status) => ({ op: 'heal', amount, whenStatus: status });
  const move = (name, ...effects) => ({ name, effects });

  // Pattern helpers. `enemy.history` holds the keys of the moves already performed.
  const loop = (...keys) => (enemy) => keys[enemy.history.length % keys.length];
  const openThen = (opener, ...keys) => (enemy) =>
    enemy.history.length === 0 ? opener : keys[(enemy.history.length - 1) % keys.length];

  Game.ENEMIES = {
    // Normal enemies (10)
    plague_flea: {
      name: 'Plague Flea', hp: [28, 35], color: '#9a8f4e', shape: 'blob',
      pattern: 'Hides behind its shell, then bites and poisons.',
      moves: {
        lurk: move('Lurk', guard(6)),
        bite: move('Bite', hit(4), debuff('poison', 2)),
      },
      next: loop('lurk', 'bite', 'bite'),
    },
    crag_beetle: {
      name: 'Crag Beetle', hp: [38, 45], color: '#7c6b57', shape: 'dome',
      pattern: 'Hardens its shell, then charges twice.',
      moves: {
        harden: move('Harden', guard(12)),
        charge: move('Charge', hit(7, 2)),
      },
      next: loop('harden', 'charge'),
    },
    frost_spider: {
      name: 'Frost Spider', hp: [30, 40], color: '#6f93b5', shape: 'spike',
      pattern: 'Webs you down, then stings whatever is stuck.',
      moves: {
        web: move('Web', hit(8), debuff('entangle', 1)),
        sting: move('Venom Sting', hitIf(6, 'entangle', 11)),
      },
      next: loop('web', 'sting'),
    },
    carrion_grub: {
      name: 'Carrion Grub', hp: [22, 30], color: '#8a7a4a', shape: 'blob',
      pattern: 'Rots your strength away, then feeds on the weakness.',
      moves: {
        rot: move('Rot', hit(3), debuff('weak', 1)),
        devour: move('Devour', hitIf(5, 'weak', 9)),
      },
      next: loop('rot', 'devour'),
    },
    soul_wraith: {
      name: 'Soul Wraith', hp: [25, 33], color: '#8b7fb8', shape: 'wing',
      pattern: 'Charms you open, then erodes the opening.',
      moves: {
        charm: move('Charm', hit(5), debuff('exposed', 1)),
        erode: move('Erode', hitIf(7, 'exposed', 10)),
      },
      next: loop('charm', 'erode'),
    },
    marsh_hound: {
      name: 'Marsh Hound', hp: [32, 40], color: '#6d7f4e', shape: 'fang',
      pattern: 'Works itself into a frenzy once, then bites for good.',
      moves: {
        frenzy: move('Frenzy', buff('strength', 2)),
        bite: move('Bite', hit(9)),
      },
      next: openThen('frenzy', 'bite'),
    },
    bone_spur_ghoul: {
      name: 'Bone Spur Ghoul', hp: [40, 50], color: '#b9b09a', shape: 'hex',
      pattern: 'Rakes twice, then breaks through armour.',
      moves: {
        spikes: move('Bone Spikes', hit(6, 2)),
        fracture: move('Bone Fracture', pierce(10)),
      },
      next: loop('spikes', 'spikes', 'fracture'),
    },
    plague_broodspider: {
      name: 'Plague Broodspider', hp: [35, 45], color: '#7d8f5e', shape: 'spike',
      pattern: 'Drips venom until it is half dead, then leaps as well.',
      moves: {
        venom: move('Venom', hit(6), debuff('poison', 2)),
        leap: move('Brood Leap', hit(12)),
      },
      next(enemy) {
        if (enemy.hp > enemy.maxHp / 2) return 'venom';
        enemy.flags.leaps = (enemy.flags.leaps || 0) + 1;
        return enemy.flags.leaps % 2 === 0 ? 'leap' : 'venom';
      },
    },
    ironclad_worm: {
      name: 'Ironclad Worm', hp: [45, 55], color: '#8a8f9c', shape: 'dome',
      pattern: 'Burrows and plates itself, then tunnels through your guard.',
      moves: {
        burrow: move('Burrow', hit(5), guard(8)),
        tunnel: move('Tunnel', hit(5, 2)),
      },
      next: loop('burrow', 'tunnel'),
    },
    dread_ghoul: {
      name: 'Dread Ghoul', hp: [38, 48], color: '#7a6a8a', shape: 'hex',
      pattern: 'Howls your strength away, then strikes hard at the weakness.',
      moves: {
        howl: move('Dread Howl', debuff('weak', 2)),
        blow: move('Heavy Blow', hitIf(11, 'weak', 14)),
      },
      next: loop('howl', 'blow'),
    },

    // Elites (3)
    twin_crag_hound: {
      name: 'Twin-Headed Crag Hound', hp: [80, 100], color: '#8d6a4a', shape: 'fang', elite: true,
      pattern: 'Frenzies once, then slams with both heads every turn.',
      moves: {
        frenzy: move('Frenzy', buff('strength', 2)),
        charge: move('Double Charge', hit(12, 2)),
      },
      next: openThen('frenzy', 'charge'),
    },
    ice_spider_swarm: {
      name: 'Ice Spider Swarm', hp: [90, 110], color: '#5f86a8', shape: 'spike', elite: true,
      pattern: 'Webs, stings, and every third turn sneers your strength away.',
      moves: {
        webArray: move('Web Array', hit(10), debuff('entangle', 1)),
        venomWeb: move('Venom Web', hitIf(8, 'entangle', 13)),
        sneer: move('Sneer', debuff('weak', 1)),
      },
      next(enemy) {
        const turn = enemy.history.length + 1;
        if (turn % 3 === 0) return 'sneer';
        return enemy.history.filter((key) => key !== 'sneer').length % 2 === 0 ? 'webArray' : 'venomWeb';
      },
    },
    abyssal_carrion_king: {
      name: 'Abyssal Carrion King', hp: [100, 120], color: '#6b4a5e', shape: 'crown', elite: true,
      pattern: 'Waves of rot, then drains whatever it has weakened.',
      moves: {
        rotWave: move('Rot Wave', hit(12), debuff('weak', 2)),
        drain: move('Drain Life', hit(8), healIf(10, 'weak')),
      },
      next: loop('rotWave', 'drain'),
    },

    // Boss (two phases)
    giant_worm_lord: {
      name: 'Giant Worm Lord', hp: [250, 300], color: '#a3563f', shape: 'tower', boss: true,
      pattern: 'Quakes, spits venom and coils. At half HP it charges instead, and your poison bites deeper.',
      moves: {
        quake: move('Ground Split', hit(18)),
        spitVenom: move('Spit Venom', debuff('poison', 3)),
        coil: move('Coil', guard(15)),
        charge: move('Devastating Charge', hit(13, 2)),
        livingVenom: move('Living Venom', hit(9), debuff('poison', 2)),
      },
      next(enemy, rng, combat) {
        if (enemy.hp <= enemy.maxHp / 2) {
          if (!enemy.flags.phase2) {
            enemy.flags.phase2 = true;
            enemy.flags.phase2Moves = 0;
            combat.poisonBonus = 2;
          }
          return enemy.flags.phase2Moves++ % 2 === 0 ? 'charge' : 'livingVenom';
        }
        return loop('quake', 'spitVenom', 'quake', 'coil')(enemy);
      },
    },
  };

  Game.ENCOUNTERS = {
    early: [
      ['plague_flea'],
      ['crag_beetle'],
      ['frost_spider'],
      ['carrion_grub'],
      ['soul_wraith'],
    ],
    late: [
      ['marsh_hound'],
      ['bone_spur_ghoul'],
      ['plague_broodspider'],
      ['ironclad_worm'],
      ['dread_ghoul'],
      ['plague_flea', 'carrion_grub'],
      ['crag_beetle', 'plague_flea'],
    ],
    elite: [['twin_crag_hound'], ['ice_spider_swarm'], ['abyssal_carrion_king']],
    boss: [['giant_worm_lord']],
  };
})((globalThis.Game = globalThis.Game || {}));
