'use strict'
// Offline contract from inputs/chain-live-2026-12-16/UI-INTERFACE.md.
// layout.js is an unchanged copy of that handoff's client/layout.js.
const Connection = (() => {
  const layout = typeof module==='undefined' ? Layout : require('./layout')
  function freeze(value) {
    if(value && typeof value==='object') {
      for(const field of Object.values(value))freeze(field)
      Object.freeze(value)
    }
    return value
  }

  // Current play has no signing bridge. Only future ER confirmation AND
  // readback of this match's own actions could change its mode.
  const status = Object.freeze({ER:'PENDING', VRF:'PENDING'})
  const current = Object.freeze({mode:'DEMO', ...status, bridge:'PENDING'})
  async function request(service,input) {
    if(!Object.hasOwn(status,service) || !input || typeof input !== 'object')
      return {state:'FAILED',error:'Invalid local request'}
    return {service,state:status[service],reason:'Offline demo'}
  }

  // Each decoder returns the exact account fields, including history_hash.
  // Match.phase 0 setup / 1 draft / 2 battle / 3 final. winner 255 unset.
  // team[side*4+slot] 255 empty. order_kind 255 unset, then 0..4 in order
  // Strike, Guard, Skill, Ultimate, Pass. Use ER Clock for all deadlines.
  const contract = freeze({
    program:layout.PROGRAM, L1:layout.RPC, ER:layout.ER,
    Match:{seeds:['match','admin','match_id u32le'],bytes:256,decode:layout.match},
    PackBook:{seeds:['pack','player'],bytes:185,decode:layout.pack},
    Keeper:{seeds:['keeper','match_pda','match_id u32le'],bytes:111,decode:layout.keeper}
  })
  // Future bridge order, with signing kept outside this client:
  // L1 initialize_match(match_id, seed, bond) -> open_pack (first use) ->
  // delegate_match(match_id) + delegate_pack. Wait for both ER owners = program.
  // ER request_pack -> block while pending. Read last/last_ticket only after
  // pending == 0 AND pulls increases. At misses == 3 only choose_core(id), tier >= 2.
  // ER start_draft (35s) -> buy(side,id,slot) / sell(side,slot) / swap_slots(side,a,b)
  // / ember(side) -> lock when both have four. Use authoritative prices.
  // ER submit_order(side,kind,hold) twice per beat (30s) -> resolve_beat ->
  // read last_first, last_speed, hp, gate, winner. On disconnect pause and
  // reread. Do not substitute local skill state or simulate a server result.
  // ER credit_pack -> settle_pack -> commit_match -> wait for matching L1 hash
  // -> undelegate_match -> L1 seal_keeper(id). Increment match_id next time
  // and redelegate PackBook after settlement.

  // Public archive only. Values from evidence.json, independent check.json
  // and STATUS.md. The oracle callback is separate from the ER step count.
  const verified = freeze({
    label:'ER VERIFIED · VRF VERIFIED', network:'devnet', date:'2026-12-16',
    program:layout.PROGRAM,
    match:{
      pda:'GL69bMVtoamGvLkoAhR64AGaAuuiUBHEWpBEy3ssXNod',
      match_id:1,
      phase:3,
      beat:12,
      seq:24,
      winner:0,
      gate:[100,100],
      hp:[65,129,75,60,65,108,58,76],
      history_hash:'57db1885ec6b060d60806b7b07d9ef8d4e73465b950689de464266edf0ed1204',
    },
    pack:{
      pda:'BtoBLycx8HvtaXYDUHhy1z5BE5d3oNF5YrnN1NqbhsqP',
      last:20,
      last_ticket:2170,
      pending:0,
      pulls:1,
      seals:4,
    },
    keeper:{
      pda:'8F7GjPUCaVgdYDKgxcCcFszzcR3t9UC1cDhGbvURTx6E',
      id:3,
      stars:2,
      result:0,
    },
    matchSha:'4663b3643cf33b292d2e6c9cd9ba504d11e3081cb24098e3f499f5b3d31c1762',
    transactions:{L1:6,ER:53,vrfCallback:1},
    tickets:2310,
    explorer:{
      program:'https://explorer.solana.com/address/Cjitf8v7LWiREmkSLoyg249PCQXS56MtwXKEep2NzejX?cluster=devnet',
      deploy:'https://explorer.solana.com/tx/TSWWhJhoWroawmMfeq4f286TH5Ma9SJbQ1w9i67t6kiptxUSKD7aRJydQdrmjV6U61KkMr5EJgvjAhR5NSFEHXo?cluster=devnet',
      seal_keeper:'https://explorer.solana.com/tx/26ENNiMPaXxEiF4yMRgFhythjD7YqgDefSUWPmzVSk7h4pEoXzHvexb4b8cJunPmqVnC3AZfSuuyjE7dcaXUXQud?cluster=devnet',
    },
    signatures:[
      {name:'deploy',network:'L1',slot:533571232,signature:'TSWWhJhoWroawmMfeq4f286TH5Ma9SJbQ1w9i67t6kiptxUSKD7aRJydQdrmjV6U61KkMr5EJgvjAhR5NSFEHXo'},
      {name:'initialize_match',network:'L1',slot:533571275,signature:'LB8SiGFdjA1cZ4HBvappkQu5TXpg3qJ6kdmtKisYLrspnScKjTRtZXBY9AFedxuRuEp1W6WARX5ZwohskDq7ZL8'},
      {name:'open_pack',network:'L1',slot:533571280,signature:'2WTXVz2KZX2F94eDrffkujXQQA9dsK1FNUPLMb62RzueLZdtzdGWn3ycnaaFPd1FUfof9fJ2xR619NnrDks3Hiak'},
      {name:'delegate_match',network:'L1',slot:533571284,signature:'5xTUf7nKLRrZu7fVCT8aaY432vKM5CsbijvPyUTdWKjqUfWU4CiPNutQJ2Qs4yrCncLeEmQ2ZSXG74wcPLJoagvT'},
      {name:'delegate_pack',network:'L1',slot:533571289,signature:'5ctSrVNM9VjwiRMegwYWxDuyVmj161ufr5r36vbTxCR9rAPnE83JQZN5rJrXC3yDB6fN4HUzPRuBLmipSKpJmWp2'},
      {name:'request_pack',network:'ER',slot:1341622826,signature:'voGhSRntfiYRYewjH2zPaxuQsLeDvpRhiqLnsTnCrZT9tPdiMygbqhndRcNhE1J6XHh6SeTksG6JvJ1346gkscJ'},
      {name:'VRF callback',network:'ER',slot:1341622845,signature:'4CXwKGCzdhzbtXYaRpAQLFxM8NGMUGaPHTbGFVnu7ywwi4fKQXwYG6U6UZ2dfyphXCvgECBwHBKCuNvRYkqs5kzK'},
      {name:'start_draft',network:'ER',slot:1341622949,signature:'371fBFVnfv3PMAZZQVA2evD5Foh6Mdk1n5RhL747z5QW948MBfuKcdduHt8hnjUxCmJyEiqZrVMJxgMiKA1vJQjJ'},
      {name:'lock',network:'ER',slot:1341623765,signature:'2Gk5BvSgr5axyPuAJW7eSLA5KVTMWGGqqyuTCmGnrVcVsgnKj9P3VRw2ajSkez3DKGRWRDhZMZ5Eaxqudu4tcwby'},
      {name:'resolve_11',network:'ER',slot:1341626900,signature:'3Xw7s6y5UmLFQWiYz988qo9vJ94X9WGTDJAC7RgtAGsMJsXWAU4Yw6KixXn7D8uAfbnnVzY5YrxXEezPGkCGnb1f'},
      {name:'credit_pack',network:'ER',slot:1341627020,signature:'34cAN2sag7x8xxawDAsRZR8dgVL451BVTDQp3FjRkqo9KwGD2UEmbdxj1fVwJqNu2brRYy3VhDok6MDe78JxraJJ'},
      {name:'settle_pack',network:'ER',slot:1341627092,signature:'2WS7bfokkdV4qcD16S3qaqu8Lr2CXKUxWZ1cwMHuFoe6xgWS3TaPcFzLmczPgCkh4Lg3U3qP64oiEK668tr3ds7B'},
      {name:'commit_match',network:'ER',slot:1341627468,signature:'5RYSFrSwsrELxkVJM3RcUAfzb85W4bgypp5NiUupud9hrNBBSFFtZ8GGWEgr784985NU8SYyf3PKDFL8f1YRA4BK'},
      {name:'undelegate_match',network:'ER',slot:1341627843,signature:'2K27U1bitk3zN3uP3PheAVrPiqUGJrRrpzXiTGtk62FEZUgoUL7KAtmSJihJg8scJwc17x2LVT7qchLuXtngYWpe'},
      {name:'seal_keeper',network:'L1',slot:533571540,signature:'26ENNiMPaXxEiF4yMRgFhythjD7YqgDefSUWPmzVSk7h4pEoXzHvexb4b8cJunPmqVnC3AZfSuuyjE7dcaXUXQud'},
    ]
  })

  const v2=typeof module==='undefined'?SessionBridge:require('./v2/bridge')
  return Object.freeze({status,current,contract,verified,request,v2,
    submitOrder:order=>request('ER',order),requestDraw:draw=>request('VRF',draw)})
})()
if(typeof module!=='undefined') module.exports=Connection
