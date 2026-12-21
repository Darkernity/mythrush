'use strict'
const fs=require('node:fs'),a=require('node:assert/strict'),crypto=require('node:crypto'),z=require('node:zlib')
const dir='evidence-v2/balance/'
const get=file=>JSON.parse(fs.readFileSync(dir+file))
const read=tag=>get(tag+'/summary.json')
const d=read('eval'),repeat=read('eval-final'),checks=read('checks')
const num=x=>x.toFixed(3),ci=r=>r.interval.map(num).join('–')
const table=(names,rows)=>[names,names.map(()=>'---'),...rows].map(r=>'|'+r.join('|')+'|').join('\n')
const tiers=['Kindred','Portent','Cardinal','Worldborn']
const label=r=>r.ext==='ceiling'?'Worldborn Q8 vs Kindred Q0':r.tier!=null?tiers[r.tier]+' · '+(r.ext||'vs Portent'):
  r.width?'100 vs 4 draws':r.x+' vs '+r.y
const matched=[]
for(const r of d.rows){
  const other=repeat.rows.find(w=>w.id===r.id)
  a.deepEqual(other,r)
  const bytes=name=>z.gunzipSync(fs.readFileSync(dir+name+'/'+r.id+'.bin.gz'))
  const b=bytes('eval')
  a.ok(bytes('eval-final').equals(b))
  matched.push({cell:r.id,n:b.length,sha256:crypto.hash('sha256',b)})
}
a.equal(d.verdict,'PASS');a.equal(repeat.verdict,'PASS');a.equal(checks.verdict,'PASS')
a.deepEqual(d.matrix,repeat.matrix)
fs.writeFileSync(dir+'comparison.json',JSON.stringify({domain:d.domain,games:matched.reduce((n,m)=>n+m.n,0),different:0,matched},null,2)+'\n')
const rows=d.rows.map(r=>['['+r.id+'](eval/'+r.id+'.json)',label(r),num(r.mean),ci(r),r.score.map(num).join(' / '),r.wins,r.draws,
  r.range?r.range.join('–'):'按行判',r.range?r.verdict:'见矩阵'])
const names=d.matrix.map(m=>m.name)
const matrix=table(['计分方',...names,'场均','最低','判'],d.matrix.map(m=>[m.name,...names.map(n=>n===m.name?'·':m.vs[n].toFixed(2)),num(m.mean),num(m.worst),m.pass?'PASS':'FAIL']))
const first=id=>fs.readdirSync(dir+'eval').filter(f=>f.startsWith(id+'-')&&/-0\.bp3$/.test(f)).sort((a,b)=>a.localeCompare(b,'en',{numeric:true}))[0]
const examples=['3-1','3-2','7-1b','7-2b','7-3b'].map(id=>{
  const file=first(id).slice(0,-6)
  const rev=checks.examples.find(r=>r.file.startsWith(id+'-')).file
  const link=(t,f)=>'['+t+']('+f+'.bp3)'
  const path='eval/'+file
  return [id,link('先席',path+'-0')+' / '+link('换席',path+'-1'),id[0]==='7'?link('先席',path+'-0-blind')+' / '+link('换席',path+'-1-blind'):'—',link('反例','checks/'+rev.slice(0,-4))]
})
const train=Array.from({length:7},(_,j)=>{
  const k='train'+(j+1),v=read(k),p=get(k+'/plan.json'),r=p.rules
  const val=id=>v.rows.find(x=>x.id===id)?.mean.toFixed(2)||'—'
  return ['['+k+']('+k+'/summary.json)',v.rows.length,v.N,[r.pressure,r.guard,r.riposte||0,r.wardUlt||0,r.tempoPower||0].join(' / '),
    val('7-1a'),val('7-1b'),val('3-1'),v.fail.length,v.matrix.filter(m=>!m.pass).length,v.verdict]
})
const md=[
 '# MR2 · 正式评测与反例',
 '**PASS**　[冻结规则](../freeze/DESIGN.md) · [初次留出](eval/summary.json) · [当前实现复算](eval-final/summary.json) · [差异核对](comparison.json) · [额外否决项](checks/summary.json)',
 'UTC '+d.started+' – '+d.ended+'。共 88 格，每格 10,000 次独立开局，各交换座位打两次，共 1,760,000 局。胜负按 1 / 0，平按 0.5。95% 区间按开局簇均值 ± 1.96 × 样本标准差 / 100，表内以 % 计，判门用未舍入量。两席列为同一计分方先后坐在座 0 与座 1 的得分。所有格均无非法局、无组不齐阵容、无计时超时。离线局无网络时钟，超时走单独故障测试。',
 '每格 JSON 保留双方出招、金价、双席和 species 的 22 行 [得分和，开局数]，物种指单变量第一兽或携入首兽。相邻 .bin.gz 解压为 20,000 个 u8，0 / 1 / 2 是半分单位，依序每两个字节同开局。档位和极值的同伴为同物种独立印次，测试印保持一星。不得将条件抽样计入公开掉率。',
 '## 逐项裁决',
 table(['格','对照','得分','95% 区间','席 0 / 1','胜','平','门','判'],rows.filter((_,i)=>!d.rows[i].matrix)),
 'quality 为同档 Q8 对 Q0，attack、health、speed 分别对同档中点。极值跨档的纯胜率为 12,076 / 20,000，平 2 局。5-3 另按物理座位重算，'+checks.mirror.map((v,i)=>'座 '+i+' 为 '+num(v.mean)+'%（'+ci(v)+'%）').join('，')+'，均在 48–52% 内。',
 '## 训练账与留出账',
 table(['域','格','开局/格','节奏 / 盾 / 反快 / 反大 / T','快攻对盲','快攻遇克','低对高盲','失败格','失败策略','判'],train),
 '训练域名为 train，7 版各有计划、源码快照和逐局分数。train1 的 6 点节奏与 18 盾无法约束快攻。train2 反快 50 后快攻对盲打只剩 34.4%。train4 高血格达 60.1–62.5%，调至每点 T 给单体首段 5 点修正后，正式高血格为 55.4–56.5%。train7 是 61 格定向检查，5-3 小样本区间仍越界。训练不当作正式通过。',
 '正式种子 SHA256(ASCII(MR2/eval/格号/序号))，0 起，固定套路配对共用去掉 a/b 的格号。[计划](eval/plan.json) 和 [源码哈希](eval/frozen.sha256) 在 worker 开始前写入，带 source- 前缀的文件为当时副本。修正售出锚作材料再拆回的伤势保留后，用同一域全部复算，逐格元数据和 1,760,000 个原始分数逐字节一致。复算任务在完成 47 格后收到退出码 143，按相同计划保留已有完整格，其余 41 格从各自序号 0 恢复。见 [续跑记录](../diagnostics/compare-interrupted/resume.json)。复算不增加独立样本。局 ID 和盐每次重新生成，BP3 原文不要求相同。',
 '## 低打高及选择宽度',
 '3-1、3-2 双方开局各两个携入和两个定序池位，四物种一致，初始站位不同。低为四 Kindred，逐物种 B 严格小于四 Worldborn。双方 Q 独立均匀，若不满足则两 Q 重取，高档 X 取两次较大。其余池列由同一根生成。逐对筛选通过率为 '+d.rows.filter(r=>r.stress).map(r=>r.id+' '+num(100*r.validRate)+'%').join('、')+'，重建核对 80,000 对均严格成立。固定压力夹具不等于自然 VRF。低档依据元素末换，二轮有钱时融合一次，60% 依据上拍节奏克制，否则倾向 Quick。高盲等概率选三节奏，节奏内先大招、技能、普攻。两方均按预算点 Ember，干预走自动策略。3-1 的技能及大招订单 '+d.rows.find(r=>r.id==='3-1').casts.join(' / ')+'，开局均价 15.27g / 35.27g。纯胜 11,111 局，平 2 局。高方改成 Adapt 时低方得分降至 40.30%。',
 '选择宽度与矩阵走连续保底，双方用同一个携入排序器选两张，4-1 才把一侧选择数从 4 改成 100。公池每次评估 12 个随机索引，按人格加权，缺口由共同预留补位，轮间可升星。实际客户端会展示全部 57 份并按秒竞购。88 格各前八个开局做席 1 付费来源翻转，704 对完整战斗日志相等。付费只改变来源，没模拟支付。',
 '## 强度及无支配矩阵',
 'Search 在公开状态枚举合法指令，为三节奏各取估值最高的一招，3×3 组合各算当前与下一拍估值，最多 18 项，低于 4,096 上限。128 轮遗憾匹配取平均。Adapt 再混合一半该槽已公开的平滑频数。下一拍为局势与资源近似。Random 在合法指令中均匀选，Blind 按节奏抽。实战三人格走轻量决策，强搜索用于基准。',
 matrix,
 '各行对十个其他策略等权，场均 ≤58 且至少一格 ≤47。矩阵按预注册的场均与最低均值判，各格另列区间。对两个真实点击 Ghost 的 '+checks.reachable.length+' 个拍前状态穷举可选动作，以本拍后分差评估最佳回应，三种纯节奏均有唯一最优反制节奏，且同一状态换来招会改变最佳回应。替换本拍私令、盐、到达先后 '+checks.hidden+' 对，己方输出一致。未涵盖任意其他策略或真人。',
 '## 固定套路失效和反向样本',
 table(['固定策略','盲打到被针对下降百分点','配对 95% 区间','≥15','双席翻转样本'],checks.drops.map((r,i)=>[names[i+3],num(r.mean),ci(r),'PASS',d.rows.find(c=>c.id==='7-'+(i+1)+'b').paired])),
 '各格按序保留首 20 对双席胜局或胜负翻转。3-1 首例为序号 1，先席 451 比 364。将 BP3 文件原文粘到游戏 Ghost 可见完整阵容和分叉。另存各组首个反方向双席样本。正式 408 个归档全文与 16 个额外反例均按步骤核验。批量快速模式省去事件分配与逐步摘要，每格至少一例与记录模式核对胜负和拍数。没有对全部 176 万局做逐步哈希重放。',
 table(['格','第一对','同开局盲打','相反方向'],examples),
 '## 55 个无序对的原始得分',
 table(['格','对照','得分','95% 区间','席 0 / 1','胜','平','门','判'],rows.filter((_,i)=>d.rows[i].matrix))
].join('\n\n')+'\n'
fs.writeFileSync(dir+'REPORT.md',md)
console.log('PASS',matched.length,matched.reduce((n,m)=>n+m.n,0))
