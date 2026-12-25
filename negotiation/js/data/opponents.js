(function (Game) {
  // Opponent counter cards. `amount` scales with mood: at 怒 every counter
  // doubles except 情绪爆发, which only exists at 怒 in the first place.
  Game.COUNTERS = {
    markup: { id: 'markup', name: '抬价', amount: 6, text: '立场 -6。' },
    stall: { id: 'stall', name: '拖延', amount: 1, text: '耐心额外 -1。' },
    walkout: { id: 'walkout', name: '威胁离席', steps: 1, text: '情绪向怒一步，且你下回合的施压无效。' },
    competitor: { id: 'competitor', name: '搬出竞品', amount: 1, text: '你必须弃 1 张手牌。' },
    outburst: { id: 'outburst', name: '情绪爆发', amount: 10, text: '仅当对方为怒：立场 -10。' },
  };

  // `counters` are draw weights, used when the next intent is rolled.
  Game.OPPONENTS = {
    seasoned_buyer: {
      id: 'seasoned_buyer',
      name: '老练采购',
      role: '连锁商超采购总监',
      desc: '在展会上见过太多销售。开口先压三成价，谈不动了就搬出竞品。',
      startPosition: 18,
      patience: 14,
      weaknesses: ['price_bottom', 'cash_flow'],
      counters: { markup: 3, stall: 2, competitor: 2, walkout: 1 },
      color: '#5f7a92',
      shape: 'tower',
    },
    hothead_boss: {
      id: 'hothead_boss',
      name: '暴躁老板',
      role: '家族工厂老板',
      desc: '一句话不顺就拍桌子，最常说的是“不谈了”。火气上来时什么话都敢撂。',
      startPosition: 22,
      patience: 11,
      weaknesses: ['inner_politics', 'quality_repute'],
      counters: { walkout: 3, markup: 2, stall: 1, outburst: 3 },
      color: '#a8503f',
      shape: 'fang',
    },
    smiling_tiger: {
      id: 'smiling_tiger',
      name: '笑面虎',
      role: '贸易公司副总裁',
      desc: '一直微笑，从不答应。用客气把你拖到没脾气，再慢慢挑你的报价。',
      startPosition: 19,
      patience: 15,
      weaknesses: ['quality_repute', 'cash_flow'],
      counters: { stall: 3, competitor: 3, markup: 2 },
      color: '#8a7a4a',
      shape: 'hex',
    },
    rookie: {
      id: 'rookie',
      name: '新手',
      role: '刚接手项目的采购专员',
      desc: '第一次独立上桌，紧张时会反复提别家的报价，也不太会藏弱点。',
      startPosition: 15,
      patience: 12,
      weaknesses: ['price_bottom', 'inner_politics'],
      counters: { competitor: 3, markup: 2, stall: 2, walkout: 1 },
      color: '#6f93b5',
      shape: 'blob',
    },
    final_client: {
      id: 'final_client',
      name: '终局大客户',
      role: '集团董事长',
      desc: '第五天坐在你对面的人。他的团队把每一句话都写进了会议纪要，耐心却很足。',
      startPosition: 12,
      patience: 15,
      weaknesses: ['cash_flow', 'inner_politics'],
      counters: { markup: 3, stall: 2, competitor: 2, walkout: 2, outburst: 2 },
      final: true,
      color: '#b08a3e',
      shape: 'crown',
    },
  };

  Game.FINAL_OPPONENT = Object.values(Game.OPPONENTS).find((o) => o.final).id;
})((globalThis.Negotiation = globalThis.Negotiation || {}));
