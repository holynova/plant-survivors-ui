<p align="right"><a href="README.en.md">English</a></p>

<p align="center">
  <img src="./assets/readme/hero.svg" width="100%" alt="植物幸存者 Plant Survivors — 移动端花园生存游戏：豌豆射手自动攻击僵尸，无尽生存迎战轮换首领">
</p>

<p align="center">
  <a href="https://xiaosang.cc/plant-survivors-ui/">▶ 在线玩</a>
  ·
  <a href="https://github.com/holynova/plant-survivors-ui">GitHub 仓库</a>
</p>

拖动走位，植物自动攻击。三位主角可以在三张地图上无尽生存，搭配 27 种植物对抗 18 类敌人。击败首领立即记录里程碑并解锁下一张地图。

**v0.16.0** 营地一键沿用阵容，单独选择首发。击败精英立即获得 8 阳光并刷新一株植物。击败首领立即获得 20 阳光，每局首次免费强化一株在场植物，后续刷新全队冷却。无可强化目标或全队已就绪时改送一层护盾。下一位首领至少 8 秒后出现。[奖励规则和复测结果](docs/reward-audit.md)

**v0.15.2** 重绘后院草坪、月光泳池和屋顶花园，更新营地、主角卡、血条和植物冷却栏。木桥与可快速通行的区域对齐，升级选项会预览实际效果。

**v0.15.1** 调整三张地图的地面纹理、装饰和角色比例，提升加载页、立绘、地图卡和结算奖励的清晰度。[实跑前后对照](./docs/reports/scale-art)。

**v0.15.0**：战斗加入脚下碰撞，回复果实改为稀有掉落；升级卡显示前后等级，冷却栏显示当前等级。重切弹体与命中特效，强化受击反馈并重绘首领血条。[战斗实跑截图](./docs/reports/combat-readability)。

**v0.14.1**：加载、营地和战场背景铺满屏幕，操作区避开刘海和底部手势区域。[全屏适配实跑截图](./docs/reports/full-bleed)。

**v0.14.0**：营地保留图鉴、局外成长、解锁植物和教程四个入口。选人肖像、升级三选一和战斗角色比例也已调整。[查看 12 种屏幕的 252 张实跑截图](./docs/reports/camp-refinement)。

## 截图

<p align="center">
  <img src="./assets/readme/screenshot-lobby.png" width="245" alt="新版营地：站立的戴夫、四个左侧入口和出发按钮">
  <img src="./assets/readme/screenshot-battle.png" width="245" alt="Boss 战：02:15，巨人领主血条，植物阵容迎战">
  <img src="./assets/readme/screenshot-reward.png" width="245" alt="击败首领后选择本局免费强化">
</p>

<p align="center"><a href="https://xiaosang.cc/plant-survivors-ui/"><img src="./assets/readme/qr.png" width="124" alt="手机扫码试玩"><br>手机扫码试玩</a></p>

## 玩法

- **走位**：任意位置触摸拖动，左右手皆可；也支持键盘操作。
- **自动攻击**：植物按各自节奏自动开火，你只管走位、躲技能、拾阳光升级。
- **升级三选一**：升级时从三个选项里挑一个强化；可重洗（每局次数有限）。
- **进化**：主植物 Lv.5 + 指定搭配即可进化，三条进化路线——豌豆射手 → 烈焰机枪、寒冰射手 → 霜晶风暴、回旋镖 → 追风回旋阵。
- **三位主角**：戴夫（厚实围裙，高生命减伤）、小葵（阳光亲和，经验 +25%）、阿栓（超频背包，攻速移速更快）。
- **三张地图**：阳光后院、月光泳池、屋顶花园，各有地形机制与救援目标。
- **敌人**：12 种普通僵尸（普通、路障、铁桶、读报、橄榄球、矿工、舞王、巫师、小鬼、气球、喷气、纱门）+ 2 精英（疾走队长、铁桶统领）+ 4 位首领（巨人领主、橄榄球队长、沼泽大法师、屋顶机甲，轮换登场；三张地图首次登场分别为 2:15、2:45 和 3:15，此后每两分钟安排一位）。
- **钻石商店**可以解锁战斗卡框，或用 3 钻兑换 45 金。确认撤退后立即结算并关闭本局存档。
- **局外成长**：精英和首领掉落金币、钻石，用于局外解锁新植物与永久成长；本地存档，战局可恢复。

## 内容

- **27 种植物**中有 23 种可作首发。向日葵、坚果、弹药袋、火炬树桩为被动植物。每局最多装备六株主动和三株被动植物。
- **图鉴**：花园图鉴收录全部植物与敌人，含机制说明。
- **花园音乐盒**内置 ChatGPT Sound 制作的六首原创配乐和 59 个音效。在「设置 → 更多音频设置 → 背景音乐」试听，或选择需要联网手动播放的作者官方原声。音乐、常规音效和危险提示可分别调节。
- **音效试听**在「设置 → 更多音频设置」里。可逐个试听和关闭 59 种声音，按场景筛选或只听本轮重混的 26 项。游戏链接加 `?sounds=1` 可直达。[战斗尺寸与声音校准](docs/combat-readability.md)记录了弹体、预警、角色和拾取物的调整依据。

## 本地运行

```bash
pnpm install
pnpm run dev        # Vite 开发服务器
pnpm run build      # 生产构建
```

## 测试

```bash
pnpm run test:game  # 游戏逻辑与战役模拟
pnpm run test:sites
pnpm run test:mobile
pnpm run test:performance
```

## 技术

- React 19 + TypeScript + Vite；Canvas 渲染，确定性模拟核心（`src/game/simulation.ts`）可脱离界面独立测试。
- 移动端优先：原生安全区、横屏布局、触摸手势、资源预加载进度条。

```
src/Prototype.tsx     主界面与流程
src/game/simulation.ts  战斗模拟核心（移动 / 射击 / 升级 / 进化 / Boss）
src/game/plants.ts    27 种植物定义
src/game/enemies.ts   12 种敌人定义
src/game/catalog.ts   主角、精英、首领
src/game/renderer.ts  Canvas 渲染
src/game/audio.ts     音效与音乐
src/mobile/           移动端组件（轮播、底部抽屉、键盘等）
tests/                游戏逻辑 / 移动端 / 性能测试
```
