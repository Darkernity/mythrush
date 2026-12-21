'use strict'
// Base effects from programs/mythrush/src/combat.rs. The longer DEMO tooltips
// include passives, targeting and status effects that do not run on this ER.
function liveMoves({id,power:s,finisher}){
  const u=Array.isArray(finisher)?finisher[0]:finisher
  const skill={
    0:`${s} hit, +10 if first in slot 1`,
    1:`Copy next ally’s ATK or own, up to ${s}`,
    2:`${s} hit, +8 vs 35+ ATK, clear shield`,
    3:`${s} hit, heal lowest ally 12`,
    4:`${s} hit, 14 to adjacent foe`,
    5:`${s} hit, 52 in slot 4`,
    6:`${s} hit, gain 1 charge`,
    9:`Shield team for ${s}`,
    10:`Shield self ${s} and rear 14, +8 in slots 1/4`,
    11:`${s} hit, +12 if sold out`,
    13:`${s} hit, +14 vs Fire`,
    14:`Heal lowest ally ${s}`,
    15:`${s} hit, gain half HP dealt as shield`,
    18:`${s} hit, shield partner 14`,
    19:`${s} hit, +1 charge (+2 Held)`
  }[id]||s+' hit to opposite slot'
  const ult={
    0:`${u} hit, 72 and +1 energy vs ≤40 HP`,
    1:`Hit for own ATK, up to ${u}`,
    2:`${u} to both front foes`,
    3:`${u} to all foes, heal team 8`,
    4:`Three hits of ${u}`,
    6:`${u} to all foes, spend charges for +13 each`,
    7:`${u} to all foes, +14 at ≤30 HP`,
    8:`${u} to all foes`,
    9:`Heal and shield team for ${u} each`,
    10:`Shield team for ${u}, hit for 36`,
    11:`${u} to both front foes`,
    14:`Heal team ${u}`,
    15:`Strip shield and 1 energy, hit for ${u}`,
    17:`Hit lane for ${u} front / 24 rear`,
    18:`${u} hit, shield partner 22`,
    19:`${u} to all foes, +5 per charge spent`,
    20:`Hit lane for ${u} front / 26 rear`
  }[id]||u+' hit to opposite slot'
  return {skill,ult}
}
if(typeof module!=='undefined')module.exports=liveMoves
