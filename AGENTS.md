# Repository notes

- Plain HTML/CSS/JS with no build step or dependencies. Scripts are classic (not ES modules) so that
  `index.html` works from `file://`; each attaches to `globalThis.Game`.
- A new script must be added to both `index.html` and `tests/load.js`.
- `js/core` and `js/data` stay DOM-free so they can be tested in Node. Run tests with `node --test`.
- Intents must match what executes. An enemy that applies Exposed must be solo in its encounter or
  act last.
- All names, text and art must be original; nothing from existing games. No monetization or gacha.

## Content pack

`docs/content-pack.md` is the approved spec and it is written in Chinese; the game ships in English.
`tests/content.test.js` mirrors every number in the pack, so a balance change means changing the pack,
the data and that test together.

- Cards keep their upgrade values in `upgrade`; `Game.cardDef(card)` merges them for a card instance
  carrying `upgraded: true`. Only Phantom Finale's token is upgraded at runtime: the pack defines no
  upgrade site, so nothing else hands out upgraded cards.
- Powers store their numbers in `power` and live in `combat.powers`; read them with `Game.powerSum`.
- Encounters are ours, not the pack's (it lists single enemies and leaves the encounter table open).
- Name map, pack → id, in pack order:
  - Attacks: 裂甲劈砍 armor_split, 飞刃连掷 flying_blades, 火种刺击 ember_stab, 盾面猛击 shield_slam,
    蓄能重剑 charged_blade, 烈焰喷涌 flame_surge, 回旋掷刃 returning_blade, 崩山破阵 mountain_breaker,
    攻势回荡 riposte_echo, 终焉裁决 final_verdict.
  - Skills: 严密架势 tight_guard, 迅捷侧闪 swift_sidestep, 燃油喷洒 fuel_spray, 稳固壁垒 steady_bulwark,
    脉冲汲取 pulse_siphon, 熔爆引燃 detonate, 伺机而动 wait_for_it, 战阵律动 battle_rhythm,
    刺骨反震 piercing_recoil, 幻影绝杀步 phantom_finale.
  - Powers: 焦热力场 heat_field, 步法精通 footwork, 荆棘重装 thorned_plate, 能量共鸣 energy_resonance,
    灰烬复苏 ash_rebirth, 动量留存 momentum, 不动磐石姿态 immovable_stance, 烈焰主宰 inferno_mastery,
    瞬影连环 shadow_cascade, 超载核心 overload_core.
  - Enemies: 瘟疫跳蚤 plague_flea, 崩岩甲虫 crag_beetle, 寒冰蛛 frost_spider, 腐肉蛆 carrion_grub,
    噬魂幽影 soul_wraith, 沼泽猎犬 marsh_hound, 骨刺食尸鬼 bone_spur_ghoul, 瘟疫巨蛛 plague_broodspider,
    铁甲蠕虫 ironclad_worm, 恐怖食尸鬼 dread_ghoul, 双头崩岩犬 twin_crag_hound, 密集寒冰蛛群
    ice_spider_swarm, 深渊腐肉王 abyssal_carrion_king, 巨型蠕虫领主 giant_worm_lord.
  - Relics: 炽焰徽记 ember_sigil, 碎星瓶 star_shard_flask, 破碎之刃 shattered_blade, 暗潮之戒
    dark_tide_ring, 静寂之灯 lantern_of_stillness, 风语羽毛 whisperwind_feather, 祭司的纹章 priest_sigil,
    远古卷轴 ancient_scroll.

### Rulings the pack left open

- Steady Bulwark's "Block loss is reduced by N" (pack 存疑 #1): Block already absorbs in full, so it is
  N less damage from each enemy hit this turn.
- "This turn" on Riposte Echo, Steady Bulwark and Piercing Recoil spans the player's action phase and
  the enemy phase after it. Block worn down by enemy attacks resets at the start of each enemy phase,
  so Riposte Echo reads the phase that just ended.
- Exposed is consumed once per attack instance, not per hit; its 50% applies to every hit of that
  instance.
- Burn ticks before the enemy acts and Poison at the end of the player's turn; both ignore Block,
  because Block only stops attack damage.
- Weak fades after the enemy phase and skips stacks applied during it, so conditional moves such as
  Carrion Grub's Devour still see the Weak the previous turn applied.
- One-shot attack bonuses (Fuel Spray, Ring of the Dark Tide) add to the first hit only.
- The pack's own open items stay open: boss HP 250-300 against one floor of 8-10 fights (存疑 #5) and
  potions (存疑 #6, not implemented). Do not retune those numbers without the pack.

## Negotiation roguelike (`negotiation/`)

A second, self-contained prototype on branch `negotiation-roguelike`: a roguelike with no combat,
where every battle is a business negotiation. It does not touch the deckbuilder above.

- Its own namespace (`globalThis.Negotiation`), its own `index.html`, `css/`, `js/`, `tests/` and
  `tools/sim.js`. Classic scripts, no build step, DOM-free `js/core` and `js/data`, `node --test`.
- `node --test` from `negotiation/` runs its suites; `node tools/sim.js 200` reports the heuristic
  bot's win rate over 200 full runs.
- `js/core/bot.js` is headless only, so it is in `tests/load.js` but not in `index.html`.
- `negotiation/README.md` carries the rules, the rulings made where the brief was silent, and the
  balance numbers. `negotiation/tests/content.test.js` mirrors those numbers, so a balance change
  edits the data and that test together.
