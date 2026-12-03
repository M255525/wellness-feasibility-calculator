/* 養生舒壓館經營評估試算：畫面
   標準配備（跑馬燈、⚙ 常用設定、首訪警語、手冊／創作者／加入主畫面／訪客數、備份還原、大字、列印浮水印）比照 shop-monthly-checkup。
   數字與燈號一律由 data.js（window.WFC）的規則算；AI 只寫診斷文字。 */
(function(){
'use strict';
var D = window.WFC, PFX = 'wfc.';
function lsGet(k){ try{ return localStorage.getItem(PFX + k); }catch(e){ return null; } }
function lsSet(k, v){ try{ localStorage.setItem(PFX + k, v); }catch(e){} }
function lsDel(k){ try{ localStorage.removeItem(PFX + k); }catch(e){} }
function lsJson(k, d){ try{ var v = JSON.parse(lsGet(k)); return v == null ? d : v; }catch(e){ return d; } }
function $(id){ return document.getElementById(id); }
function esc(s){ return String(s == null ? '' : s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;'}[c]; }); }
function today(){ var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function N(v){ return isFinite(v) ? Math.round(v).toLocaleString('en-US') : '—'; }
function P(v){ return isFinite(v) ? D.r1(v) + '%' : '—'; }
function M(v){ return isFinite(v) ? D.r1(v) + ' 個月' : '回不了本'; }
function W(v){ return isFinite(v) ? (Math.abs(v) >= 10000 ? D.r1(v / 10000) + ' 萬' : N(v)) : '—'; }

var COUNTER = 'https://visitor-badge.laobi.icu/badge?page_id=m255525.wellnessfeasibilitycalculator';
var standalone = window.matchMedia && matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
var TABS = [['calc', '🧮 試算'], ['check', '🩺 健檢診斷'], ['sens', '📊 敏感度'], ['plans', '💾 方案比較'], ['about', '說明']];
var LV = {good:'綠燈', warn:'黃燈', bad:'紅燈', info:'提醒'};
var V = {tab:lsGet('tab') || 'calc', ai:'', prevLv:{}};
if(!TABS.some(function(t){ return t[0] === V.tab; })) V.tab = 'calc';

/* ---------- 資料 ---------- */
var S = D.normState(lsJson('state', null));
var preset = lsGet('preset') || '';
var aiNote = lsJson('aiNote', null);
function save(){ lsSet('state', JSON.stringify(S)); if(preset) lsSet('preset', preset); else lsDel('preset'); }
function plans(){ var p = lsJson('plans', []); return Array.isArray(p) ? p : []; }
function setPlans(p){ lsSet('plans', JSON.stringify(p)); }
function presetLabel(id){ var p = D.PRESETS.filter(function(x){ return x.id === id; })[0]; return p ? p.label : ''; }

/* ---------- 畫面骨架 ---------- */
function render(){
  var h = '<div class="bar"><h1><span class="seal">舒</span>養生舒壓館經營評估試算<small>按摩、SPA、美容護膚、頭皮養護、養生館、舒壓課程——從坪數排床位，算到抽成、淨利與回本</small></h1>' +
    '<a class="ibtn" href="manual.html">📖 操作手冊</a><button class="ibtn" data-act="print">📄 匯出 PDF</button><button class="ibtn" data-act="settings" aria-label="常用設定">⚙</button></div>' +
    '<p class="warn-line">數字都是可調整的估計起點，燈號門檻是一般經驗值；本工具不是會計、稅務或投資建議<button data-act="warn">⚠ 使用警語</button></p>' +
    '<div class="board" id="board"></div>' +
    '<nav class="tabs" role="tablist">' + TABS.map(function(t){ return '<button role="tab" data-tab="' + t[0] + '" aria-selected="' + (V.tab === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</nav>' +
    TABS.map(function(t){ return '<section class="panel" data-p="' + t[0] + '" id="panel-' + t[0] + '"' + (V.tab === t[0] ? '' : ' hidden') + '></section>'; }).join('') +
    '<footer class="foot">👤 創作者 Mark Tsai（蔡豐全）・<a href="manual.html">📖 操作手冊</a>・<a href="#" data-act="warn">⚠ 使用警語</a>' + (standalone ? '' : '・<a href="#" data-act="install">📲 加入主畫面</a>') +
    '<br><img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle;margin-top:.4rem"></footer>';
  $('app').innerHTML = h;
  $('panel-calc').innerHTML = calcHTML();
  $('panel-about').innerHTML = aboutHTML();
  refresh();
}
// 拖滑桿時只重畫結果，不重畫輸入欄，焦點與拖曳才不會斷
function refresh(){
  var c = D.calc(S), ls = D.lights(c);
  $('board').innerHTML = boardHTML(c, ls);
  $('side').innerHTML = planHTML(c) + billHTML(c, ls);
  flashChanged(ls);
  $('panel-check').innerHTML = checkHTML(c, ls);
  $('panel-sens').innerHTML = sensHTML();
  $('panel-plans').innerHTML = plansHTML();
  document.querySelectorAll('.chip[data-preset]').forEach(function(b){ b.classList.toggle('on', b.dataset.preset === preset); });
  var pb = $('presetBlurb'); if(pb){ var p = D.PRESETS.filter(function(x){ return x.id === preset; })[0]; pb.textContent = p ? p.emoji + ' ' + p.blurb : '目前是自訂組合（調過任何一個數字就不再對應範例）。'; }
  document.querySelectorAll('.v .band').forEach(function(e){ var v = D.VMAP[e.dataset.b]; var x = S[v.id]; var ok = x >= v.band[0] && x <= v.band[1]; e.classList.toggle('out', !ok); e.textContent = (ok ? '✓ 在常見範圍 ' : '⚠ 超出常見範圍 ') + v.band[0] + '–' + v.band[1] + '%'; });
}
function flashChanged(ls){
  ls.forEach(function(l){ var p = V.prevLv[l.k]; if(p && p !== l.lv){ var e = document.querySelector('.br[data-k="' + l.k + '"]'); if(e) e.classList.add('flash'); } V.prevLv[l.k] = l.lv; });
}

/* ---------- 頂部摘要 ---------- */
function boardHTML(c, ls){
  function lv(k){ return ls.filter(function(l){ return l.k === k; })[0].lv; }
  var sc = D.score(ls);
  return '<div class="tile"><small>每月營收</small><b>' + W(c.rev) + '</b><span>' + N(c.sessions) + ' 節・日均 ' + D.r1(c.dailySessions) + ' 節</span></div>' +
    '<div class="tile lv-' + lv('margin') + '"><small>每月淨利</small><b class="' + (c.profit < 0 ? 'neg' : 'pos') + '">' + W(c.profit) + '</b><span>淨利率 ' + P(c.margin) + '</span></div>' +
    '<div class="tile lv-' + lv('beUtil') + '"><small>兩平床位使用率</small><b>' + (isFinite(c.beUtil) ? P(c.beUtil) : '到不了') + '</b><span>目前實際 ' + P(c.util) + '</span></div>' +
    '<div class="tile lv-' + lv('payback') + '"><small>回本</small><b>' + M(c.payback) + '</b><span>開辦要準備 ' + W(c.startup) + ' 元</span></div>' +
    '<div class="tile ' + (sc >= 75 ? 'lv-good' : sc >= 50 ? 'lv-warn' : 'lv-bad') + '"><small>健檢分數</small><b>' + sc + ' 分</b><span>' + ls.filter(function(l){ return l.lv === 'bad'; }).length + ' 紅・' + ls.filter(function(l){ return l.lv === 'warn'; }).length + ' 黃</span></div>';
}

/* ---------- 試算分頁 ---------- */
function calcHTML(){
  var h = '<div class="presets"><span class="small">業態範例（點一下套用一組起始數字，再依自己的狀況調整）：</span>' +
    D.PRESETS.map(function(p){ return '<button class="chip" data-preset="' + p.id + '">' + p.emoji + ' ' + esc(p.label) + '</button>'; }).join('') +
    '<button class="chip ghost" data-act="reset">↺ 重設為基準</button></div><p class="preset-blurb" id="presetBlurb"></p>';
  h += '<div class="calc"><div>' + D.GROUPS.map(function(g, i){
    var open = lsJson('grpOpen', ['space', 'service']).indexOf(g.id) >= 0;
    return '<details class="grp" data-g="' + g.id + '"' + (open ? ' open' : '') + '><summary><b>' + g.label + '</b></summary><p>' + g.desc + '</p><div class="vars">' +
      D.VARS.filter(function(v){ return v.g === g.id; }).map(varHTML).join('') + '</div></details>';
  }).join('') + '</div><div class="side" id="side"></div></div>';
  return h;
}
function varHTML(v){
  var id = 'v-' + v.id;
  return '<div class="v"><div class="vh"><label for="' + id + '">' + v.label + '</label><input type="number" id="' + id + '" data-v="' + v.id + '" min="' + v.min + '" max="' + v.max + '" step="' + v.step + '" value="' + S[v.id] + '" inputmode="decimal"><span class="u">' + v.unit + '</span></div>' +
    '<input type="range" data-r="' + v.id + '" min="' + v.min + '" max="' + v.max + '" step="' + v.step + '" value="' + S[v.id] + '" aria-label="' + v.label + '">' +
    (v.band ? '<span class="band" data-b="' + v.id + '"></span>' : '') + '<p class="vd">' + v.desc + '</p></div>';
}
function planHTML(c){
  var s = c.s, cols = Math.max(1, Math.ceil(Math.sqrt(c.beds * 1.6))), rows = Math.max(1, Math.ceil(c.beds / cols));
  var fill = Math.max(0, Math.min(100, c.util));
  var beds = '';
  for(var i = 0; i < c.beds; i++) beds += '<div class="bed"><i style="height:' + fill + '%"></i></div>';
  var capMax = Math.max(c.bedCap, c.demand, c.staffCap, 1);
  function bar(cls, label, v){ return '<div class="capr"><span>' + label + '</span><span class="trk"><i class="' + cls + '" style="width:' + (v / capMax * 100) + '%"></i></span><span class="num">' + N(v) + ' 節</span></div>'; }
  var bn = c.bottleneck === 'staff' ? '⚠ 卡在人力：師傅做不完，有 ' + N(c.demand - c.staffCap) + ' 節預約會流失' :
    c.bottleneck === 'space' ? '⚠ 服務區擺不下任何一床' : '✓ 人力夠用，生意大小由預約率決定（師傅忙碌度 ' + P(c.staffLoad) + '）';
  var unit = s.perProvider > 1 ? '墊位' : '床';
  return '<div class="plan"><h3>🏠 館內平面圖</h3>' +
    '<div class="fp" aria-label="平面圖：櫃檯候客、服務區、後場">' +
    '<div class="z front" style="flex:0 0 ' + s.frontPct + '%">櫃檯<br>候客</div>' +
    '<div class="z svc" style="flex:0 0 ' + c.servicePct + '%"><div class="beds" style="grid-template-columns:repeat(' + cols + ',minmax(0,2.4rem));grid-template-rows:repeat(' + rows + ',minmax(0,1fr))">' + beds + '</div></div>' +
    '<div class="z back" style="flex:0 0 ' + s.backPct + '%">後場<br>備品</div></div>' +
    '<div class="fp-formula">' + s.totalPing + ' 坪 × 服務區 ' + D.r1(c.servicePct) + '% = ' + D.r1(c.servicePing) + ' 坪 ÷ 每' + unit + ' ' + s.pingPerBed + ' 坪 ≈ <b>' + c.beds + ' ' + unit + '</b><br>' +
    s.openHours + ' 小時 ÷（' + s.serviceMin + '＋' + s.cleanMin + ' 分鐘）≈ 每' + unit + '每天 <b>' + c.slots + ' 節</b>' + (s.perProvider > 1 ? '（一堂課 ' + s.perProvider + ' 人）' : '') + '</div>' +
    '<p class="small" style="margin:.3rem 0 0">' + unit + '位上的綠色高度＝實際使用率 ' + P(c.util) + '</p>' +
    '<div class="cap">' + bar('i-dem', '預約端可賣', c.demand) + bar('i-stf', '師傅做得完', c.staffCap) + bar('i-act', '實際成交', c.sessions) +
    '<p class="small" style="margin:.1rem 0 0">床位全滿是 ' + N(c.bedCap) + ' 節／月</p><p class="bneck ' + c.bottleneck + '">' + bn + '</p></div></div>';
}
function billHTML(c, ls){
  function lv(k){ var l = ls.filter(function(x){ return x.k === k; })[0]; return l ? l.lv : ''; }
  function row(k, label, amt, pct, cls){ return '<div class="br ' + (cls || '') + (k && lv(k) ? ' lv-' + lv(k) : '') + '"' + (k ? ' data-k="' + k + '"' : '') + '><span>' + label + '</span><em>' + (pct == null ? '' : P(pct)) + '</em><b>' + N(amt) + '</b></div>'; }
  var r = c.rev || 1;
  return '<div class="bill"><div class="bh"><b>每月損益結帳單</b><span>' + esc(presetLabel(preset) || '自訂組合') + '・' + N(c.sessions) + ' 節 × 實收 ' + N(c.effPrice) + ' 元</span></div>' +
    row('', '服務營收', c.serviceRev, c.serviceRev / r * 100) + row('', '產品加購', c.retailRev, c.retailRev / r * 100) +
    row('', '營收合計', c.rev, null, 'sub') +
    row('rentRatio', '－ 租金', -c.rent, c.rentRatio) +
    row('laborRatio', '－ 人事（底薪＋抽成＋勞健保）', -c.labor, c.laborRatio) +
    row('consRatio', '－ 耗材與洗滌（占服務營收）', -c.consumables, c.consRatio) +
    row('', '－ 產品進貨', -c.retailCogs, c.retailCogs / r * 100) +
    row('', '－ 水電熱水雜費', -c.utilities, c.utilRatio) +
    row('mktRatio', '－ 行銷與平台抽成', -c.marketing, c.mktRatio) +
    row('', '－ 裝潢設備折舊', -c.dep, c.dep / r * 100) +
    '<div class="br total"><span>每月淨利</span><em>' + P(c.margin) + '</em><b class="' + (c.profit < 0 ? 'neg' : 'pos') + '">' + N(c.profit) + '</b></div></div>';
}

/* ---------- 健檢分頁 ---------- */
function gauge(l){
  var v = l.unit === '%' ? P(l.v) : M(l.v);
  return '<div class="gauge lv-' + l.lv + '"><div class="gh"><span>' + l.name + '<small>' + l.tip + '</small></span><b>' + v + '</b><em>' + LV[l.lv] + '</em></div>' +
    '<div class="gfoot">綠燈 ' + (l.low ? '≤ ' : '≥ ') + l.th[0] + l.unit.replace('個月', ' 個月') + '，黃燈 ' + (l.low ? '≤ ' : '≥ ') + l.th[1] + l.unit.replace('個月', ' 個月') + '</div></div>';
}
function checkHTML(c, ls){
  var dx = D.diagnose(c), s = c.s;
  var max = Math.max(c.bedCap, 1), bePos = isFinite(c.beSessions) ? Math.min(100, c.beSessions / max * 100) : 100, act = c.sessions / max * 100, capPos = Math.min(c.bedCap, c.staffCap) / max * 100;
  var flow = [['c1', '租金', c.rent], ['c2', '人事', c.labor], ['c3', '耗材', c.consumables], ['c4', '產品進貨', c.retailCogs], ['c5', '水電雜費', c.utilities], ['c6', '行銷平台', c.marketing], ['c7', '折舊', c.dep]];
  var tot = Math.max(c.rev, c.costs, 1);
  var h = '<div class="card"><h3>🚦 八項燈號</h3><p class="small">門檻是自訂的一般經驗值，不是法規或官方統計；不同地點、客群差異很大。</p><div class="gauges">' + ls.map(gauge).join('') + '</div></div>';
  h += '<div class="card"><h3>⚖ 損益兩平</h3><p>每節實收 <b class="num">' + N(c.revPerSession) + '</b> 元（含產品加購），扣掉抽成、耗材、平台費等變動成本 <b class="num">' + N(c.varPerSession) + '</b> 元，每節能貢獻 <b class="num">' + N(c.contrib) + '</b> 元去付固定成本（租金、底薪、勞健保、折舊，共 <b class="num">' + N(c.fixed) + '</b> 元）。</p>' +
    '<div class="bebar"><div class="fill ' + (c.sessions >= c.beSessions ? 'ok' : 'short') + '" style="width:' + act + '%"></div>' +
    (isFinite(c.beSessions) ? '<div class="ln" style="left:' + bePos + '%"><span>兩平 ' + N(c.beSessions) + ' 節</span></div>' : '') +
    '<div class="ln cap" style="left:' + capPos + '%"><span>產能上限 ' + N(Math.min(c.bedCap, c.staffCap)) + '</span></div></div>' +
    '<div class="kv" style="margin-top:1.6rem"><div><small>兩平每月節數</small><b>' + (isFinite(c.beSessions) ? N(c.beSessions) : '到不了') + '</b></div><div><small>兩平每天節數</small><b>' + (isFinite(c.beSessions) && c.days ? D.r1(c.beSessions / c.days) : '—') + '</b></div><div><small>兩平營收</small><b>' + N(c.beRev) + '</b></div><div><small>安全邊際（營收高出兩平幾 %）</small><b class="' + (c.safety < 0 ? 'neg' : '') + '">' + P(c.safety) + '</b></div></div></div>';
  h += '<div class="card"><h3>💸 每 100 元營收去了哪裡</h3><div class="flow">' + flow.map(function(f){ return '<i class="' + f[0] + '" style="width:' + (f[2] / tot * 100) + '%" title="' + f[1] + '"></i>'; }).join('') + (c.profit > 0 ? '<i class="cp" style="width:' + (c.profit / tot * 100) + '%" title="淨利"></i>' : '') + '</div>' +
    '<div class="flowkey">' + flow.map(function(f){ return '<span><i class="' + f[0] + '"></i>' + f[1] + ' ' + P(f[2] / (c.rev || 1) * 100) + '</span>'; }).join('') + '<span><i class="cp"></i>淨利 ' + P(c.margin) + '</span></div></div>';
  h += '<div class="card"><h3>🧑‍⚕️ 人力與開辦資金</h3><div class="kv">' +
    '<div><small>正職師傅平均月收入（底薪＋抽成）</small><b>' + (s.ftCount ? N(c.ftPay) : '—') + '</b></div>' +
    '<div><small>計件師傅平均時薪（只領抽成）</small><b>' + (s.ptHours ? N(c.ptPayPerHour) : '—') + '</b></div>' +
    '<div><small>師傅忙碌度（成交節數 ÷ 可做節數）</small><b>' + P(c.staffLoad) + '</b></div>' +
    '<div><small>每坪月營收（坪效）</small><b>' + N(c.pingEff) + '</b></div>' +
    '<div><small>裝潢</small><b>' + N(c.reno) + '</b></div><div><small>設備</small><b>' + N(c.equip) + '</b></div>' +
    '<div><small>開幕與其他開辦費</small><b>' + N(s.openingCost) + '</b></div><div><small>押金（會退回）</small><b>' + N(c.deposit) + '</b></div>' +
    '<div><small>開辦總共要準備</small><b>' + N(c.startup) + '</b></div><div><small>每月現金流（淨利＋折舊）</small><b class="' + (c.cashFlow < 0 ? 'neg' : '') + '">' + N(c.cashFlow) + '</b></div></div>' +
    '<p class="small">建議另外準備 3–6 個月的營運周轉金（租金＋底薪），開幕初期預約率通常比穩定期低。</p></div>';
  h += '<div class="card"><h3>🩺 診斷與建議</h3><ul class="dx">' + dx.map(function(d){
    return '<li class="lv-' + d.lv + '"><span class="pill lv-' + d.lv + '">' + LV[d.lv] + '</span><b>' + esc(d.title) + '</b><p>' + esc(d.why) + '</p>' + (d.todo ? '<p class="todo">👉 ' + esc(d.todo) + '</p>' : '') +
      (d.tools.length ? '<p class="tools">🔧 ' + d.tools.map(function(t){ return '<a href="' + t[1] + '" target="_blank" rel="noopener">' + esc(t[0]) + '</a>'; }).join('、') + '</p>' : '') + '</li>';
  }).join('') + '</ul></div>';
  h += '<div class="card"><h3>✨ AI 經營顧問診斷</h3><p class="small">AI 只把上面規則算好的數字寫成白話建議，不會改任何數字。沒有金鑰也能按「📋 複製提示詞」貼到任何 AI。</p>' +
    '<label class="fld" style="margin-top:.4rem">特別想問的（選填）<textarea id="aiExtra" rows="2" placeholder="例如：我想開在捷運站附近二樓，客群是上班族，這樣的定價合理嗎？">' + esc(lsGet('aiExtra') || '') + '</textarea></label>' +
    '<div class="btns"><button class="btn" data-act="aiRun">✨ 請 AI 診斷</button><button class="btn alt" data-act="aiCopy">📋 複製提示詞</button><button class="btn alt" data-act="aiPaste">📥 貼回 AI 回覆</button><button class="btn alt" data-act="copyMd">📄 複製報告（Markdown）</button></div>' +
    '<div id="aiOut" class="small" style="margin-top:.4rem">' + esc(V.ai) + '</div>' + aiHTML() + '</div>';
  return h;
}
function aiHTML(){
  if(!aiNote) return '';
  var a = aiNote;
  return '<div class="aiout"><p class="ais">' + esc(a.summary) + '</p>' + (a.actions.length ? '<ol>' + a.actions.map(function(x){ return '<li><b>' + esc(x.what) + '</b>：' + esc(x.how) + (x.check ? '<br><span class="small">看成效：' + esc(x.check) + '</span>' : ''); }).join('') + '</ol>' : '') +
    (a.ask ? '<p class="small">💬 可以問顧問或會計師：' + esc(a.ask) + '</p>' : '') + '<p class="small">（AI 產生的內容，可能有錯，請自行判斷）</p></div>';
}

/* ---------- 敏感度 ---------- */
function sensHTML(){
  var t = D.sensitivity(S);
  return '<div class="card"><h3>📊 定價 × 床位使用率 → 每月淨利</h3><p class="small">橫的是每節定價調整幅度，直的是平日與假日使用率同時加減幾個百分點；粗框是目前方案。綠色有賺、黃色小賺（淨利 5 萬內）、紅色虧損。單位：元／月。</p>' +
    '<div class="tscroll"><table class="cmp sens"><thead><tr><th>使用率 ＼ 定價</th>' + t.prices.map(function(p){ return '<th>' + (p > 0 ? '+' : '') + p + '%<br><small>' + N(S.price * (1 + p / 100)) + ' 元</small></th>'; }).join('') + '</tr></thead><tbody>' +
    t.grid.map(function(row, i){ var du = t.utils[i]; return '<tr><th>' + (du > 0 ? '+' : '') + du + ' 個百分點</th>' + row.map(function(v, j){ var cls = v < 0 ? 'lv-bad' : v < 50000 ? 'lv-warn' : 'lv-good'; return '<td class="' + cls + (du === 0 && t.prices[j] === 0 ? ' base' : '') + '">' + N(v) + '</td>'; }).join('') + '</tr>'; }).join('') +
    '</tbody></table></div><p class="small">注意：使用率加上去時，如果師傅人力不夠，淨利會停在人力上限，不會一直往上——這就是「卡在人力」。</p></div>';
}

/* ---------- 方案比較 ---------- */
function plansHTML(){
  var ps = plans(), cur = D.calc(S);
  var h = '<div class="card"><h3>💾 儲存目前方案</h3><p class="small">把目前所有數字存成一個具名方案，可以比較不同店面、不同床數或不同抽成制度。只存在這台裝置。</p>' +
    '<div class="btns"><input id="planName" class="fld" style="flex:1 1 14rem;min-height:2.7rem;border:1.5px solid var(--line);border-radius:2rem;padding:0 .9rem;background:#fff" placeholder="方案名稱，例如：二樓 8 床、底薪＋抽成 30%" maxlength="40"><button class="btn" data-act="planSave">💾 儲存</button></div></div>';
  if(!ps.length) return h + '<div class="card"><p class="small">還沒有儲存的方案。</p></div>';
  h += '<div class="card"><h3>已儲存的方案</h3><ul class="saved">' + ps.map(function(p, i){
    return '<li><span class="nm">' + esc(p.name) + '<small>' + esc(presetLabel(p.preset) || '自訂組合') + '・' + esc(p.savedAt) + '</small></span><button class="btn sm" data-plan="load" data-i="' + i + '">載入</button><button class="btn alt sm" data-plan="rename" data-i="' + i + '">改名</button><button class="btn alt sm" data-plan="del" data-i="' + i + '">刪除</button></li>';
  }).join('') + '</ul></div>';
  var cols = [{name:'目前畫面', c:cur}].concat(ps.map(function(p){ return {name:p.name, c:D.calc(p.state)}; }));
  var rows = [['床位', function(c){ return N(c.beds); }], ['每月節數', function(c){ return N(c.sessions); }], ['瓶頸', function(c){ return c.bottleneck === 'staff' ? '人力' : c.bottleneck === 'space' ? '空間' : '預約'; }],
    ['每月營收', function(c){ return N(c.rev); }], ['每月淨利', function(c){ return N(c.profit); }, 'margin'], ['淨利率', function(c){ return P(c.margin); }, 'margin'],
    ['人事占比', function(c){ return P(c.laborRatio); }, 'laborRatio'], ['租金占比', function(c){ return P(c.rentRatio); }, 'rentRatio'], ['實際使用率', function(c){ return P(c.util); }, 'util'],
    ['兩平使用率', function(c){ return isFinite(c.beUtil) ? P(c.beUtil) : '到不了'; }, 'beUtil'], ['開辦資金', function(c){ return N(c.startup); }], ['回本', function(c){ return M(c.payback); }, 'payback'], ['健檢分數', function(c){ return D.score(D.lights(c)) + ' 分'; }]];
  h += '<div class="card"><h3>📋 方案並排比較</h3><div class="tscroll"><table class="cmp"><thead><tr><th>項目</th>' + cols.map(function(x){ return '<th>' + esc(x.name) + '</th>'; }).join('') + '</tr></thead><tbody>' +
    rows.map(function(r){ return '<tr><td>' + r[0] + '</td>' + cols.map(function(x){ var cls = ''; if(r[2]){ var L = D.LIGHTS.filter(function(l){ return l.k === r[2]; })[0]; cls = 'lv-' + D.level(x.c[r[2]], L); } return '<td class="' + cls + '">' + r[1](x.c) + '</td>'; }).join('') + '</tr>'; }).join('') +
    '</tbody></table></div></div>';
  return h;
}

/* ---------- 說明 ---------- */
function aboutHTML(){
  return '<div class="card"><h3>這是什麼</h3><p>給想開<b>按摩、腳底按摩、精油 SPA、臉部保養、頭皮養護、養生館或舒壓小團體課</b>的人，開店前先把數字攤開來看的試算工具。跟餐飲店看「座位 × 翻桌」不同，這一行的營收由兩個上限決定：<b>床位一天能排幾節</b>，以及<b>師傅一個月做得完幾節</b>，取比較小的那個才是真的能賣的量。</p>' +
    '<h3 style="margin-top:.8rem">推算順序</h3><ol><li>總坪數扣掉櫃檯候客與後場 → 服務區 ÷ 每床坪數 → 床位數</li><li>營業時數 ÷（服務時間＋換床整理）→ 每床每天可排節數</li><li>床位 × 節數 × 平日／假日使用率 → 預約端可賣的節數</li><li>（正職工時＋計件工時）× 可服務比例 ÷ 服務時間 → 師傅做得完的節數</li><li>兩者取小 → 實際節數 × 實收單價（扣套票折扣）＋產品加購 → 營收</li><li>扣租金、底薪＋抽成＋勞健保、耗材、產品進貨、水電、行銷平台、折舊 → 淨利</li></ol>' +
    '<h3 style="margin-top:.8rem">燈號門檻（一般經驗值）</h3><div class="tscroll"><table class="cmp"><thead><tr><th>指標</th><th>綠燈</th><th>黃燈</th></tr></thead><tbody>' +
    D.LIGHTS.map(function(l){ var o = l.low ? '≤ ' : '≥ '; return '<tr><td>' + l.name + '</td><td>' + o + l.th[0] + ' ' + l.unit + '</td><td>' + o + l.th[1] + ' ' + l.unit + '</td></tr>'; }).join('') +
    '</tbody></table></div><p class="small">這是自訂的一般經驗值，不是法規或官方統計。業態範例的數字是虛構的起始值，不代表任何真實店家。</p>' +
    '<p class="small">資料只存在這台裝置的瀏覽器。詳細步驟請看 <a href="manual.html">📖 操作手冊</a>。</p></div>';
}

/* ---------- AI ---------- */
function factsText(){
  var c = D.calc(S), s = c.s, L = [];
  L.push('業態：' + (presetLabel(preset) || '自訂組合') + '；總坪數 ' + s.totalPing + ' 坪、月租 ' + N(s.monthlyRent) + ' 元、' + c.beds + (s.perProvider > 1 ? ' 個墊位（一堂課 ' + s.perProvider + ' 人）' : ' 床'));
  L.push('定價每節 ' + N(s.price) + ' 元、服務 ' + s.serviceMin + ' 分鐘、套票占比 ' + s.pkgPct + '%（平均折扣 ' + s.pkgDiscount + '%）、實收 ' + N(c.effPrice) + ' 元；產品加購占服務營收 ' + s.retailPct + '%');
  L.push('平日／假日床位使用率 ' + s.wdUtil + '%／' + s.weUtil + '%；預約端可賣 ' + N(c.demand) + ' 節、師傅做得完 ' + N(c.staffCap) + ' 節、實際 ' + N(c.sessions) + ' 節（瓶頸：' + (c.bottleneck === 'staff' ? '人力' : c.bottleneck === 'space' ? '空間' : '預約') + '）');
  L.push('人力：正職 ' + s.ftCount + ' 人（底薪 ' + N(s.ftBase) + '）、計件工時 ' + s.ptHours + ' 小時、抽成 ' + s.commissionPct + '%、櫃檯 ' + s.deskCount + ' 人；正職平均月收入 ' + N(c.ftPay) + ' 元');
  L.push('每月營收 ' + N(c.rev) + ' 元、淨利 ' + N(c.profit) + ' 元（淨利率 ' + P(c.margin) + '）');
  L.push('兩平需要每月 ' + (isFinite(c.beSessions) ? N(c.beSessions) + ' 節（床位使用率 ' + P(c.beUtil) + '）' : '無法達到') + '；開辦資金 ' + N(c.startup) + ' 元、回本 ' + M(c.payback));
  L.push('燈號：' + D.lights(c).map(function(l){ return l.name + ' ' + (l.unit === '%' ? P(l.v) : M(l.v)) + '（' + LV[l.lv] + '）'; }).join('、'));
  L.push('規則診斷：' + D.diagnose(c).map(function(d){ return '［' + LV[d.lv] + '］' + d.title; }).join('；'));
  return L.map(function(x){ return '- ' + x; }).join('\n');
}
function aiPrompt(){
  var extra = ($('aiExtra') ? $('aiExtra').value : lsGet('aiExtra') || '').trim();
  return '你是熟悉台灣按摩、SPA、美容與養生服務業的開店顧問。下面是規則計算好的開店試算結果，請用親切、白話的繁體中文（台灣用語）寫診斷。\n' +
    '規則：\n1. 不要更改或重新計算任何數字，只能引用下面出現過的數字。\n2. 不要提到任何真實的品牌、連鎖店或名人，不要模仿任何人的口吻。\n3. 不使用治療、療效等醫療用語；不確定的地方標示【請查證】；不提供稅務或法律意見。\n' +
    '4. 只回傳 JSON：{"summary":"150 字內的整體診斷","actions":[{"what":"開店前最該調整的事（20 字內）","how":"怎麼做（60 字內）","check":"調整後看哪個數字"}],"ask":"建議問會計師或顧問的一個問題"}，actions 最多 3 項，依重要性排序。\n\n' +
    '試算結果：\n' + factsText() + (extra ? '\n\n特別要求：' + extra : '');
}
function applyAi(txt){
  var c = D.cleanAi(TOOL_AI.parseJson(txt));
  if(!c.summary && !c.actions.length) throw new Error('讀不到診斷內容');
  aiNote = c; lsSet('aiNote', JSON.stringify(c)); V.ai = ''; refresh();
}
function mdReport(){
  var c = D.calc(S);
  return '# 養生舒壓館經營評估試算（' + (presetLabel(preset) || '自訂組合') + '）\n\n' + factsText() + '\n\n## 診斷與建議\n' +
    D.diagnose(c).map(function(d){ return '- **［' + LV[d.lv] + '］' + d.title + '**：' + d.why + (d.todo ? ' 👉 ' + d.todo : ''); }).join('\n') +
    (aiNote ? '\n\n## AI 診斷（AI 產生，請自行判斷）\n' + aiNote.summary + '\n' + aiNote.actions.map(function(x, i){ return (i + 1) + '. ' + x.what + '：' + x.how; }).join('\n') : '') +
    '\n\n> 數字為試算估計值，燈號門檻是一般經驗值；不是會計、稅務或投資建議。\n';
}

/* ---------- 列印報表（獨立靜態版，不靠互動版面） ---------- */
function buildPrint(){
  var c = D.calc(S), ls = D.lights(c), dx = D.diagnose(c);
  function tr(a, b, cls){ return '<tr><td>' + a + '</td><td class="r ' + (cls || '') + '">' + b + '</td></tr>'; }
  var h = '<h1>養生舒壓館經營評估試算</h1><div class="small">' + esc(presetLabel(preset) || '自訂組合') + '・產生日期 ' + today() + '</div>' +
    '<div class="cols"><section><h2>每月損益</h2><table>' + tr('實際節數', N(c.sessions) + ' 節（' + c.beds + ' 床，使用率 ' + P(c.util) + '）') + tr('服務營收', N(c.serviceRev)) + tr('產品加購', N(c.retailRev)) + tr('<b>營收合計</b>', '<b>' + N(c.rev) + '</b>') +
    tr('租金', N(c.rent) + '（' + P(c.rentRatio) + '）') + tr('人事（底薪＋抽成＋勞健保）', N(c.labor) + '（' + P(c.laborRatio) + '）') + tr('耗材與洗滌', N(c.consumables)) + tr('產品進貨', N(c.retailCogs)) + tr('水電熱水雜費', N(c.utilities)) + tr('行銷與平台抽成', N(c.marketing)) + tr('裝潢設備折舊', N(c.dep)) +
    tr('<b>每月淨利</b>', '<b>' + N(c.profit) + '（' + P(c.margin) + '）</b>', c.profit < 0 ? 'lv-bad' : '') + '</table></section>' +
    '<section><h2>燈號與關鍵數字</h2><table>' + ls.map(function(l){ return tr(l.name, (l.unit === '%' ? P(l.v) : M(l.v)) + '・' + LV[l.lv], 'lv-' + l.lv); }).join('') +
    tr('兩平每月節數', isFinite(c.beSessions) ? N(c.beSessions) : '到不了') + tr('開辦總資金（含押金）', N(c.startup)) + tr('健檢分數', D.score(ls) + ' 分') + '</table></section></div>' +
    '<section><h2>診斷與建議</h2><table>' + dx.map(function(d){ return '<tr><td class="lv-' + d.lv + '">［' + LV[d.lv] + '］</td><td><b>' + esc(d.title) + '</b><br>' + esc(d.why) + (d.todo ? '<br>👉 ' + esc(d.todo) : '') + '</td></tr>'; }).join('') + '</table></section>' +
    (aiNote ? '<section><h2>AI 診斷（AI 產生，請自行判斷）</h2><p>' + esc(aiNote.summary) + '</p><ol>' + aiNote.actions.map(function(x){ return '<li><b>' + esc(x.what) + '</b>：' + esc(x.how) + '</li>'; }).join('') + '</ol></section>' : '') +
    '<section><h2>試算假設</h2>' + D.GROUPS.map(function(g){ return '<table><tr><th colspan="2">' + g.label + '</th></tr>' + D.VARS.filter(function(v){ return v.g === g.id; }).map(function(v){ return tr(v.label, S[v.id].toLocaleString('en-US') + ' ' + v.unit); }).join('') + '</table>'; }).join('') + '</section>' +
    '<p class="small">本報表為依輸入數字推估的試算結果，燈號門檻是一般經驗值，不是正式財務報表，也不能取代會計師或專業顧問的意見。工具作者：Mark Tsai（蔡豐全）</p>';
  $('printReport').innerHTML = h;
}

/* ---------- 彈窗、警語、設定 ---------- */
function openModal(h){ $('modalBox').innerHTML = h; $('modal').classList.add('show'); $('modalBox').scrollTop = 0; var f = $('modalBox').querySelector('button,a,input'); if(f) f.focus(); }
function closeModal(){ $('modal').classList.remove('show'); }
var toastT;
function toast(m){ var o = document.querySelector('.toast'); if(o) o.remove(); var t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = m; document.body.appendChild(t); clearTimeout(toastT); toastT = setTimeout(function(){ t.remove(); }, 3000); }
function copyText(text, msg){
  function fb(){ var ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); try{ document.execCommand('copy'); toast(msg); }catch(e){ toast('複製失敗，請手動選取'); } ta.remove(); }
  if(navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function(){ toast(msg); }, fb); else fb();
}
var WARN_HTML = '<h2>⚠ 使用警語</h2><ul>' +
  '<li>所有數字（含業態範例）都是<b>可調整的估計起點</b>，不是市場調查或官方統計；範例不代表任何真實店家。</li>' +
  '<li>燈號門檻是自訂的<b>一般經驗值</b>，地點、客群、經營方式不同差異很大。</li>' +
  '<li>本工具不是會計、稅務、勞動法規或投資建議；薪資制度（底薪、抽成、承攬）與勞健保負擔請依實際狀況並諮詢會計師或主管機關。</li>' +
  '<li>按摩、美容、養生類服務的宣傳不要使用醫療療效用語；開業登記、場所與衛生相關規定請向地方主管機關查證。</li>' +
  '<li>診斷由規則自動產生，只是提醒方向；AI 診斷是 AI 產生的文字，可能有錯，請自行判斷。</li>' +
  '<li>資料只存在這台裝置的瀏覽器，不會上傳；使用 AI 時，試算數字會直接傳給你選的 AI 服務。</li>' +
  '<li>本工具為非官方工具，與文中提到的各家 AI 服務（Google Gemini、OpenAI、Anthropic Claude、OpenRouter、xAI Grok、DeepSeek 等）無隸屬或合作關係；這些名稱為其所有者的商標。</li></ul>';
function showWarn(){ openModal(WARN_HTML + '<div class="vstack"><button class="btn" data-act="close">我知道了</button></div>'); }
function sec(id, title, val, body){ return '<details class="set-sec" data-sec="' + id + '"><summary><span class="sst">' + title + '</span><span class="ssv">' + esc(val) + '</span></summary><div class="set-body">' + body + '</div></details>'; }
function openSettings(){
  var xl = lsGet('fsize') === 'xl';
  openModal('<div class="bar"><h2 style="flex:1 1 0">⚙ 常用設定</h2><button class="ibtn" data-act="foldall">全部展開／收合</button></div>' +
    sec('data', '資料', '只存在這台裝置', '<p class="small">備份檔包含目前試算與所有已儲存的方案。換電腦或手機前先下載，再到新裝置還原。</p><div class="vstack"><button class="btn" data-act="backup">下載備份檔</button><button class="btn alt" data-act="restore">從備份檔還原</button><button class="btn red" data-act="wipe">清除全部資料</button></div><input type="file" id="restoreFile" accept=".json,application/json" hidden>') +
    sec('ai', '🤖 AI 設定', window.TOOL_AI ? TOOL_AI.status() : '', window.TOOL_AI ? TOOL_AI.settingsHTML() : '') +
    sec('view', '顯示', xl ? '大字' : '標準字', '<div class="vstack"><button class="btn' + (xl ? ' alt' : '') + '" data-fontsize="m">標準字</button><button class="btn' + (xl ? '' : ' alt') + '" data-fontsize="xl">大字</button></div>') +
    sec('about', '關於本工具', '', '<p>養生舒壓館經營評估試算：把坪數、床位、預約率、師傅工時與抽成串成一條推算鏈，開店前先看賺不賺、多久回本。<br>👤 創作者 Mark Tsai（蔡豐全）<br><a href="manual.html#creator">創作者資料與聯絡方式</a></p><div class="vstack"><a class="btn alt" href="manual.html">📖 操作手冊</a><button class="btn alt" data-act="warn">⚠ 使用警語</button>' +
      (standalone ? '' : '<button class="btn alt" data-act="install">📲 加入主畫面</button>') + '</div><p class="small" style="margin-top:.5rem">訪客數 <img src="' + COUNTER + '" alt="訪客次數" height="20" loading="lazy" style="vertical-align:middle"></p>') +
    '<div class="vstack"><button class="btn" data-act="close">關閉</button></div>');
  var open = lsJson('fold', []);
  document.querySelectorAll('.set-sec').forEach(function(d){ d.open = open.indexOf(d.dataset.sec) >= 0; d.addEventListener('toggle', saveFold); });
  $('restoreFile').addEventListener('change', restoreFile);
  if(window.TOOL_AI) TOOL_AI.bind(function(){ openSettings(); var d = document.querySelector('.set-sec[data-sec="ai"]'); if(d) d.open = true; });
}
function saveFold(){ var o = []; document.querySelectorAll('.set-sec').forEach(function(d){ if(d.open) o.push(d.dataset.sec); }); lsSet('fold', JSON.stringify(o)); }
function applyView(){ document.documentElement.dataset.fsize = lsGet('fsize') === 'xl' ? 'xl' : 'm'; }

/* ---------- 檔案 ---------- */
function download(name, text, type){ var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], {type:type})); a.download = name; document.body.appendChild(a); a.click(); setTimeout(function(){ URL.revokeObjectURL(a.href); a.remove(); }, 500); }
function restoreFile(ev){
  var f = ev.target.files[0]; if(!f) return;
  var rd = new FileReader();
  rd.onload = function(){
    try{
      var j = JSON.parse(rd.result); if(j.app !== 'wellness-feasibility-calculator' || !j.state) throw 0;
      S = D.normState(j.state); preset = typeof j.preset === 'string' ? j.preset : '';
      setPlans((Array.isArray(j.plans) ? j.plans : []).filter(function(p){ return p && p.state; }).map(function(p){ return {name:String(p.name || '未命名方案').slice(0, 40), preset:String(p.preset || ''), savedAt:String(p.savedAt || ''), state:D.normState(p.state)}; }));
      save(); closeModal(); render(); toast('已還原備份');
    }catch(e){ toast('這不是養生舒壓館試算的備份檔'); }
  };
  rd.readAsText(f);
}

/* ---------- 事件 ---------- */
function goTab(t){ V.tab = t; lsSet('tab', t); document.querySelectorAll('.tabs button').forEach(function(b){ b.setAttribute('aria-selected', b.dataset.tab === t); }); document.querySelectorAll('.panel').forEach(function(s){ s.hidden = s.dataset.p !== t; }); }
function syncInputs(){ D.VARS.forEach(function(v){ var a = document.querySelector('[data-v="' + v.id + '"]'), b = document.querySelector('[data-r="' + v.id + '"]'); if(a) a.value = S[v.id]; if(b) b.value = S[v.id]; }); }
var ACT = {
  settings:openSettings, close:closeModal, warn:showWarn,
  print:function(){ buildPrint(); setTimeout(function(){ window.print(); }, 50); },
  foldall:function(){ var d = document.querySelectorAll('.set-sec'), any = Array.prototype.some.call(d, function(x){ return !x.open; }); d.forEach(function(x){ x.open = any; }); saveFold(); },
  reset:function(){ S = D.defaults(); preset = ''; save(); syncInputs(); refresh(); toast('已重設為基準假設（已儲存的方案不受影響）'); },
  aiCopy:function(){ copyText(aiPrompt(), '已複製提示詞，可以貼到任何 AI'); },
  copyMd:function(){ copyText(mdReport(), '已複製報告（Markdown）'); },
  aiRun:function(){
    var out = $('aiOut');
    if(!window.TOOL_AI || !TOOL_AI.ready()){ out.textContent = '還沒有設定 AI 金鑰：到 ⚙ 常用設定 →「🤖 AI 設定」填入，或按「📋 複製提示詞」貼到任何 AI，再按「📥 貼回 AI 回覆」。'; return; }
    V.ai = 'AI 思考中…'; out.textContent = V.ai;
    TOOL_AI.callLLM(aiPrompt(), null, true, function(m){ V.ai = m; var o = $('aiOut'); if(o) o.textContent = m; }).then(function(t){ try{ applyAi(t); }catch(e){ V.ai = '❌ ' + e.message; $('aiOut').textContent = V.ai; } }, function(e){ V.ai = '❌ ' + e.message; $('aiOut').textContent = V.ai; });
  },
  aiPaste:function(){ openModal('<h2>貼回 AI 回覆</h2><p class="small">把 AI 回的 JSON 整段貼進來（前後有其他文字也沒關係）。</p><label class="fld">AI 回覆<textarea id="aiPasteBox" rows="8"></textarea></label><div class="vstack"><button class="btn" data-act="aiPasteApply">套用</button><button class="btn alt" data-act="close">取消</button></div><p class="small" id="aiPasteMsg"></p>'); },
  aiPasteApply:function(){ try{ applyAi($('aiPasteBox').value); closeModal(); toast('已放上 AI 診斷'); }catch(e){ $('aiPasteMsg').textContent = '❌ ' + e.message; } },
  planSave:function(){
    var name = ($('planName').value || '').trim().slice(0, 40) || presetLabel(preset) || '未命名方案', ps = plans();
    var item = {name:name, preset:preset, savedAt:today(), state:JSON.parse(JSON.stringify(S))};
    var i = ps.map(function(p){ return p.name; }).indexOf(name);
    if(i >= 0){ V.pending = {i:i, item:item}; openModal('<h2>已經有「' + esc(name) + '」</h2><p>要用目前的數字覆蓋嗎？</p><div class="vstack"><button class="btn" data-act="planOverwrite">覆蓋</button><button class="btn alt" data-act="close">取消</button></div>'); return; }
    ps.push(item); setPlans(ps); refresh(); toast('已儲存方案「' + name + '」');
  },
  planOverwrite:function(){ var ps = plans(); if(V.pending){ ps[V.pending.i] = V.pending.item; setPlans(ps); V.pending = null; } closeModal(); refresh(); toast('已覆蓋'); },
  planRenameYes:function(){ var ps = plans(), n = ($('renameBox').value || '').trim().slice(0, 40); if(n && ps[V.pending]){ ps[V.pending].name = n; setPlans(ps); } closeModal(); refresh(); },
  planDelYes:function(){ var ps = plans(); ps.splice(V.pending, 1); setPlans(ps); closeModal(); refresh(); toast('已刪除方案'); },
  backup:function(){ download('養生舒壓館試算備份-' + today() + '.json', JSON.stringify({app:'wellness-feasibility-calculator', v:1, saved:new Date().toISOString(), state:S, preset:preset, plans:plans()}, null, 1), 'application/json'); },
  restore:function(){ $('restoreFile').click(); },
  wipe:function(){ openModal('<h2>清除全部資料？</h2><p>目前試算、已儲存的方案、AI 診斷都會刪掉，無法復原。建議先下載備份檔。</p><div class="vstack"><button class="btn red" data-act="wipeYes">確定清除</button><button class="btn alt" data-act="close">取消</button></div>'); },
  wipeYes:function(){ ['state', 'preset', 'plans', 'aiNote', 'aiExtra', 'grpOpen'].forEach(lsDel); S = D.defaults(); preset = ''; aiNote = null; V.ai = ''; closeModal(); render(); toast('已清除'); },
  install:function(){
    var m = ios ? '請按 Safari 下方的「分享」圖示，選「加入主畫面」。' : '請按瀏覽器網址列右側的安裝圖示，或右上角選單的「安裝應用程式／加到主畫面」。';
    if(window._dp){ window._dp.prompt(); window._dp.userChoice.then(function(){ window._dp = null; }); }
    else openModal('<h2>📲 加入主畫面</h2><p>' + m + '</p><div class="vstack"><button class="btn" data-act="close">知道了</button></div>');
  }
};
document.addEventListener('click', function(ev){
  var el = ev.target.closest('[data-act],[data-tab],[data-fontsize],[data-preset],[data-plan]');
  if(!el){ if(ev.target.id === 'modal') closeModal(); return; }
  var ds = el.dataset;
  if(ds.act){ if(el.tagName === 'A') ev.preventDefault(); if(ACT[ds.act]) ACT[ds.act](); return; }
  if(ds.tab){ goTab(ds.tab); return; }
  if(ds.fontsize){ lsSet('fsize', ds.fontsize); applyView(); openSettings(); return; }
  if(ds.preset){ S = D.applyPreset(ds.preset); preset = ds.preset; save(); syncInputs(); refresh(); toast('已套用範例：' + presetLabel(preset)); return; }
  if(ds.plan){
    var i = +ds.i, p = plans()[i]; if(!p) return;
    if(ds.plan === 'load'){ S = D.normState(p.state); preset = p.preset || ''; save(); syncInputs(); refresh(); goTab('calc'); toast('已載入「' + p.name + '」'); }
    else if(ds.plan === 'rename'){ V.pending = i; openModal('<h2>方案改名</h2><label class="fld">新名稱<input id="renameBox" maxlength="40" value="' + esc(p.name) + '"></label><div class="vstack"><button class="btn" data-act="planRenameYes">確定</button><button class="btn alt" data-act="close">取消</button></div>'); }
    else if(ds.plan === 'del'){ V.pending = i; openModal('<h2>刪除「' + esc(p.name) + '」？</h2><div class="vstack"><button class="btn red" data-act="planDelYes">確定刪除</button><button class="btn alt" data-act="close">取消</button></div>'); }
  }
});
document.addEventListener('input', function(ev){
  var t = ev.target, ds = t.dataset, id = ds.v || ds.r;
  if(t.id === 'aiExtra'){ lsSet('aiExtra', t.value); return; }
  if(!id || t.value === '') return;
  var n = Number(t.value); if(!isFinite(n)) return;
  var v = D.VMAP[id]; S[id] = Math.min(v.max, Math.max(v.min, n));
  var other = document.querySelector(ds.v ? '[data-r="' + id + '"]' : '[data-v="' + id + '"]'); if(other) other.value = ds.v ? S[id] : t.value;
  preset = ''; save(); refresh();
});
// 離開數字欄時，空白或超出範圍的值整理回合法值
document.addEventListener('change', function(ev){
  var t = ev.target, id = t.dataset.v; if(!id) return;
  if(String(S[id]) !== t.value) t.value = S[id];
});
document.addEventListener('toggle', function(ev){
  if(!ev.target.classList || !ev.target.classList.contains('grp')) return;
  var o = []; document.querySelectorAll('.grp').forEach(function(d){ if(d.open) o.push(d.dataset.g); }); lsSet('grpOpen', JSON.stringify(o));
}, true);
document.addEventListener('keydown', function(e){ if(e.key === 'Escape' && $('modal').classList.contains('show')) closeModal(); });
window.addEventListener('beforeprint', buildPrint);

/* ---------- 跑馬燈（工作區共用公告，不可關） ---------- */
function initMarquee(){
  var URL_ = "https://script.google.com/macros/s/AKfycbwKX0DNNbY8y4nf90BFTHtxgfqJcHHcZasRrgycl4QAe52_hkjMWSkYk4xOsqU-JPCROw/exec";
  var REFRESH = 20 * 60 * 1000, bar = $('marqueeBar'), track = $('marqueeTrack'), lastKey = null;
  function appendText(c, text){ var re = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, li = 0, m; while((m = re.exec(text))){ if(m.index > li) c.appendChild(document.createTextNode(text.slice(li, m.index))); var a = document.createElement('a'); a.href = m[2]; a.textContent = m[1]; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.style.color = 'inherit'; a.style.textDecoration = 'underline'; c.appendChild(a); li = re.lastIndex; } if(li < text.length) c.appendChild(document.createTextNode(text.slice(li))); }
  function renderM(items){
    if(!items || !items.length) return;
    var k = JSON.stringify(items); if(k === lastKey) return; lastKey = k; track.innerHTML = '';
    var fr = document.createDocumentFragment();
    function pass(){ items.forEach(function(it, i){ if(i > 0) fr.appendChild(document.createTextNode('　★　')); appendText(fr, String(it)); }); }
    pass(); fr.appendChild(document.createTextNode('　★　')); pass(); track.appendChild(fr);
    bar.classList.add('show'); document.body.classList.add('has-marquee');
    track.style.animationDuration = Math.max(track.scrollWidth / 2 / 60, 12) + 's';
  }
  function fetchM(){ fetch(URL_, {method:'POST', body:JSON.stringify({serial:''})}).then(function(r){ return r.json(); }).then(function(d){ if(d && Array.isArray(d.marquee) && d.marquee.length){ lsSet('marquee', JSON.stringify(d.marquee)); renderM(d.marquee); } }).catch(function(){}); }
  renderM(lsJson('marquee', [])); fetchM(); setInterval(fetchM, REFRESH);
}

/* ---------- 啟動 ---------- */
window.addEventListener('beforeinstallprompt', function(e){ e.preventDefault(); window._dp = e; });
if('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('service-worker.js').catch(function(){});
(function(){ if(!window.TOOL_WATERMARK) return; var w = document.createElement('div'); w.id = 'pdfWatermark'; w.setAttribute('aria-hidden', 'true'); w.innerHTML = '<img alt="" src="' + window.TOOL_WATERMARK + '">'; document.body.appendChild(w); })();
applyView(); render(); initMarquee();
if(!lsGet('warnSeen')){ lsSet('warnSeen', '1'); showWarn(); }
// 測試掛鉤
window._tool = {render:render, buildPrint:buildPrint, aiPrompt:aiPrompt, applyAi:applyAi, get S(){ return S; }, get preset(){ return preset; }};
})();
