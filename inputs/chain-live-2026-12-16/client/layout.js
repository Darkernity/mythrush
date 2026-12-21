'use strict';
// Borsh little-endian, no padding. Shared by the runner, the independent
// checker and the UI integration (see UI-INTERFACE.md).
const Layout = (() => {
  const PROGRAM = 'Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX';
  const RPC = 'https://api.devnet.solana.com';
  const ER = 'https://devnet-as.magicblock.app';
  const hex = a => Array.from(a, x => x.toString(16).padStart(2, '0')).join('');
  function b58(bytes) {
    const A = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
    let v = 0n, z = '', o = '';
    for (const x of bytes) { if (!v && !x) z += '1'; v = v * 256n + BigInt(x); }
    while (v) { o = A[Number(v % 58n)] + o; v /= 58n; }
    return z + o;
  }
  function reader(b) {
    const v = new DataView(b.buffer, b.byteOffset, b.length);
    return {
      u8: o => v.getUint8(o), u16: o => v.getUint16(o, true), i16: o => v.getInt16(o, true),
      u32: o => v.getUint32(o, true), i64: o => Number(v.getBigInt64(o, true)),
      u64: o => Number(v.getBigUint64(o, true)),
      arr: (o, n, f, w = 1) => Array.from({ length: n }, (_, i) => f(o + i * w)),
    };
  }
  function match(b) {
    const r = reader(b);
    return {
      size: b.length, admin: b58(b.slice(8, 40)), match_id: r.u32(40), seed: r.u32(44),
      phase: r.u8(48), beat: r.u8(49), winner: r.u8(50), bond: r.u8(51), sale_id: r.u8(52),
      draft_started: r.i64(53), draft_deadline: r.i64(61), beat_deadline: r.i64(69),
      stock: r.arr(77, 22, r.u8), gold: r.arr(99, 2, r.i16, 2), gate: r.arr(103, 2, r.u16, 2),
      taxes: r.arr(107, 2, r.u8), ember: r.arr(109, 2, r.u8),
      team: r.arr(111, 8, r.u8), stars: r.arr(119, 8, r.u8), hp: r.arr(127, 8, r.u16, 2),
      shield: r.arr(143, 8, r.u16, 2), energy: r.arr(159, 8, r.u8), cd: r.arr(167, 8, r.u8),
      used: r.arr(175, 8, r.u8), paid: r.arr(183, 8, r.u16, 2),
      order_kind: r.arr(199, 2, r.u8), order_hold: r.arr(201, 2, r.u8),
      order_seq: r.arr(203, 2, r.u32, 4), last_first: r.u8(211),
      last_speed: r.arr(212, 2, r.i16, 2), actions: r.u32(216), seq: r.u32(220),
      history_hash: hex(b.slice(224, 256)),
    };
  }
  function pack(b) {
    const r = reader(b);
    return {
      size: b.length, player: b58(b.slice(8, 40)), seals: r.u32(40), misses: r.u8(44),
      pending: r.u8(45), last: r.u8(46), last_ticket: r.u16(47), serial: r.u64(49),
      pulls: r.u32(57), last_credited: r.u32(61), prints: r.arr(65, 22, r.u32, 4),
      last_random: hex(b.slice(153, 185)),
    };
  }
  function keeper(b) {
    const r = reader(b);
    return {
      size: b.length, match_account: b58(b.slice(8, 40)), owner: b58(b.slice(40, 72)),
      match_id: r.u32(72), id: r.u8(76), stars: r.u8(77), result: r.u8(78),
      history_hash: hex(b.slice(79, 111)),
    };
  }
  return { PROGRAM, RPC, ER, hex, b58, match, pack, keeper };
})();
if (typeof module !== 'undefined') module.exports = Layout;
