(function (Game) {
  // Every opponent carries exactly two of these. 揭短 cards name one of them,
  // and only scouted intel about the current opponent can feed them.
  Game.WEAKNESSES = {
    price_bottom: {
      id: 'price_bottom',
      name: '价格底牌',
      text: '报价单里还压着三成空间，他们不敢让你看见成本表。',
    },
    cash_flow: {
      id: 'cash_flow',
      name: '资金紧张',
      text: '这个季度的回款没到账，工资还等着发。',
    },
    quality_repute: {
      id: 'quality_repute',
      name: '口碑瑕疵',
      text: '上一批货被客户投诉过，行业里有人记着。',
    },
    inner_politics: {
      id: 'inner_politics',
      name: '内部角力',
      text: '采购和老板在上次会上吵翻了，两套口径还没统一。',
    },
  };
})((globalThis.Negotiation = globalThis.Negotiation || {}));
