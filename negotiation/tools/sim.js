#!/usr/bin/env node
// Headless balance check: play whole runs with the heuristic bot and report.
//   node tools/sim.js [runs] [seedBase]
const Game = require('../tests/load.js');

const runs = Number(process.argv[2] || 200);
const seedBase = Number(process.argv[3] || 1);
const result = Game.simulate(runs, seedBase);

const pct = (value) => `${(value * 100).toFixed(1)}%`;
console.log(`模拟 ${result.runs} 局（种子 ${seedBase}–${seedBase + runs - 1}）`);
console.log(`通关（签下终局大客户）：${result.wins} 局，胜率 ${pct(result.winRate)}`);
console.log(`谈判场次：${result.negotiations}，谈成 ${result.signed} 场，单场成功率 ${pct(result.negotiationWinRate)}`);
console.log(`评级分布：S ${result.ratings.S} / A ${result.ratings.A} / B ${result.ratings.B}`);
console.log(`目标区间 30%–60%：${result.winRate >= 0.3 && result.winRate <= 0.6 ? '达标' : '未达标'}`);
