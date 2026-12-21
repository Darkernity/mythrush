//! Mythrush LIVE chain core (MagicBlock Blitz, devnet).
//!
//! Authoritative on the Ephemeral Rollup: the 22-beast / 57-copy shared pool
//! (contention pricing, 40g, stars, sell, swap, Ember, flash sale, Echo Tax
//! for a blank league), a 35-second draft deadline and per-beat order
//! deadlines taken from the ER Clock, sequenced orders, and initiative-ordered
//! settlement of 12 beats (Guard first, then speed; real card HP/ATK/speed/
//! element/CD/ultimate cost, element counter +8/-6, gate overflow).
//! Pack randomness comes only from a MagicBlock VRF callback (2,310 tickets,
//! rejection sampling, three low tiers then a core choice). A Keeper PDA is
//! issued on L1 after the match commits and undelegates.
//!
//! Honest boundary: this is the chain settlement core, not a port of the
//! client's full status-effect layer (dots, fields, relics, interventions,
//! between-round shopping and the seeded league heat/count book stay in the
//! client; see STATUS.md). Skill/ultimate primary numbers are the engine's
//! base numbers; support skills shield/heal instead of dealing damage.
//! One operator signs both seats (player + BOT exhibition); there are no
//! session keys or public player identities yet.
use anchor_lang::prelude::*;
use ephemeral_rollups_sdk::{
    anchor::{commit, delegate, ephemeral},
    cpi::DelegateConfig,
    ephem::MagicIntentBundleBuilder,
    vrf::{
        anchor::{vrf, vrf_callback},
        consts::{program_identity_pubkey, DEFAULT_EPHEMERAL_QUEUE},
        instructions::{create_request_randomness_ix_const, RequestRandomnessParams},
        types::SerializableAccountMeta,
    },
};

declare_id!("Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX");
pub const ASIA: Pubkey = Pubkey::from_str_const("MAS1Dt9qreoRMQ14YQuhg8UTZMMzDdKhmkZMECCzk57");

// Card tables, ids 0..=21, copied from static-pact/cards.js (2026-12-16).
pub const COST: [i16; 22] = [5,4,5,6,5,5,4,5,5,4,5,6,5,4,5,5,5,4,5,5,5,4];
pub const SUPPLY: [u8; 22] = [3,2,3,2,3,2,3,3,2,3,3,2,3,2,3,3,2,3,3,2,2,3]; // 57 copies
pub const HP: [u16; 22] = [144,128,148,142,156,140,152,164,138,136,168,158,132,126,134,150,134,146,152,146,144,138];
pub const ATK: [i16; 22] = [36,29,34,33,32,39,32,34,31,28,29,35,36,30,27,32,33,33,33,32,33,30];
pub const SPD: [i16; 22] = [8,9,6,7,5,6,7,4,6,7,3,4,9,8,6,5,10,8,7,5,8,7];
pub const EL: [u8; 22] = [0,1,2,3,0,0,3,2,1,3,1,2,0,1,2,1,3,0,0,2,3,1]; // 0 Fire 1 Shade 2 Tide 3 Sky
pub const CD: [u8; 22] = [2,2,2,2,2,3,2,3,2,2,2,3,2,2,2,2,2,2,2,2,2,2];
pub const ULT_COST: [u8; 22] = [4,4,4,4,4,5,4,5,4,4,4,5,4,4,4,5,4,4,4,5,4,4];
pub const TIER: [u8; 22] = [0,0,0,2,1,0,3,3,1,1,2,1,2,0,0,1,0,0,1,3,3,1];
pub const TIER_WEIGHT: [u16; 4] = [140, 100, 90, 55]; // 2,310 tickets total
// Engine primary base numbers (static-pact/engine.js). 0 = support skill.
pub const SKILL: [i16; 22] = [42,36,38,36,30,38,30,36,30,0,0,40,38,32,0,30,40,36,38,34,36,34];
pub const ULT: [i16; 22] = [58,50,34,16,54,70,16,19,20,0,36,38,54,48,0,44,50,44,56,20,42,54];

pub const DRAFT_SECONDS: i64 = 35;
pub const BEAT_SECONDS: i64 = 30;
pub const EMPTY: u8 = 255;

fn beats(a: u8, b: u8) -> bool {
    // Ring Fire -> Shade -> Sky -> Tide -> Fire (engine `ring`).
    matches!((a, b), (0, 1) | (1, 3) | (3, 2) | (2, 0))
}
pub fn ticket_pick(ticket: u16) -> Option<u8> {
    let mut end = 0u16;
    for id in 0..22u8 {
        end += TIER_WEIGHT[TIER[id as usize] as usize];
        if ticket < end { return Some(id); }
    }
    None
}

#[error_code]
pub enum Fault {
    BadPhase,
    BadInput,
    SoldOut,
    NotEnoughGold,
    DeadlinePassed,
    AlreadyOrdered,
    OrdersMissing,
    Unavailable,
    Pending,
    Overflow,
}

#[account]
#[derive(InitSpace)]
pub struct Match {
    pub admin: Pubkey,
    pub match_id: u32,
    pub seed: u32,
    pub phase: u8, // 0 created 1 draft 2 battle 3 final
    pub beat: u8,  // 0..=12
    pub winner: u8, // 255 none, else side
    pub bond: u8,
    pub sale_id: u8,
    pub draft_started: i64,
    pub draft_deadline: i64,
    pub beat_deadline: i64,
    pub stock: [u8; 22],
    pub gold: [i16; 2],
    pub gate: [u16; 2],
    pub taxes: [u8; 2],
    pub ember: [u8; 2],
    pub team: [u8; 8], // side*4+slot, 255 empty
    pub stars: [u8; 8],
    pub hp: [u16; 8],
    pub shield: [u16; 8],
    pub energy: [u8; 8],
    pub cd: [u8; 8],
    pub used: [u8; 8],
    pub paid: [u16; 8],
    pub order_kind: [u8; 2], // 255 none 0 strike 1 guard 2 skill 3 ultimate 4 pass
    pub order_hold: [u8; 2],
    pub order_seq: [u32; 2],
    pub last_first: u8,
    pub last_speed: [i16; 2],
    pub actions: u32,
    pub seq: u32,
    pub history_hash: [u8; 32],
}

impl Match {
    fn note(&mut self, tag: u8, a: u8, b: u8, c: i64) {
        let mut buf = [0u8; 48];
        buf[..32].copy_from_slice(&self.history_hash);
        buf[32] = tag; buf[33] = a; buf[34] = b;
        buf[35..39].copy_from_slice(&self.actions.to_le_bytes());
        buf[39..47].copy_from_slice(&c.to_le_bytes());
        self.history_hash = solana_sha256_hasher::hash(&buf).to_bytes();
        self.actions += 1;
    }
    fn price(&self, id: usize, now: i64) -> i16 {
        // Blank-league heat is 0, so engine league(0) = -1. +2 per removed
        // copy is the contention price; flash sale -1 at seconds 20..30.
        let removed = (SUPPLY[id] - self.stock[id]) as i16;
        let elapsed = now - self.draft_started;
        let sale = if self.phase == 1 && (20..30).contains(&elapsed) && id as u8 == self.sale_id { 1 } else { 0 };
        COST[id] - 1 + 2 * removed - sale
    }
    fn wound(&mut self, side: usize, slot: usize, amount: i16) {
        if amount <= 0 { return; }
        let k = side * 4 + slot;
        let absorbed = self.shield[k].min(amount as u16);
        self.shield[k] -= absorbed;
        let rest = amount as u16 - absorbed;
        let lost = self.hp[k].min(rest);
        self.hp[k] -= lost;
        let gate = self.gate[side].min((rest - lost) / 2);
        self.gate[side] -= gate;
    }
    fn hit(&mut self, side: usize, slot: usize, base: i16, single: bool, attacker: u8) {
        let foe = 1 - side;
        let v = self.team[foe * 4 + slot];
        if v == EMPTY { return; }
        let mut amount = base;
        if single && self.hp[foe * 4 + slot] > 0 {
            if beats(EL[attacker as usize], EL[v as usize]) { amount += 8; }
            else if beats(EL[v as usize], EL[attacker as usize]) { amount -= 6; }
        }
        self.wound(foe, slot, amount.max(0));
    }
    fn heal(&mut self, k: usize, n: u16) {
        if self.hp[k] == 0 || self.team[k] == EMPTY { return; }
        let max = HP[self.team[k] as usize] + 18 * (self.stars[k].saturating_sub(1) as u16);
        self.hp[k] = (self.hp[k] + n).min(max);
    }
    fn ward(&mut self, k: usize, n: u16) {
        if self.hp[k] > 0 { self.shield[k] = (self.shield[k] + n).min(40); }
    }
}

#[account]
#[derive(InitSpace)]
pub struct PackBook {
    pub player: Pubkey,
    pub seals: u32,
    pub misses: u8,
    pub pending: u8,
    pub last: u8,
    pub last_ticket: u16, // 65535 = none / core choice
    pub serial: u64,
    pub pulls: u32,
    pub last_credited: u32,
    pub prints: [u32; 22],
    pub last_random: [u8; 32],
}

impl PackBook {
    fn store(&mut self, id: u8) {
        self.prints[id as usize] += 1;
        self.last = id;
        self.pulls += 1;
        self.misses = if TIER[id as usize] >= 2 { 0 } else { self.misses + 1 };
        self.pending = 0;
    }
    pub fn fulfill(&mut self, random: [u8; 32]) -> Result<()> {
        require!(self.pending == 1 && self.misses < 3, Fault::BadPhase);
        self.last_random = random;
        // Rejection sampling over 2,310 tickets, same rule as the client.
        let limit = (u32::MAX as u64 + 1) / 2310 * 2310;
        for word in random.chunks_exact(4) {
            let x = u32::from_le_bytes([word[0], word[1], word[2], word[3]]) as u64;
            if x < limit {
                let ticket = (x % 2310) as u16;
                self.last_ticket = ticket;
                let id = ticket_pick(ticket).ok_or(Fault::BadInput)?;
                self.store(id);
                return Ok(());
            }
        }
        self.pending = 0;
        self.seals += 1; // all words rejected: refund, never a biased roll
        Ok(())
    }
}

#[account]
#[derive(InitSpace)]
pub struct Keeper {
    pub match_account: Pubkey,
    pub owner: Pubkey,
    pub match_id: u32,
    pub id: u8,
    pub stars: u8,
    pub result: u8, // winner side
    pub history_hash: [u8; 32],
}

#[ephemeral]
#[program]
pub mod mythrush {
    use super::*;

    pub fn initialize_match(ctx: Context<Initialize>, match_id: u32, seed: u32, bond: u8) -> Result<()> {
        require!(bond < 22 || bond == EMPTY, Fault::BadInput);
        let m = &mut ctx.accounts.game;
        m.admin = ctx.accounts.admin.key();
        m.match_id = match_id;
        m.seed = seed;
        m.bond = bond;
        m.winner = EMPTY;
        m.sale_id = (seed % 22) as u8;
        m.stock = SUPPLY;
        m.gold = [40, 40];
        m.gate = [100, 100];
        m.team = [EMPTY; 8];
        m.order_kind = [EMPTY; 2];
        m.last_first = EMPTY;
        m.history_hash = solana_sha256_hasher::hash(&seed.to_le_bytes()).to_bytes();
        Ok(())
    }

    pub fn delegate_match(ctx: Context<DelegateMatch>, match_id: u32) -> Result<()> {
        let admin = &ctx.accounts.admin;
        ctx.accounts.delegate_game(
            admin,
            &[b"match", admin.key().as_ref(), &match_id.to_le_bytes()],
            DelegateConfig { validator: Some(ASIA), ..Default::default() },
        )?;
        Ok(())
    }

    /// Draft clock starts on the ER, so delegation latency never eats it.
    pub fn start_draft(ctx: Context<Act>) -> Result<()> {
        let m = &mut ctx.accounts.game;
        require!(m.phase == 0, Fault::BadPhase);
        let now = Clock::get()?.unix_timestamp;
        m.phase = 1;
        m.draft_started = now;
        m.draft_deadline = now + DRAFT_SECONDS;
        m.note(1, 0, 0, now);
        Ok(())
    }

    pub fn buy(ctx: Context<Act>, side: u8, id: u8, slot: u8) -> Result<()> {
        let m = &mut ctx.accounts.game;
        let now = Clock::get()?.unix_timestamp;
        require!(m.phase == 1 && side < 2 && id < 22 && slot < 4, Fault::BadInput);
        require!(now <= m.draft_deadline, Fault::DeadlinePassed);
        let (s, i) = (side as usize, id as usize);
        require!(m.stock[i] > 0, Fault::SoldOut);
        let existing = (0..4).find(|&k| m.team[s * 4 + k] == id);
        let k = match existing {
            Some(k) => s * 4 + k,
            None => {
                require!(m.team[s * 4 + slot as usize] == EMPTY, Fault::BadInput);
                s * 4 + slot as usize
            }
        };
        let price = m.price(i, now);
        require!(m.gold[s] >= price, Fault::NotEnoughGold);
        m.stock[i] -= 1;
        m.gold[s] -= price;
        // Reserve: the seat must still be able to fill its empty slots from
        // what is left in the shared pool.
        let empty = (0..4).filter(|&j| m.team[s * 4 + j] == EMPTY && s * 4 + j != k).count();
        if existing.is_none() || empty > 0 {
            let mut prices: Vec<i16> = (0..22)
                .filter(|&j| m.stock[j] > 0 && !(0..4).any(|t| m.team[s * 4 + t] == j as u8) && j != i)
                .map(|j| m.price(j, now)).collect();
            prices.sort();
            let need: i16 = prices.iter().take(empty).sum();
            require!(prices.len() >= empty && m.gold[s] >= need, Fault::NotEnoughGold);
        }
        if existing.is_some() { m.stars[k] += 1; } else { m.team[k] = id; m.stars[k] = 1; }
        m.paid[k] += price as u16;
        m.note(2, side, id, price as i64);
        Ok(())
    }

    pub fn sell(ctx: Context<Act>, side: u8, slot: u8) -> Result<()> {
        let m = &mut ctx.accounts.game;
        require!(m.phase == 1 && side < 2 && slot < 4, Fault::BadInput);
        require!(Clock::get()?.unix_timestamp <= m.draft_deadline, Fault::DeadlinePassed);
        let k = side as usize * 4 + slot as usize;
        let id = m.team[k];
        require!(id != EMPTY, Fault::BadInput);
        m.stock[id as usize] += m.stars[k];
        m.gold[side as usize] += m.paid[k] as i16;
        m.team[k] = EMPTY; m.stars[k] = 0; m.paid[k] = 0;
        m.note(3, side, id, 0);
        Ok(())
    }

    pub fn swap_slots(ctx: Context<Act>, side: u8, a: u8, b: u8) -> Result<()> {
        let m = &mut ctx.accounts.game;
        require!(m.phase == 1 && side < 2 && a < 4 && b < 4 && a != b, Fault::BadInput);
        require!(Clock::get()?.unix_timestamp <= m.draft_deadline, Fault::DeadlinePassed);
        require!(m.gold[side as usize] >= 1, Fault::NotEnoughGold);
        m.gold[side as usize] -= 1;
        let (x, y) = (side as usize * 4 + a as usize, side as usize * 4 + b as usize);
        m.team.swap(x, y); m.stars.swap(x, y); m.paid.swap(x, y);
        m.note(4, side, a, b as i64);
        Ok(())
    }

    pub fn ember(ctx: Context<Act>, side: u8) -> Result<()> {
        let m = &mut ctx.accounts.game;
        require!(m.phase == 1 && side < 2 && m.ember[side as usize] == 0, Fault::BadInput);
        require!(Clock::get()?.unix_timestamp <= m.draft_deadline, Fault::DeadlinePassed);
        require!(m.gold[side as usize] >= 4, Fault::NotEnoughGold);
        m.gold[side as usize] -= 4;
        m.ember[side as usize] = 1;
        m.note(5, side, 0, 4);
        Ok(())
    }

    pub fn lock(ctx: Context<Act>) -> Result<()> {
        let m = &mut ctx.accounts.game;
        require!(m.phase == 1 && m.team.iter().all(|&t| t != EMPTY), Fault::BadPhase);
        // Blank league: only a mirrored second team has a copy (tax 1).
        let mut a: Vec<u8> = m.team[..4].to_vec(); a.sort();
        let mut b: Vec<u8> = m.team[4..].to_vec(); b.sort();
        m.taxes = [0, if a == b { 1 } else { 0 }];
        require!(m.gold[1] >= m.taxes[1] as i16, Fault::NotEnoughGold);
        m.gold[1] -= m.taxes[1] as i16;
        for k in 0..8 {
            let id = m.team[k];
            m.hp[k] = HP[id as usize] + 18 * (m.stars[k] - 1) as u16;
            m.energy[k] = 3 + u8::from(k < 4 && id == m.bond); // 2 + round start
        }
        m.phase = 2;
        m.beat_deadline = Clock::get()?.unix_timestamp + BEAT_SECONDS;
        let (t0, t1) = (m.taxes[0], m.taxes[1]);
        m.note(6, t0, t1, 0);
        Ok(())
    }

    pub fn submit_order(ctx: Context<Act>, side: u8, kind: u8, hold: u8) -> Result<()> {
        let m = &mut ctx.accounts.game;
        let now = Clock::get()?.unix_timestamp;
        require!(m.phase == 2 && side < 2 && kind <= 4, Fault::BadInput);
        require!(now <= m.beat_deadline, Fault::DeadlinePassed);
        let s = side as usize;
        require!(m.order_kind[s] == EMPTY, Fault::AlreadyOrdered);
        let k = s * 4 + (m.beat % 4) as usize;
        if m.hp[k] == 0 {
            require!(kind == 4, Fault::Unavailable);
        } else {
            require!(kind < 4, Fault::Unavailable);
            if kind == 2 { require!(m.cd[k] == 0, Fault::Unavailable); }
            if kind == 3 {
                require!(m.used[k] == 0 && m.energy[k] >= ULT_COST[m.team[k] as usize], Fault::Unavailable);
            }
        }
        m.seq += 1;
        m.order_kind[s] = kind;
        m.order_hold[s] = u8::from(hold != 0 && kind != 1);
        m.order_seq[s] = m.seq;
        let seq = m.seq as i64;
        m.note(7, side, kind, seq);
        Ok(())
    }

    pub fn resolve_beat(ctx: Context<Act>) -> Result<()> {
        let m = &mut ctx.accounts.game;
        let now = Clock::get()?.unix_timestamp;
        require!(m.phase == 2, Fault::BadPhase);
        if m.order_kind.contains(&EMPTY) {
            require!(now > m.beat_deadline, Fault::OrdersMissing);
            for s in 0..2 { if m.order_kind[s] == EMPTY { m.order_kind[s] = 4; } }
        }
        let i = (m.beat % 4) as usize;
        let mut speeds = [0i16; 2];
        for s in 0..2 {
            let k = s * 4 + i;
            speeds[s] = if m.order_kind[s] == 4 { -99 } else {
                let id = m.team[k];
                let foe = m.team[(1 - s) * 4 + i];
                SPD[id as usize] + if m.order_hold[s] == 1 { -2 } else { 2 }
                    + if foe != EMPTY && beats(EL[id as usize], EL[foe as usize]) { 2 } else { 0 }
            };
        }
        let prio = |s: usize| if m.order_kind[s] == 1 { 100 } else { speeds[s] };
        // Tie: earlier sequenced order acts first (the ER sequence is the proof).
        let first = if prio(0) != prio(1) { usize::from(prio(1) > prio(0)) }
            else { usize::from(m.order_seq[1] < m.order_seq[0]) };
        m.last_first = first as u8;
        m.last_speed = speeds;
        for s in [first, 1 - first] {
            let k = s * 4 + i;
            let kind = m.order_kind[s];
            if kind == 4 || m.hp[k] == 0 || m.gate.contains(&0) { continue; }
            let id = m.team[k];
            let n = id as usize;
            match kind {
                1 => { m.ward(k, 18); m.energy[k] = (m.energy[k] + 1).min(6); }
                0 => {
                    let base = ATK[n] + 4 * (m.stars[k] - 1) as i16 + if m.order_hold[s] == 1 { 5 } else { 0 };
                    m.hit(s, i, base, true, id);
                    m.energy[k] = (m.energy[k] + 1).min(6);
                }
                2 => {
                    m.cd[k] = CD[n].saturating_sub(u8::from(m.stars[k] >= 3)).max(1);
                    let ember = if m.ember[s] == 1 { m.ember[s] = 2; 10 } else { 0 };
                    match id {
                        9 => for j in 0..4 { m.ward(s * 4 + j, 12); },
                        10 => { m.ward(k, 24); m.ward(s * 4 + (i % 2) + 2, 14); }
                        14 => {
                            let low = (0..4).filter(|&j| m.hp[s * 4 + j] > 0)
                                .min_by_key(|&j| m.hp[s * 4 + j]).unwrap_or(i);
                            m.heal(s * 4 + low, 26);
                        }
                        3 => {
                            m.hit(s, i, SKILL[n] + ember, true, id);
                            let low = (0..4).filter(|&j| m.hp[s * 4 + j] > 0)
                                .min_by_key(|&j| m.hp[s * 4 + j]).unwrap_or(i);
                            m.heal(s * 4 + low, 12);
                        }
                        _ => m.hit(s, i, SKILL[n] + ember, true, id),
                    }
                }
                _ => {
                    m.energy[k] -= ULT_COST[n];
                    m.used[k] = 1;
                    match id {
                        3 | 6 | 7 | 8 | 19 => {
                            for j in 0..4 { m.hit(s, j, ULT[n], false, id); }
                            if id == 3 { for j in 0..4 { m.heal(s * 4 + j, 8); } }
                        }
                        2 | 11 => for j in 0..2 { m.hit(s, j, ULT[n], false, id); },
                        17 | 20 => { m.hit(s, i % 2, ULT[n], false, id); m.hit(s, i % 2 + 2, ULT[n] * 3 / 5, false, id); }
                        9 => for j in 0..4 { m.heal(s * 4 + j, 18); m.ward(s * 4 + j, 18); },
                        14 => for j in 0..4 { m.heal(s * 4 + j, 30); },
                        10 => { for j in 0..4 { m.ward(s * 4 + j, 16); } m.hit(s, i, ULT[n], true, id); }
                        _ => m.hit(s, i, ULT[n], true, id),
                    }
                }
            }
        }
        m.order_kind = [EMPTY; 2];
        m.order_hold = [0; 2];
        m.order_seq = [0; 2];
        m.beat += 1;
        if m.beat >= 12 || m.gate.contains(&0) {
            m.phase = 3;
            m.winner = if m.gate[0] == 0 && m.gate[1] > 0 { 1 }
                else if m.gate[1] == 0 && m.gate[0] > 0 { 0 }
                else {
                    let v = |s: usize| m.gate[s] as i32 * 2 + m.hp[s * 4..s * 4 + 4].iter().map(|&x| x as i32).sum::<i32>();
                    let e = |s: usize| m.energy[s * 4..s * 4 + 4].iter().map(|&x| x as i32).sum::<i32>();
                    let d = (v(0) - v(1)).signum() * 2 + (e(0) - e(1)).signum();
                    if d != 0 { u8::from(d < 0) } else { (m.seed % 2) as u8 }
                };
        } else {
            if m.beat % 4 == 0 {
                for k in 0..8 {
                    m.heal(k, 12);
                    m.shield[k] = 0;
                    m.cd[k] = m.cd[k].saturating_sub(1);
                    if m.hp[k] > 0 { m.energy[k] = (m.energy[k] + 1).min(6); }
                }
                m.gold = [m.gold[0] + 12, m.gold[1] + 12];
            }
            m.beat_deadline = now + BEAT_SECONDS;
        }
        let beat = m.beat;
        m.note(8, beat, first as u8, speeds[0] as i64 * 100 + speeds[1] as i64);
        Ok(())
    }

    pub fn commit_match(ctx: Context<SettleMatch>) -> Result<()> {
        require!(ctx.accounts.game.phase == 3, Fault::BadPhase);
        ctx.accounts.game.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.admin.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        ).commit(&[ctx.accounts.game.to_account_info()]).build_and_invoke()?;
        Ok(())
    }

    pub fn undelegate_match(ctx: Context<SettleMatch>) -> Result<()> {
        require!(ctx.accounts.game.phase == 3, Fault::BadPhase);
        ctx.accounts.game.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.admin.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        ).commit_and_undelegate(&[ctx.accounts.game.to_account_info()]).build_and_invoke()?;
        Ok(())
    }

    pub fn seal_keeper(ctx: Context<SealKeeper>, id: u8) -> Result<()> {
        let m = &ctx.accounts.game;
        require!(m.phase == 3, Fault::BadPhase);
        let pos = m.team[..4].iter().position(|&t| t == id).ok_or(Fault::BadInput)?;
        let k = &mut ctx.accounts.keeper;
        k.match_account = m.key();
        k.owner = m.admin;
        k.match_id = m.match_id;
        k.id = id;
        k.stars = m.stars[pos];
        k.result = m.winner;
        k.history_hash = m.history_hash;
        Ok(())
    }

    pub fn pass_keeper(ctx: Context<PassKeeper>) -> Result<()> {
        require!(ctx.accounts.recipient.key() != ctx.accounts.owner.key(), Fault::BadInput);
        ctx.accounts.keeper.owner = ctx.accounts.recipient.key();
        Ok(())
    }

    // ---- Pack book + MagicBlock VRF ----
    pub fn open_pack(ctx: Context<OpenPack>) -> Result<()> {
        let b = &mut ctx.accounts.book;
        b.player = ctx.accounts.player.key();
        b.seals = 4;
        b.last = EMPTY;
        b.last_ticket = u16::MAX;
        Ok(())
    }

    pub fn delegate_pack(ctx: Context<DelegatePack>) -> Result<()> {
        let payer = &ctx.accounts.player;
        ctx.accounts.delegate_book(
            payer, &[b"pack", payer.key().as_ref()],
            DelegateConfig { validator: Some(ASIA), ..Default::default() },
        )?;
        Ok(())
    }

    /// One seal per finished match, once per match id.
    pub fn credit_pack(ctx: Context<CreditPack>) -> Result<()> {
        let m = &ctx.accounts.game;
        require!(m.phase == 3 && m.match_id > ctx.accounts.book.last_credited, Fault::BadPhase);
        ctx.accounts.book.last_credited = m.match_id;
        ctx.accounts.book.seals += 1;
        Ok(())
    }

    pub fn request_pack(ctx: Context<RequestPack>) -> Result<()> {
        use anchor_lang::Discriminator;
        let b = &mut ctx.accounts.book;
        require!(b.pending == 0 && b.misses < 3, Fault::Pending);
        b.seals = b.seals.checked_sub(1).ok_or(Fault::NotEnoughGold)?;
        b.serial += 1;
        b.pending = 1;
        let mut seed = [0u8; 32];
        seed[..8].copy_from_slice(&b.serial.to_le_bytes());
        seed[8..16].copy_from_slice(&Clock::get()?.unix_timestamp.to_le_bytes());
        seed[16..].copy_from_slice(&b.key().to_bytes()[..16]);
        const IDENTITY_PDA: Pubkey = program_identity_pubkey(&crate::ID);
        let ix = create_request_randomness_ix_const(RequestRandomnessParams {
            payer: ctx.accounts.payer.key(),
            oracle_queue: ctx.accounts.oracle_queue.key(),
            callback_program_id: crate::ID,
            callback_discriminator: crate::instruction::ReceivePack::DISCRIMINATOR.to_vec(),
            caller_seed: seed,
            accounts_metas: Some(vec![SerializableAccountMeta {
                pubkey: b.key(), is_signer: false, is_writable: true,
            }]),
            ..Default::default()
        }, IDENTITY_PDA);
        ctx.accounts.invoke_signed_vrf(&ctx.accounts.payer.to_account_info(), &ix)?;
        Ok(())
    }

    pub fn receive_pack(ctx: Context<ReceivePack>, randomness: [u8; 32]) -> Result<()> {
        // Authenticated by the macro-injected scoped VRF identity signer.
        // pending blocks any second request, so a callback can only ever
        // consume the one outstanding request, exactly once.
        ctx.accounts.book.fulfill(randomness)
    }

    pub fn choose_core(ctx: Context<PackAct>, id: u8) -> Result<()> {
        let b = &mut ctx.accounts.book;
        require!(b.pending == 0 && b.misses == 3 && id < 22 && TIER[id as usize] >= 2, Fault::BadPhase);
        b.seals = b.seals.checked_sub(1).ok_or(Fault::NotEnoughGold)?;
        b.serial += 1;
        b.last_ticket = u16::MAX;
        b.store(id);
        Ok(())
    }

    pub fn settle_pack(ctx: Context<SettlePack>) -> Result<()> {
        require!(ctx.accounts.book.pending == 0, Fault::Pending);
        ctx.accounts.book.exit(&crate::ID)?;
        MagicIntentBundleBuilder::new(
            ctx.accounts.player.to_account_info(),
            ctx.accounts.magic_context.to_account_info(),
            ctx.accounts.magic_program.to_account_info(),
        ).commit_and_undelegate(&[ctx.accounts.book.to_account_info()]).build_and_invoke()?;
        Ok(())
    }
}

#[derive(Accounts)]
#[instruction(match_id: u32)]
pub struct Initialize<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(init, payer = admin, space = 8 + Match::INIT_SPACE,
        seeds = [b"match", admin.key().as_ref(), &match_id.to_le_bytes()], bump)]
    pub game: Account<'info, Match>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Act<'info> {
    pub admin: Signer<'info>,
    #[account(mut, has_one = admin,
        seeds = [b"match", admin.key().as_ref(), &game.match_id.to_le_bytes()], bump)]
    pub game: Account<'info, Match>,
}

#[delegate]
#[derive(Accounts)]
#[instruction(match_id: u32)]
pub struct DelegateMatch<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    /// CHECK: only this admin's match PDA; no write-back after owner changes.
    #[account(mut, del, seeds = [b"match", admin.key().as_ref(), &match_id.to_le_bytes()], bump, owner = crate::ID)]
    pub game: UncheckedAccount<'info>,
}

#[commit]
#[derive(Accounts)]
pub struct SettleMatch<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(mut, has_one = admin,
        seeds = [b"match", admin.key().as_ref(), &game.match_id.to_le_bytes()], bump)]
    pub game: Account<'info, Match>,
}

#[derive(Accounts)]
pub struct SealKeeper<'info> {
    #[account(mut)]
    pub admin: Signer<'info>,
    #[account(has_one = admin,
        seeds = [b"match", admin.key().as_ref(), &game.match_id.to_le_bytes()], bump)]
    pub game: Account<'info, Match>,
    #[account(init, payer = admin, space = 8 + Keeper::INIT_SPACE,
        seeds = [b"keeper", game.key().as_ref(), &game.match_id.to_le_bytes()], bump)]
    pub keeper: Account<'info, Keeper>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct PassKeeper<'info> {
    pub owner: Signer<'info>,
    pub recipient: Signer<'info>,
    #[account(mut, has_one = owner,
        seeds = [b"keeper", keeper.match_account.as_ref(), &keeper.match_id.to_le_bytes()], bump)]
    pub keeper: Account<'info, Keeper>,
}

#[derive(Accounts)]
pub struct OpenPack<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(init, payer = player, space = 8 + PackBook::INIT_SPACE,
        seeds = [b"pack", player.key().as_ref()], bump)]
    pub book: Account<'info, PackBook>,
    pub system_program: Program<'info, System>,
}

#[delegate]
#[derive(Accounts)]
pub struct DelegatePack<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    /// CHECK: program-owned pack PDA for this player.
    #[account(mut, del, seeds = [b"pack", player.key().as_ref()], bump, owner = crate::ID)]
    pub book: UncheckedAccount<'info>,
}

#[derive(Accounts)]
pub struct CreditPack<'info> {
    pub admin: Signer<'info>,
    #[account(has_one = admin,
        seeds = [b"match", admin.key().as_ref(), &game.match_id.to_le_bytes()], bump)]
    pub game: Account<'info, Match>,
    #[account(mut, constraint = book.player == admin.key(),
        seeds = [b"pack", admin.key().as_ref()], bump)]
    pub book: Account<'info, PackBook>,
}

#[derive(Accounts)]
pub struct PackAct<'info> {
    pub player: Signer<'info>,
    #[account(mut, has_one = player, seeds = [b"pack", player.key().as_ref()], bump)]
    pub book: Account<'info, PackBook>,
}

#[vrf]
#[derive(Accounts)]
pub struct RequestPack<'info> {
    #[account(mut)]
    pub payer: Signer<'info>,
    #[account(mut, constraint = book.player == payer.key(),
        seeds = [b"pack", payer.key().as_ref()], bump)]
    pub book: Account<'info, PackBook>,
    /// CHECK: ER queue only; no caller-selected queue.
    #[account(mut, address = DEFAULT_EPHEMERAL_QUEUE)]
    pub oracle_queue: UncheckedAccount<'info>,
}

#[vrf_callback]
#[derive(Accounts)]
pub struct ReceivePack<'info> {
    // Do not declare vrf_program_identity: the macro injects the scoped
    // per-program identity signer at index 0.
    #[account(mut, seeds = [b"pack", book.player.as_ref()], bump)]
    pub book: Account<'info, PackBook>,
}

#[commit]
#[derive(Accounts)]
pub struct SettlePack<'info> {
    #[account(mut)]
    pub player: Signer<'info>,
    #[account(mut, has_one = player, seeds = [b"pack", player.key().as_ref()], bump)]
    pub book: Account<'info, PackBook>,
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn tickets_and_supply() {
        assert_eq!(SUPPLY.iter().map(|&x| x as u32).sum::<u32>(), 57);
        let mut hist = [0u16; 22];
        for t in 0..2310 { hist[ticket_pick(t).unwrap() as usize] += 1; }
        for id in 0..22 { assert_eq!(hist[id], TIER_WEIGHT[TIER[id] as usize]); }
        assert!(ticket_pick(2310).is_none());
        assert!(beats(0, 1) && beats(1, 3) && beats(3, 2) && beats(2, 0));
    }
    #[test]
    fn vrf_once_and_pity() {
        let mut b = PackBook { player: Pubkey::default(), seals: 4, misses: 0, pending: 1,
            last: EMPTY, last_ticket: u16::MAX, serial: 1, pulls: 0, last_credited: 0,
            prints: [0; 22], last_random: [0; 32] };
        b.fulfill([0; 32]).unwrap();
        assert_eq!((b.last, b.last_ticket, b.misses), (0, 0, 1));
        assert!(b.fulfill([0; 32]).is_err()); // second callback cannot land
        b.pending = 1;
        b.fulfill([255; 32]).unwrap(); // all rejected -> refund
        assert_eq!((b.seals, b.pending), (5, 0));
    }
}
