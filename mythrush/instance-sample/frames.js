'use strict'
// All metalwork is outside the 240 x 320 print box. SVG is painted behind the image.
// Geometry uses the same axes for a tiny battlefield card and the single reveal.
const Metal = (() => {
  const tones = ['#8fe6cf', '#77c8ff', '#eca0ff', '#ffd375']
  const defs = []
  const material = (name, stops, horizontal=false) => {
    defs.push(`<linearGradient id="${name}" x1="0" x2="${horizontal?1:0.26}" y1="0" y2="1">${stops.split(' ').map((c,i,a)=>`<stop offset="${i/(a.length-1)}" stop-color="#${c}"/>`).join('')}</linearGradient>`)
  }
  material('iron','ddf4ec 49636a 142a34 8aaeab 2b434a 99bdb7')
  material('silver','faffff 83b7da 344176 e9fdff 557fc6 202444',true)
  material('ice','efffff 57eeff 299bff 166dcb 0e2952')
  material('violet','ffeeff f274ff 813de9 330a69 c47afe',true)
  material('opal','fff4ff c991fa 573a9a e99aec fff6ea 8456b2 371546')
  material('sun','fffed7 fff78d ffb630 d96104 78310f')
  material('gold','fffaca f5ae32 833309 f6ba43 fffbd6 d58e24 7f3204 ffd55a')
  material('edge','753608 f5a12e fffbcb ffb42c fff7c0 ac540c 551409',true)
  material('dark','ffce75 9a510b 512009 2a1026 884716 642004')
  const pair = g => g+'<g transform="translate(240 0) scale(-1 1)">'+g+'</g>'
  const corners = g => pair(g)+'<g transform="translate(0 320) scale(1 -1)">'+pair(g)+'</g>'
  const gem = (x,y,w,h,fill) => `<g transform="translate(${x} ${y}) scale(${w/10} ${h/14})">
    <path d="M0-14 10 0 0 14-10 0Z" fill="url(#${fill})" stroke="#fffbdb" stroke-width="1"/>
    <path d="M0-14-10 0-3-1 0-7 4-1Z" fill="white" opacity=".83"/>
    <path d="M0 14-3-1-10 0ZM4-1 10 0 0 14Z" fill="#200e35" opacity=".42"/>
    <path d="M0-7 4-1 0 5-3-1Z" fill="#fff" opacity=".64"/></g>`
  const flare = (x,y,n) => `<g transform="translate(${x} ${y}) scale(${n})"><path d="M0-24 1.6-2 16 0 1.6 2 0 24-1.6 2-16 0-1.6-2Z" fill="#fffee2"/><circle r="2.7" fill="#fff"/></g>`
  const box = (n,r,metal,stroke) => `<rect x="-${n}" y="-${n}" width="${240+n*2}" height="${320+n*2}" rx="${r}" fill="#040819" stroke="url(#${metal})" stroke-width="${stroke}"/>`
  function reed() {
    return box(2,11,'iron',3)+corners(`
    <path d="M-4 28V7L6-4H28L7-1-1 7Z" fill="#8eb7ad"/>
    <path d="m0 0 6-4 7 1L2 1l-5 12-1-7Z" fill="url(#iron)" stroke="#a5cfc5"/>
    <circle cx="-2" cy="34" r="1.7" fill="#dcfff2"/>`)
  }
  function ice() {
    return box(6,14,'silver',3)+box(2,10,'ice',3)+corners(`
    <path d="M-7 72-12 45-12 4 4-12 45-12 74-7 25-5 2 3-5 25Z" fill="url(#silver)" stroke="#92dafa" stroke-width="1.3"/>
    <path d="M-7 58-9 6 6-9 58-7 9-5-5 9Z" fill="#103b78"/>
    <path d="M-7 62-7 9 9-7 62-7" fill="none" stroke="#85efff" stroke-width="2"/>
    <g transform="translate(-4 -4) rotate(-45)">${gem(0,0,8,12,'ice')}</g>`)
      +pair(`<path d="M-5 111-14 160-5 209-2 160Z" fill="url(#silver)" stroke="#8adaff"/>${gem(-8,160,4,15,'ice')}`)
      +`<path d="M65-4 105-11 120-21 135-11 175-4Z" fill="url(#silver)" stroke="#c8fbff"/>${gem(120,-12,8,12,'ice')}`
  }
  function amethyst() {
    return box(8,16,'violet',5)+box(4,12,'opal',3)+corners(`
      <path d="M-9 105Q-8 43-27 12L-13 19 -18-19 -1-10 24-19 49-10 18-5-4 10Z" fill="url(#opal)" stroke="#f0ccff"/>
      <path d="M-10 85-15 46-24 17-12 32-11 10Q-8 7 25-11L60-7 12-1-4 7Z" fill="url(#violet)"/>
      <path d="M-17-19-2-8-4 15-11 38-11 10Z" fill="url(#violet)" stroke="#f7dfff"/>
      <path d="M-23 18Q-11 38-10 63M-11-9-9 7-5-5Z" fill="#fdf0ff" stroke="#ffd4ff"/>
      <path d="M-13 75-8 88-13 109-15 91Z" fill="url(#opal)"/>${flare(-9,-7,.57)}`)
      +pair(`<path d="M-4 94Q-9 149-23 160Q-9 175-4 226L-3 160Z" fill="url(#opal)"/>${gem(-12,160,7,17,'violet')}`)
      +pair(`<path d="M118-4C86-9 65-8 46-27Q61-5 105-2Z" fill="url(#opal)" stroke="#f2c0ff"/>
        <path d="M112-5 92-31 96-12 75-18 91-7Z" fill="url(#violet)" stroke="#ffe6ff"/>`)
      +gem(120,-19,12,20,'violet')+gem(120,331,13,11,'violet')
  }
  function solar() {
    const engraving = Array.from({length:17},(_,i)=>`<path d="M-10 ${52+i*13}l3 5-3 5-3-5Z" fill="url(#gold)"/>`).join('')
    const feathers = Array.from({length:4},(_,i)=>`<path d="M${98+i*5} -9 Q${65+i*8} ${-15-i*6} ${22+16*i} ${-20-9*i} L${52+14*i} ${-8-i*4} 110 -4Z" fill="url(#edge)" stroke="#ffdd70" stroke-width=".8"/>`).join('')
    return box(11,15,'gold',7)+box(7,10,'dark',6)+box(3,10,'sun',4)+pair(engraving)+corners(`
    <path d="M-11 126Q-22 84-18 48L-27 57Q-20 36-25 17L-34-29-10-16 4-26 14-15 49-14 78-8 -7 9Z" fill="url(#gold)" stroke="#ffe69e" stroke-width="1"/>
    <path d="M-12 102-14 55-11 21-26-16-19 20-19 41-13 31Z" fill="url(#dark)"/>
    <path d="M-31-26-10-12 21-10 -5-2-13 23Z" fill="url(#edge)" stroke="#ffe983"/>
    <path d="M-31-27-13-5-14 16Z" fill="#fff2b6"/>
    <path d="M-18 34-7 62-9 32 8-8 46-7 26-15-3-12-11 6Z" fill="url(#edge)" stroke="#ffce76"/>
    <path d="M-11 88Q-6 63-30 13Q-10 37-9 62L-8 86Z" fill="url(#sun)" stroke="#ffe693"/>
    <g transform="translate(-7 -7) rotate(-45)">${gem(0,0,8,12,'sun')}</g>
    ${flare(-12,-10,.94)}${flare(-10,77,.36)}`)
      +pair(`<path d="M-7 108Q-11 149-29 160Q-11 171-7 212L-1 160Z" fill="url(#edge)" stroke="#fff08b"/>
        <path d="M-9 135-21 160-9 185-4 160Z" fill="#893211"/>${gem(-13,160,6,15,'sun')}${flare(-19,160,.67)}
        ${feathers}<path d="M120-1Q88-19 93-49Q103-25 120-30Z" fill="url(#gold)" stroke="#fff497"/>
        <path d="M120 322Q74 324 31 343Q64 339 117 334Z" fill="url(#edge)" stroke="#ffd66c"/>
        <path d="m113 331-39 15 18-14-32 5 48-14Z" fill="url(#gold)" stroke="#ffedac"/>`)
      +`<path d="M120-61 142-24 120-1 98-24Z" fill="url(#dark)" stroke="#ffe99c" stroke-width="2"/>
        ${gem(120,-30,15,25,'sun')}${flare(120,-39,.94)}${flare(66,-20,.52)}
        <path d="M91 322 120 357 149 322Z" fill="url(#edge)" stroke="#fff3b0"/>${gem(120,336,10,14,'sun')}${flare(120,334,.6)}`
  }
  const ornaments = [reed(),ice(),amethyst(),solar()]
  const sparks = Array.from({length:32},(_,i)=>{
    const x = -35 + (i*59%310), y = i%2===0 ? -8-(i*31%59) : 336+(5*i%17)
    return `<path d="M${x} ${y}l${1+i%3} -${2+i%4} 1 5-2 2Z" fill="${i%3?'#ffbd29':'#fffada'}"/>`
  }).join('')
  function mount() {
    document.body.insertAdjacentHTML('afterbegin',`<svg class="defs" aria-hidden="true"><defs>${defs.join('')}
      ${ornaments.map((g,i)=>`<g id="frame${i}">${g}</g>`).join('')}<g id="sparks">${sparks}</g></defs></svg>`)
  }
  function card(u, size='',base='../../') {
    const c=MR2.templates[u.id], r=u.tier
    return `<span class="print t${r} ${size}" style="--shape:${c.width}/${c.height}">
      <span class="aura" aria-hidden="true"></span>
      <svg class="rim" viewBox="0 0 240 320" preserveAspectRatio="none" aria-hidden="true">
        ${r===3&&size!=='mini'&&size!=='tiny'?'<use href="#sparks"/>':''}<use href="#frame${r}"/>
        ${u.q>=7 ? flare(-7,60,.95)+flare(247,260,.95)+(u.q===8?flare(-7,260,.95)+flare(247,60,.95):''):''}</svg>
      <img class="original" src="${base}${c.id<18?'cards':'cards-new'}/${c.file}" alt="${MR2.tiers[r]} ${c.name}" draggable="false">
    </span>`
  }
  return { mount, card, tones, gem, flare }
})()
