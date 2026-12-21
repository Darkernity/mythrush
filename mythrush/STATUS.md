# Mythrush · 实例版 v2

**2026-12-16 更新。** [Devnet proof](index.html#proof) 默认展示 v2 Match 2。协调端在桌面实点 34 次，12 拍，3 笔 L1、56 笔 ER 和 4 笔 VRF 回调，Counter BOT 获胜。Match 1 已折叠为历史记录。[LIVE](live.html) 使用本机桥，静态访问显示无钥复核指南。部署、未验范围和本轮改动见 [链端状态](../../chain/STATUS.md) 与 [操作手册](../../chain/README.md)。下文的离线测试、图像、录像和设计记录保留当时的版本范围。

2026-12-16 · [进入游戏](index.html) · [评审页](evidence-v2/index.html) · [桌面录像](evidence-v2/desktop.mp4) · [手机录像](evidence-v2/mobile.mp4) · [平衡总账](evidence-v2/balance/REPORT.md) · [对照表](PARITY.md) · [外框和终极](FX-LIST.md)

本地英文版已接通开印、收藏、暗锁携入、三轮对局、结算和重演。从工作区直接打开本目录 index.html，保留同级的 cards、cards-new、src 和 fx-ult-b6。Play DEMO 只用本地种子和 reducer，浏览器限制持久化时页脚显示 SESSION ONLY。该入口不会签名或写链。

### 先打一局

点 Play → Break the seal → Choose your carry。点卡看属性、选入或撤下，最多携带两种。Start draft 后选 Deploy 或 Buy，Lock in 会用预留金补空位。每拍金色按钮按当前招式出手，想变招时点技能、点击目标或拖动瞄准。Quick 压 Hold，Hold 破 Guard，Guard 反 Quick。第二拍后可干预，第四拍后落后方有最后调整权。打完在 Review match 看关键拍换招能追回多少分。在 Ghost 粘贴 [四普通实胜](evidence-v2/balance/eval/3-1-1-0.bp3) 或 [失败反例](evidence-v2/balance/checks/3-1-reverse-2-0.bp3) 的原文可复核。

### From VRF to a verifiable match

[In-game architecture](evidence-v2/desktop-architecture.png) · [Mobile](evidence-v2/mobile-architecture.png)

```mermaid
flowchart LR
  V[Pack VRF · 32 bytes] --> D[Integer draw · locked pity + serial]
  L[Local demo seed] --> D
  D --> I[12-byte instance · book + receipt]
  I --> C[Lock up to two prints per seat]
  C --> R[Match VRF · market + sky + relics]
  R --> E[ER match · 40g · 57 prints · 12 beats]
  O[Two hidden orders] --> E
  E --> H[Event history + state hash]
  H --> G[Local BP3 replay]
  H --> S[L1 settlement + Keeper]
```

**Play DEMO** uses local seeds and a local reducer. **LIVE** uses the devnet bridge. The proof page defaults to v2 Match 2 and keeps v1 Match 1 in a historical section.

### 一枚印在整局中的价值

一份 [12 字节记录](instance-sample/instance.js) 固定物种、档、Q、X、T、天赋、接印、来源、抽前计数和序号，作用域由卡册或市场给出。战场用字典索引指向同一印，HP、能量、星级、材料和伤势留在本局。旧模板固定稀有度已退出当前页面。22 兽等概率，各档均可出现。免费和付费来源共用一套概率与战斗公式，本地只发免费印。

| 档 | 常规公开 / 实测 | 保底公开 / 实测 | 连抽理论 / 实测 | 档费 | 星上限 | 仪式 |
|---|---|---|---|---|---|---|
| Kindred | 60 / 59.8785% | 0 / 0% | 47.9740 / 47.9520% | 0g | 3 | 780 ms |
| Portent | 27 / 27.0370% | 0 / 0% | 21.5883 / 21.6180% | 1g | 3 | 1100 ms |
| Cardinal | 11 / 11.0650% | 90 / 89.8555% | 26.8342 / 26.8325% | 3g | 2 | 1700 ms |
| Worldborn | 2 / 2.0195% | 10 / 10.1445% | 3.6035 / 3.5975% | 5g | 1 | 2100 ms |

[分布原始账](evidence-v2/distribution.json) 为常规、强制保底和连续流各 200,000 抽。三次低档后下一枚直接保证高档且 Q 在 6、7、8 等概率，任一高档清零，撤掉五选一。Odds 和计数在抽前可见，先写事务再播揭晓，Skip 不重抽。新季 4 枚，完整结算 +1，符合新阵发现再 +1。卡册保留同兽不同印。Q7、Q8 增加静态星辉，达到该兽同档边际上限的项目标 MAX，手机也显示兽名、主元素与接印元素。

- 采纳 Neon 的 `B=2r+Q`。跨三档的平均预算差由 36 降到 24 等效 HP，保留档内跨度 32。`ATK=A₀+floor(B/2)+X−5`，`HP=H₀+4×(ceil(B/2)+2−X)−5T`，`SPD=S₀+T`。三项取舍真实进入伤害、承伤、先手、技能与接印。携入价格为模板成本减 2 加档费，直接上阵不扣公池。升一星 +18 HP、+4 ATK，三星技能 CD 少一回合，材料词条不叠加。Cardinal 与 Worldborn 每轮首次涉该卡的构筑换位免费，末换另付 1g。
- [市场](v2/market.js) 双方起始 40g，35 秒、57 个公开序号、两席争同一份库存。价格含热度、每清走一份 +2g、20–30 秒促销和档费。8 秒预警，10 秒清走安全可移除的一份。以 22 位物种集与 16 个非折扣价格桶，至多 8 空槽、两种交替顺序和实际税或预留税检查双方可补齐。只更新受影响物种，检查与卡册、历史长度无关，偏保守。出售按实付退费，伤势和已用终极随键保存，包括曾作融合材料的旧锚。每轮 Echo Tax 看开局时物种指纹，换印不洗税。
- 本地对手从相同收藏的隔离副本自选，Netdecker 偏热阵、Counter 看对位、Hoarder 卡供给。玩家与对手遵守同一资金、行动和星级规则。第一轮按秒购入，提前锁阵也会推进剩余市场事件。第三轮 Boss 只是对手席，已删 +2 HP。

### 判定与复盘

[引擎](v2/engine.js) · [会话](v2/session.js) · [逐兽差异](NUMBERS.md) · [读招](evidence-v2/mobile-read.png) · [复盘](evidence-v2/mobile-review.png)

1. 读招 20 秒。没有可用的敌方白泽就不显示 Declare。白泽可付 1 能量追踪，目标改节奏时扣 1 能量，不足改扣 3 门。BOT 先在闭包确定本拍命令。玩家只点一次确认，后台为携入、读招、战斗生成双盐和摘要，使用同一拍前状态校验，按速度结算。单机承诺便于重演，本机能查看源码和演示流，无法提供远端两方互不信任的保证。
2. 每轮四个槽依次行动，单拍 30 秒，Quick / Hold / Deep 速度修正 +2 / −2 / −4。节奏败方门 −14，平或 Pass 不扣。Guard 基础盾 34，反快 18，反终极另 30。首段单体按速度分配加 5T，单体技能另计攻击分配差的一半向下取整，狐狸复制例外。正加成前 24 全计，超出部分折半下取整，负修正照扣，夹到 0–192。实际命中事件驱动跳字，预览按未叠加基础值。08、13 针对一至三星受控技能测试为 30/36/39 与 32/39/39，额外伤均低于对应升星的生命增益。
3. 每轮第二拍后有 10 秒干预，可储能、净化或换位。第 4、8 拍后按当时总分确定落后席，下轮读招先看对方锁定的最后阵位，再作一次 1g 调整。平分同时暗选。轮间 +12g，存活者回 12 HP，三选一遗物后可重构。遗物和干预用单步命令。单机超时按当前招式、首遗物或自动干预继续。联机会话接口锁齐后留 10 秒揭示，一次迟到用默认动作，累计两次才判负，尚未接链上时钟。
4. 破门先决，未破门按 2 × 门值 + 存活 HP 排名，仍平比能量。复盘显示对手节奏次数，选择最后一次易手或破门，若无翻转则看分差变化最大的拍。固定该拍对手命令，用实际裁决比较不同节奏的拍后分差。分叉只说明这一拍。BP3 使用本地有序 JSON、base64url 和 SHA-256 逐步核验。粘贴后从初态重演，遇首处分歧拒收。旧 BP2 只读。当前摘要没有 L1 身份担保。
5. [存档](v2/book.js) 使用 IndexedDB `mythrush.v2` 的带版本事务。旧三类本地档仍可查看与导出，保留原字节，不给旧记录补掷属性，旧保底、热度和印不跨季。存储不可用时降为会话模式。坏档原文可导出，跨页版本冲突拒绝覆盖。[浏览器实测](evidence-v2/browser-check.json) · [普通档重载与图集检查](evidence-v2/gallery-check.json)。

### 平衡留出 · PASS

[冻结的第 0 节](evidence-v2/DESIGN.md) SHA-256 为 `6899c6f7c059a032a5bb62b0398fa00ca7c3ee5ad416222414882d9fda0b3e6f`。开工前封存的 [整份设计](evidence-v2/freeze/DESIGN.md) 保留当时的 PENDING 与初始数值。[正式 88 格及全部否决项](evidence-v2/balance/REPORT.md) · [原计划与源码哈希](evidence-v2/balance/eval/frozen.sha256) · [最后实现哈希](evidence-v2/balance/eval-final/frozen.sha256) · [原始分数逐字节比较](evidence-v2/balance/comparison.json)。

每格 10,000 个开局，交换座位各打一次，共 1,760,000 局。胜 1、平 0.5、负 0。按开局成对平均，95% 区间为均值 ± 1.96 倍标准误，阈值按未舍入值判。全部格的非法局、无阵可组、模拟超时均为 0。每格存两个座位、平局数、逐物种分母和逐局半分字节。

| 指标 | 得分率 % | 95% 区间 % | 预注册门 % | 判 |
|---|---:|---|---|---|
| Kindred 换一张对 Portent | 47.98 | 47.02–48.94 | 41–51 | PASS |
| Portent | 49.79 | 48.83–50.76 | 48–52 | PASS |
| Cardinal | 51.42 | 50.46–52.39 | 49–57 | PASS |
| Worldborn | 53.16 | 52.19–54.12 | 51–60 | PASS |
| 同档 Q8 对 Q0 四格 | 55.65–56.50 | 四格外包 54.69–57.46 | 50–60 | PASS |
| 满攻、满血、满速各四格对中点 | 48.83–56.49 | 十二格外包 47.86–57.45 | 40–60 | PASS |
| Worldborn Q8 对 Kindred Q0 | 60.39 | 59.44–61.33 | 52–67 | PASS |
| 四普通针对与读招对四最高乱打 | **55.56** | **54.60–56.52** | **52–72** | PASS |
| 四普通对会适应的四最高 | 40.30 | 39.35–41.25 | 28–49 | PASS |
| 100 抽选择对 4 抽 | 53.21 | 52.24–54.18 | 50–58 | PASS |
| Search 对 Adapt | 53.87 | 52.91–54.83 | 44–56 | PASS |
| Search 对均匀合法随机 | 80.44 | 79.67–81.21 | ≥60 | PASS |
| Search 镜像，物理座位 0 / 1 | 50.12 / 49.88 | 49.95–50.29 / 49.71–50.05 | 各 48–52 | PASS |

低方对高盲 **11,111 胜、2 平、8,887 负**，纯胜 55.555%。[首个双胜开局](evidence-v2/balance/eval/3-1-1-0.bp3) 和 [换席](evidence-v2/balance/eval/3-1-1-1.bp3) 均 451 比 364。狐狸、青龙、狼、狮的低方预算分别 8、2、2、0，对手同物种为 12、12、6、7。两携入加两指定池位，四物种分别要求 B 较低。两组 Q 配对筛选率 92.64% 和 92.55%，高方取两次 X 较高值。低方看元素末换、读上一拍、二轮有钱时融合一次，高盲方等概率选节奏，两边均优先合法终极和技能。开局均花费 15.27g / 35.27g。该格测的是整套打法，无法把全部提升归给读招。高方能适应时低方反而处于下风。条件压力样本不预测真人胜率、自然掉率或付费回报。

| 固定套路 | 对盲打 | 遇针对 | 下降百分点 | ≥45%、≤35%、降 ≥15 点，双席翻转样本 ≥20 |
|---|---:|---:|---:|---|
| Rush 快攻 | 48.72% | 11.57% | 37.15 | PASS · 20 对 |
| Spend 见大必交 | 57.29% | 19.04% | 38.25 | PASS · 20 对 |
| Turtle 见大必守 | 51.40% | 25.00% | 26.40 | PASS · 20 对 |

矩阵中行对列计分，场均为对其余十种等权平均。最高 57.693%，每种至少一格 ≤47%。这里报告候选范围内的结果。固定崩盘另用配对种子，所以与矩阵单格数值不同。

|计分方|Netdecker|Counter|Hoarder|Rush|Spend|Turtle|Trap|Break|Feint|Search|Adapt|场均|最低|判|
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
|Netdecker|·|34.11|60.39|48.80|57.88|26.33|35.07|40.96|42.75|42.71|46.51|43.552|26.327|PASS|
|Counter|65.89|·|49.99|79.02|59.69|62.87|56.39|57.79|48.16|53.64|43.47|57.693|43.472|PASS|
|Hoarder|39.61|50.01|·|26.74|36.74|37.69|61.97|55.45|51.82|33.17|33.48|42.668|26.740|PASS|
|Rush|51.20|20.98|73.26|·|71.30|12.20|11.79|19.45|29.25|47.51|50.41|38.734|11.785|PASS|
|Spend|42.12|40.31|63.26|28.70|·|82.05|41.35|18.80|42.52|38.90|41.94|43.994|18.800|PASS|
|Turtle|73.67|37.13|62.31|87.81|17.95|·|26.79|49.91|25.61|47.45|50.73|47.935|17.955|PASS|
|Trap|64.93|43.61|38.03|88.22|58.65|73.21|·|55.45|40.69|56.32|30.67|54.976|30.670|PASS|
|Break|59.04|42.21|44.55|80.55|81.20|50.09|44.55|·|45.16|54.50|43.32|54.516|42.205|PASS|
|Feint|57.25|51.84|48.18|70.75|57.48|74.39|59.31|54.84|·|47.28|40.52|56.184|40.523|PASS|
|Search|57.29|46.36|66.83|52.49|61.10|52.55|43.68|45.50|52.72|·|54.54|53.308|43.685|PASS|
|Adapt|53.49|56.53|66.52|49.59|58.06|49.27|69.33|56.68|59.48|45.46|·|56.440|45.457|PASS|

- 训练账 train1–7 及每版源码全部保留。train1 快攻对盲 80.00%、遇针对反升至 91.36%，初始节奏 6 与盾 18 无法补偿放弃攻击。train2 反快 50 又使快攻对盲跌至 34.4%。train4 高血格 60.1–62.5% 超上限。最终采用节奏 14、盾 34、反快 18、反大 30、速度分配首段 5T，未变更任何门。训练末轮 61 格小样本仍有镜像置信区间越界，按预注册样本量正式留出后通过。
- [额外核验](evidence-v2/balance/checks/summary.json) 覆盖实战拍的所有合法回应，三种纯节奏各存在可达的唯一最优反制节奏。替换对手私令、盐及到达顺序 672 对，输出一致。每格头八个开局翻转付费来源，共 704 对完整战斗日志无差。首轮正式 408 个 BP3 与 16 个反例均重放一致。快速模拟省掉事件分配和逐步摘要，全量分数已复算，未对 176 万局逐局生成 Ghost。
- 搜索基准在同一公开信息集枚举合法行动，三节奏各保留最高估值动作，逐对计算当前和下一拍近似价值，18 项估值、128 轮遗憾匹配。Adapt 将同槽公开历史的平滑频率混入一半。矩阵每次公池考虑 12 个抽取索引，实玩玩家可选全部 57 份，客户端三人格也遍历全池。两者共用裁决器。故障超时单测独立于无网络、无等待的数值局。
- 修复售出锚作材料再拆回的伤势留存后，使用原域和相同参数复算。进程退出 143 后保留 47 个完整格，按原计划补齐 [其余 41 格](evidence-v2/diagnostics/compare-interrupted/resume.json)。两份全账的 88 个汇总、176 万局分数完全相同，仍只计一次样本。

### 交付证据与边界

- [141 项测试](evidence-v2/all-tests.tap) 全过，含 v1 的 124 项和 v2 的 17 项。最高档、全叠层、全物种、四天赋、四类招式与两种蓄力输入构成 2,816 个极端场景，观察到单拍最多 81 个事件、70 笔伤害、单次 raw 最高 145。检查整数、伤害分摊、生命、盾、能量、状态数量和时长上限。未发现溢出或连锁失控，压力枚举没有遍历所有可能局史。
- [20 万次编解码与单比特变异](evidence-v2/distribution.json) 中，29,886 次非法，170,114 次仍为合法的另一记录。合法编码本身不能证明所有权或防篡改。枚举 693,000 个属性组合。[Rust / JS](evidence-v2/rust.json) 对拍 40,070 个输入，包括 2,684 次一致拒绝。Rust 只实现实例层。旧样张、22 原画和 361 项旧证据及素材有独立 [审计](evidence-v2/audit.log)。
- [桌面实点](evidence-v2/desktop-walk.json) 和 [手机触控](evidence-v2/mobile-walk.json) 各 82 次，包括支路，末局三轮 12 拍。console.error 均 0，逐屏查 ID、主按钮和根宽度。[桌面 BP3](evidence-v2/desktop-match.bp3) · [手机 BP3](evidence-v2/mobile-match.bp3)。[64 张全屏图和 review 缩图](evidence-v2/review-index.json) 包含全部主流程与四冻结特写。[桌面视频帧账](evidence-v2/desktop.mp4.json) · [手机视频帧账](evidence-v2/mobile.mp4.json)，各 39.625 秒、24 fps、951 帧。真实 CDP 输入及游戏时间轴按帧采样，停留有缩短，部分战斗使用 Skip，无音轨。实点、影片与性能互相独立。
- [B6 80 项原件](evidence-v2/frozen.json) 未变，四冻结 × 双端 × 两画质 × 八时刻的 [128 帧 RGBA](evidence-v2/fxcheck.json) 差异均 0。特写保留原三槽和遮罩，实例框留在八槽战场。数字层独立取事件。具体口径见 [FX-LIST](FX-LIST.md)。
- [绝对性能首账](evidence-v2/run-1/REPORT.md) 已锁定 Desktop 1440×900 @1 与 Mobile 390×844 @2。Chrome 156 / ANGLE Vulkan SwiftShader。每组两次预热、五次连续计量，含八框战斗、Worldborn 写入与三低直达保底链。**首轮 17/17 PASS**。11,946 个正式帧，跨组 RAF p99 最高 16.80 ms、最大 33.30 ms，>33.34 ms 和 LongTask 均为 0。最大绘制 2.20 ms、最大脚本 4.80 ms，单轮布局战斗 2 次，爆卡和保底链 0 次。[原账复算](evidence-v2/perf-recheck.txt) 一致。按失败处置条款，首轮全过不触发修复轮。 软件渲染结果不代表硬件 GPU 或真机表现。iOS/Android 真机、热降频、真人是否能在 60 秒学会以及新版 Neon 复审均未验。

### 归档 · DEMO 时期的接口预案

本节只说明旧版接口。已部署 v2 采用单一 MatchV2 委托账户和 L1 KeeperV2，运行路径见 [真实部署记录](../../chain/STATUS.md)。

[凭证页](evidence-v2/mobile-proof.png) 和 [交接读回](../inputs/chain-live-2026-12-16/check.json) 记录同一场旧 Match 1。保留原 layout.js 和 v1 凭证数据。旧程序账户容量和字段不足以签发 MR2，不能把历史 2170 票或 Keeper 改成实例。以历史 32 字节回调作 [离线复算](evidence-v2/devnet-plan.json)，免费、misses 0、serial 1 的预览字节为 `201022080100000000000000`，没有新交易、所有权或签名。

- [adapter.v2](adapter.js) 和 [会话实现](v2/bridge.js) 支持实例预览、授权范围、座位、到期时间、命令白名单、待确认 nonce、序号、前序摘要、幂等重试、确认回读和撤销。签名器、可信回读源和持久请求日志由接入端提供，当前没有接入这些服务。`node v2/devnet.cjs` 只输出未签计划。已实现 Rust/JS 的 32 字节整数拒绝采样，全部拒绝时撤销本次申请。实际 DEMO 使用本地 SHA-256 流，演示种子可复现。
- 早期拆分多账户的方案归档于 DEMO 设计。正式版的 Borsh 解码、签名消息和实例核对见 [live-wire.js](v2/live-wire.js)。

### 离线复核

从 mythrush/ 运行。原账读取命令不触发新一轮计时。独立复现模拟时使用新的输出目录名称，生产评测脚本拒绝覆盖既有账。最早样张和校准前的 SHA 清单放在 [freeze](evidence-v2/freeze/)，旧 evidence/ 不变。SHA256SUMS 覆盖本地游戏、源码、两代证据与任务文档，排除根目录运行器及变化中的运行日志。

```sh
node tests.cjs
node instance-sample/audit.cjs
(cd instance-sample && sha256sum -c --quiet SHA256SUMS)
(cd evidence-v2 && sha256sum -c preregister.sha256)
(cd evidence-v2/freeze && sha256sum -c frozen.sha256)
sha256sum -c --quiet evidence-v2/balance/eval-final/frozen.sha256
RUSTC=/opt/dots-tools/rust-1.100.1/bin/rustc node v2/vectors.cjs
node v2/devnet.cjs
node v2/report.cjs evidence-v2/run-1
node v2/postflight.cjs
sha256sum -c --quiet SHA256SUMS
```

**下文为 v1 历史交付记录。** 旧抽卡、Boss 加成、Ghost 出码、性能数据和旧采集命令只用于历史对照。现行入口与验收数据以上方 v2 为准。


# Mythrush · Blitz v11 本地交付

入口 [mythrush/index.html](index.html)。从项目根提供普通静态服务，打开 `/mythrush/index.html`。例如在项目根启动 `python3 -m http.server 8000`，访问 `http://localhost:8000/mythrush/index.html`。需要同根的 cards、cards-new、src 和 fx-ult-b6。无需安装前端依赖。脚本和素材均为本地相对路径。未部署、未提交、未连钱包、未注册、未购买和下载。

[Neon 上轮复核](NEON-REVIEW.md) 的结论为 PASS、0 阻断。下文记录本轮改动与自验，新版尚未经 Neon 再评。本段仅记录当时的 DEMO。真机、玩家理解用时、真实对手与压测外的运行环境均未验证。

|先看|入口|
|---|---|
|Devnet proof|[桌面](evidence/desktop-proof.png) · [手机](evidence/mobile-proof.png) · [独立读回](../inputs/chain-live-2026-12-16/check.json)|
|新版视频 · Devnet proof 首帧|[桌面全流程](evidence/desktop.mp4) · [手机爆卡至战斗](evidence/mobile.mp4)|
|五兽五段特写|[桌面](evidence/fx/closeups-desktop.jpg) · [手机](evidence/fx/closeups-mobile.jpg) · [双端 High / Low 指令与遮挡](evidence/impact.json)|
|素材与体验|[桌面构筑](evidence/desktop-draft.png) · [手机战场](evidence/mobile-battle.png) · [青龙命中](evidence/mobile-ultimate.png) · [卡册](evidence/mobile-collection.png)|
|评审清单|[功能取舍](PARITY.md) · [逐招数字](NUMBERS.md) · [66 招和接触表](FX-LIST.md) · [进度](PROGRESS.md)|
|实测|[124 项](evidence/tests.tap) · [两批种子](evidence/balance.json) · [图层比对](evidence/fxcheck.json) · [首轮](evidence/run-1/REPORT.md) · [修复记录](evidence/repair.md) · [原复测](evidence/run-2/REPORT.md) · [本轮补测](evidence/run-polish/REPORT.md)|

## 打磨 · 保留受击卡上的兽体

本轮亲看[桌面五段特写](evidence/fx/closeups-desktop.jpg)、[手机五段特写](evidence/fx/closeups-mobile.jpg)和 [16 张全幅表](FX-LIST.md)。找同一行的第三格看命中，第四格看反应与事件跳字。旧版五只缩小后只剩圆光和放射线，蝎尾也被洋红亮底吞掉。检查发现 18 只新终极都在中心叠加了技能图与闪光。现已移除这两层和原终极印记，改用单独的形状、展开方向和收束时机。

|单目标终极|现在可见的轮廓|桌面 High 命中覆盖，旧 → 新|桌面峰值 High / Low|手机峰值 High / Low|
|---|---|---:|---:|---:|
|[00 Alpha](index.html?lab=fx&id=0&kind=Ultimate)|三长两短斜爪交叉，咬痕夹住切线，血月残弧偏在侧边|99.6% → 37.3%|39 / 20|39 / 20|
|[01 Fox King](index.html?lab=fx&id=1&kind=Ultimate)|六块裂镜错开，九尾分束折回，友方护盾另走支路|97.3% → 35.5%|50 / 22|50 / 22|
|[04 Cerberus](index.html?lab=fx&id=4&kind=Ultimate)|三条绞链从上、左、右收拢，三首分时合颚|96.1% → 35.0%|48 / 24|48 / 24|
|[05 Lion](index.html?lab=fx&id=5&kind=Ultimate)|熔金地平线横切，High 多一道低位余光|95.0% → 18.8%|39 / 20|39 / 20|
|[13 Scorpius](index.html?lab=fx&id=13&kind=Ultimate)|七星锐角连线，末星伸出分节毒钩回蜇|97.2% → 32.4%|38 / 20|38 / 20|

**另有 13 只出现了同样的遮挡，已一起修正。** 02 Frostfang 冰冠上刺，06 Kunpeng 双翼分风，07 Jörmungandr 蛇鳞围成空环，08 Nidhogg 棘根两侧合围，09 Qilin 下缘玉莲，10 Xuanwu 敌位蛇击与友位甲片，11 Kraken 分叉触腕，12 Zhuque 火羽，14 Eikthyrnir 双角和涟漪，15 Taotie 铜颚与钱纹，16 Pegasus 翼状雷光，17 Gullinbursti 双轨冲痕，20 Hraesvelgr 分股阵风。四个 B6 特写保留。手机初版在边路丢失了狐王和狮子的部分轨迹，现只在靠屏幕边缘处压小新终极的横向弯幅。起点、目标、起势到余波五段、命中与受击时间、事件数字均沿用原值。

- [旧版 18 组](evidence/impact-before.json)与[新版 72 组](evidence/impact.json)都在真实 lab 页面采样。表中覆盖按受击前 12 ms 的主目标计算。分母为等比显示的卡面去掉底部 14.6% 名牌和不完整边界像素，分子为特效画布 alpha ≥ 128 的像素。旧版桌面 High 的 18 只为 87.1%–99.6%，新版为 17.6%–39.0%。这是遮挡的辅助指标，跳字等 DOM 不在画布里。
- [计量脚本](verify/impact.cjs)在命中前 1 ms、命中、命中后 35 ms、受击前 12 ms、受击、受击后 45 / 95 / 165 ms 和全程 83.8% 取像素。新版 72 组、9 个时点中，受影响卡的最高覆盖为 41.4%，8 个槽的名牌带最大 alpha 均为 0。每 5 ms 和上述额外时点统计 Canvas 实际绘制指令，计入整层及八条名牌的清除。18 只双端最高 High 69、Low 32，限值分别为 120、40。每只 Low 都低于 High。这些离散采样不测 RAF，未覆盖所有阵容。
- [手机战场](evidence/mobile-battle.png)和[桌面战场](evidence/desktop-battle.png)共用单行敌方短名、图标和意图，保留无障碍全名。名字位于卡外，底区仍为 199 / 185 CSS px。[标题排版检查](evidence/headings.json)把同一短名和意图放满四槽，逐一测量 22 只兽的五种组合。固定高度 844 px，宽 390 / 360 / 320 px 时最窄间距分别为 6.75 / 5.83 / 3.58 CSS px，文字区与卡面相距 7 px。同步重出 [72 份 JPG](evidence/review-index.json)，桌面 960w、手机 390w、FX 及解码帧表 1400w。原 Neon 审图副本移存 [review-neon](evidence/review-neon/)，新版在 [review](evidence/review/)。
- [桌面全流程](evidence/desktop.mp4)和[手机爆卡到战斗](evidence/mobile.mp4)已重出，首帧都能看到 Devnet proof。两段均为当前页面逐帧采样合成。单招复核看五段特写，视频沿用原游戏流程。

## 历史归档 · v1 Match 1

下表只记录旧程序 Match 1 的实测与当时的缺口。今天可从标题页 **Devnet proof** 的 **Historical · v1 Match 1** 查看这份记录。v2 已部署，详见 [Match 2](../../chain/STATUS.md)。

凭证页沿用协调端的 [链状态](../inputs/chain-live-2026-12-16/STATUS.md)、[UI 接口](../inputs/chain-live-2026-12-16/UI-INTERFACE.md)、[运行记录](../inputs/chain-live-2026-12-16/evidence.json) 和 [无钥独立读回](../inputs/chain-live-2026-12-16/check.json) 离线核对，后两者分别为 `verified` 和 `ok=true`。前端不向 RPC 发请求，不接钱包，不生成链上回执，私钥不进前端。下表的链上结果来自这份材料，本轮没有另发交易或联网重查。

|项目|状态|证据与边界|
|---|---|---|
|新程序和委托|通|[Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX](https://explorer.solana.com/address/Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX?cluster=devnet) · [部署交易](https://explorer.solana.com/tx/TSWWhJhoWroawmMfeq4f286TH5Ma9SJbQ1w9i67t6kiptxUSKD7aRJydQdrmjV6U61KkMr5EJgvjAhR5NSFEHXo?cluster=devnet)。Match 与 PackBook 的 ER 克隆 owner 均为新程序。|
|Match PDA|通|`GL69bMVtoamGvLkoAhR64AGaAuuiUBHEWpBEy3ssXNod`。共享池 22 种 57 份、40g，建队 35 秒，每拍指令窗 30 秒，均按 ER Clock。浏览器本地玩法的时钟保持原值。|
|交易与终局|通|L1 6 笔 + ER 53 笔 + VRF 预言机回调 1 笔，分开计数。24 令、12 拍，winner=0，gate [100,100]，hp [65,129,75,60,65,108,58,76]。|
|ER 提交和 L1 读回|通|ER 终态、commit、解除委托后的 L1 与独立读回均为 `4663b3643cf33b292d2e6c9cd9ba504d11e3081cb24098e3f499f5b3d31c1762`。|
|PackBook PDA 与 VRF|通|`BtoBLycx8HvtaXYDUHhy1z5BE5d3oNF5YrnN1NqbhsqP`。`request_pack` 在 slot 1341622826，回调在 1341622845。票 2170/2310 → 20 Hraesvelgr（巨鹰，Worldborn），pending=0，pulls=1，印章 4→3→4，已结回 L1。|
|Keeper PDA 和签发|通|`8F7GjPUCaVgdYDKgxcCcFszzcR3t9UC1cDhGbvURTx6E`。[Keeper 签发交易](https://explorer.solana.com/tx/26ENNiMPaXxEiF4yMRgFhythjD7YqgDefSUWPmzVSk7h4pEoXzHvexb4b8cJunPmqVnC3AZfSuuyjE7dcaXUXQud?cluster=devnet) 为 3 Qinglong（青龙）2 星、result=0。Keeper 与 Match 的 history_hash 均为 `57db1885ec6b060d60806b7b07d9ef8d4e73465b950689de464266edf0ed1204`。|
|v1 浏览器接口|历史限制|adapter.js 仅作本地预览，v2 LIVE 另用独立的会话签名与桥。|
|完整技能状态层|PENDING|链上负责结算核心。毒、灼、场与天气、遗物、干预、读招、轮间购物、联赛热度和 7315 计数书都留在客户端。接桥后应按链上 hp、gate、winner 演出，中断后重读权威状态。|
|指令覆盖|PENDING|`sell`、`swap_slots`、保底 `choose_core`、转交 `pass_keeper` 已部署，本局均未触发。|
|真人双人和会话密钥|PENDING|一个操作者签两席，玩家与 BOT 展示，无 Session Keys 或公开身份。|

在 **Accounts & final state** 看完整地址、哈希与终态，**Key transaction signatures** 按实际顺序列出 15 条关键签名及 slot。Solana Explorer 仅使用材料给出的程序、部署和 Keeper 签发三个新标签链接。ER 签名需用 MagicBlock devnet RPC `https://devnet-as.magicblock.app` 查询，页面只显示地址和签名。两类明细均可展开、滚动及选取全文。**Back to title** 回到原入口。

[adapter.js](adapter.js) 把只读 `verified` 和 `current` 分开，保留旧 `status` 接口，列出 PDA、账户长度、调用顺序和回调条件。字段解码采用 [layout.js](layout.js)，逐字节复制自 [协调端 client/layout.js](../inputs/chain-live-2026-12-16/client/layout.js)。运行游戏只加载本地静态文件，复跑凭证测试需要保留上述 inputs 目录。

|本轮 Chromium 实拍|桌面 1440×900 DPR 1|手机 390×844 DPR 2|
|---|---|---|
|标题|[Desktop](evidence/desktop-title.png)|[Mobile](evidence/mobile-title.png)|
|已验证局|[Desktop](evidence/desktop-proof.png)|[Mobile](evidence/mobile-proof.png)|
|地址及终态|[Desktop](evidence/desktop-accounts.png)|[Mobile](evidence/mobile-accounts.png)|
|关键签名（滚动区上部）|[Desktop](evidence/desktop-signatures.png)|[Mobile](evidence/mobile-signatures.png)|
|CDP 实点记录|[鼠标](evidence/desktop-proof.json)|[触屏](evidence/mobile-proof.json)|

已逐张实看这 8 张截图。两端标题和凭证各一枚实心主键，折叠时摘要与边界均在首屏，明细无横向溢出。通过 [verify/proof.cjs](verify/proof.cjs) 实点帮助、画质、收藏和 Ghost，再走标题 → 凭证 → 展开及收起两组明细 → 返回 → Play → 破封 → 构筑 → 锁阵 → 读招 → 第一拍 Strike 结算。返回时快照和 localStorage 逐项未变。seed 7 本地首抽为 2，买入 3，未写入归档局的抽取结果。两端 console.error、警告、缺图均为 0。外链只核对原文、命中区域、`target="_blank"` 和 `rel="noopener noreferrer"`，未访问外站。额外修正矮横屏标题裁键，844×390、667×375、568×320 均核验六键可达及凭证往返。

## 试玩

1. Play 进入封印。首档 4 枚，Break the seal 揭晓，Skip 只结束动画。Open another 继续抽，Build your team 带着联结进场。新档用 [seed 7](index.html?seed=7) 连开三枚低档，点 Choose a core，可在五张中切换应龙、青龙后确认。新档 [seed 53](index.html?seed=53) 首抽 Worldborn 应龙。演示种子固定本地推演，切种子不重置收藏。
2. 35 秒内用 40g 从 57 份中选 4 只。点卡看主动，Info 展开费用和技能，点 Buy 买入。再买同种升星，Sell 按实际支付退。点队伍槽，Swap 后点另一槽。Ember 花 4g 强化首个技能。上边看对手抢购和余量。第 8 秒预警、第 10 秒清道夫、第 20–30 秒促销。价格随被取份数和本地热度变化，每轮开战付 Echo Tax。Lock in 可提前，prepare 会跑完剩余秒和 BOT 下单，双方补满。
3. Netdecker、Counter、Hoarder 三种人格共用市场。读招 6 秒，点两张己方做最后一次换位。白泽存活有能时点敌方花 1 能读当下蓄势，全局一次。Continue 提前开战。每轮按槽位出 4 拍，下令 6 秒。点 Strike、Skill、Ultimate 或 Guard，选亮槽，确认 Cast。点 Quick 切蓄势，应龙支持 Deep，鲲鹏主动可点活友预约换位。拖动瞄准、拖回取消、按住 450 ms 蓄势。键盘 Tab、Enter 或空格，1–4 选招，C 调蓄势。动画中 Skip clash 跳至该拍结束。阵亡 Pass，超时默认普攻。主界面右上切换 High / Low。
4. 各轮第二拍后 8 秒干预。点活友再选 Bank、Cleanse 或 Swap，后两项需要 2 能且换位受束缚条件限制。轮间同一个 15 秒钟涵盖三选一与重构，活友回 12、加 12g，阵亡须替换。第三轮对手获得 Boss 席，每兽 +2 HP，终极正常耗能。先破门者胜，否则比较 Gate×2 加全员生命，同分比能量再用演示种子判定。
5. 结算后 Review match 看逐拍数值与税。Ghost 可将本局 BP2 导出成文本、粘贴并校验查看，不提供凭码重演。Collection 三列卡册，点已拥有的兽放大和指定下次联结。默认最后一次抽取，主动选的联结优先。0 枚时从 Play 直接构筑。完成一局 +1 枚，首轮首次发现的未记录阵容再 +1 枚。
6. 刷新保留卡册、保底、库存、联结偏好、热度与最近一局 BP2。新键 mythrush.v1，首次兼容读 blitz.static.1，开局未完的战斗刷新回标题。禁用或写入失败显示 SESSION ONLY，不能保证跨刷新保存。`adapter.js` 的 submitOrder、requestDraw 和 request 不发链上操作，有效调用保持 PENDING，坏请求为本地 FAILED。边缘 DEMO SEED · VRF PENDING / ER PENDING。引擎逐拍 receipt 和 BP2 末段只是本地完整性校验，无链上凭证含义。

|常规档|数量 × 单兽票|总概率|色值|仪式 ms|
|---|---:|---:|---|---:|
|Kindred|8 × 140|48.48%|#80ead8|780|
|Portent|7 × 100|30.30%|#7ebaff|1100|
|Cardinal|3 × 90|11.69%|#e591ff|1700|
|Worldborn|4 × 55|9.52%|#ffcb67|2100|

总 2310 票，显示概率有舍入。三低后的下一枚由 7 个高阶核心中选五供手选，计数由真实档读取。战斗玩法和保底分离，抽取不减市场库存。

## 实查和复用范围

- 先读 inputs/engineering/ROUTING-CARD.md。现有瘦头共 11 份，均已读。product-requirements 和 product-experience-director 落在全流程与主按钮，system-product-architecture、integration-contracts 落在引擎事件和 adapter，interaction-design、visual-design-system、frontend-implementation 落在卡位、时限与触控，data-quality-acceptance、test-design-engineering、product-behavior-acceptance 落在账本、回归、双端实点，performance-envelope 落在压测和失败修复。只作开发辅助，未评测 engineering-kit。
- ui-rebuild-2026-12-16 的 PARITY、REFERENCE-BOARD、PERF-GATE 第 2 节和 V1–V12，STATUS、NEON-REVIEW 的裁决、改项与验收段。看了样张 index、app、duel、样式和 verify 相关代码。亲看 refs-board 的 hearthstone-battle、hearthstone-pack、pokemon-binder、pokemon-pack-results、slay-choose、snap-pc-battle、snap-victory 七图。还看了样张桌面及手机 battle-ready、桌面 pack-reveal、手机 pack-five 和 pack-sealed。取卡牌优先、暗场、主操作层次和揭晓节奏。未把参照截图作游戏资源。
- 读 static-pact 引擎、名册、卡数据逐行字段、engine.test、STATUS 与 RULES-AUDIT 相关段、tools 定阵与模拟，复用规则、数据、测试和 tools/duels.cjs。引用 ../src/ledger.js、pact.js、snapshot.js。禁用的旧页面、样式和 fx.js 均未引入。新 app.js 的调度和计量、pack.js 的仪式分层、tools/bake.cjs 的射线/封印源、verify 的 CDP 管道、离线 IPC 与取帧办法来自放行样张，已按整局改写。
- 实看 cards 的 18 张单兽 PNG 和 cards-new 的 4 张 JPG，逐图等比缩览，非仅看拼图。全名单、三组坐标和文件链接见 FX-LIST。另有 cards.json 和两张 contact-sheet，不计入 22。读 B6 stage、播放器接口及四个攻击脚本相关段。四终极在页面上直接加载原脚本和原纹理。没有改写原目录。
- 字体随附 [SOURCE.md](assets/fonts/SOURCE.md)，协调端预取的 Google Fonts Latin WOFF2，Cinzel v26 与 Inter v21，许可按随附来源为 SIL Open Font License 1.1。未联网重取。见 [fc-query 原始字形范围](evidence/fonts.txt)，Cinzel Bold 700，Inter 100–900 变量。两端 document.fonts 实载两族，包括 Ö、ö、U+2212、×、数字及弯引号。Inter 24px 下 600 的 0–9 均宽 15.53125px，800 均宽 15.5px。tabular-nums 全局启用。功能图标为内嵌 SVG，攻击为笔刷纹理和 B6 原件。

## 八项修复和界面验收

|项|核对|
|---|---|
|两族离线字体|见上，标题 Cinzel，正文与 HUD Inter。|
|普攻和技能反馈|从兽体取点，纹理划过到目标，卡缘闪、目标跳字、碎屑退。无卡体突进。|
|竖屏空黑、水印|4×2 实阵，卡框外保留单行数据，底部固定操作，战场无标题水印。|
|破封和费用|金属封板两半沿裂光分开，爆光与完整原图交接，原卡不做变形。动作角标标明 CD、耗能、冻结、已用或回能。|
|背景|静态暗雾、偏心星盘和祭坛轮廓，脱离攻击层。|
|VS|取消居中 VS，使用双方 Gate、当拍目标及场信息。|
|封印材质|蓄力前中性黑金，倒角与石纹，仪式时引入档色。|
|血量|卡外不透明度高的暗色底，生命和能量分居两侧。|

- V1、V2 按完整局适配。桌面和手机顶栏 48/44 CSS px。常规 4v4 底区 185/199，用于四个动作、费用、一句说明、蓄势和确认，超过原三槽样张的 124/136。青龙常规槽盒 147.75×197 / 83.84×116.22，特写 316×419.13 / 151.05×200.36。揭晓实际印刷高约 60% / 49%，手机实际宽约 80%，左右各约 39px。常规 4v4 不套三槽单卡占比。
- V3、V4、V11 的 46 个采样状态逐张缩览并测量。每张恰一枚可见实心主键。卡池和复盘、Ghost、卡册可内部纵滚，构筑队伍、预算、时间与确认留在屏上。文案以短句为主，手机长技能句或 Boss 提示可折两行，帮助和复盘可展开。未声称严格满足旧样张单行字数线或真人 60 秒完成理解。
- V5、V6 按本轮静卡与事件值裁决。所有原印刷 contain，普通 4v4 八个验收阶段比对每个卡槽的位置及宽高完全一致。各招攻击和跳字可短暂覆盖画芯，常驻 HUD 在卡外。四冻结保留 mask，新招清空名牌带。V7–V10 见票表、背景、字形与 PENDING。V12 见下方原双账和本轮补测。


## 测试和 Boss 席

[tests.tap](evidence/tests.tap) 本轮全套复跑共 124 项，124 通过，0 失败，0 跳过，0 取消。保留原引擎 105 项和游戏 13 项，另加 [凭证 6 项](proof.test.cjs)。新增覆盖当前局隔离、PDA 与解码字段、独立终态、VRF 票与计数、全部展示签名及 slot、三个 Explorer 地址。包含 16/8 与各槽真实损失、吸收、治疗、Gate，连续低档、一次结算、冲突和旧档，三人格预决策、提前锁定、干预、遗物、Ghost 正反例、适配器、66 招完整性和 Boss 重算。开发期曾有一项新测试发现重载后的空联结偏好为 undefined，统一成 null 后复跑全套。BOT 测试检查同一公开状态下，在下令前封存的计划与改变玩家合法出招、槽、蓄势及深度后实际执行的计划一致。没有测试线上服务。

- Boss 断言一，原费用 cost−1 改为 cost，加查 max 等于基础生命 +18×额外星 +2 + Wild Prism 的实际元素加成。
- Boss 断言二，旧矩阵回归仅在 try / finally 中临时还原 +10 和折扣 1，继续逐项等于历史 matrix 和 counters。离开即恢复新参数，新调平由另一个测试逐局复算。旧 18 卡 Ghost、wave4 和历史对照只切到静态原路径。
- 其他适配包括原卡逐字段检查显式列举七处文案差异，旧 UI 两项静卡测试改查新 CSS、素材路径、绘制来源、名牌清除和模拟坏例。原页面及七种旧特效纹理均已禁用，无法把原选择器和旧纹理白名单继承为通过条件。

|参数|旧值|交付值|
|---|---:|---:|
|第 3 轮对手每兽额外 HP|10|2|
|Boss 终极扣费减免|1|0|
|双方轮间金币|12|12|
|玩家额外补偿|0|0|

采用 static-pact/tools/matrix.cjs 的 auto 双 BOT 规则，玩家指主场席。对第 i 局，用 i mod 3 和 floor(i/3) mod 3 选有序人格，每对 80 场，连续种子不筛局。不代表真人胜率。详见 [balance.json](evidence/balance.json)，每行记录种子、胜席、拍数和双方分数。

|组|玩家|Boss|玩家胜率|不足 12 拍|
|---|---:|---:|---:|---:|
|原引擎 6000–6719|243|477|33.75%|1|
|新参数 6000–6719|305|415|42.36%|1|
|新参数 16000–16719|292|428|40.56%|7|

|玩家人格 / 对手人格|原参数玩家胜场|新参数原种子|新参数新种子|
|---|---:|---:|---:|
|Netdecker / Netdecker|33|35|43|
|Counter / Netdecker|49|61|52|
|Hoarder / Netdecker|52|54|51|
|Netdecker / Counter|10|13|10|
|Counter / Counter|25|37|27|
|Hoarder / Counter|22|32|28|
|Netdecker / Hoarder|3|5|10|
|Counter / Hoarder|23|33|38|
|Hoarder / Hoarder|26|35|33|

两批总体实测均在 40%–58%，独立组只比下限高 0.56 个百分点。分组不均衡仍明显，尤其 Netdecker 打 Hoarder 与 Counter。没有按验证组继续调整。

## 双端真页面

下列两份整局日志、截图及标题往返凭证日志均已在新版重跑。实点日志按正常时间运行，另行制作的短视频按帧合成。

[desktop-walk.json](evidence/desktop-walk.json) 和 [mobile-walk.json](evidence/mobile-walk.json) 各 108 个带状态的记录点，含 3 个命中观测点，另有文本输入和展开操作。两套独立干净档，鼠标与 CDP 触屏事件，正常时间，未用 lab 或 inspect。只设种子 7。抽到 2、9、11 后从五选改选 3，构筑含升星、卖出、买齐、换位、Ember，等 BOT 出价后提前锁定，断言引擎已走到 35 秒，白泽读招。三轮均走 4 拍，三次实际执行 Cleanse、Swap、Bank。两轮三选和重构、第三轮 Boss、终局 162 / 560、复盘、税、拒绝坏码再验原码、卡册和重载。两端各 0 console.error、0 警告、0 缺图、0 页级横纵溢出、0 固定键出界，启用按钮最小宽和高分别 57.75×44 与 44×44 CSS px。手机 Lock in 在 y=773，Cast 在 y=763。日志含每步订单、双队、库存、交易、存档和截图时的按钮框。


|场景|桌面 1440×900 @1|手机 390×844 @2|
|---|---|---|
|title|[Desktop](evidence/desktop-title.png)|[Mobile](evidence/mobile-title.png)|
|seal|[Desktop](evidence/desktop-seal.png)|[Mobile](evidence/mobile-seal.png)|
|five|[Desktop](evidence/desktop-five.png)|[Mobile](evidence/mobile-five.png)|
|fracture|[Desktop](evidence/desktop-fracture.png)|[Mobile](evidence/mobile-fracture.png)|
|reveal|[Desktop](evidence/desktop-reveal.png)|[Mobile](evidence/mobile-reveal.png)|
|draft|[Desktop](evidence/desktop-draft.png)|[Mobile](evidence/mobile-draft.png)|
|read|[Desktop](evidence/desktop-read.png)|[Mobile](evidence/mobile-read.png)|
|battle|[Desktop](evidence/desktop-battle.png)|[Mobile](evidence/mobile-battle.png)|
|ultimate|[Desktop](evidence/desktop-ultimate.png)|[Mobile](evidence/mobile-ultimate.png)|
|strike|[Desktop](evidence/desktop-strike.png)|[Mobile](evidence/mobile-strike.png)|
|intervention|[Desktop](evidence/desktop-intervention.png)|[Mobile](evidence/mobile-intervention.png)|
|skill|[Desktop](evidence/desktop-skill.png)|[Mobile](evidence/mobile-skill.png)|
|relic|[Desktop](evidence/desktop-relic.png)|[Mobile](evidence/mobile-relic.png)|
|rebuild|[Desktop](evidence/desktop-rebuild.png)|[Mobile](evidence/mobile-rebuild.png)|
|boss-read|[Desktop](evidence/desktop-boss-read.png)|[Mobile](evidence/mobile-boss-read.png)|
|boss|[Desktop](evidence/desktop-boss.png)|[Mobile](evidence/mobile-boss.png)|
|result|[Desktop](evidence/desktop-result.png)|[Mobile](evidence/mobile-result.png)|
|recap|[Desktop](evidence/desktop-recap.png)|[Mobile](evidence/mobile-recap.png)|
|tax|[Desktop](evidence/desktop-tax.png)|[Mobile](evidence/mobile-tax.png)|
|ghost|[Desktop](evidence/desktop-ghost.png)|[Mobile](evidence/mobile-ghost.png)|
|collection|[Desktop](evidence/desktop-collection.png)|[Mobile](evidence/mobile-collection.png)|
|large|[Desktop](evidence/desktop-large.png)|[Mobile](evidence/mobile-large.png)|
|reload|[Desktop](evidence/desktop-reload.png)|[Mobile](evidence/mobile-reload.png)|

[额外静态路径检查](evidence/site.json) 用 Chromium 解析 `http://mythrush.test/mythrush/index.html`，CDP Fetch 按项目根对应本地文件返回内容、MIME 和大小。本轮复跑 396 个请求，132 个不同文件，含全部 22 张卡和 snapshot.js，0 console.error。另点按 Low、按键 2 和 C、Deep、拖回取消、按住拖动、重开档，以及模拟禁用存储。无 TCP 监听，未用部署服务器实测。本轮凭证验证与该检查均按本地静态路径映射。整局 CDP 直接加载 file URL。宿主限制常规 Chromium IPC，普通启动失败，自动审批也未能批准提权启动。执行沿用样张提供的离线单进程管道，无网络连接或提权。

额外 [下载回读日志](evidence/export.json) 在独立浏览器新档以 53 号种子完成 12 拍，实点 Export BP2。将下载的 [1464 字节本地样例](evidence/download.bp2.txt) 与页面文本逐字节比对，再进另一页粘贴查看，解析得到 3 轮 12 拍。只做本地格式与完整性检查。

## 视频与特效

**打磨版已重出两条视频。** 两段都从新版标题开始，帧 0–26 含 Devnet proof 次键和本地 DEMO 标记。解码首帧及战斗抽帧见下表。Play 后沿用本地玩法，已验证局单独从标题次键进入。

采用 Chromium CDP JPEG 逐帧采集、FFmpeg H.264 / yuv420p / 24 fps 合成，无音轨。独立新档 seed 7，通过界面选兽下令，`inspect=1` 按实际绘制时间线定点取动画帧、缩短部分动画和停留，与实际游玩用时不同。部分拍使用合法 Skip。视频选招、交易和换位与实点日志有差别，桌面视频终局 257 / 588，整局日志为 162 / 560。每条的 mp4.json 给出起始帧、重复数、场景、采样毫秒和原始 JPEG 的 SHA-256。已用 ffmpeg -xerror 解码至末尾，另用 ffprobe -count_frames 复核并亲看抽帧表。

|视频|解码尺寸|实读帧|秒|证据|
|---|---|---:|---:|---|
|[桌面](evidence/desktop.mp4)|1440×900|1024|42.666667|[索引](evidence/desktop.mp4.json) · [解码](evidence/desktop.probe.json) · [抽帧](evidence/desktop-film.jpg)|
|[手机](evidence/mobile.mp4)|780×1688|612|25.500000|[索引](evidence/mobile.mp4.json) · [解码](evidence/mobile.probe.json) · [抽帧](evidence/mobile-film.jpg)|

[FX-LIST.md](FX-LIST.md) 按 22 兽列 66 招起点、依据、形态和时刻。验收入口例如 [鲲鹏终极](index.html?lab=fx&id=6&kind=Ultimate)，切换 id 0–21 与 kind 为 Strike、Skill、Ultimate。桌面 High 的 16 张实拍接触表均已逐张缩览，采集 154 帧，22 张普攻、22 张技能及 22×5 张终极，终极命中复用五段第三帧。另加两张五兽 × 五段特写表，桌面裁自原帧，手机补采 25 帧。普通施放时长 560–632、850–1002、新终极 1690–2050 ms。另跑 [双端 132 次施法](evidence/slots.json) 比对 High 的准备、受击后 95 ms 和结束，卡位固定、contain、无 transform，反应和结束的 HP、能量等于对应引擎快照，数字框在屏内。常规战场另核敌方标题的间距、卡外位置和底区高度。所有槽位、原始事件和版面不保证穷举到每种场、遗物、阵容与残血组合。

## 冻结特写零漂移

[前哈希](evidence/before.sha256) 与 [后哈希](evidence/after.sha256) 逐字节相同，[前后并排表](evidence/originals.csv) 共 452 项，含 22 张单卡、427 个 B6 目录文件及 cards.json 和两张拼图。另对 [80 个冻结资源](evidence/frozen.json) 核长度与冻结清单哈希。均无差异。

比较范围为**特效画布**。原页与本页都以运行时空函数替代 B6 的 results()，保留调暗、原遮罩、切白、分路及余波。本页的事件跳字、卡、HUD、背景在独立 DOM 层，均不进入 getImageData。比较完整 RGBA 每个像素四通道，任一不同记 1，含透明区，阈值 0。旧 B6 对照页取 1280×800 @1、390×788 @2 使其有效舞台匹配，新页面实际为 1440×900 @1、390×844 @2。先断言逻辑宽高、scale、三个槽、锚点、方向、遮罩、缓冲全等，再逐时刻取像素。仅限有规范搭档的规定镜头。画面合成后的整帧含新数字和真实卡片，未作整帧零差异声明。

实局例子见 [手机青龙](evidence/mobile-ultimate.png)。真实主敌为 Fox King，真实同线搭档为 Yinglong。首拍狐王先出招，青龙从 142 受击到 102，实回 8 至 110，满血搭档不跳虚假治疗。敌四槽从 128、146、144、164 分别扣 16 至 112、130、128、148。数字按席位和槽位列出。实验室 [白泽五段](evidence/fx/phases-18-21.jpg) 的实际掉血为 48，含克制减 6。冻结绘字里的常量不参与本游戏结算。

[原始帧摘要](evidence/fxcheck.json) 含每帧双方摘要、像素总数、差异和几何。表中 8 点顺序为起势、在途、触前、切白、停顿、反应、余波、清屏。


|端 / 档 / 兽|画布|毫秒|各帧差异像素|
|---|---|---|---|
|desktop / high / Q|1280×720|340 740 1020 1040 1115 1250 1790 2100|0 0 0 0 0 0 0 0|
|desktop / high / G|1280×720|340 690 940 960 1045 1240 1770 2080|0 0 0 0 0 0 0 0|
|desktop / high / Y|1280×720|340 780 1040 1060 1150 1340 1870 2160|0 0 0 0 0 0 0 0|
|desktop / high / B|1280×720|340 740 1020 1040 1120 1310 1830 2120|0 0 0 0 0 0 0 0|
|desktop / low / Q|960×540|340 740 1020 1040 1115 1250 1790 2100|0 0 0 0 0 0 0 0|
|desktop / low / G|960×540|340 690 940 960 1045 1240 1770 2080|0 0 0 0 0 0 0 0|
|desktop / low / Y|960×540|340 780 1040 1060 1150 1340 1870 2160|0 0 0 0 0 0 0 0|
|desktop / low / B|960×540|340 740 1020 1040 1120 1310 1830 2120|0 0 0 0 0 0 0 0|
|mobile / high / Q|719×1328|340 740 1020 1040 1115 1250 1790 2100|0 0 0 0 0 0 0 0|
|mobile / high / G|719×1328|340 690 940 960 1045 1240 1770 2080|0 0 0 0 0 0 0 0|
|mobile / high / Y|719×1328|340 780 1040 1060 1150 1340 1870 2160|0 0 0 0 0 0 0 0|
|mobile / high / B|719×1328|340 740 1020 1040 1120 1310 1830 2120|0 0 0 0 0 0 0 0|
|mobile / low / Q|360×664|340 740 1020 1040 1115 1250 1790 2100|0 0 0 0 0 0 0 0|
|mobile / low / G|360×664|340 690 940 960 1045 1240 1770 2080|0 0 0 0 0 0 0 0|
|mobile / low / Y|360×664|340 780 1040 1060 1150 1340 1870 2160|0 0 0 0 0 0 0 0|
|mobile / low / B|360×664|340 740 1020 1040 1120 1310 1830 2120|0 0 0 0 0 0 0 0|

合计 16 组、128 帧、84,283,904 个像素位置，差异 0。

## 绝对性能 · 原双账与打磨补测

**本轮窗口。** [17 组矩阵](evidence/run-polish/plan.json)的战斗页只施放 03 青龙、18 狮鹫、19 应龙、21 白泽和 06 鲲鹏。每端含这五只 High 和青龙、鲲鹏 Low，另有双端 Worldborn 和手机保底链。00、01、04、05、13 及另外 12 只均未作为施法者进入矩阵，它们的双端 High / Low 峰值取自上方 lab，不能推断逐招帧时。06 仍是按整段累计绘制量最重的新终极，且敌方标题涉及共用战场。因此本次在独立目录补测全部 17 组，矩阵、启动参数、步骤、统计代码与门槛不变。所有组从 lab 直达，标题、凭证和冷启动均在计量窗口外。

**打磨补测** · PASS，17/17 组通过，11,972 个正式帧，超过 33.34 ms 共 0 帧。本版记录 51 个开测指纹，补入 layout.js、proof.js、proof.css 和新图集，保留[逐组帧](evidence/run-polish/)与[原始输出](evidence/run-polish.log)。

**历史首轮 FAIL，原复测 PASS**。两轮 17 组均为独立页面，串行，预热 2 次后连续正式 5 次，逐组 JSON 和同一汇总代码保留原始值。首轮 11,903 正式帧，14/17 通过，超 33.34 ms 共 25 帧，鲲鹏双端 High 和手机保底链失败。复测 11,979 正式帧，17/17 通过，超 33.34 ms 共 0 帧。两轮全部重算与原始汇总相符，每轮 47 项开测时指纹和对应源码均已对上。原有两轮结果不变。

- 机器 AMD EPYC 7532 32-Core Processor。UA 为 Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/156.0.0.0 Safari/537.36。Renderer 为 ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)。桌面 1440×900 DPR1，手机 390×844 DPR2。**软件渲染结果不代表硬件 GPU 或真机表现，iOS/Android 真机与热降频未验**。
- 依 PERF-GATE 第 2 节，启动解码、纹理位图和两次 RAF 完成后用 CDP 触发。计量期间无截图、录制、Tracing 或并发重任务。逐帧相邻差含预热末帧到计量首帧和末次呈现。nearest-rank 分位，未舍入判门。原门规定 7 组，原实测扩大到 17 组，原两轮各约 311 秒、本轮约 314 秒，仍按整包长帧上限 3。没有按比例放宽。
- Hybrid (Canvas + DOM) 记录 draw、整个回调和事件、HUD、指令、布局、长任务。Q/G/Y/B 为原特写，鲲鹏为四目标加双羽路和 36 片碎羽，按全段累计绘制量最重，[新版离线计数](evidence/new-commands.json)按 5 ms 采样，鲲鹏 High 合计 15,921 次 drawImage，单帧最多 60 次。另计清屏和名牌清除共 9 次即为 lab 的 69。原[差异与修复](evidence/repair.md)对应[旧版计数](evidence/run-2/new-commands.json)。各组按真实引擎准备好的单招计量，含反应、事件跳字和 HUD 更新，不含首次启动、整局思考、换阵或每拍重新创建战场。
- 爆卡采用 DOM/CSS (RAF + scriptMs + LayoutCount)，seed 53 抽 Worldborn，手机链用连续 0–3 跑三低、五选先 12 后 19、确认、最高档揭晓。布局差取首次施放到结束后两次 RAF，整条链从首抽开始。另存 whole 含重置开销，重置也纳入连续 RAF。
- RAF p95 ≤20、p99 ≤25、max ≤42 ms，每组超过 33.34 ms 至多一次且少于 0.5%，该帧脚本和绘制 ≤5 ms。超过 50 ms 及 LongTask 均须 0。战斗绘制和脚本 p95/max ≤2.5/8 ms，指令峰值 High/Low ≤120/40。爆卡脚本 ≤4/10 ms，布局增量 ≤2，DOM 模式没有 Canvas 绘制步骤。表中时间均为 ms。


### [run-1](evidence/run-1/REPORT.md) · FAIL

2026-12-16T04:05:21.379Z 至 2026-12-16T04:10:32.739Z · [逐组原始 JSON 所在目录](evidence/run-1/)。

|组|预热 RAF max|正式帧|draw p95 / max|script p95 / max|RAF p95 / p99 / max|>33.34 / >50|峰值指令|LongTask|每轮 LayoutCount 增量|判定|
|---|---:|---:|---|---|---|---:|---|---:|---|---|
|desktop-Q-High|16.800|650|0.200 / 0.300|0.300 / 0.500|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|desktop-G-High|16.800|640|0.200 / 0.300|0.300 / 0.400|16.700 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|desktop-Y-High|16.800|665|0.200 / 0.300|0.300 / 0.500|16.800 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|desktop-B-High|16.800|655|0.300 / 0.400|0.400 / 0.500|16.800 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-High|33.400|595|0.400 / 0.900|0.400 / 1.000|33.300 / 33.400 / 33.500|14 / 0|114 / 120|0|2 2 2 2 2|🔴 FAIL · RAF p95, RAF p99, RAF >33.34|
|desktop-Q-Low|16.800|650|0.200 / 0.200|0.200 / 0.600|16.700 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-Low|16.800|635|0.200 / 0.200|0.200 / 0.500|16.700 / 16.800 / 16.800|0 / 0|35 / 40|0|2 2 2 2 2|PASS|
|desktop-worldborn-High|16.800|659|DOM/CSS 合成|0.200 / 3.100|16.800 / 16.800 / 16.800|0 / 0|DOM/CSS|0|2 2 2 2 2|PASS|
|mobile-Q-High|16.800|659|0.200 / 0.300|0.300 / 1.200|16.800 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|mobile-G-High|16.800|650|0.200 / 0.300|0.300 / 0.900|16.700 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|mobile-Y-High|16.800|675|0.200 / 0.300|0.300 / 0.900|16.700 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|mobile-B-High|16.800|665|0.300 / 0.400|0.300 / 0.800|16.700 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-High|33.400|604|0.300 / 0.800|0.400 / 0.900|33.300 / 33.400 / 33.400|11 / 0|114 / 120|0|2 2 2 2 2|🔴 FAIL · RAF p95, RAF p99, RAF >33.34|
|mobile-Q-Low|16.800|660|0.200 / 0.400|0.200 / 1.500|16.700 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-Low|16.800|644|0.200 / 0.200|0.200 / 0.900|16.800 / 16.800 / 16.800|0 / 0|35 / 40|0|2 2 2 2 2|PASS|
|mobile-worldborn-High|16.800|679|DOM/CSS 合成|0.200 / 2.300|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|2 2 2 2 2|PASS|
|mobile-chain-High|16.800|1518|DOM/CSS 合成|0.200 / 2.400|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|11 11 11 11 11|🔴 FAIL · LayoutCount|

### [run-2](evidence/run-2/REPORT.md) · PASS

2026-12-16T04:17:59.880Z 至 2026-12-16T04:23:11.024Z · [逐组原始 JSON 所在目录](evidence/run-2/)。

|组|预热 RAF max|正式帧|draw p95 / max|script p95 / max|RAF p95 / p99 / max|>33.34 / >50|峰值指令|LongTask|每轮 LayoutCount 增量|判定|
|---|---:|---:|---|---|---|---:|---|---:|---|---|
|desktop-Q-High|16.800|649|0.200 / 0.400|0.300 / 0.600|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|desktop-G-High|16.800|640|0.200 / 0.300|0.300 / 0.400|16.700 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|desktop-Y-High|16.800|665|0.200 / 0.400|0.300 / 0.500|16.800 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|desktop-B-High|33.400|655|0.300 / 0.400|0.400 / 0.800|16.800 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-High|16.800|634|0.300 / 0.400|0.300 / 0.400|16.700 / 16.800 / 16.800|0 / 0|67 / 120|0|2 2 2 2 2|PASS|
|desktop-Q-Low|16.800|650|0.200 / 0.200|0.200 / 0.400|16.700 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-Low|16.800|635|0.200 / 0.200|0.200 / 0.800|16.700 / 16.800 / 16.800|0 / 0|30 / 40|0|2 2 2 2 2|PASS|
|desktop-worldborn-High|16.800|660|DOM/CSS 合成|0.200 / 3.200|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|
|mobile-Q-High|16.800|660|0.200 / 0.300|0.300 / 1.300|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|mobile-G-High|16.800|650|0.200 / 0.300|0.300 / 0.800|16.700 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|mobile-Y-High|16.800|675|0.200 / 0.400|0.300 / 1.200|16.700 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|mobile-B-High|16.800|665|0.300 / 0.300|0.300 / 1.000|16.700 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-High|16.800|643|0.200 / 0.300|0.300 / 1.000|16.800 / 16.800 / 16.800|0 / 0|67 / 120|0|2 2 2 2 2|PASS|
|mobile-Q-Low|16.800|659|0.100 / 0.300|0.200 / 1.500|16.800 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-Low|16.800|642|0.200 / 0.300|0.200 / 0.900|16.700 / 16.800 / 16.800|0 / 0|30 / 40|0|2 2 2 2 2|PASS|
|mobile-worldborn-High|16.800|679|DOM/CSS 合成|0.200 / 2.800|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|
|mobile-chain-High|16.800|1518|DOM/CSS 合成|0.200 / 2.600|16.800 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|

### [run-polish](evidence/run-polish/REPORT.md) · PASS

2026-12-16T05:29:07.327Z 至 2026-12-16T05:34:21.362Z · [逐组原始 JSON 所在目录](evidence/run-polish/)。

|组|预热 RAF max|正式帧|draw p95 / max|script p95 / max|RAF p95 / p99 / max|>33.34 / >50|峰值指令|LongTask|每轮 LayoutCount 增量|判定|
|---|---:|---:|---|---|---|---:|---|---:|---|---|
|desktop-Q-High|16.800|647|0.200 / 0.300|0.300 / 0.400|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|desktop-G-High|16.800|640|0.200 / 0.300|0.200 / 0.400|16.800 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|desktop-Y-High|16.800|665|0.200 / 0.400|0.300 / 0.400|16.700 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|desktop-B-High|16.800|655|0.300 / 0.400|0.400 / 0.600|16.800 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-High|16.800|634|0.300 / 0.900|0.300 / 1.300|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|desktop-Q-Low|16.800|649|0.200 / 0.200|0.200 / 0.400|16.800 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|desktop-Kunpeng-Low|16.800|634|0.200 / 0.300|0.200 / 0.400|16.800 / 16.800 / 16.800|0 / 0|32 / 40|0|2 2 2 2 2|PASS|
|desktop-worldborn-High|16.800|657|DOM/CSS 合成|0.200 / 2.500|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|
|mobile-Q-High|16.800|658|0.200 / 0.500|0.300 / 1.400|16.800 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|mobile-G-High|16.800|650|0.200 / 0.300|0.300 / 1.000|16.700 / 16.800 / 16.800|0 / 0|62 / 120|0|2 2 2 2 2|PASS|
|mobile-Y-High|16.800|675|0.200 / 0.800|0.300 / 1.500|16.800 / 16.800 / 16.800|0 / 0|64 / 120|0|2 2 2 2 2|PASS|
|mobile-B-High|16.800|665|0.300 / 0.400|0.400 / 1.000|16.700 / 16.800 / 16.800|0 / 0|96 / 120|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-High|16.800|644|0.300 / 0.400|0.400 / 1.200|16.700 / 16.800 / 16.800|0 / 0|69 / 120|0|2 2 2 2 2|PASS|
|mobile-Q-Low|16.800|658|0.200 / 0.200|0.200 / 1.400|16.700 / 16.800 / 16.800|0 / 0|10 / 40|0|2 2 2 2 2|PASS|
|mobile-Kunpeng-Low|16.800|644|0.200 / 0.300|0.200 / 1.000|16.700 / 16.800 / 16.800|0 / 0|32 / 40|0|2 2 2 2 2|PASS|
|mobile-worldborn-High|16.800|680|DOM/CSS 合成|0.200 / 2.700|16.700 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|
|mobile-chain-High|16.800|1517|DOM/CSS 合成|0.200 / 2.800|16.800 / 16.800 / 16.800|0 / 0|DOM/CSS|0|0 0 0 0 0|PASS|

## 复核与复跑

从 mythrush/ 运行。只读复核先用以下命令，Node 20.19.2。`final.cjs` 校验文档路径、原件、凭证实点日志及其截图摘要、截图尺寸、逐帧日志、视频摘要、接触表与复核副本、lab 指令与遮挡、BP2 和三份性能报告的源码及统计表。测试与记录重算均可独立执行。

```sh
sha256sum -c SHA256SUMS
node verify/final.cjs
node verify/report.cjs evidence/run-1 evidence/run-2 evidence/run-polish
node tests.cjs
```

重新生成以下证据会写入同名文件，宜在带项目根依赖的副本内执行。CDP 需要 Chromium，图表和影片需要 ffmpeg、ffprobe。本机设 OFFLINE_IPC=1，以 cc 构建样张管道提供的进程内兼容层。原生环境正常支持单进程 IPC 时无需该变量。

```sh
export OFFLINE_IPC=1
node verify/balance.cjs
node verify/site.cjs
node verify/walk.cjs
node verify/proof.cjs
node verify/export.cjs
node verify/slots.cjs
node verify/headings.cjs
node verify/parity.cjs
node verify/impact.cjs
node verify/contacts.cjs
node verify/catalogue.cjs
node verify/weight.cjs
node verify/film.cjs
node verify/review.cjs
```

`verify/perf.cjs` 使用 run-1、run-2 或 run-polish 标签，拒绝覆盖已有记录。两次原始测量的差异源码分别保存在 [run-1/source](evidence/run-1/source/) 和 [run-2/source](evidence/run-2/source/)。打磨前的 impact-before.json 取自当时的页面，日常复算直接读原文件。`SHA256SUMS` 以 mythrush 为基准，收录游戏、字体、离线生成和验收代码、交付文档及证据，含新旧复核副本。不含清单自身、临时文件、协调端任务单、运行脚本和日志或独立评审原文。外部依赖原件另用 evidence/after.sha256 从项目根复核。

## 未验与评审项

- [Neon](NEON-REVIEW.md) 已评过打磨前的版本。本轮按建议调了终极和短名，并重出视频。本次自验没有覆盖独立复审或真人体验。普攻、主动技能仍保留原有笔刷。
- 性能限指定软件栈和预热后的 17 组。未实测全量并发、冷启动预算、低内存、真实移动设备、硬件 GPU 或热降频。CDP 静态资源映射不覆盖真实服务器的缓存和 MIME 配置。
- 纯本地档，无跨设备恢复。刷新中途不恢复对局。Ghost 仅校验查看。该版仅含本地 DEMO。DEMO SEED、固定市场样本和本地账本不提供线上公平性担保。模拟只代表该三人格策略及两批连续种子。
