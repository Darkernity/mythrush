'use strict'
// A read-only match record. No access to the local archive, wallet or RPC.
function historicalProof({icon,print}) {
  const {verified:v,contract}=Connection
  const {match,pack,keeper,transactions:tx}=v
  const link=(key,label)=>`<a href="${v.explorer[key]}" target="_blank" rel="noopener noreferrer"
    aria-label="${label} on Solana Explorer (opens in a new tab)">${label}${icon('external')}</a>`
  const field=(name,value)=>`<dt>${name}</dt><dd><code>${value}</code></dd>`
  const signature=({name,network,slot,signature})=>field(`${name} <span>${network} · Slot ${slot}</span>`,signature)
  return `<details id="historical">
    <summary>Historical · v1 Match 1 · ${v.date}</summary>
    <p>${v.label} · ${v.network}</p>
      <p class="proofResult">Side ${match.winner} won after ${match.beat} beats · ${match.seq} orders</p>
      <div class="proofRewards">
        <figure>
          ${print(pack.last)}
          <figcaption><small>VRF draw · #${pack.last}</small>
            <h3>${Rush.short(pack.last)}</h3>
            <strong>${Blitz.C[pack.last].tier}</strong>
            <p>Ticket ${pack.last_ticket} / ${v.tickets}</p>
          </figcaption>
        </figure>
        <div class="proofDivider">${icon('spark')}</div>
        <figure>
          ${print(keeper.id)}
          <figcaption><small>L1 Keeper · #${keeper.id}</small>
            <h3>${Rush.short(keeper.id)}</h3>
            <strong>${keeper.stars} stars</strong>
            <p>Result ${keeper.result}</p>
          </figcaption>
        </figure>
      </div>
      <p class="proofTotals">${tx.L1} L1 + ${tx.ER} ER transactions · ${tx.vrfCallback} VRF callback</p>
      <p class="proofCheck">This scripted match passed an independent check. One operator signed for both seats.</p>
      <nav aria-label="Solana Explorer on devnet" class="proofLinks">
        <small>Solana Explorer</small>
        ${link('program','Program')}${link('deploy','Deployment')}${link('seal_keeper','Keeper issuance')}
      </nav>
      <details id="accounts">
        <summary>Accounts &amp; final state</summary>
        <dl>
          ${field('Program',v.program)}
          ${field('Match PDA',match.pda)}
          ${field('PackBook PDA',pack.pda)}
          ${field('Keeper PDA',keeper.pda)}
          ${field('Match SHA-256 · ER and L1',v.matchSha)}
          ${field('History hash · Match and Keeper',match.history_hash)}
        </dl>
        <p>Final gate [${match.gate.join(', ')}] <span class="proofHP">HP [${match.hp.join(', ')}]</span></p>
        <p>PackBook · ${pack.pulls} pull · ${pack.seals} seals · pending = ${pack.pending}</p>
      </details>
      <details id="signatures">
        <summary>Key transaction signatures</summary>
        <p>Solana Explorer covers L1. Look up ER signatures through the MagicBlock devnet RPC at <code>${contract.ER}</code>.</p>
        <dl>${v.signatures.map(signature).join('')}</dl>
      </details>
  </details>`
}

function devnetProof({icon,print,gold}){
  const v=Match2Proof
  const link=(type,key,label)=>`<a href="https://explorer.solana.com/${type}/${key}?cluster=devnet" rel="noopener noreferrer" target="_blank">${label}${icon('external')}</a>`
  const field=(label,value)=>`<dt>${label}</dt><dd><code>${value}</code></dd>`
  const prints=v.prints.map(hex=>{
    const p=MR2.decode(MR2.bytes(hex,12)),carry=hex===v.card
    return `<figure class="${carry?'kept':''}" style="--inkTone:${Metal.tones[p.tier]}">
      <small>#${p.serial} · ${MR2.tiers[p.tier]} · Q${p.q}</small>
      ${print(p.id)}
      <figcaption>${Rush.short(p.id)}${carry?' · '+v.stars+'★ Keeper':''}</figcaption>
      <code>${hex}</code>
    </figure>`
  }).join('')
  return `<section class="proof scroll" aria-labelledby="proofHeading">
    <div class="proofPage">
      <div class="ornament">${icon('crest')}</div>
      <div class="proofMeta">Solana Devnet · v2 Match 2 · 16 Dec 2026</div>
      <h2 id="proofHeading" tabindex="-1">Verified Devnet Proof</h2>
      <p class="proofTotals">${v.counts.L1} L1 · ${v.counts.ER} ER · ${v.counts.callback} VRF callbacks · ${v.beat} beats</p>
      <p class="proofCheck">Player ${v.scores[0]} — ${v.scores[1]} Counter BOT · ${v.clicks} browser clicks · ${['Player won','Counter BOT won','Draw'][v.winner]}</p>
      <div class="printLedger" aria-label="MagicBlock VRF prints">${prints}</div>
      <nav class="proofLinks v2Links" aria-label="Solana Explorer accounts">
        ${link('address',v.program,'Program')}${link('address',v.programData,'ProgramData')}
        ${link('address',v.game,'Match PDA')}${link('address',v.keeper,'Keeper PDA')}
      </nav>
      <nav class="proofLinks v2Links" aria-label="Solana Explorer L1 activity">
        ${v.transactions.length?v.transactions.map(t=>link('tx',t.signature,t.name)).join(''):
          v.blocks.map(b=>link('block',b.slot,b.name+' block')).join('')}
      </nav>
      ${v.transactions.length?'':'<p class="proofCheck">Recorded summary · Keeper print only · L1 links open the recorded blocks.</p>'}
      <p class="proofHistory"><small>history_hash · Match and Keeper</small><code>${v.history}</code></p>
      <details id="readback">
        <summary>Match 2 accounts and verification</summary>
        <dl>${field('Program',v.program)}${field('ProgramData',v.programData)}
          ${field('Match PDA',v.game)}${field('Keeper PDA',v.keeper)}
          ${field('Match SHA-256 · ER, commit and finalized L1',v.matchSha)}
          ${v.transactions.map(t=>field(t.name+' · L1 slot '+t.slot,t.signature)).join('')}</dl>
        <p>Query ER transactions with getTransaction at <code>https://devnet-as.magicblock.app</code>.</p>
        <dl>${v.callbacks.map((t,i)=>field('VRF callback #'+(i+1)+' · ER slot '+t.slot,t.signature)).join('')}</dl>
      </details>
      ${historicalProof({icon,print})}
    </div>
  </section><div class="proofBack">${gold('home','Back to title')}</div>`
}
