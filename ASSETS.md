# 视觉资产与提示词记录

所有图片位于 `public/assets/game/`。用户选定的原图另保存为 `public/reference.png`。

## 素材来源

- v0.15.2 的 4 张地表、16 个场景物件和 9 个界面图标由 ImageGen 生成。原始图集和提示词在 [assets/source-orchard](assets/source-orchard/)，执行 `pnpm run assets:orchard` 重新切图、处理接缝并生成落地锚点与资源清单。

- 原图提取：三个关卡缩略图、出战准备人物插图、进化标题和展示、结算庆祝插图。`scripts/extract-reference.mjs` 记录初始裁切区域；后续缩短进化/结算裁切，以排除下方界面文本。
- ImageGen生成：lobby-bg、battle-bg、sprites、ui-skin、boss、logo、items、effects。均实际附带第一套参考图，使用内置工具，无CLI/API回退。
- sprites拆分：pea、sunflower、walnut、ice、boomerang、mushroom、gatling、sun、zombie、cone、bucket、dave。
- ui-skin拆分：button、sign、parchment、slot；paper-v2和wood-v2是纹理内部的无文字区域。
- items拆分：bag-v2、crystal-v2、chest-v2、seed-v2。
- effects拆分：projectile、warning。boss-trim、logo-trim仅移除生成图透明外边距。
- 通用操作图标使用已有Radix图标包；人物、植物、场景、装饰、攻击预警均使用栅格资产，没有用emoji或手绘SVG替代。

## 最终生成提示规格

每项均要求严格匹配参考中的绿草、棕木、奶油纸、金黄色按钮与厚描边卡通风格。

1. lobby-bg：390×844逻辑比例，蓝天、左侧郊区房屋、栅栏和草坪，戴夫推着豌豆/向日葵/坚果推车；顶部留标题空间，底部留按钮空间；无文字、UI和边框。
2. battle-bg：同画风的俯视开阔草坪，边缘花朵，左下栅栏、右下屋顶；无角色、敌人、拾取物或UI。
3. sprites：透明背景4列3行，逐格放置豌豆、向日葵、坚果、寒冰；回旋镖、大喷菇、机枪豌豆、阳光；普通/路障/铁桶僵尸和戴夫推车；完整身体，无文字。
4. ui-skin：透明2×2，黄色空白主按钮、空白木牌、带角叶的羊皮纸、绿色槽位边框；全部无文字。
5. boss：透明伽刚特尔，完整身体、木棒、灰绿皮肤、棕色外衣，面向左下，匹配参考首领。
6. logo：透明“植物／幸存者”两行，绿色上行、金黄色下行、深棕描边、右上小僵尸头。
7. items：透明2×2，弹药皮包、蓝晶体、紫金宝箱、绿种子金边代币，无文字。
8. effects：透明横向双格，一枚带短尾迹的绿色豌豆弹，一片红色透明扇形地面攻击预警，橙色发光边缘，无地面或UI。

实际输出分辨率由工具决定。完整原始调用提示保存在本会话资产子任务工具记录中。此处资产为题材原型生成图，未声称是原作官方提取素材。

## v0.3.0 动画与音频

使用内置 imagegen（未使用 API/CLI 回退）从已选角色立绘生成整张动作图集。五个角色各 16 帧：行走、攻击、受击、死亡各 4 帧。植物攻击与命中特效各 16 帧，共 112 个动画帧。路障与首领图集经过第二次透明背景修正。原始选定输出保存在 `assets/animation-source/`，完整提示词及生成方式见 `docs/animation-sources.json`。`scripts/normalize-atlases.mjs` 使用共享缩放、脚底锚点归一化，最终 WebP 位于 `public/assets/game/animations/`。

夜晚泳池、屋顶花园使用独立生成背景。弹道拖尾、伤害数字、拾取漂浮、地面阴影、震屏与首领预警由 Canvas 渲染；角色肢体动作使用实际连续帧。

最初的 17 个事件音效与单曲配乐已由文末的 ChatGPT Sound 录音替换。

## v0.4.0 主角与稳定步态

新增小葵（flora）与阿栓（rusty），每人一张 16 帧图集；内置 imagegen 生成，未使用 CLI/API。选定原始图在 `assets/animation-source/flora.png` 与 `rusty.png`，完整提示词保存在 `docs/hero-animation-sources.json`。最终资源位于 `public/assets/game/animations/`，现在总计 9 个图集、144 个动作／特效帧。

运行 `npm run assets:normalize` 可重建全部图集，先统一缩放与脚底锚点，再通过 `scripts/stabilize-walk.mjs` 按推车轮轴或帽子／头部稳定区域做平移配准（不逐帧缩放）。实际偏移记录在 manifest 的 walkRegistration 中。植物发射不再切换主角步态；受击与死亡仍优先。

豌豆为绿色圆弹，寒冰为蓝色晶体，回旋镖为金色 V 形旋转物及往返轨迹，孢子为短程紫色粒子团，均为游戏 Canvas 原生特效。精英保留对应僵尸动作，配金色脚环、独立大小与精英标记；最终首领有狂暴光晕。

## v0.6 expansion

Twenty plant icons, eight four-frame zombie walk strips and grass terrain were generated with the built-in image_gen tool. Sources, exact prompts, foot anchors and normalization are recorded in [V06-ART-PROMPTS.md](docs/V06-ART-PROMPTS.md) and [v06-art-sources.json](docs/v06-art-sources.json). Contact shadows, telegraphs, currency facets and projectile trails are native Canvas graphics. New impact/loot timbres use Web Audio synthesis.

The music box retains the optional Laura Shigihara Bandcamp player. It requires a manual load and playback. The game ships its own recordings.


## v0.9 发行资源与功能动作

`prepare-asset-manifest.mjs` 按实际依赖收集资源，PNG 源图保留在仓库；运行版本使用 `public/assets/game/release/*.webp` 和既有动画图集。图标按显示需求缩到 512 像素，较大背景/结算图最大 900 像素。发行清单 78 张，文件总量 3.542 MiB；原清单 104 张为 32.904 MiB。RGBA 估算从 111.341 MiB 降为 53.005 MiB，仅表示像素理论成本。

八种新增敌人的四帧 walk 图集继续用于行走；`enemy-animation.ts` 与渲染器对同一美术切片进行躯干、手臂、腿部姿态变换，表达 windup、strike、hurt、death。没有在本版新绘制攻击/死亡图集，不能把这些运行时姿态描述为新增原画帧。

旧版营地、花园、精英、首领共四段合成曲已退役。

## v0.10 generated artwork

`assets/source-v10/` contains the built-in image model outputs: plantless Dave, three bosses, four animated impact families, 16 projectiles, 12 biome props, 2 terrain tiles and 4 pickups. Prompts and sources: `docs/v10-art-sources.json`. `scripts/prepare-v10-assets.mjs` normalizes shared foot anchors and creates runtime WebP atlases. Balloon/imp use the original source with corrected nonuniform row boundaries. No procedural SVG replacements are used for these assets.

## 花园音乐盒与战斗音效

ChatGPT Sound 为项目生成了六首独立的器乐曲和五组音效素材。配乐按整小节循环。营地《温室早茶》40 秒，后院《豌豆快步》48 秒，泳池《月光水纹》48 秒，屋顶《追风舞曲》45 秒，精英《林间伏击》30 秒，首领《巨兽进行曲》40 秒。游戏内的原创素材均可在预加载后离线播放。

五组素材分别为发射、冲击、奖励、元素和短乐句。剪辑按瞬态定位，叠加、移调和均衡后导出 59 个独立音效，覆盖全部 23 种主动植物。发射、回程、落地、护盾挡击和三种元素反应分开触发。受伤和冲锋警告会暂时降低常规战斗声和配乐。首领战优先于精英战，击败首领播放胜利短句，无尽模式继续。

本轮选出 26 个音效重新混音。蓄力改用敲击和低音提示，移除狂怒、召唤和首领录音中的尖声。其余 22 项重配音层并在电平匹配后经过 3.2 kHz 二阶低通和 0.76 增益。其余音效与六首配乐保持不变。试听页的五组中文名称和调整清单在 `src/game/sound-library.ts`，波形与时长直接读取解码结果。

发行资源在 `public/assets/game/audio/`，六个 MP3 采用 44.1 kHz 立体声和 112 kbps，音效采用 24 kHz 单声道 PCM16。制作脚本只需在修改母带时运行，常规构建直接读取成品。原录音在本机单独保留。需要重做时，在含有 camp、garden、pool、roof、elite、boss、shots、impact、reward、powers、bells 同名 WAV 的目录上运行下列命令，需安装 ffmpeg、numpy、scipy 和 soundfile。

```sh
python3 scripts/master-audio.py .artifacts/sound/raw .artifacts/sound/mix --masters .artifacts/sound/export
cp .artifacts/sound/mix/*.mp3 .artifacts/sound/mix/*.wav public/assets/game/audio/
node scripts/prepare-asset-manifest.mjs
node --test tests/soundtrack.test.mjs tests/audio-priority.test.mjs tests/music-transport.test.mjs
node scripts/check-av-assets.mjs
pnpm run build
```

旧存档曾默认选择手动播放器，也会自动保存这个默认值。首次迁移时启用新版配乐并保留静音、音量、无障碍和出战池设置。之后选择的音乐来源将保留。作者官方播放器需自行载入并手动控制，未打包外部原声。
