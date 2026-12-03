// node tools/test_engine.mjs —— 計算引擎測試（手算對照、邊界、兩平一致性、亂數）
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const D = require('../data.js');
let pass = 0, fail = 0;
function ok(cond, msg){ if(cond) pass++; else { fail++; console.log('✗', msg); } }
function near(a, b, msg, tol = 1e-6){ ok(Math.abs(a - b) <= tol * Math.max(1, Math.abs(b)), msg + ` (${a} vs ${b})`); }

// 1. 手算：基準值
const s = D.defaults(), c = D.calc(s);
const svcPing = s.totalPing * (1 - s.frontPct / 100 - s.backPct / 100);
near(c.servicePing, svcPing, '服務區坪數');
ok(c.beds === Math.floor(svcPing / s.pingPerBed), '床位數');
ok(c.slots === Math.floor(s.openHours * 60 / (s.serviceMin + s.cleanMin)), '每床節數');
const demand = c.beds * c.slots * (s.wdUtil / 100 * s.wdDays + s.weUtil / 100 * s.weDays);
near(c.demand, demand, '預約端可賣');
const staffCap = (s.ftCount * s.ftHours + s.ptHours) * s.productivePct / 100 * 60 / s.serviceMin * s.perProvider;
near(c.staffCap, staffCap, '人力上限');
near(c.sessions, Math.min(demand, staffCap), '實際節數＝取小');
const eff = s.price * (1 - s.pkgPct / 100 * s.pkgDiscount / 100);
near(c.effPrice, eff, '實收單價');
near(c.rev, c.sessions * eff * (1 + s.retailPct / 100), '營收');
const costs = c.rent + c.labor + c.consumables + c.retailCogs + c.utilities + c.marketing + c.dep;
near(c.profit, c.rev - costs, '淨利＝營收−成本');
near(c.payback, c.invest / (c.profit + c.dep), '回本月數');

// 2. 兩平一致性：人力與床位都夠時，把使用率調到兩平點，淨利應接近 0
for(const p of D.PRESETS){
  const st = D.applyPreset(p.id); st.ptHours = 2000; st.productivePct = 100;
  const c0 = D.calc(st);
  if(!isFinite(c0.beSessions) || c0.beSessions > c0.bedCap) continue;
  const u = c0.beSessions / (c0.beds * c0.slots * (st.wdDays + st.weDays)) * 100;
  const t = Object.assign({}, st, {wdUtil:u, weUtil:u});
  // 計件工時改變會影響 ftShare→勞健保，兩平公式已含；這裡只驗證在同一組人力下淨利≈0
  const c1 = D.calc(t);
  ok(Math.abs(c1.profit) < 2, p.id + ' 兩平點淨利≈0（' + Math.round(c1.profit) + '）');
}

// 3. 瓶頸切換
const lowStaff = Object.assign(D.defaults(), {ftCount:1, ptHours:0});
ok(D.calc(lowStaff).bottleneck === 'staff', '人力不足時瓶頸＝staff');
const noBed = Object.assign(D.defaults(), {totalPing:8, pingPerBed:8, frontPct:30, backPct:30});
ok(D.calc(noBed).beds === 0 && D.calc(noBed).bottleneck === 'space', '擺不下床→space');
ok(D.diagnose(D.calc(noBed))[0].lv === 'bad', '擺不下床有紅燈診斷');

// 4. 正規化
const n = D.normState({price:-5, totalPing:'abc', wdUtil:999, ftCount:''});
ok(n.price === D.VMAP.price.min && n.totalPing === D.VMAP.totalPing.def && n.wdUtil === 100 && n.ftCount === D.VMAP.ftCount.def, 'normState 夾值與回預設');
ok(Object.keys(D.normState(null)).length === D.VARS.length, 'normState(null) 完整');

// 5. 範例
ok(D.PRESETS.length === 6, '6 個業態範例');
for(const p of D.PRESETS){
  for(const k in p.o) ok(D.VMAP[k] && p.o[k] >= D.VMAP[k].min && p.o[k] <= D.VMAP[k].max, p.id + '.' + k + ' 在範圍內');
  ok(Object.keys(p.o).length === D.VARS.length, p.id + ' 覆寫全部變數');
}
ok(D.calc(D.applyPreset('stretch')).profit < 0, '伸展課範例刻意保留小幅虧損（租金壓力的洞察）');

// 6. 敏感度中心＝目前淨利
const se = D.sensitivity(s);
near(se.grid[2][2], c.profit, '敏感度中心格');

// 7. 燈號
const L = D.LIGHTS.filter(l => l.k === 'margin')[0];
ok(D.level(12, L) === 'good' && D.level(5, L) === 'warn' && D.level(-1, L) === 'bad', '淨利率燈號');
const PB = D.LIGHTS.filter(l => l.k === 'payback')[0];
ok(D.level(Infinity, PB) === 'bad', '回不了本＝紅燈');
ok(D.score(D.lights(c)) >= 0 && D.score(D.lights(c)) <= 100, '分數 0–100');

// 8. AI 清理
const a = D.cleanAi({summary:'<b>好</b>', actions:[{what:'x', how:'<script>y</script>'}, {}, {what:'z'}, {what:'w'}, {what:'v'}], ask:1});
ok(a.summary === '好' && a.actions.length === 3 && a.actions[0].how === 'y' && a.ask === '1', 'cleanAi');

// 9. 亂數 2000 組：不能出現 NaN
let bad = 0;
for(let i = 0; i < 2000; i++){
  const r = {};
  D.VARS.forEach(v => { r[v.id] = v.min + Math.random() * (v.max - v.min); });
  const x = D.calc(r);
  ['rev', 'profit', 'sessions', 'labor', 'costs', 'beds', 'util'].forEach(k => { if(Number.isNaN(x[k])) bad++; });
  if(Number.isNaN(x.beSessions) || Number.isNaN(x.payback)) bad++;
  D.diagnose(x); D.lights(x);
}
ok(bad === 0, '亂數無 NaN（' + bad + '）');

console.log(`通過 ${pass}，失敗 ${fail}`);
process.exit(fail ? 1 : 0);
