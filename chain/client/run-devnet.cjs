'use strict';
// Mythrush LIVE devnet runner. Devnet only. Keypair paths come from the
// environment and stay outside this tree; secrets are never printed.
// Journal is write-ahead: a step is recorded before broadcast and never
// blindly resent. Rerunning resumes from evidence.json.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto');
const assert = require('node:assert/strict');
const { spawnSync } = require('node:child_process');
const L = require('./layout.js');
const { Connection, PublicKey, Keypair, Transaction, TransactionInstruction, SystemProgram } = require('@solana/web3.js');
const env = process.env;
const file = path.join(__dirname, '..', 'evidence.json');
const wait = ms => new Promise(r => setTimeout(r, ms));
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const disc = n => crypto.createHash('sha256').update('global:' + n).digest().subarray(0, 8);
const u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; };
const ixData = (n, ...parts) => Buffer.concat([disc(n), ...parts.map(p => Buffer.isBuffer(p) ? p : Buffer.from([p]))]);
const clean = x => String(x).replace(/\b(?:[a-z]+ ){11,23}[a-z]+\b/g, '[redacted]')
  .replace(/\[(?:\s*\d{1,3}\s*,){31,}[^\]]+\]/g, '[redacted]');

function key(name) {
  assert.ok(env[name], name + ' path required');
  try { return Keypair.fromSecretKey(Uint8Array.from(JSON.parse(fs.readFileSync(env[name], 'utf8')))); }
  catch { throw Error('Cannot load ' + name); }
}

async function run() {
  const admin = key('ADMIN_KEYPAIR'), a = admin.publicKey, P = new PublicKey(L.PROGRAM);
  const DEL = new PublicKey('DELeGGvXpWV2fqJUhqcF5ZSYMS4JTLjteaAMARRSaeSh');
  const MAGIC = new PublicKey('Magic11111111111111111111111111111111111111');
  const CONTEXT = new PublicKey('MagicContext1111111111111111111111111111111');
  const QUEUE = new PublicKey('5hBR571xnXppuCPveTrctfTU7tJLSN94nq7kv7FRK5Tc');
  const VRF = new PublicKey('Vrf1RNUjXmQGjmQrQLvJHs9SNkvDJEsRVFPkfSQUwGz');
  const SLOT_HASHES = new PublicKey('SysvarS1otHashes111111111111111111111111111');
  const matchId = Number(env.MATCH_ID || 1), seed = Number(env.SEED || 4512);
  const game = PublicKey.findProgramAddressSync([Buffer.from('match'), a.toBuffer(), u32(matchId)], P)[0];
  const book = PublicKey.findProgramAddressSync([Buffer.from('pack'), a.toBuffer()], P)[0];
  const keeperPda = PublicKey.findProgramAddressSync([Buffer.from('keeper'), game.toBuffer(), u32(matchId)], P)[0];
  const identity = PublicKey.findProgramAddressSync([Buffer.from('identity')], P)[0];
  const l1 = new Connection(L.RPC, 'confirmed'), er = new Connection(L.ER, 'confirmed');

  let e = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : null;
  if (!e) {
    e = { program: L.PROGRAM, admin: a.toBase58(), matchId, seed, game: game.toBase58(),
      book: book.toBase58(), keeperPda: keeperPda.toBase58(), l1: L.RPC, er: L.ER,
      status: 'started', steps: [], failures: [] };
  }
  assert.equal(e.program, L.PROGRAM); assert.equal(e.game, game.toBase58());
  const save = () => { fs.writeFileSync(file + '.tmp', JSON.stringify(e, null, 2) + '\n'); fs.renameSync(file + '.tmp', file); };
  save();
  const find = n => e.steps.find(x => x.name === n);

  async function status(row) {
    const c = row.network === 'ER' ? er : l1;
    if (['confirmed', 'finalized'].includes(row.status)) return row;
    for (let i = 0; i < (row.network === 'ER' ? 300 : 90); i++) {
      const v = (await c.getSignatureStatuses([row.signature], { searchTransactionHistory: true })).value[0];
      if (v) {
        row.slot = v.slot;
        if (v.err) { row.status = 'failed'; row.err = v.err; save(); throw Error(row.name + ' failed ' + JSON.stringify(v.err)); }
        if (['confirmed', 'finalized'].includes(v.confirmationStatus)) {
          row.status = v.confirmationStatus; row.observedMs = Date.now() - row.submittedAt; save();
          console.log(row.network, row.name, row.slot, row.signature); return row;
        }
      }
      await wait(row.network === 'ER' ? 100 : 1000);
    }
    throw Error('Unknown outcome, reconcile ' + row.name + ' ' + row.signature);
  }
  const K = (pubkey, isSigner = false, isWritable = false) => ({ pubkey, isSigner, isWritable });
  const ix = (keys, data) => new TransactionInstruction({ programId: P, keys, data });
  async function send(network, name, instruction) {
    const prev = find(name);
    if (prev) return status(prev);
    const c = network === 'ER' ? er : l1;
    let raw, signature;
    for (let i = 0; i < 30; i++) {
      const { blockhash, lastValidBlockHeight } = await c.getLatestBlockhash('confirmed');
      const tx = new Transaction({ feePayer: a, blockhash, lastValidBlockHeight }).add(instruction);
      tx.sign(admin); raw = tx.serialize(); signature = L.b58(tx.signature);
      if (!e.steps.some(x => x.signature === signature)) break;
      await wait(150);
    }
    const row = { network, name, signature, status: 'pending', submittedAt: Date.now() };
    e.steps.push(row); save();
    try { await c.sendRawTransaction(raw, { skipPreflight: true, maxRetries: 0 }); }
    catch (x) { row.transportError = clean(x.message); save(); console.error(name, row.transportError); }
    return status(row);
  }
  async function read(c, pk, decode) {
    const { context, value } = await c.getAccountInfoAndContext(pk, 'confirmed');
    return value ? { slot: context.slot, owner: value.owner.toBase58(), sha256: sha(value.data), fields: decode(value.data) } : null;
  }
  async function poll(label, task, n = 40, ms = 3000) {
    let err = '';
    for (let i = 0; i < n; i++) { try { const v = await task(); if (v) return v; } catch (x) { err = x.message; } await wait(ms); }
    throw Error(label + ' timeout ' + err);
  }
  const delegateIx = (target, name, data) => ix([
    K(a, true, true),
    K(PublicKey.findProgramAddressSync([Buffer.from('buffer'), target.toBuffer()], P)[0], false, true),
    K(PublicKey.findProgramAddressSync([Buffer.from('delegation'), target.toBuffer()], DEL)[0], false, true),
    K(PublicKey.findProgramAddressSync([Buffer.from('delegation-metadata'), target.toBuffer()], DEL)[0], false, true),
    K(target, false, true), K(P), K(DEL), K(SystemProgram.programId)], data);

  for (const row of e.steps) { if (row.status === 'failed') throw Error('Failed step needs review: ' + row.name); await status(row); }
  if (e.status === 'verified') { console.log('Already verified'); return; }
  e.balanceBefore ??= await l1.getBalance(a); save();

  // Deploy (once)
  if (!(await l1.getAccountInfo(P))?.executable) {
    assert.ok(!e.deployment, 'Prior deployment unconfirmed; inspect before retry');
    const so = path.join(__dirname, '..', 'target/deploy/mythrush.so');
    assert.ok(key('PROGRAM_KEYPAIR').publicKey.equals(P), 'Program key mismatch');
    const bin = fs.readFileSync(so);
    assert.equal(bin.readUInt32LE(48), 3, 'Expected SBPF v3');
    e.binary = { bytes: bin.length, sha256: sha(bin) }; e.deployment = 'started'; save();
    const r = spawnSync('solana', ['program', 'deploy', so, '--program-id', env.PROGRAM_KEYPAIR,
      '--keypair', env.ADMIN_KEYPAIR, '--url', L.RPC, '--max-len', String(bin.length), '--output', 'json'],
      { encoding: 'utf8', maxBuffer: 4194304 });
    if (r.status !== 0) throw Error('Deploy failed: ' + clean(String(r.stderr || r.stdout).split('\n').filter(s => /error|failed|insufficient/i.test(s)).join(' | ')));
    let sig; try { sig = JSON.parse(r.stdout).signature; } catch {}
    sig ??= String(r.stdout).match(/[1-9A-HJ-NP-Za-km-z]{80,90}/)?.[0];
    if (sig) { const row = { network: 'L1', name: 'deploy', signature: sig, status: 'pending', submittedAt: Date.now() }; e.steps.push(row); save(); await status(row); }
    await poll('program executable', async () => (await l1.getAccountInfo(P))?.executable);
    e.deployment = 'deployed'; save();
  } else if (!e.deployment) { e.deployment = 'already deployed'; save(); }

  await send('L1', 'initialize_match', ix([K(a, true, true), K(game, false, true), K(SystemProgram.programId)],
    ixData('initialize_match', u32(matchId), u32(seed), 3)));
  await send('L1', 'open_pack', ix([K(a, true, true), K(book, false, true), K(SystemProgram.programId)], ixData('open_pack')));
  await send('L1', 'delegate_match', delegateIx(game, 'delegate_match', ixData('delegate_match', u32(matchId))));
  await send('L1', 'delegate_pack', delegateIx(book, 'delegate_pack', ixData('delegate_pack')));
  e.erClone = await poll('ER clones', async () => {
    const g = await read(er, game, L.match), b = await read(er, book, L.pack);
    return g?.owner === L.PROGRAM && b?.owner === L.PROGRAM && { game: g, book: b };
  }); save();

  // VRF pack request on the ER (callback is a separate oracle transaction)
  await send('ER', 'request_pack', ix([K(a, true, true), K(book, false, true), K(QUEUE, false, true),
    K(identity), K(VRF), K(SLOT_HASHES), K(SystemProgram.programId)], ixData('request_pack')));
  async function vrfPoll(n) {
    for (let i = 0; i < n; i++) {
      const b = await read(er, book, L.pack);
      if (b && b.fields.pending === 0 && b.fields.pulls > 0) return b;
      await wait(2000);
    }
    return null;
  }
  e.vrf = e.vrf || await vrfPoll(45);
  if (e.vrf) {
    const sigs = await er.getSignaturesForAddress(book, { limit: 10 }, 'confirmed');
    e.vrfSignatures = sigs.map(s => ({ signature: s.signature, slot: s.slot, err: s.err }));
    console.log('VRF callback landed', JSON.stringify(e.vrf.fields));
  } else console.log('VRF callback not yet seen; continuing match, will re-poll');
  save();

  // Draft: 35s ER clock. Contention is deliberate: both seats buy Xuanwu (10).
  await send('ER', 'start_draft', ix([K(a, true), K(game, false, true)], ixData('start_draft')));
  const buys = [
    [0, 3, 0], [1, 0, 0], [0, 10, 1], [1, 10, 1], [0, 12, 2], [1, 7, 2],
    [0, 19, 3], [1, 5, 3], [0, 3, 0],
  ];
  for (const [i, [s, id, slot]] of buys.entries())
    await send('ER', 'buy_' + i + '_s' + s + '_id' + id, ix([K(a, true), K(game, false, true)], ixData('buy', s, id, slot)));
  await send('ER', 'ember_0', ix([K(a, true), K(game, false, true)], ixData('ember', 0)));
  e.afterDraft = await read(er, game, L.match); save();
  console.log('draft', JSON.stringify(e.afterDraft.fields));
  await send('ER', 'lock', ix([K(a, true), K(game, false, true)], ixData('lock')));

  const ULT_COST = [4,4,4,4,4,5,4,5,4,4,4,5,4,4,4,5,4,4,4,5,4,4];
  for (let beat = 0; beat < 12; beat++) {
    const g = (await read(er, game, L.match)).fields;
    if (g.phase === 3) break;
    assert.equal(g.beat, beat, 'beat drift');
    for (const s of [0, 1]) {
      if (find('order_' + beat + '_' + s)) continue;
      const k = s * 4 + (beat % 4);
      let kind = 0;
      if (g.hp[k] === 0) kind = 4;
      else if (beat >= 8 && !g.used[k] && g.energy[k] >= ULT_COST[g.team[k]]) kind = 3;
      else if (beat < 4 && g.cd[k] === 0) kind = 2;
      else if (beat === 5 && s === 1) kind = 1;
      await send('ER', 'order_' + beat + '_' + s, ix([K(a, true), K(game, false, true)],
        ixData('submit_order', s, kind, beat % 3 === 2 ? 1 : 0)));
    }
    await send('ER', 'resolve_' + beat, ix([K(a, true), K(game, false, true)], ixData('resolve_beat')));
    const after = await read(er, game, L.match);
    console.log('beat', beat, 'first', after.fields.last_first, 'speeds', after.fields.last_speed,
      'hp', after.fields.hp, 'gate', after.fields.gate);
  }
  e.erFinal = await read(er, game, L.match); save();
  assert.equal(e.erFinal.fields.phase, 3, 'match not final');

  if (!e.vrf) { e.vrf = await vrfPoll(60); if (e.vrf) {
    const sigs = await er.getSignaturesForAddress(book, { limit: 10 }, 'confirmed');
    e.vrfSignatures = sigs.map(s => ({ signature: s.signature, slot: s.slot, err: s.err }));
  } save(); }
  if (e.vrf) {
    await send('ER', 'credit_pack', ix([K(a, true), K(game), K(book, false, true)], ixData('credit_pack')));
    await send('ER', 'settle_pack', ix([K(a, true, true), K(book, false, true), K(MAGIC), K(CONTEXT, false, true)], ixData('settle_pack')));
    e.bookL1 = await poll('pack back on L1', async () => {
      const b = await read(l1, book, L.pack); return b?.owner === L.PROGRAM && b.fields.pulls > 0 && b;
    }); save();
  }
  await send('ER', 'commit_match', ix([K(a, true, true), K(game, false, true), K(MAGIC), K(CONTEXT, false, true)], ixData('commit_match')));
  e.committed = await poll('L1 hash after commit', async () => {
    const g = await read(l1, game, L.match); return g?.sha256 === e.erFinal.sha256 && g;
  }); save();
  await send('ER', 'undelegate_match', ix([K(a, true, true), K(game, false, true), K(MAGIC), K(CONTEXT, false, true)], ixData('undelegate_match')));
  e.l1Final = await poll('match back on L1', async () => {
    const g = await read(l1, game, L.match);
    return g?.owner === L.PROGRAM && g.sha256 === e.erFinal.sha256 && g;
  }); save();
  await send('L1', 'seal_keeper', ix([K(a, true, true), K(game), K(keeperPda, false, true), K(SystemProgram.programId)],
    ixData('seal_keeper', 3)));
  e.keeper = await poll('keeper', async () => {
    const k = await read(l1, keeperPda, L.keeper); return k?.owner === L.PROGRAM && k;
  });
  e.balanceAfter = await l1.getBalance(a);
  e.status = e.vrf ? 'verified' : 'er-verified-vrf-pending';
  e.finishedAt = new Date().toISOString(); save();
  console.log('DONE', e.status, JSON.stringify({ final: e.l1Final.fields, keeper: e.keeper.fields, book: e.bookL1?.fields }, null, 1));
}
run().catch(x => { console.error('FATAL', clean(x.stack || x)); process.exitCode = 1; });
