(function (Game) {
  const CARDS = {};

  const TYPES = {
    press: '施压',
    goodwill: '示好',
    expose: '揭短',
    promise: '画饼',
    probe: '试探',
    concede: '让步',
  };

  const TIERS = { basic: '基础', advanced: '进阶', premium: '稀有' };

  // Card fields:
  //   chips  - chips the card spends ('all' spends every remaining chip)
  //   intel  - weakness id the card consumes, or 'any' for one intel of any kind
  //   effects - see applyCard in js/core/negotiation.js
  function card(id, name, type, tier, text, extra = {}) {
    CARDS[id] = { id, name, type, tier, text, chips: 0, intel: null, effects: [], ...extra };
  }

  const position = (amount) => ({ op: 'position', amount });
  const emotion = (steps) => ({ op: 'emotion', steps });
  const patience = (amount) => ({ op: 'patience', amount });
  const probe = (count = 1) => ({ op: 'probe', count });
  const promise = (amount) => ({ op: 'promise', amount });

  // 施压 (5): position, and the card pushes the mood toward 怒.
  // While the opponent is 动摇 every 施压 card is worth 50% more.
  card('hard_offer', '强硬报价', 'press', 'basic',
    '立场 +8，情绪向怒一步。',
    { effects: [position(8), emotion(1)] });

  card('slow_squeeze', '缓压', 'press', 'basic',
    '立场 +8，情绪不变。',
    { effects: [position(8)] });

  card('deadline_pressure', '期限压迫', 'press', 'advanced',
    '立场 +12，情绪向怒一步。',
    { effects: [position(12), emotion(1)] });

  card('data_siege', '数据围剿', 'press', 'advanced',
    '立场 +10，情绪向怒一步，获得 1 条对方情报。',
    { effects: [position(10), emotion(1), probe(1)] });

  card('ultimatum', '最后通牒', 'press', 'premium',
    '立场 +14，情绪向怒两步。',
    { effects: [position(14), emotion(2)] });

  // 示好 (3): cool the mood, buy patience, pay a chip.
  card('warm_open', '寒暄铺垫', 'goodwill', 'basic',
    '情绪向稳一步，对方耐心 +1，消耗 1 筹码。',
    { chips: 1, effects: [emotion(-1), patience(1)] });

  card('small_gift', '薄礼示好', 'goodwill', 'basic',
    '情绪向稳一步，对方耐心 +1，立场 +2，消耗 1 筹码。',
    { chips: 1, effects: [emotion(-1), patience(1), position(2)] });

  card('common_ground', '共情共鸣', 'goodwill', 'advanced',
    '情绪向稳一步，对方耐心 +2，立场 +3，消耗 1 筹码。',
    { chips: 1, effects: [emotion(-1), patience(2), position(3)] });

  // 揭短 (5): needs scouted intel about this opponent, and eats it.
  const expose = (id, name, weakness, tier, text, extra = {}) =>
    card(id, name, 'expose', tier, text, { intel: weakness, effects: [position(16)], ...extra });

  expose('expose_price', '揭穿底价', 'price_bottom', 'advanced',
    '消耗 1 条「价格底牌」情报，立场 +16。');
  expose('expose_cash', '点破钱荒', 'cash_flow', 'advanced',
    '消耗 1 条「资金紧张」情报，立场 +16。');
  expose('expose_quality', '翻出旧账', 'quality_repute', 'advanced',
    '消耗 1 条「口碑瑕疵」情报，立场 +16。');
  expose('expose_feud', '挑明内斗', 'inner_politics', 'advanced',
    '消耗 1 条「内部角力」情报，立场 +16。');

  card('expose_core', '直击要害', 'expose', 'premium',
    '消耗任意 1 条对方情报，立场 +20，情绪向怒一步。',
    { intel: 'any', effects: [position(20), emotion(1)] });

  // 画饼 (3): a little now, a head start on the next negotiation.
  card('blueprint', '蓝图描绘', 'promise', 'basic',
    '立场 +3；下一场谈判起始立场 +5。',
    { effects: [position(3), promise(5)] });

  card('long_term_pitch', '长期合作', 'promise', 'advanced',
    '立场 +4；下一场谈判起始立场 +6。',
    { effects: [position(4), promise(6)] });

  card('ipo_dream', '上市故事', 'promise', 'premium',
    '立场 +2；下一场谈判起始立场 +9。',
    { effects: [position(2), promise(9)] });

  // 试探 (2): intel is the fuel for 揭短.
  card('small_probe', '旁敲侧击', 'probe', 'basic',
    '立场 +2，获得 1 条对方情报。',
    { effects: [position(2), probe(1)] });

  card('needle_probe', '借话激将', 'probe', 'advanced',
    '立场 +3，获得 1 条对方情报，情绪向怒一步。',
    { effects: [position(3), probe(1), emotion(1)] });

  // 让步 (2): chips into position, six per chip.
  card('small_concession', '小幅让步', 'concede', 'basic',
    '消耗 1 筹码，立场 +6。',
    { chips: 1, effects: [{ op: 'concede', perChip: 6 }] });

  card('full_concession', '全面让步', 'concede', 'advanced',
    '消耗全部筹码，每枚立场 +6。',
    { chips: 'all', effects: [{ op: 'concede', perChip: 6 }] });

  Game.CARDS = CARDS;
  Game.CARD_TYPES = TYPES;
  Game.CARD_TIERS = TIERS;
  Game.STARTER_DECK = [
    'hard_offer', 'hard_offer', 'hard_offer',
    'slow_squeeze', 'slow_squeeze', 'slow_squeeze',
    'warm_open',
    'small_probe',
    'small_concession',
    'blueprint',
  ];
})((globalThis.Negotiation = globalThis.Negotiation || {}));
