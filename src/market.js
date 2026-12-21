'use strict';
const Tape = (() => {
  const mints = {
    SOL:'So11111111111111111111111111111111111111112',
    JUP:'JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN',
    BONK:'DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263',
    RAY:'4k3Dyjzvzp8eMZWUXbBCjEvwSkkk59S5iCNLY3QrkX6R',
    PYTH:'HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3',
    ORCA:'orcaEKTdK7LKz57vaAYr9QeNsVEPfiu6QeMU1kektZE'
  };
  const usdc='EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v';
  const api='https://api.dexscreener.com/latest/dex/';
  const sources = ['SOL','JUP','BONK','RAY','PYTH','WIF','ORCA'].map(symbol => ({
    file: symbol==='SOL'?'sol-pairs.json':'search-'+symbol+'.json',
    url: api+(symbol==='SOL'?'tokens/'+mints.SOL:'search?q='+symbol)
  }));
  const q = (sorted, p) => {
    const k=(sorted.length-1)*p, lo=Math.floor(k);
    return sorted[lo]+(sorted[Math.ceil(k)]-sorted[lo])*(k-lo);
  };
  async function digest(data) {
    const bytes=typeof data==='string'?new TextEncoder().encode(data):data;
    return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
  }
  function arenaFor(row){
    const {pressure,turnover,change}=row.bands;
    return pressure.tier===2 || (change.tier===0 && pressure.value>.5)?0:
      turnover.tier===2 && change.tier>=1?1:2;
  }
  // All players on this edition share the frozen data. Select a real row by UTC day.
  function daily(snapshot,day=new Date().toISOString().slice(0,10)){
    const time=Date.parse(day+'T00:00:00Z');
    if(!Number.isFinite(time)||new Date(time).toISOString().slice(0,10)!==day)throw Error('Invalid UTC day');
    const seed=(parseInt(snapshot.hash.slice(0,8),16)^Math.floor(time/86400000))>>>0;
    const anchor=seed%snapshot.rows.length;
    return {seed,day,anchor,arena:arenaFor(snapshot.rows[anchor]),hash:snapshot.hash}
  }
  async function distill(pages,fetchedAt){
    if(pages.length!==sources.length || !Number.isFinite(Date.parse(fetchedAt))) throw Error('Incomplete capture');
    const counts={raw:0,otherChain:0,offList:0,incomplete:0,thin:0,duplicate:0,accepted:0};
    const rows=[], seen=new Set();
    const provenance=pages.map(({pairs},i)=>{
      if(!Array.isArray(pairs)||!pairs.length)throw Error('Empty source');
      let accepted=0;
      for(const p of pairs){
        counts.raw++;
        if(p?.chainId!=='solana'){counts.otherChain++;continue}
        const symbol=Object.keys(mints).find(k=>mints[k]===p.baseToken?.address);
        if(!symbol||p.quoteToken?.address!==usdc){counts.offList++;continue}
        const liquidity=p.liquidity?.usd,volume=p.volume?.h24,change=p.priceChange?.h24;
        const {buys,sells}=p.txns?.h24??{};
        if(![liquidity,volume,change].every(Number.isFinite)||volume<0||
          ![buys,sells].every(n=>Number.isSafeInteger(n)&&n>=0)||!buys&&!sells||
          !/^[A-Za-z0-9]{30,45}$/.test(p.pairAddress)||!/^https:\/\/dexscreener\.com\/solana\/[a-zA-Z0-9]+$/.test(p.url)){
          counts.incomplete++;continue
        }
        if(liquidity<100000){counts.thin++;continue}
        if(seen.has(p.pairAddress)){counts.duplicate++;continue}
        seen.add(p.pairAddress);accepted++;counts.accepted++;
        rows.push({source:i,pair:p.pairAddress,url:p.url,symbol,liquidity,volume,change,buys,sells,
          turnover:volume/liquidity,pressure:sells/(buys+sells),bands:{}});
      }
      return {...sources[i],raw:pairs.length,accepted};
    });
    rows.sort((a,b)=>b.liquidity-a.liquidity || (a.pair<b.pair?-1:1));
    if(rows.length<5||!rows.some(p=>p.symbol==='SOL'))throw Error('Insufficient SOL coverage');
    const cuts={};
    for(const key of ['liquidity','volume','turnover','pressure','change']){
      const values=rows.map(r=>r[key]).sort((a,b)=>a-b);
      const low=q(values,.1),high=q(values,.9);
      const clipped=values.map(v=>Math.min(high,Math.max(low,v)));
      const a=q(clipped,1/3), b=q(clipped,2/3);
      cuts[key]=[low,a,b,high];
      for(const row of rows){
        const v=Math.min(high,Math.max(low,row[key]));
        row.bands[key]={value:v,tier:v<a?0:v>b?2:1};
      }
    }
    const anchor=rows.findIndex(r=>r.symbol==='SOL');
    const arena=arenaFor(rows[anchor]);
    const payload={version:1,fetchedAt,provenance,counts,cuts,rows,anchor,arena};
    return {...payload,hash:await digest(JSON.stringify(payload))};
  }
  async function live(get=fetch,timeout=1800){
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),timeout);
    try{
      const pages=await Promise.all(sources.map(async ({url})=>{
        const res=await get(url,{signal:controller.signal,cache:'no-store',credentials:'omit'});
        if(!res.ok)throw Error('Market HTTP '+res.status);
        return res.json();
      }));
      return await distill(pages,new Date().toISOString());
    }finally{clearTimeout(timer);controller.abort()}
  }
  return {mints,usdc,sources,q,digest,distill,live,daily,arenaFor};
})();
if(typeof module!=='undefined')module.exports=Tape;
