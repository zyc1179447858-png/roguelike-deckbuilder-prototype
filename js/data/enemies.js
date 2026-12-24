(function (Game) {
  const hit = (amount, hits = 1) => ({ op: 'damage', amount, hits });
  const guard = (amount) => ({ op: 'block', amount });
  const buff = (status, amount) => ({ op: 'apply', to: 'self', status, amount });
  const move = (name, ...effects) => ({ name, effects });
  const loop = (keys) => (enemy) => keys[enemy.history.length % keys.length];

  Game.ENEMIES = {
    cave_rat: {
      name: 'Cave Rat', hp: [22, 26], color: '#8d7b68', shape: 'blob',
      moves: { bite: move('Bite', hit(6)), hiss: move('Hiss', buff('might', 2)) },
      next: loop(['bite', 'bite', 'hiss']),
    },
    moss_slug: {
      name: 'Moss Slug', hp: [30, 34], color: '#5f8d4e', shape: 'dome',
      moves: { shell: move('Curl Up', guard(8)), slam: move('Slam', hit(9)) },
      next: loop(['shell', 'slam']),
    },
  };
})((globalThis.Game = globalThis.Game || {}));
