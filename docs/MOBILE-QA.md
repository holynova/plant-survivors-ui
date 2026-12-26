# 固定移动端验收流程

1. 安装依赖，运行 `pnpm run check:runtime && pnpm run check:design && pnpm run test:game && pnpm run build && pnpm run test:sites`。
2. 准备已安装的 Ego Browser，先阅读 `ego-browser skill`。执行 `pnpm run test:mobile`，脚本会检查本地预览并在缺失时限时启动，不会无限等待。使用 `GARDEN_QA_URL` 可指定另一个 DEV 预览地址（必须保留 DEV 测试钩子）。
3. 脚本使用单个 TaskSpace，逐一模拟 12 个手机视口与横屏/安全区配置，各覆盖 24 个场景，包括营地、教程、设置、音乐、地图、主角、首发、升级备选、解锁、战斗、密集怪群、首领、进化、升级、暂停、暂停地图、本局花园、结算、图鉴、详情、种子商店、永久成长、首领奖励、钻石商店。DPR 默认 2；正式 Canvas 同样封顶 2。
4. 每个场景检查原生全屏、无横向溢出、图片成功解码、主要控件边界、布局重叠和按钮宽高。逐场景保留 PNG、JSON；HTML 使用 WebP，链接可查看完整截图。报告默认输出 `docs/reports/mobile/index.html`。设置 `GARDEN_QA_REPORT=docs/reports/forge` 可保留历史报告并生成独立目录。失败会保留已完成场景并使命令返回非零。
5. 在浏览器打开 HTML，依次筛选尺寸与场景，人工确认画面、文字遮挡、画稿风格；特别检查 320 宽、短视口和横屏。HTML 不是自动证明视觉质量。
6. 性能使用 DEV `window.__gardenQA.benchmark('normal'|'ceiling'|'extreme')`，实际调用生产模拟和渲染。先启动一局，再以异步任务启动 benchmark，并轮询结果，避免跨浏览器 evaluate 的 15 秒超时。通过 CDP `Emulation.setCPUThrottlingRate` 设置 1 或 4。完成后恢复为 1，并使用 `stopBenchmark()` 或重新加载。
7. 性能结果保存 `optimized.json` / `optimized-4x.json`；旧版基线为 `baseline.json` / `baseline-4x.json`。运行 `pnpm run report:mobile` 重建 HTML。对比必须使用相同种子、视口、DPR、实体数量和宿主。样本少于 60 不通过，不用 0 ms 表示流畅。

视口代表：320×568（旧款小屏）、360×640（紧凑 Android）、375×667（iPhone SE 类）、390×844 / 393×852（常见 iPhone）、412×915（Pixel 类）、430×932（大屏 iPhone）、360×560（浏览器工具栏压缩），另含 667×375 / 844×390 横屏、两种安全区。这里只是 Chromium 尺寸模拟，不能替代 Safari、Android 真机、热降频或手感验收。

固定密度压力场景：normal 50 怪 / 80 弹 / 20 敌弹；ceiling 160 / 240 / 80；extreme 320 / 800 / 160（刻意超过正式上限）。每帧补齐、回收实体，怪物高生命，避免测试因清场变轻。总脚本时间含夹具维护、真实模拟和 Canvas 调用，不含独立 React HUD / 音频开销；实际 rAF 间隔另外记录，以反映合成与调度压力。不要把此测试直接称为实体手机 FPS。

`GARDEN_QA_SPACE` 可复用当前任务的 TaskSpace，此时调用方负责最后单独 finish。没有此变量时脚本创建并关闭自己的空间。禁止并行操作同一浏览器页。

自动化性能入口：预览服务可用后执行 `pnpm run test:performance`。每个场景都刷新页面，防止前一场景影响后续资源与采样；每帧固定实体规模，结果和现场截图逐项落盘。若热身未完成，查看返回的 elapsedMs / totalFrames / diagnostic，不把缺失数据记为零耗时。

## v0.8 前后性能比较与受击回归

- 基线源码为 `ddee8b5`。`scripts/compare-performance.mjs` 使用同一个未改动的固定负载 harness；`GARDEN_QA_PHASE=baseline|optimized GARDEN_QA_SPACE=<当前空间> pnpm run test:performance:compare` 运行 2 轮 × 3 负载 × 2 CPU 配置，逐项保存 JSON 和真实截图，冷启动每组。禁止并行操纵测试页。
- `node scripts/performance-report.mjs` 生成 `docs/reports/mobile/performance/index.html`。对比两轮 p95 的中位数；基线无有效样本的组不计算改善百分比，单列诊断和采样完成情况。
- v0.8 曾从固定旧版生成参照；v0.9 主动改变了玩法，不能再要求两版战局逐字相同。当前 `tests/performance-equivalence.test.mjs` 比较同一版的空间索引与穷举候选扫描，以 6 个种子逐帧对照 180 帧的完整战斗状态。
- 12 视口战斗截图使用部分生命，检查 `.health-meter` 和数值均在视口内。另用真实碰撞触发损伤，验证音频流非静音；静音、密集音效抢占、事件队列溢出由音频回归覆盖。
- 最后恢复 CPU 降速为1，关闭本任务测试空间、浏览器标签和临时服务器，保留截图与数据；不清理其他任务资源。

受击浏览器回归：在当前 Ego 脚本内导入 `tests/hurt-feedback.mjs`，调用 `checkHurt(page, 绝对报告目录)`；要求本地 DEV 服务5204、FFmpeg。脚本实际启动游戏、等待一次近身攻击、捕获 Canvas 和 MediaRecorder 音频、离线验证音量以及 HUD 生命比例。音频峰值≤-60dB 判失败。


## v0.9 固定复测流程

1. 基线使用 v0.8 提交 `016379c7f05408a297b517e3b32a6c4f1fdce2c3` 的源码与资源。用独立临时目录预览，设置独立 Vite cacheDir，避免共享 node_modules 优化缓存导致被测页重载。不要修改正式代码来模拟基线。
2. 预览新版本 5204、基线 5206；`GARDEN_QA_URL` 指向相应服务器，`GARDEN_QA_SOURCE` 指定夹具文件所在目录；`GARDEN_QA_PHASE=v08-fresh|v09 GARDEN_QA_SPACE=<id> pnpm run test:performance:compare` 保存两轮原始数据。脚本强制两版相同 780×1382 Canvas，避免紧凑 HUD 扩大战场造成不公平对比。
3. 每轮目标 180 帧。少于 60 帧不能分析；60–179 帧仍必须标为未完成目标，不能按“有效”称作流畅通过。报告分别显示采样数、工作耗时和帧间隔。负载为 50/80/20、160/240/80、320/800/160，不得减量。
4. `node tests/all-plants-campaign.mjs` 遍历 23 种主动植物，要求本植物真实伤害大于零，且完整到达胜利或失败结算。它补充 81 局三角色/三关卡/三核心初始植物测试，并不等于所有组合都已穷举。
5. 浏览器持续运行：在同一 Ego 页面导入 `tests/full-app-soak.mjs`，调用 `runSoak(page, 绝对输出文件路径, 1200000)`，即 20 分钟。整个调用必须保持在同一个 Ego Node 进程内；脚本退出会释放尺寸模拟，不能先调用 startSoak 后退出再跨脚本轮询。实际 RAF、React HUD、Web Audio、存档与结算全部开启，自动控制只发送输入并点击升级/结算按钮。开始后禁止操作同页、改动热更新源码或启动另一测试。
6. `runSoak` 每 30 秒报告状态并自动保存；通过后台 exec 会话运行，在主对话每次只做不超过 60 秒的有界检查。不要另起脚本操作同一浏览器页。至少 3 局已结算、游戏时间超过 60 秒、超过 1000 帧、无页面异常、采样未隐藏且每个样本的视口均为 390×844 才通过。音频、内存、长帧单列检查；不依据无错误就声称全程 60 FPS。
7. `node scripts/v09-report.mjs && pnpm run report:mobile` 生成 HTML、WebP 和结构化结果。`pnpm run build:release` 将它们复制到 `/plant-survivors-ui/qa/`，必须验证生产路径而非只看 DEV 页面。
8. 发布后验证 release.json、关键资源类型、加载完成、实际开局/移动/暂停/恢复；关闭任务创建的页面、空间与服务器。保留源图、报告和原始失败数据。

发行图像预算：总文件 ≤4.5 MiB、最大单图 ≤512 KiB、RGBA 理论值 ≤64 MiB，由构建脚本检查。音频独立计重，原声播放器不进入离线资源包。新机制或内容超过预算时需要明确测量、解释和审查，不能悄悄删除检查。

真机待验清单：Safari 的触摸/音频恢复与横竖切换；低端 Android 的 GPU/热降频；至少 20 分钟实际触控连续战斗；首次玩家能解释升级和死亡原因。没有这些设备或参与者时写“未验证”，不能把 Chromium 尺寸矩阵改名为真机报告。


冷加载与录像：`tests/cold-loading.mjs` 的 `coldLoad(page,url)` 使用禁用缓存、12 Mbps 下行、60 ms 延迟；每次在 finally 中恢复网络和缓存，页面就绪上限 50 秒，超时保留失败而不算通过。`tests/battle-recording.mjs` 捕获实际 Canvas+Web Audio，录制完成后停止视频轨道并保存 WebM；不能将 Canvas 录像称作包含整个 DOM HUD 的屏幕录制。

生产资源完整性：`build:release` 自动执行 `scripts/check-release-assets.mjs`，检查应用入口、主报告、v0.9 报告与 CSS 的本地链接，核验 78 张运行图片大小，并要求 HTML application-version 与 package.json 一致。发行时网站图标使用 release/sunflower.webp，不能指向被剔除的原始 PNG。

生产触控回归：在同一 Ego 脚本中调用 `productionFlow(page,生产URL,截图绝对路径)`（`tests/production-flow.mjs`）。用 CDP 真实触摸事件分别从左、右半区拖动，验证移动/停止、暂停恢复、刷新后安全恢复存档，以及无 DEV 钩子、无破图。执行结束前读取返回结果，不跨脚本保留尺寸仿真假设。

## v0.10 无限生存回归

- `test:mobile` 固定 12 配置 × 15 场景，新增灰色植物与解锁弹窗；保留 v10/mobile-first-pass.json 的首轮失败。
- `node --test tests/endless-v10.test.mjs`：轮换 8 轮首领、跨 2 小时存档、死亡解锁、回血、环绕发射与 5 级质变。
- `tests/campaign.mjs` 的 81 组模拟现在观察至死亡或 600 秒；到观察边界仍存活是有效结果，不人为结束游戏。结果保存在 v10/campaign.json，不代表人类通关率。
- 性能比较固定 v0.9 提交 68ff351f4fb38ea7b5283e29a714ccb8699a4b86 与 v0.10；每组 2 轮、1×/4× CPU、3 个相同实体负载。明确标注无效采样及超预算。
- 新增实际运行的三地形、三新首领、气球/小鬼裁切与回血截图，发布报告位于 qa/v10/。

战斗可读性：运行 `node tests/combat-mobile.mjs`，用真实页面和可控战斗状态抓取三选一、Boss、双方等级与主角实际受击的画面，并在 ceiling 固定密度下测帧。截图、实测音效次数和性能结果写入 docs/reports/combat-readability。单元回归运行 `node --test tests/*.test.mjs`，覆盖碰撞、远程命中、图集透明隔离带与稀有回复上限。

尺度与清晰度复查：运行 `node scripts/forge-hd.mjs` 可从仓库保留的原稿重建营地、加载、地图卡和选人用高清版本。运行 `node tests/scale-art.mjs after` 测 12 种视口、完整页面流程、全部图鉴条目和三张地图。再运行 `node scripts/scale-art-report.mjs`，从固定的修改前截图、最新实跑截图和生产清单生成尺度对照及逐页采样倍率。before 仅在明确建立新基线时运行。战斗人物透明边测量用 `node --test tests/art-scale.test.mjs`。

## 单独检查出战流程

在已有的 DEV 地址上分别运行 `node tests/departure-browser.mjs` 和 `node tests/departure-browser.mjs webkit`。两个脚本都读取 `GARDEN_QA_URL` 和 `GARDEN_QA_REPORT`，只在独立的浏览器环境中使用测试存档。依次验证直接开战、续玩、连续试选全部 23 株植物、满员换人、取消编辑、刷新后持久化及实际抽卡名单。固定场景的手机截图测试还会独立检查 320 像素宽屏幕、横屏和安全区。
