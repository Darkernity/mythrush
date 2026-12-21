'use strict'
// Reads a supplied historical callback. No transport or transaction signing.
const {v2,verified}=require('../adapter')
const prev=require('../instance-sample/evidence/devnet-preview.json')
const S=require('./session'),A=require('assert/strict')
const ctx={source:0,serial:prev.example.serial,misses:0}
const preview=v2.preview(prev.example.seed,ctx)
A.equal(preview.record,prev.example.record)
const plan={
  mode:'PENDING · unsigned · no network',
  match1:{program:verified.program,keeper:require('../../inputs/chain-live-2026-12-16/check.json').keeper.history_hash,legacy:prev.legacy,write:false},
  preview:{...preview,ownership:false,seed:prev.example.seed,ctx},
  requires:['New program ID and IDL','Scoped callback verification','Two independently authorized seats','L1 settlement readback'],
  accounts:[
    ['MatchV2','match_v2 / authority / fresh_id',4096],['MarketV2','market_v2 / match',3072],
    ['BenchV2','bench_v2 / match',6368],['IntentV2','intent_v2 / match / seat',1024],
    ['PackBookV2','book_v2 / owner',512],['ReceiptPageV2','page_v2 / book / serial_page',9632],
    ['KeeperV2','keeper_v2 / match / winner',512]],
  session:{program:null,match:null,scope:null,seat:null,expires:null,allow:v2.operations,head:null,seq:0},
  sequence:['Verify owner, unused PDA and capacity','Lock serial, misses, receipt page and request nonce',
  'One authorized VRF callback to issue print or refund exhausted entropy','Read receipt and rederive',
  'Lock carried serials before a separate opening VRF','Delegate match, market, bench and intent accounts',
  'Buy and fuse by index, verify prices, seal reads and moves, settle relic and intervention once',
  'Commit to L1, compare history head and instance keys, then seal KeeperV2'],
  rules:v2.rules
}
A.equal(plan.match1.keeper,verified.match.history_hash)
console.log(JSON.stringify(plan,null,2))
