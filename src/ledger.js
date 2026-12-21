'use strict';
// The public ID is the zero-based colexicographic rank. Slots never change identity.
const Echo=(()=>{
  const size=18,N=choose(size,4), cap=10;
  const valid=id=>Number.isInteger(id)&&id>=0&&id<size;
  function choose(n,k){
    if(n<k)return 0;
    let x=1;
    for(let i=1;i<=k;i++)x=x*(n-i+1)/i;
    return x
  }
  function rank(ids){
    if(ids.length!==4||!ids.every(valid)||new Set(ids).size!==4)throw Error('Need four distinct beasts');
    return [...ids].sort((a,b)=>a-b).reduce((n,id,i)=>n+choose(id,i+1),0)
  }
  function unrank(n){
    if(!Number.isInteger(n)||n<0||n>=N)throw Error('Unknown fingerprint');
    const ids=[];
    for(let k=4,j=size-1;k;k--,j--){
      while(choose(j,k)>n)j--;
      ids.unshift(j);n-=choose(j,k);
    }
    return ids
  }
  const zeros=n=>Array(n).fill(0);
  const blank=()=>({counts:zeros(N),heat:zeros(size),picks:zeros(size),wins:zeros(size),seeded:false});
  // Integer eighths. At a steady 100% pick rate heat saturates at 25.
  const league=h=>Math.min(2,Math.floor(h/7)-1);
  const tax=n=>Math.min(cap,Math.min(n,3)+Math.floor(n/32));
  function mark(book,ids,won){
    const k=rank(ids);
    book.counts[k]=Math.min(65535,book.counts[k]+1);
    for(let j=0;j<size;j++){
      const pick=ids.includes(j);
      book.heat[j]=Math.floor(7*book.heat[j]/8)+(pick?4:0);
      if(pick){
        book.picks[j]=Math.min(65535,book.picks[j]+1);
        if(won)book.wins[j]=Math.min(65535,book.wins[j]+1)
      }
    }
  }
  const featured=[0,1,7,5];
  function seed(){
    const b=blank();b.seeded=true;
    for(let i=0;i<112;i++){
      mark(b,[[3,4,6,9],[2,5,8,11],[0,3,7,10]][i%3],i%4===1);
      mark(b,featured,i%4!==1);mark(b,featured,i%2===0)
    }
    return b
  }
  function hot(book){
    const peak=Math.max(...book.counts);
    if(!peak)return featured.slice();
    const team=unrank(book.counts.indexOf(peak));
    const priority=[0,10,1,4,3,2,8,11,7,6,9,14,13,16,12,15,17,5];
    return team.sort((a,b)=>priority.indexOf(a)-priority.indexOf(b))
  }
  const key='unsolved.league.v2';
  function check(b){
    for(const [k,n,max] of [['counts',N,65535],['heat',size,25],['picks',size,65535],['wins',size,65535]]){
      if(!Array.isArray(b?.[k])||b[k].length!==n||!b[k].every(v=>Number.isInteger(v)&&v>=0&&v<=max))throw Error('Invalid league '+k)
    }
    if(typeof b.seeded!=='boolean'||b.wins.some((v,i)=>v>b.picks[i]))throw Error('Invalid league');
    return b
  }
  function read(storage){
    const raw=storage.getItem(key);
    if(raw!==null)return check(JSON.parse(raw));
    // Colex keeps every old rank in place. Never overwrite a user's v1 save.
    const previous=storage.getItem('unsolved.league.v1');
    if(previous===null)return seed();
    const b=JSON.parse(previous);
    for(const field of ['counts','heat','picks','wins']){
      const counts=field==='counts';
      if(!Array.isArray(b?.[field])||b[field].length!==(counts?choose(12,4):12))throw Error('Invalid legacy league');
      b[field].push(...zeros((counts?N:size)-b[field].length))
    }
    return check(b)
  }
  function write(storage,b,expected){
    if(expected&&JSON.stringify(read(storage))!==JSON.stringify(expected))throw Error('League changed in another tab');
    const raw=JSON.stringify(check(b));storage.setItem(key,raw);
    if(JSON.stringify(read(storage))!==raw)throw Error('League save failed')
  }
  return {N,size,cap,rank,unrank,blank,seed,check,read,write,mark,tax,league,hot};
})();
if(typeof module!=='undefined')module.exports=Echo;
