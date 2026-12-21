# Blitz Mythrush 真链轨 · LIVE ER + VRF + Keeper（2026-12-16）

**结论：新程序 devnet 全流程真跑成功并独立无钥读回 verified。ER 与 VRF 两个硬门都有本局真交易，不沿用旧程序。** 仅 devnet 测试币；未碰主网/真钱/收款钱包，未提交表单，私钥不入仓与报告。

| 项 | 结果 |
|---|---|
| 程序 | `Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX`（新生成，旧 `CAveThKs…` 18 卡联赛未沿用） |
| Match PDA | `GL69bMVtoamGvLkoAhR64AGaAuuiUBHEWpBEy3ssXNod`（256 B） |
| PackBook PDA | `BtoBLycx8HvtaXYDUHhy1z5BE5d3oNF5YrnN1NqbhsqP`（185 B） |
| Keeper PDA | `8F7GjPUCaVgdYDKgxcCcFszzcR3t9UC1cDhGbvURTx6E`（111 B） |
| 操作者（devnet 专用） | `63yPyoC79kQNisR4dBPJNS8Gc9pANCXDzESeFVTPrH2u` |
| 交易 | L1 6 笔 + ER 53 笔 + VRF 预言机回调 1 笔，全部无 err（独立读回逐笔查） |
| 余额 | 1.824439955 → 0.9209253 devnet SOL（部署租金大头） |
| ER 实测 | submit→首次见确认 p50 476 ms / min 475 / max 832（含 100 ms 轮询，不是 ER 出块时间） |

Explorer（devnet）：
- 程序 https://explorer.solana.com/address/Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX?cluster=devnet
- 部署 https://explorer.solana.com/tx/TSWWhJhoWroawmMfeq4f286TH5Ma9SJbQ1w9i67t6kiptxUSKD7aRJydQdrmjV6U61KkMr5EJgvjAhR5NSFEHXo?cluster=devnet
- Keeper 签发 https://explorer.solana.com/tx/26ENNiMPaXxEiF4yMRgFhythjD7YqgDefSUWPmzVSk7h4pEoXzHvexb4b8cJunPmqVnC3AZfSuuyjE7dcaXUXQud?cluster=devnet
- ER 交易在 MagicBlock devnet-as 上，Solana Explorer 查不到；用 `https://devnet-as.magicblock.app` RPC 按签名查（check.cjs 即此法）。

## 逐项（通 / PENDING）

| 面 | 状态 | 证据 |
|---|---|---|
| 新 ER 程序部署 | ✅ 通 | Anchor 1.0.2 + ephemeral-rollups-sdk 0.18.2（anchor+vrf），SBPF v3，346,520 B，sha256 `98ae54d6…ccacf5`，cargo test 3/3 |
| 委托→ER 克隆 | ✅ 通 | Match 与 PackBook 分别委托 Asia validator `MAS1Dt9q…`，ER 读回 owner=本程序 |
| 共享池争抢 | ✅ 通 | 22 种 57 份、40g；两席同抢玄武：先买 4g、后买 6g（每移走一份 +2），青龙升星 5+7=12g 买空；库存/金/已付全在 ER 账户。卖/换位指令在程序内，本局未实跑（见未验） |
| 指令时限 | ✅ 通 | `start_draft` 在 ER 取 Clock，draft 35 秒（1797392651→1797392686，独立读回差=35）；每拍 30 秒指令窗，过期拒绝、缺令过期按 Pass 结算 |
| 排序结算 | ✅ 通 | 12 拍×2 令，seq 1..24 入账；Guard 优先、其余按速度（卡速+蓄势/快放+克制+2），同速早序先行；真 HP/ATK/元素克制 +8/−6/CD/能量/终极费/Gate 溢出；8 只终极全用（used 全 1），终局 winner=0，hp [65,129,75,60,65,108,58,76] |
| 提交回 L1 | ✅ 通 | commit 后 L1 哈希=ER 终态 `4663b364…c1762`，undelegate 后 owner 恢复本程序，独立 finalized 读回一致 |
| VRF 请求→回调→校验→幂等 | ✅ 通 | ER 内 `request_pack`（DEFAULT_EPHEMERAL_QUEUE `5hBR571x…`）→ 预言机回调 tx `4CXwKGCz…`（slot 1341622845，日志 VRF 程序 invoke→本程序 ReceivePack，fee 0）；scoped identity 宏校验；票 2170/2310 → 20 巨鹰（Worldborn），独立脚本由链上随机数重算票号与兽号一致；pending 挡第二请求、回调只消费一次（单测覆盖二次回调必拒、全拒退印） |
| 爆卡账本 | ✅ 通 | 2310 票权重 140/100/90/55、拒绝采样、印章 4→3、终局 credit +1=4、settle 回 L1；三低保底 `choose_core` 在程序内（tier≥2），本局未触发 |
| Keeper 签发/推进 | ✅ 通（签发） | L1 `seal_keeper`：青龙 2★、result 0、history_hash 与 Match 一致；`pass_keeper` 在程序内未实跑 |
| 完整技能状态层 | ⏳ PENDING | 毒/灼/场天气/遗物/干预/读招/轮间购物/种子联赛 heat 与 7315 计数书（14,630 B 超 ER 10,240 B 委托上限）仍在客户端。链上是结算核心：技能/终极用引擎主数值（九尾复制技固定 36、应龙终极固定 20 为核心化取值），辅助技盾/疗。**UI 不许宣称整局引擎上链** |
| LIVE 交互接 UI | ⏳ PENDING | 本局是脚本操作端真链局；浏览器逐笔签名/操作桥未接，接口见 UI-INTERFACE.md |
| 真人双人/会话钥匙 | ⏳ PENDING | 一个操作者签两席（玩家+BOT 展示），无 Session Keys、无公开身份 |
| 卖/换位/保底/转交实跑 | ⏳ PENDING | 指令已部署，本局路径未触发；下一局可补 |

## 关键签名

| 步 | 链 | Slot | 签名 |
|---|---|---|---|
| deploy | L1 | 533571232 | `TSWWhJhoWroawmMfeq4f286TH5Ma9SJbQ1w9i67t6kiptxUSKD7aRJydQdrmjV6U61KkMr5EJgvjAhR5NSFEHXo` |
| initialize_match | L1 | 533571275 | `LB8SiGFdjA1cZ4HBvappkQu5TXpg3qJ6kdmtKisYLrspnScKjTRtZXBY9AFedxuRuEp1W6WARX5ZwohskDq7ZL8` |
| delegate_match / pack | L1 | 533571284 / 533571289 | `5xTUf7nKLRrZu7fVCT8aaY432vKM5CsbijvPyUTdWKjqUfWU4CiPNutQJ2Qs4yrCncLeEmQ2ZSXG74wcPLJoagvT` / `5ctSrVNM9VjwiRMegwYWxDuyVmj161ufr5r36vbTxCR9rAPnE83JQZN5rJrXC3yDB6fN4HUzPRuBLmipSKpJmWp2` |
| request_pack (VRF) | ER | 1341622826 | `voGhSRntfiYRYewjH2zPaxuQsLeDvpRhiqLnsTnCrZT9tPdiMygbqhndRcNhE1J6XHh6SeTksG6JvJ1346gkscJ` |
| VRF 回调（预言机） | ER | 1341622845 | `4CXwKGCzdhzbtXYaRpAQLFxM8NGMUGaPHTbGFVnu7ywwi4fKQXwYG6U6UZ2dfyphXCvgECBwHBKCuNvRYkqs5kzK` |
| start_draft / lock | ER | 1341622949 / 1341623765 | `371fBFVnfv3PMAZZQVA2evD5Foh6Mdk1n5RhL747z5QW948MBfuKcdduHt8hnjUxCmJyEiqZrVMJxgMiKA1vJQjJ` / `2Gk5BvSgr5axyPuAJW7eSLA5KVTMWGGqqyuTCmGnrVcVsgnKj9P3VRw2ajSkez3DKGRWRDhZMZ5Eaxqudu4tcwby` |
| 9 买 + Ember + 24 令 + 12 结算 | ER | 1341623021–1341626900 | 全在 evidence.json |
| credit / settle_pack | ER | 1341627020 / 1341627092 | `34cAN2sag7x8xxawDAsRZR8dgVL451BVTDQp3FjRkqo9KwGD2UEmbdxj1fVwJqNu2brRYy3VhDok6MDe78JxraJJ` / `2WS7bfokkdV4qcD16S3qaqu8Lr2CXKUxWZ1cwMHuFoe6xgWS3TaPcFzLmczPgCkh4Lg3U3qP64oiEK668tr3ds7B` |
| commit / undelegate | ER | 1341627468 / 1341627843 | `5RYSFrSwsrELxkVJM3RcUAfzb85W4bgypp5NiUupud9hrNBBSFFtZ8GGWEgr784985NU8SYyf3PKDFL8f1YRA4BK` / `2K27U1bitk3zN3uP3PheAVrPiqUGJrRrpzXiTGtk62FEZUgoUL7KAtmSJihJg8scJwc17x2LVT7qchLuXtngYWpe` |
| seal_keeper | L1 | 533571540 | `26ENNiMPaXxEiF4yMRgFhythjD7YqgDefSUWPmzVSk7h4pEoXzHvexb4b8cJunPmqVnC3AZfSuuyjE7dcaXUXQud` |

## 官方文档核查（2026-12-16 当日）

- MagicBlock VRF Quickstart / Technical Details / Best Practices（docs.magicblock.gg，2026-11-19 更新）：ER 内用已委托的 DEFAULT_EPHEMERAL_QUEUE、回调必须 `#[vrf_callback]` scoped identity、不要自加全局身份字段；Anchor 1.0.2。
- ER 费用页（2026-11-19 核）：普通 ER 交易 0 费、委托会话 0.003 SOL、首笔后 commit 0.001 SOL、委托账户不超 10,240 B。
- SDK 0.18.2 宏源码实核账户次序：`#[vrf]` 追加 program_identity/vrf_program/slot_hashes/system_program，`#[vrf_callback]` 在首位注入 scoped identity signer。VRF 请求用 const identity 版省 CU。

## 如实记录

- L1 公共 RPC 在 delegate_pack 前回过 429（web3.js 自带退避重试 3 次后成功），未刷水龙头、未领水（既有 devnet 余额够）。
- 程序 `--max-len` = 精确字节，无扩容余量；改程序须新部署或处理扩容。下一局 MATCH_ID 须 >1，PackBook 已回 L1、再用须重新委托。
- 构建在研究机独立目录 `(local build dir, redacted)`，nice 串行小活（开工负载 0.10），未抢游戏轨目录，未用 Astra。
- 独立读回：`client/check.cjs`（env -i、无钥）输出 check.json，ok=true。

文件：programs/mythrush/src/lib.rs、client/{layout.js,run-devnet.cjs,check.cjs}、evidence.json、check.json、UI-INTERFACE.md。
