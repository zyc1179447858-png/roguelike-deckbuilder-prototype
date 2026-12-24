(function (Game) {
  const ROWS = 9;
  const COLS = 4;
  const PATHS = 4;
  const TYPE_WEIGHTS = { battle: 44, event: 22, elite: 14, shop: 9, rest: 11 };
  const NO_REPEAT = ['elite', 'shop', 'rest'];

  // Walks PATHS routes from the bottom row upward. Routes never cross each other.
  function buildPaths(rng) {
    const nodes = {};
    const nodeAt = (row, col) =>
      (nodes[`${row}-${col}`] ||= { id: `${row}-${col}`, row, col, type: null, next: [] });
    const links = [];
    const crosses = (row, from, to) =>
      links.some((l) => l.row === row && ((l.from < from && l.to > to) || (l.from > from && l.to < to)));

    const starts = rng.shuffle([...Array(COLS).keys()]).slice(0, 2);
    while (starts.length < PATHS) starts.push(rng.int(0, COLS - 1));

    for (let col of starts) {
      nodeAt(0, col);
      for (let row = 0; row < ROWS - 1; row++) {
        const options = [col - 1, col, col + 1].filter((n) => n >= 0 && n < COLS && !crosses(row, col, n));
        const next = rng.pick(options);
        const from = nodeAt(row, col);
        const to = nodeAt(row + 1, next);
        if (!from.next.includes(to.id)) {
          from.next.push(to.id);
          links.push({ row, from: col, to: next });
        }
        col = next;
      }
    }
    return nodes;
  }

  function allowed(type, node, parents) {
    if (type === 'elite' && node.row < 3) return false;
    // The last row is always a rest, so the row below it never is.
    if (type === 'rest' && (node.row < 3 || node.row > ROWS - 3)) return false;
    return !(NO_REPEAT.includes(type) && parents.some((p) => p.type === type));
  }

  function assignTypes(nodes, rng) {
    const list = Object.values(nodes).sort((a, b) => a.row - b.row || a.col - b.col);
    for (const node of list) {
      if (node.row === 0) node.type = 'battle';
      else if (node.row === ROWS - 1) node.type = 'rest';
      else {
        const parents = list.filter((p) => p.next.includes(node.id));
        const options = Object.entries(TYPE_WEIGHTS).filter(([type]) => allowed(type, node, parents));
        let roll = rng.next() * options.reduce((sum, [, w]) => sum + w, 0);
        node.type = options.find(([, w]) => (roll -= w) < 0)[0];
      }
    }
    // Every floor offers at least one of each special node. Battles are converted first; failing
    // that, a spare room of a type that appears more than once.
    for (const type of ['elite', 'shop', 'event']) {
      if (list.some((n) => n.type === type)) continue;
      const minRow = type === 'elite' ? 3 : 1;
      const inRange = list.filter((n) => n.row >= minRow && n.row < ROWS - 1);
      const battles = inRange.filter((n) => n.type === 'battle');
      const spares = inRange.filter((n) => list.filter((o) => o.type === n.type).length > 1);
      rng.pick(battles.length ? battles : spares).type = type;
    }
  }

  Game.generateMap = function (rng) {
    const nodes = buildPaths(rng);
    assignTypes(nodes, rng);
    const boss = { id: 'boss', row: ROWS, col: (COLS - 1) / 2, type: 'boss', next: [] };
    for (const node of Object.values(nodes)) if (node.row === ROWS - 1) node.next.push(boss.id);
    nodes.boss = boss;
    return { nodes, rows: ROWS + 1, cols: COLS };
  };
})((globalThis.Game = globalThis.Game || {}));
