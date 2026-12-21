'use strict';
// Independent read-back. No keypairs, no runner state beyond evidence.json
// addresses/signatures. Recomputes the VRF ticket from the stored randomness.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const L = require('./layout.js');
const e = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'evidence.json'), 'utf8'));
async function rpc(url, method, params) {
  const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
  const j = await r.json();
  if (j.error) throw Error(method + ' ' + JSON.stringify(j.error));
  return j.result;
}
async function account(url, pk) {
  const r = await rpc(url, 'getAccountInfo', [pk, { encoding: 'base64', commitment: 'finalized' }]);
  assert.ok(r.value, 'missing ' + pk);
  const data = Buffer.from(r.value.data[0], 'base64');
  return { slot: r.context.slot, owner: r.value.owner, executable: r.value.executable,
    sha256: crypto.createHash('sha256').update(data).digest('hex'), data };
}
(async () => {
  const prog = await account(L.RPC, L.PROGRAM);
  assert.ok(prog.executable && prog.owner === 'BPFLoaderUpgradeab1e11111111111111111111111');
  const g = await account(L.RPC, e.game), b = await account(L.RPC, e.book), k = await account(L.RPC, e.keeperPda);
  for (const x of [g, b, k]) assert.equal(x.owner, L.PROGRAM);
  assert.equal(g.sha256, e.erFinal.sha256, 'L1 match != ER final');
  const m = L.match(g.data), p = L.pack(b.data), kp = L.keeper(k.data);
  assert.equal(m.phase, 3); assert.equal(m.beat, 12); assert.equal(m.seq, 24);
  assert.deepEqual(m.team, [3, 10, 12, 19, 0, 10, 7, 5]);
  assert.equal(m.paid[1], 4); assert.equal(m.paid[5], 6); // contention: 2nd Xuanwu +2g
  assert.equal(m.draft_deadline - m.draft_started, 35);
  assert.equal(kp.history_hash, m.history_hash); assert.equal(kp.id, 3); assert.equal(kp.stars, 2);
  // VRF: rejection sampling recomputed from the on-chain randomness
  const rand = Buffer.from(p.last_random, 'hex');
  const limit = Math.floor(2 ** 32 / 2310) * 2310;
  let ticket = null;
  for (let i = 0; i < 32; i += 4) { const x = rand.readUInt32LE(i); if (x < limit) { ticket = x % 2310; break; } }
  assert.equal(ticket, p.last_ticket);
  const TIER = [0,0,0,2,1,0,3,3,1,1,2,1,2,0,0,1,0,0,1,3,3,1], W = [140, 100, 90, 55];
  let end = 0, id = null;
  for (let i = 0; i < 22; i++) { end += W[TIER[i]]; if (ticket < end) { id = i; break; } }
  assert.equal(id, p.last); assert.equal(p.pending, 0); assert.equal(p.pulls, 1);
  // Every recorded signature, both networks, finalized/confirmed with no error
  const counts = {};
  for (const s of e.steps) {
    const url = s.network === 'ER' ? L.ER : L.RPC;
    const r = await rpc(url, 'getSignatureStatuses', [[s.signature], { searchTransactionHistory: true }]);
    const v = r.value[0];
    assert.ok(v && !v.err, s.name + ' not clean');
    counts[s.network] = (counts[s.network] || 0) + 1;
  }
  const callback = e.vrfSignatures[0];
  const tx = await rpc(L.ER, 'getTransaction', [callback.signature,
    { commitment: 'confirmed', maxSupportedTransactionVersion: 0, encoding: 'json' }]);
  assert.ok(tx && !tx.meta.err, 'callback tx');
  const keys = tx.transaction.message.accountKeys;
  const logs = (tx.meta.logMessages || []).filter(x => /ReceivePack|Vrf1|invoke/.test(x)).slice(0, 8);
  console.log(JSON.stringify({ ok: true, programSlot: prog.slot, matchSha: g.sha256, bookSha: b.sha256,
    keeperSha: k.sha256, match: m, pack: p, keeper: kp, signatures: counts,
    vrfCallback: { signature: callback.signature, slot: callback.slot,
      fee: tx.meta.fee, accounts: keys, logs } }, null, 1));
})().catch(x => { console.error('CHECK FAILED', x.message); process.exitCode = 1; });
