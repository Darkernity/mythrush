'use strict'
// MR2. Only the named template fields cross the v1 boundary.
const MR2 = (cards => {
  const templates = cards.map(({ id, name, element, file, hp, atk, speed, cost_g, supply, width, height }) =>
    Object.freeze({ id, name, element, file, hp, atk, speed, cost_g, supply, width, height }))
  if (templates.length !== 26 || templates.some((c, i) => c.id !== i)) throw Error('Template version')
  // Shared pool size follows the roster: one print per supply point.
  const poolSize = templates.reduce((n, c) => n + c.supply, 0)
  const tiers = ['Kindred', 'Portent', 'Cardinal', 'Worldborn']
  const elements = ['Fire', 'Shade', 'Sky', 'Tide']
  const gifts = [
    ['Rush', 'Quick Strike deals 6 more damage.'],
    ['Bastion', 'Guard grants 8 more shield.'],
    ['Focus', 'Gain 1 energy after a held Skill.'],
    ['Mend', 'Heal 8 after striking second.']
  ]
  const source = ['Free seal', 'Paid seal', 'Shared pool']
  const fees = [0, 1, 3, 5], stars = [3, 3, 2, 1]
  const modulus = 22n * 100n * 9n * 7n * 5n * 4n * 4n
  const limit = (1n << 64n) / modulus * modulus
  const hex = bytes => Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')
  function bytes(s, length) {
    if (typeof s !== 'string' || s.length !== 2 * length || /[^0-9a-f]/i.test(s)) throw Error('Invalid hex')
    return Uint8Array.from(s.match(/../g), v => parseInt(v, 16))
  }
  function range(n, top, bottom = 0) {
    if (!Number.isInteger(n) || n < bottom || n > top) throw RangeError('Invalid integer')
    return n
  }
  function sequence(serial) {
    if (typeof serial !== 'string' || !/^[1-9][0-9]{0,19}$/.test(serial) || BigInt(serial) >= (1n << 64n))
      throw RangeError('Invalid serial')
    return BigInt(serial)
  }
  function validate(u) {
    range(u.id, 25); range(u.tier, 3); range(u.q, 8); range(u.x, 6); range(u.tempo, 2, -2)
    range(u.gift, 3); range(u.link, 3); range(u.source, 2); range(u.misses, 3)
    const serial = sequence(u.serial)
    if (u.source === 2 && (u.misses || serial > BigInt(poolSize) || poolId(Number(serial)) !== u.id)) throw Error('Pool index')
    if (u.misses === 3 && (u.tier < 2 || u.q < 6)) throw Error('Broken guarantee')
    return u
  }
  function poolId(index) {
    for (const c of templates) if ((index -= c.supply) <= 0) return c.id
    throw Error('Pool index')
  }
  function encode(u) {
    validate(u)
    const b = new Uint8Array(12)
    b[0] = 0x20 | (u.misses << 2) | u.source
    b[1] = u.id | (u.tier << 5)
    b[2] = u.q | (u.x << 4)
    b[3] = (u.tempo + 2) | (u.gift << 3) | (u.link << 5)
    new DataView(b.buffer).setBigUint64(4, BigInt(u.serial), true)
    return b
  }
  function decode(b) {
    if (!(b instanceof Uint8Array) || b.length !== 12 || (b[0] >> 4) !== 2 || ((b[1] | b[2] | b[3]) & 128))
      throw Error('Invalid MR2 record')
    return validate({
      source: b[0] & 3, misses: (b[0] >> 2) & 3, id: b[1] & 31, tier: b[1] >> 5,
      q: b[2] & 15, x: b[2] >> 4, tempo: (b[3] & 7) - 2, gift: (b[3] >> 3) & 3,
      link: b[3] >> 5, serial: new DataView(b.buffer, b.byteOffset, b.byteLength).getBigUint64(4, true).toString()
    })
  }
  function derive(seed, ctx, trace) {
    if (!(seed instanceof Uint8Array) || seed.length !== 32) throw Error('Expected 32 bytes')
    const { serial, source, misses } = ctx
    const view = new DataView(seed.buffer, seed.byteOffset, seed.byteLength)
    const words = [0, 8, 16, 24].map(offset => view.getBigUint64(offset, true))
    // Invertible change of variables. Every seed byte contributes to the first candidate.
    words[0] ^= words[1] ^ words[2] ^ words[3]
    const accepted = words.findIndex(w => w < limit)
    if (accepted < 0) throw Error('Entropy exhausted')
    let r = Number(words[accepted] % modulus) // exact, < 2^24
    const digit = n => { const d = r % n; r = Math.floor(r / n); return d }
    const species = digit(22), ticket = digit(100), quality = digit(9)
    const guaranteed = misses === 3
    const tier = guaranteed ? (ticket < 90 ? 2 : 3) : ticket < 60 ? 0 : ticket < 87 ? 1 : ticket < 98 ? 2 : 3
    const q = guaranteed ? 6 + Math.floor(quality / 3) : quality
    if (trace) Object.assign(trace, { accepted, species, ticket, quality })
    return validate({ source, serial, misses, id: source === 2 ? poolId(Number(sequence(serial))) : species,
      tier, q, x: digit(7), tempo: digit(5) - 2, gift: digit(4), link: digit(4) })
  }
  const nextMiss = u => u.source === 2 || u.tier >= 2 ? 0 : u.misses + 1
  function stats(u) {
    validate(u)
    const c = templates[u.id], budget = 2 * u.tier + u.q
    const atk = c.atk + Math.floor(budget / 2) + u.x - 5
    const hp = c.hp + 4 * (Math.floor((budget + 1) / 2) + 2 - u.x) - 5 * u.tempo
    return { hp, atk, speed: c.speed + u.tempo, budget, skillDelta: Math.floor((atk - c.atk) / 2),
      carry: u.source === 2 ? null : c.cost_g - 2 + fees[u.tier], stars: stars[u.tier] }
  }
  return Object.freeze({ templates, tiers, elements, gifts, source, fees, stars, modulus, limit, poolSize,
    bytes, hex, derive, nextMiss, stats, decode, encode })
})(typeof module === 'undefined' ? Bestiary : require('../cards.js'))
if (typeof module !== 'undefined') module.exports = MR2
