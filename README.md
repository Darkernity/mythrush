# Mythrush

**Break a seal, fight over a shared market, out-read your opponent.** Mythrush is a cross-mythology card battler for MagicBlock Solana Blitz v11. Draft unique prints of 22 beasts, including Qinglong, Nidhogg, Jormungandr, Kraken and Baize. Both sides choose orders in secret, so a weaker team can win by reading the tempo.

![Battle](evidence/desktop-battle.png)

## Judge path (3 minutes, no wallet, no signup)

1. **Play the local DEMO.** Run `python3 -m http.server 8000` from the game package root and open `/mythrush/`. Break the seal, pick up to two carry prints and start the draft. Both seats buy from the same 57-print pool with 40g. Taking a print raises its price for the other seat.
2. **Lock in** and fight one beat: Strike / Skill / Ultimate / Guard, Quick beats Hold, Hold breaks Guard, Guard counters Quick. Watch a beast-specific ultimate (focus -> trajectory -> hit -> aftermath, static card art).
3. **Open Devnet proof** on the title screen to inspect Match 2. The links below cover both verified LIVE matches. **Review match / Ghost** replays your local DEMO.

## MagicBlock integration on Solana devnet

**v2 program** [`FsYXDDyDdS3qj3Nj6rMj7xV2brXfnBUkCMQqN4x9dh5c`](https://explorer.solana.com/address/FsYXDDyDdS3qj3Nj6rMj7xV2brXfnBUkCMQqN4x9dh5c?cluster=devnet) · [Deployment](https://explorer.solana.com/tx/65KrK8fdBTX1sS3jweXf6u2As4qreFRHTYHxsUw6tcKLCXA8mNbMX5gVUWpkoGZpTee6iYRRP5h49ndon1yCUTNy?cluster=devnet) at slot 533739590. Built with Anchor 1.0.2 and ephemeral-rollups-sdk 0.18.2.

Match 2 and Match 3 ran through the LIVE bridge using automated desktop browser clicks. Each run took 34 clicks across 12 beats. Both passed independent verification (`check ok=true`, `DEVNET`) with **3 L1 transactions + 56 ER transactions + 4 VRF callbacks per match**. Deployment is counted separately.

| Match | L1 transactions | Player vs BOT | Draws |
|---|---|---|---|
| Match 2 | [Initialize](https://explorer.solana.com/tx/SkDcmvi65A41LmzbDAR4iv3ESP1JfJoLxhBmAo8LxZAj8mCDehEuCF6cZLPM7XbJq2CUU7XNafTyY7pxtN3wxwT?cluster=devnet) · [Delegate](https://explorer.solana.com/tx/HrrTrjD4hYj2zwsEkSvUJAiFY6jDjzyfUYQYMsLCUmHsGN9k7j4j4BYyMQpqujSzFpUoqgVRcK5h7wujMF6hhzj?cluster=devnet) · [Keeper](https://explorer.solana.com/tx/5G8CJQDB8vgbvUJFc4oDrXCnmTDAjqF47rJsH7w3t1KKxrpxknK1gcd252WRXKMiJSUbrGXGUKMvZBBKHBjMBu1c?cluster=devnet) | 477-750 | The player carried the fourth print, Kindred Q5 Bloodmoon Alpha. |
| Match 3 | [Initialize](https://explorer.solana.com/tx/537zoLoK8soT6horypoycnq5UgmkYt6i5k4rcFU6hhcJiJ8zjm6aRqGah5tk3ZRUCTwMeKiQgUNCeCiWouaz8Bdt?cluster=devnet) · [Delegate](https://explorer.solana.com/tx/qARib39ndBVtDo8tfCD8RfTab5FTwspUHYxvNeTy7odBAbXY6eTVxqRv32Gig3ZAvvcbg72BUrywgUmJzFnuC9x?cluster=devnet) · [Keeper](https://explorer.solana.com/tx/4DBzjhBKdHTUvksHi7feSaMCvttNNsaEf4bPBuFXEq5aVd3sY2tutV3R9DtBxQn5tSYreH42YQkGwjQHZ4WD1d6q?cluster=devnet) | 472-732 | After three Kindred draws, the fourth triggered the guarantee at `misses=3` and revealed Cardinal Q8 Zhuque. |

- **Signing.** The browser signs player actions with a session key. A local bridge checks the actions and handles the operator signature. The server controls the BOT.
- **MagicBlock VRF.** Each `request_pack` on the Ephemeral Rollup (ER) blocks another request until a scoped VRF callback supplies the draw.
- **Settlement.** The delegated MatchV2 account tracks the shared draft and combat. The BOT commits its order before the player locks a move, then reveals it for settlement on the ER. After commit and undelegation, L1 holds the final match state and the program seals KeeperV2.
- **Verification.** Query ER signatures on `https://devnet-as.magicblock.app`. The keyless verifier `check.cjs` defaults to Match 2. See `chain/STATUS.md` for the readbacks, including Match 3 under `evidence/match-3/`.

The static game offers the local DEMO and read-only proof. LIVE requires the local bridge. Features such as interventions, relics and Ghost replays are exclusive to the DEMO.

## Local DEMO gameplay

- **Unique prints**: 12-byte instance (species, tier, quality, allocation, tempo, gift, link, serial); tiers 60/27/11/2%, three low pulls guarantee a high tier, odds visible before the pull.
- **Shared market pressure**: 57 prints, scarcity pricing (+2g per copy taken), flash sale, scavenger, Echo Tax on repeated lineups, three bot personalities under the same money rules.
- **Reading beats money**: hidden orders, tempo triangle, intervention, behind-seat final adjustment, review that shows the beat where a different tempo flips the margin. Pre-registered balance holdout: 1.76M matches, four commons with counterplay vs four top tiers played blind = 55.56%; no dominant fixed strategy in the tested set.
- **22 beasts, 66 moves**, per-beast ultimates, collection book, BP3 replay codes with tamper rejection.

## Run and test the local DEMO

Run these commands from the package root in separate terminals.

```sh
python3 -m http.server 8000   # then http://localhost:8000/mythrush/
cd mythrush && node tests.cjs # 141 tests
```

The static DEMO needs no frontend dependencies, wallet or payments. Card art is the team's delivered set. Fonts use SIL OFL 1.1 (see mythrush/assets/fonts).

## Layout

`mythrush/` game + tests - `chain/` Anchor program, client, evidence - `cards/`, `cards-new/` art - `fx-ult-b6/` frozen ultimate effects - `evidence/` screenshots and test log.
