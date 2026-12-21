# Mythrush LIVE 链 → UI 接入接口

程序 `Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX`（devnet）。
L1 `https://api.devnet.solana.com`，ER `https://devnet-as.magicblock.app`。
解码器直接用 `client/layout.js`（浏览器可用，无依赖）：`Layout.match(bytes)` / `Layout.pack(bytes)` / `Layout.keeper(bytes)`。
指令编码参考 `client/run-devnet.cjs`（Anchor discriminator = sha256("global:"+name)[0..8]，参数小端）。

## 标记口径（有凭证才改）

- 已验证局可标 **ER VERIFIED · VRF VERIFIED**，并链到 STATUS.md 的程序/Keeper Explorer 与签名。
- 正在打的本地 DEMO 局仍标 DEMO；只有当本局动作真经 ER 确认读回后才标 LIVE。
- 不许宣称完整技能状态层上链（毒/场/遗物/干预/联赛计数书在客户端，见 STATUS PENDING）。

## PDA

- Match: `["match", admin, match_id u32le]`
- PackBook: `["pack", player]`
- Keeper: `["keeper", match_pda, match_id u32le]`

## 状态字段

Match（256 B）：`phase` 0 建局 1 选秀 2 战斗 3 终局；`beat` 0..12；`winner` 255/0/1；
`draft_started/draft_deadline/beat_deadline`（ER Clock 秒，UI 倒计时以此为准，不要本地另起）；
`stock[22] gold[2] gate[2] taxes[2] ember[2]`（0 未点 1 已点 2 已耗）；
`team[8]`（side*4+slot，255 空）`stars hp shield energy cd used paid` 均 [8]；
`order_kind[2]`（255 无 0 Strike 1 Guard 2 Skill 3 Ultimate 4 Pass）`order_hold order_seq`；
`last_first last_speed[2]`（上一拍先行方与速度，演出排序用）；`actions seq history_hash sale_id bond seed`。

PackBook（185 B）：`seals misses pending last last_ticket serial pulls prints[22] last_random`。
`pending=1` 时 UI 显示待回执、禁止再抽；回调落地后 `last/last_ticket` 才是结果，失败不伪造。
`misses=3` 时只能 `choose_core(id)`（tier≥2 的 7 只，UI 展示 5 选是其子集）。

Keeper（111 B）：`match_account owner match_id id stars result history_hash`。

## 调用顺序

1. L1：`initialize_match(match_id, seed, bond)` → `open_pack`（首局）→ `delegate_match(match_id)` + `delegate_pack`；轮询 ER 克隆 owner=程序。
2. ER 爆卡：`request_pack`（账户：payer, book, oracle_queue=5hBR571x…, identity PDA["identity"], VRF 程序, SlotHashes, System）→ 轮询 `pending==0 && pulls` 增长（实测回调约 19 个 ER slot）。
3. ER 选秀：`start_draft`（35 秒窗从此起）→ `buy(side,id,slot)` / `sell(side,slot)` / `swap_slots(side,a,b)` / `ember(side)` → 双方满 4 后 `lock`。价格链上算：基价−1+2×已移走份数−闪促（20–30 秒 sale_id −1）；UI 报价须同式或直接读回后显示。
4. ER 战斗：每拍 `submit_order(side,kind,hold)`×2（30 秒窗，演员=beat%4，目标对位/群技链上定）→ `resolve_beat` → 读回 hp/gate/last_first 演出。连接中断停局重连读权威状态，不许本地续算。
5. 终局：`credit_pack` → `settle_pack` → `commit_match` → 等 L1 哈希一致 → `undelegate_match` → L1 `seal_keeper(id)`。

## 约束 UI 须知道

- 一个操作者签两席（BOT 展示）；浏览器公开签名/操作桥未建，接 LIVE 前须定操作端（本机桥或钱包），私钥永不进前端包。
- 链上结算核心与客户端完整引擎数值会分叉（状态层未上链）：LIVE 模式必须以链上 hp/gate/winner 为准演出，不要混用本地引擎结果；DEMO 模式照旧。
- ER 交易 0 费；委托/commit 有 devnet 费用，操作者余额要留。
- 下一局 match_id 递增；PackBook 回 L1 后再抽须重新委托。
