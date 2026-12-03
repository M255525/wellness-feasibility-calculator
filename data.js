/* 養生舒壓館經營評估試算：計算引擎（window.WFC；node 可 require）
   坪數配置 → 床位數 → 時段產能 × 使用率（需求面）vs 師傅可服務工時（人力面）→ 取小的當實際節數
   → 營收（服務＋產品加購，扣套票折扣）→ 各項成本 → 淨利、兩平床位使用率、回本月數。
   燈號門檻都是自訂的一般經驗值，不是法規或官方統計。 */
(function(root){
'use strict';

function r1(v){ return Math.round(v * 10) / 10; }
function clamp(v, lo, hi){ return Math.min(hi, Math.max(lo, v)); }

var GROUPS = [
  {id:'space', label:'🏠 空間與床位', desc:'總坪數扣掉櫃檯候客與後場，剩下的服務區能擺幾床（間）——床位就是這門生意的「座位」。'},
  {id:'service', label:'💆 定價與預約率', desc:'一床一天能排幾節 × 有幾成時段被約滿，再乘上每節價格，就是服務營收的引擎。'},
  {id:'staff', label:'🧑‍⚕️ 人力與抽成', desc:'這行最大的成本是人：底薪＋抽成。師傅的可服務工時也是產能上限，床再多沒人做也是空的。'},
  {id:'cost', label:'🧴 耗材與營運費用', desc:'精油、毛巾床單洗滌、熱水空調、平台抽成，占營收的比例。'},
  {id:'capex', label:'🔨 開辦投資', desc:'裝潢、設備、開幕行銷與押金，決定要準備多少錢、多久回本。'}
];

// band：落在區間內顯示「建議範圍」提示（自訂經驗值）
var VARS = [
  {id:'monthlyRent', g:'space', label:'月租金', unit:'元', min:10000, max:400000, step:1000, def:90000, desc:'每月固定租金。舒壓館多在二樓或巷弄，租金通常比一樓店面低，但招牌曝光也較弱。'},
  {id:'totalPing', g:'space', label:'總坪數', unit:'坪', min:8, max:150, step:1, def:30, desc:'承租的總面積。真正能擺床的服務區，還要扣掉下面兩項。'},
  {id:'frontPct', g:'space', label:'櫃檯／候客區占比', unit:'%', min:3, max:30, step:1, def:14, desc:'接待櫃檯、候客沙發、泡腳區、更衣置物。精品型會館這塊比較大，平價店壓得比較低。'},
  {id:'backPct', g:'space', label:'後場占比', unit:'%', min:3, max:30, step:1, def:12, desc:'備品倉、洗衣烘乾、茶水間、員工休息區與走道。'},
  {id:'pingPerBed', g:'space', label:'每床（間）坪數', unit:'坪', min:0.8, max:8, step:0.1, def:2.6, desc:'套用在「服務區」上，不是總坪數。開放式足底沙發約 1–1.6 坪、半開放隔簾 2–3 坪、獨立房含淋浴 3.5–5 坪。'},
  {id:'openHours', g:'space', label:'每日營業時數', unit:'小時', min:4, max:18, step:0.5, def:11, desc:'例如 11:00–22:00 就是 11 小時。最後一節要在打烊前結束，所以可排節數會無條件捨去。'},

  {id:'price', g:'service', label:'每節定價', unit:'元', min:200, max:8000, step:50, def:1300, desc:'單次療程（或一堂課）的牌價。'},
  {id:'serviceMin', g:'service', label:'每節服務時間', unit:'分鐘', min:15, max:180, step:5, def:60, desc:'客人實際躺在床上（或上課）的時間。'},
  {id:'cleanMin', g:'service', label:'換床整理時間', unit:'分鐘', min:0, max:40, step:1, def:10, desc:'換床單、消毒、通風、客人更衣。這段時間床位不能賣，越長一天能排的節數越少。'},
  {id:'wdUtil', g:'service', label:'平日床位使用率', unit:'%', min:5, max:100, step:1, def:34, desc:'平日所有可排時段裡，有幾成被約走。平日白天通常是淡時段，拉不高很正常。'},
  {id:'weUtil', g:'service', label:'假日床位使用率', unit:'%', min:5, max:100, step:1, def:62, desc:'假日與晚上是主力時段，熱門店可以到 7–9 成。'},
  {id:'wdDays', g:'service', label:'平日營業天數／月', unit:'天', min:10, max:26, step:1, def:22, desc:'每月平日營業天數。'},
  {id:'weDays', g:'service', label:'假日營業天數／月', unit:'天', min:0, max:12, step:1, def:8, desc:'每月週末與連假營業天數。'},
  {id:'pkgPct', g:'service', label:'套票／儲值占比', unit:'%', min:0, max:90, step:1, def:30, desc:'有幾成節數是用套票或儲值金消費。套票讓現金先進來，但每節實收比牌價低。'},
  {id:'pkgDiscount', g:'service', label:'套票平均折扣', unit:'%', min:0, max:50, step:1, def:15, desc:'套票比單次牌價便宜幾成。例如 10 送 2 約等於打 83 折，就是 17%。'},
  {id:'retailPct', g:'service', label:'產品加購營收', unit:'% 服務營收', min:0, max:80, step:1, def:8, desc:'精油、保養品、居家保健用品等店內零售，用「占服務營收幾 %」表示。'},
  {id:'perProvider', g:'service', label:'一位服務人員同時服務人數', unit:'人', min:1, max:20, step:1, def:1, desc:'按摩、SPA、美容都是一對一，填 1。小團體課程（例如伸展舒壓課）一位老師帶多人，就填一堂課的人數上限，床位改成墊位。'},

  {id:'ftCount', g:'staff', label:'正職師傅人數', unit:'人', min:0, max:30, step:1, def:6, desc:'領底薪＋抽成的正職芳療師／按摩師／美容師（或老師）。'},
  {id:'ftBase', g:'staff', label:'正職底薪', unit:'元/月', min:0, max:70000, step:500, def:26000, desc:'每月固定底薪（不含抽成）。純抽成制填 0，但要注意是否符合基本工資規定【請查證】。'},
  {id:'ftHours', g:'staff', label:'正職每月排班時數', unit:'小時', min:80, max:260, step:4, def:208, desc:'每位正職每月在店時數，例如每天 8 小時 × 26 天＝208。'},
  {id:'ptHours', g:'staff', label:'計件師傅月總工時', unit:'小時', min:0, max:2000, step:10, def:400, desc:'兼職或計件師傅每月在店總時數，只領抽成沒有底薪，用來補尖峰時段的產能。'},
  {id:'productivePct', g:'staff', label:'可服務時數比例', unit:'%', min:30, max:100, step:1, def:60, desc:'在店時數裡真的在服務客人的比例，扣掉等客、休息、教育訓練。'},
  {id:'commissionPct', g:'staff', label:'服務抽成', unit:'% 服務營收', min:0, max:70, step:1, def:32, desc:'師傅每做一節分到的比例。底薪越高抽成通常越低，純抽成制常見 40–60%。'},
  {id:'deskCount', g:'staff', label:'櫃檯／店長人數', unit:'人', min:0, max:8, step:1, def:1, desc:'不直接服務客人的接待、預約、店務人員（老闆自己顧櫃檯也要算一份薪水）。'},
  {id:'deskWage', g:'staff', label:'櫃檯／店長月薪', unit:'元/月', min:25000, max:80000, step:500, def:36000, desc:'櫃檯或店長的平均月薪。'},
  {id:'burdenPct', g:'staff', label:'勞健保／勞退提撥率', unit:'%', min:0, max:25, step:0.5, def:15, desc:'雇主在薪資外要負擔的勞保、健保、勞退。計件師傅若是承攬關係，這部分只算在正職身上。'},

  {id:'consumablesPct', g:'cost', label:'耗材與洗滌', unit:'% 服務營收', min:0, max:25, step:0.5, def:6, band:[3, 8], desc:'精油、乳霜、拋棄式用品、毛巾床單送洗或自洗的水電洗劑。'},
  {id:'retailCogsPct', g:'cost', label:'產品進貨成本', unit:'% 產品營收', min:10, max:90, step:1, def:50, band:[35, 60], desc:'零售產品的進貨成本占產品售價的比例。'},
  {id:'utilitiesPct', g:'cost', label:'水電、熱水與雜費', unit:'% 營收', min:1, max:15, step:0.5, def:5, band:[3, 8], desc:'空調、熱水、香氛機、清潔、預約系統月費等。有淋浴、蒸氣、泡腳的店會偏高。'},
  {id:'marketingPct', g:'cost', label:'行銷與平台抽成', unit:'% 營收', min:0, max:25, step:0.5, def:7, band:[3, 8], desc:'社群廣告、預約平台或團購券抽成、刷卡與行動支付手續費。'},

  {id:'renoPerPing', g:'capex', label:'每坪裝潢造價', unit:'元/坪', min:10000, max:200000, step:1000, def:55000, desc:'隔間、木作、燈光、空調、衛浴與管線。獨立房含淋浴的會館比開放式足底店貴很多。'},
  {id:'equipPerBed', g:'capex', label:'每床設備費', unit:'元/床', min:0, max:400000, step:1000, def:45000, desc:'按摩床或足底沙發、毛巾保溫櫃、儀器等，平均分到每一床。'},
  {id:'openingCost', g:'capex', label:'開幕行銷與其他開辦費', unit:'元', min:0, max:2000000, step:10000, def:150000, desc:'招牌、開幕活動、首批備品、員工訓練期薪水等一次性支出。'},
  {id:'depMonths', g:'capex', label:'折舊攤提月數', unit:'月', min:12, max:84, step:6, def:36, desc:'裝潢與設備分幾個月攤進成本，一般抓 3 年（36 個月）。'},
  {id:'depositMonths', g:'capex', label:'押金月數', unit:'個月租金', min:0, max:4, step:0.5, def:2, desc:'簽約時要先付的押金，退租時會退回，不算成本但要準備現金。'}
];
var VMAP = {};
VARS.forEach(function(v){ VMAP[v.id] = v; });

function defaults(){ var s = {}; VARS.forEach(function(v){ s[v.id] = v.def; }); return s; }

var PRESETS = [
  {id:'foot', emoji:'🦶', label:'腳底按摩／傳統整復', blurb:'開放式沙發排得密、價格親民、營業到深夜，師傅多為高抽成。',
    o:{monthlyRent:75000, totalPing:24, frontPct:10, backPct:10, pingPerBed:1.5, openHours:14, price:900, serviceMin:60, cleanMin:5, wdUtil:18, weUtil:45, wdDays:22, weDays:8, pkgPct:15, pkgDiscount:12, retailPct:2, perProvider:1,
       ftCount:4, ftBase:0, ftHours:240, ptHours:900, productivePct:60, commissionPct:52, deskCount:1, deskWage:33000, burdenPct:15,
       consumablesPct:4, retailCogsPct:50, utilitiesPct:5, marketingPct:5, renoPerPing:30000, equipPerBed:25000, openingCost:100000, depMonths:36, depositMonths:2}},
  {id:'spa', emoji:'🌿', label:'精油芳療 SPA 會館', blurb:'獨立房含淋浴、單價高、療程長，耗材與裝潢都貴，靠套票留客。',
    o:{monthlyRent:150000, totalPing:55, frontPct:18, backPct:14, pingPerBed:4.2, openHours:11, price:2600, serviceMin:90, cleanMin:20, wdUtil:30, weUtil:60, wdDays:22, weDays:8, pkgPct:45, pkgDiscount:18, retailPct:12, perProvider:1,
       ftCount:7, ftBase:28000, ftHours:208, ptHours:200, productivePct:55, commissionPct:25, deskCount:2, deskWage:38000, burdenPct:15,
       consumablesPct:8, retailCogsPct:45, utilitiesPct:6.5, marketingPct:6, renoPerPing:90000, equipPerBed:80000, openingCost:300000, depMonths:48, depositMonths:2}},
  {id:'facial', emoji:'✨', label:'臉部保養／美容護膚', blurb:'小坪數、半開放隔間，產品加購與療程套票是利潤關鍵。',
    o:{monthlyRent:55000, totalPing:22, frontPct:16, backPct:12, pingPerBed:3, openHours:10, price:1600, serviceMin:75, cleanMin:15, wdUtil:29, weUtil:57, wdDays:22, weDays:8, pkgPct:55, pkgDiscount:20, retailPct:25, perProvider:1,
       ftCount:4, ftBase:28000, ftHours:208, ptHours:0, productivePct:55, commissionPct:22, deskCount:0, deskWage:32000, burdenPct:15,
       consumablesPct:9, retailCogsPct:40, utilitiesPct:4, marketingPct:7, renoPerPing:50000, equipPerBed:120000, openingCost:120000, depMonths:36, depositMonths:2}},
  {id:'scalp', emoji:'💧', label:'頭皮養護／洗髮舒壓', blurb:'躺洗床占位小、節數短、翻床快，熱水與洗護用品用量大。',
    o:{monthlyRent:60000, totalPing:22, frontPct:14, backPct:12, pingPerBed:2.4, openHours:11, price:1000, serviceMin:50, cleanMin:10, wdUtil:25, weUtil:53, wdDays:22, weDays:8, pkgPct:35, pkgDiscount:15, retailPct:18, perProvider:1,
       ftCount:4, ftBase:27000, ftHours:208, ptHours:250, productivePct:55, commissionPct:24, deskCount:1, deskWage:32000, burdenPct:15,
       consumablesPct:7, retailCogsPct:45, utilitiesPct:7.5, marketingPct:6, renoPerPing:45000, equipPerBed:60000, openingCost:100000, depMonths:36, depositMonths:2}},
  {id:'meridian', emoji:'🍵', label:'經絡養生館／艾灸調理', blurb:'中高單價、熟客回流率高，套票占比大，廣告用語要特別小心。',
    o:{monthlyRent:65000, totalPing:28, frontPct:14, backPct:12, pingPerBed:2.8, openHours:10, price:1500, serviceMin:70, cleanMin:15, wdUtil:26, weUtil:54, wdDays:22, weDays:8, pkgPct:50, pkgDiscount:18, retailPct:10, perProvider:1,
       ftCount:5, ftBase:27000, ftHours:208, ptHours:120, productivePct:55, commissionPct:25, deskCount:1, deskWage:32000, burdenPct:15,
       consumablesPct:6, retailCogsPct:50, utilitiesPct:5.5, marketingPct:5, renoPerPing:45000, equipPerBed:40000, openingCost:120000, depMonths:36, depositMonths:2}},
  {id:'stretch', emoji:'🧘', label:'伸展舒壓小團體課', blurb:'一位老師帶多人、墊位就是床位，晚上與週末是主力，空堂成本最高。',
    o:{monthlyRent:70000, totalPing:45, frontPct:15, backPct:10, pingPerBed:2.4, openHours:6, price:420, serviceMin:60, cleanMin:15, wdUtil:38, weUtil:55, wdDays:22, weDays:8, pkgPct:70, pkgDiscount:22, retailPct:4, perProvider:12,
       ftCount:1, ftBase:36000, ftHours:160, ptHours:70, productivePct:80, commissionPct:15, deskCount:1, deskWage:32000, burdenPct:15,
       consumablesPct:3, retailCogsPct:50, utilitiesPct:4, marketingPct:8, renoPerPing:30000, equipPerBed:8000, openingCost:120000, depMonths:36, depositMonths:2}}
];

function normState(s){
  var o = defaults();
  if(s && typeof s === 'object') VARS.forEach(function(v){
    var n = Number(s[v.id]);
    if(s[v.id] !== '' && s[v.id] != null && isFinite(n)) o[v.id] = clamp(n, v.min, v.max);
  });
  return o;
}
function applyPreset(id){ var p = PRESETS.filter(function(x){ return x.id === id; })[0]; return p ? normState(p.o) : defaults(); }

/* ---------- 計算 ---------- */
function calc(s){
  s = normState(s);
  var pc = function(v){ return v / 100; };
  var servicePct = Math.max(0, 1 - pc(s.frontPct) - pc(s.backPct));
  var servicePing = s.totalPing * servicePct;
  var beds = Math.max(0, Math.floor(servicePing / s.pingPerBed + 1e-9));
  var slotMin = s.serviceMin + s.cleanMin;
  var slots = Math.max(0, Math.floor(s.openHours * 60 / slotMin + 1e-9));
  var days = s.wdDays + s.weDays;
  var bedCap = beds * slots * days;                                     // 每月最多可賣節數（以人次計）
  var demand = beds * slots * (pc(s.wdUtil) * s.wdDays + pc(s.weUtil) * s.weDays);
  var rawStaffHours = s.ftCount * s.ftHours + s.ptHours;
  var staffHours = rawStaffHours * pc(s.productivePct);
  var staffCap = staffHours * 60 / s.serviceMin * s.perProvider;
  var sessions = Math.min(demand, staffCap);
  var bottleneck = beds === 0 || slots === 0 ? 'space' : staffCap + 1e-9 < demand ? 'staff' : 'demand';
  var util = bedCap > 0 ? sessions / bedCap : 0;
  var staffLoad = staffCap > 0 ? sessions / staffCap : 0;

  var effPrice = s.price * (1 - pc(s.pkgPct) * pc(s.pkgDiscount));
  var serviceRev = sessions * effPrice;
  var retailRev = serviceRev * pc(s.retailPct);
  var rev = serviceRev + retailRev;

  var ftShare = rawStaffHours > 0 ? s.ftCount * s.ftHours / rawStaffHours : 0;
  var commission = serviceRev * pc(s.commissionPct);
  var baseWages = s.ftCount * s.ftBase + s.deskCount * s.deskWage;
  var burden = (baseWages + commission * ftShare) * pc(s.burdenPct);
  var labor = baseWages + commission + burden;
  var consumables = serviceRev * pc(s.consumablesPct);
  var retailCogs = retailRev * pc(s.retailCogsPct);
  var utilities = rev * pc(s.utilitiesPct);
  var marketing = rev * pc(s.marketingPct);
  var reno = s.totalPing * s.renoPerPing, equip = beds * s.equipPerBed;
  var dep = (reno + equip) / s.depMonths;
  var costs = s.monthlyRent + labor + consumables + retailCogs + utilities + marketing + dep;
  var profit = rev - costs;
  function ratio(v){ return rev > 0 ? v / rev * 100 : (v > 0 ? Infinity : 0); }

  // 損益兩平：固定成本 ÷ 每節邊際貢獻
  var fixed = s.monthlyRent + baseWages * (1 + pc(s.burdenPct)) + dep;
  var revPerSession = effPrice * (1 + pc(s.retailPct));
  var varPerSession = effPrice * pc(s.commissionPct) * (1 + pc(s.burdenPct) * ftShare) + effPrice * pc(s.consumablesPct) +
    effPrice * pc(s.retailPct) * pc(s.retailCogsPct) + revPerSession * (pc(s.utilitiesPct) + pc(s.marketingPct));
  var contrib = revPerSession - varPerSession;
  var beSessions = contrib > 0 ? fixed / contrib : Infinity;
  var beUtil = bedCap > 0 && isFinite(beSessions) ? beSessions / bedCap : Infinity;
  var beRev = isFinite(beSessions) ? beSessions * revPerSession : Infinity;
  var beReachable = isFinite(beSessions) && beSessions <= Math.min(bedCap, staffCap) + 1e-9;

  var deposit = s.monthlyRent * s.depositMonths;
  var invest = reno + equip + s.openingCost;
  var cashFlow = profit + dep;
  var payback = cashFlow > 0 ? invest / cashFlow : Infinity;
  var ftPay = s.ftCount > 0 ? s.ftBase + commission * ftShare / s.ftCount : 0;
  var ptPayPerHour = s.ptHours > 0 ? commission * (1 - ftShare) / s.ptHours : 0;

  return {
    s:s, servicePct:servicePct * 100, servicePing:servicePing, beds:beds, slots:slots, slotMin:slotMin, days:days,
    bedCap:bedCap, demand:demand, staffHours:staffHours, staffCap:staffCap, sessions:sessions, bottleneck:bottleneck,
    util:util * 100, staffLoad:staffLoad * 100, dailySessions:days > 0 ? sessions / days : 0,
    effPrice:effPrice, serviceRev:serviceRev, retailRev:retailRev, rev:rev,
    ftShare:ftShare, commission:commission, baseWages:baseWages, burden:burden, labor:labor,
    consumables:consumables, retailCogs:retailCogs, utilities:utilities, marketing:marketing, dep:dep, rent:s.monthlyRent,
    costs:costs, profit:profit, margin:rev > 0 ? profit / rev * 100 : -Infinity,
    rentRatio:ratio(s.monthlyRent), laborRatio:ratio(labor), consRatio:serviceRev > 0 ? consumables / serviceRev * 100 : 0,
    utilRatio:ratio(utilities), mktRatio:ratio(marketing),
    fixed:fixed, revPerSession:revPerSession, varPerSession:varPerSession, contrib:contrib,
    beSessions:beSessions, beUtil:beUtil * 100, beRev:beRev, beReachable:beReachable,
    safety:rev > 0 && isFinite(beRev) ? (rev - beRev) / rev * 100 : -Infinity,
    reno:reno, equip:equip, deposit:deposit, invest:invest, startup:invest + deposit, cashFlow:cashFlow, payback:payback,
    pingEff:s.totalPing > 0 ? rev / s.totalPing : 0, revPerBed:beds > 0 ? rev / beds : 0,
    ftPay:ftPay, ptPayPerHour:ptPayPerHour
  };
}

/* ---------- 燈號（自訂一般經驗值） ---------- */
// low：越低越好，[綠燈上限, 黃燈上限]；high：越高越好，[綠燈下限, 黃燈下限]
var LIGHTS = [
  {k:'rentRatio', name:'租金占比', unit:'%', low:true, th:[15, 20], tip:'租金 ÷ 營收'},
  {k:'laborRatio', name:'人事占比（含抽成）', unit:'%', low:true, th:[50, 58], tip:'底薪＋抽成＋勞健保 ÷ 營收'},
  {k:'consRatio', name:'耗材占比', unit:'%', low:true, th:[8, 12], tip:'耗材洗滌 ÷ 服務營收'},
  {k:'mktRatio', name:'行銷與平台抽成', unit:'%', low:true, th:[8, 12], tip:'行銷平台費 ÷ 營收'},
  {k:'util', name:'實際床位使用率', unit:'%', low:false, th:[45, 30], tip:'實際節數 ÷ 床位可排節數'},
  {k:'beUtil', name:'兩平床位使用率', unit:'%', low:true, th:[45, 60], tip:'要到幾成使用率才不賠錢'},
  {k:'margin', name:'淨利率', unit:'%', low:false, th:[10, 3], tip:'淨利 ÷ 營收'},
  {k:'payback', name:'回本月數', unit:'個月', low:true, th:[24, 36], tip:'開辦投資 ÷（淨利＋折舊）'}
];
function level(v, L){
  if(!isFinite(v)) return (v === Infinity) === L.low ? 'bad' : 'good';
  if(L.low) return v <= L.th[0] ? 'good' : v <= L.th[1] ? 'warn' : 'bad';
  return v >= L.th[0] ? 'good' : v >= L.th[1] ? 'warn' : 'bad';
}
function lights(c){ return LIGHTS.map(function(L){ return {k:L.k, name:L.name, unit:L.unit, low:L.low, th:L.th, tip:L.tip, v:c[L.k], lv:level(c[L.k], L)}; }); }
function score(ls){ var t = 0; ls.forEach(function(l){ t += l.lv === 'good' ? 2 : l.lv === 'warn' ? 1 : 0; }); return Math.round(t / (ls.length * 2) * 100); }

/* ---------- 規則診斷 ---------- */
var TOOL_LINKS = {
  menu:['餐飲菜單組合收支平衡計算機（可借來算療程組合）', 'https://m255525.github.io/restaurant-menu-mix-calculator/'],
  payroll:['雇主人事成本試算', 'https://m255525.github.io/employer-payroll-cost-calculator/'],
  shift:['員工排班試算', 'https://m255525.github.io/staff-shift-planner/'],
  points:['會員點數制度設計', 'https://m255525.github.io/member-points-designer/'],
  site:['開店選址評估', 'https://m255525.github.io/shop-site-selector/'],
  checkup:['開店後月度健檢', 'https://m255525.github.io/shop-monthly-checkup/'],
  rfm:['私域流量與 RFM 顧客價值分析', 'https://m255525.github.io/private-domain-rfm-studio/']
};
function fmt(v){ return isFinite(v) ? Math.round(v).toLocaleString('en-US') : '—'; }
function diagnose(c){
  var s = c.s, out = [];
  function add(lv, title, why, todo, tools){ out.push({lv:lv, title:title, why:why, todo:todo || '', tools:(tools || []).map(function(k){ return TOOL_LINKS[k]; })}); }
  if(c.beds === 0) add('bad', '服務區擺不下任何一床', '扣掉櫃檯候客與後場後，服務區只有 ' + r1(c.servicePing) + ' 坪，小於每床 ' + s.pingPerBed + ' 坪。', '降低櫃檯／後場占比，或改用比較省空間的床型。');
  if(c.bottleneck === 'staff') add('bad', '人手不夠：師傅工時接不完預約', '床位端可賣 ' + fmt(c.demand) + ' 節，但師傅可服務工時只夠做 ' + fmt(c.staffCap) + ' 節，有 ' + fmt(c.demand - c.staffCap) + ' 節的生意會流失（客人約不到）。', '增加計件師傅尖峰工時，或把排班集中在晚上與假日；先補人再考慮加床。', ['shift']);
  else if(c.staffLoad < 60 && c.sessions > 0) add('warn', '師傅閒置偏多', '師傅可服務工時只用了 ' + r1(c.staffLoad) + '%，底薪照付但沒在做業績。', '平日白天排少一點人，改用計件師傅補尖峰；或推平日離峰優惠把空檔填起來。', ['shift']);
  if(c.util < 30 && c.beds > 0) add('warn', '床位空著的時間太多', '實際床位使用率 ' + r1(c.util) + '%，等於一半以上的時段在付租金卻沒有收入。', '床位可以少擺一兩床改成泡腳或產品展示區；平日推「午休 30 分鐘快速舒壓」這類短療程。');
  if(!isFinite(c.beSessions)) add('bad', '每做一節都在賠錢', '扣掉抽成、耗材、平台費後，每節的邊際貢獻是負的（' + fmt(c.contrib) + ' 元），做越多賠越多。', '先檢查定價、套票折扣與抽成比例；這三個加起來決定每節能不能賺錢。', ['menu']);
  else if(!c.beReachable) add('bad', '就算約滿也到不了損益兩平', '兩平需要每月 ' + fmt(c.beSessions) + ' 節，但床位與人力最多只能做 ' + fmt(Math.min(c.bedCap, c.staffCap)) + ' 節。', '這個租金與人事規模撐不起來：換更小的店面、降低底薪改提高抽成，或調高定價。', ['site']);
  else if(c.beUtil > 60) add('warn', '兩平門檻偏高', '床位使用率要到 ' + r1(c.beUtil) + '% 才不賠錢，淡季或開幕初期很難撐。', '把固定成本（租金、底薪、裝潢）壓低，讓兩平使用率降到 5 成以下會比較安全。');
  if(c.rentRatio > 20) add('bad', '租金太重', '租金占營收 ' + r1(c.rentRatio) + '%。舒壓館客人多半是預約或熟客，不一定需要一樓大店面。', '考慮二樓或巷弄店面，把省下的租金拿去做線上曝光與預約平台。', ['site']);
  if(c.laborRatio > 58) add('bad', '人事成本吃掉太多營收', '底薪＋抽成＋勞健保占營收 ' + r1(c.laborRatio) + '%。', '檢查底薪與抽成是否同時偏高；常見作法是底薪低一點、抽成高一點，讓人事成本跟著業績走。', ['payroll']);
  if(s.ftCount > 0 && c.ftPay < 32000) add('warn', '正職師傅月收入偏低，可能留不住人', '依目前業績，正職師傅平均月收入約 ' + fmt(c.ftPay) + ' 元（底薪＋抽成）。好師傅是這行最稀缺的資源。', '用熟客指定、加購產品獎金或階梯式抽成提高好師傅的收入。');
  if(s.pkgPct > 50) add('warn', '套票／儲值占比高，注意預收款', '有 ' + s.pkgPct + '% 的節數用套票消費。賣套票收到的現金要等客人來用才算營收，不能先拿去花。', '預收款另外記帳，留意相關定型化契約與退費規定【請查證】，避免現金先花光、後面變成只有成本的服務。', ['points']);
  if(s.retailPct < 5 && s.perProvider === 1) add('info', '產品加購還有空間', '產品加購只占服務營收 ' + s.retailPct + '%。', '挑 2–3 款跟療程搭配的居家保養品，由師傅在療程結束時建議，並給師傅銷售獎金。');
  if(c.consRatio > 12) add('warn', '耗材用量偏高', '耗材與洗滌占服務營收 ' + r1(c.consRatio) + '%。', '精油改用定量瓶、毛巾床單比較自洗與外包的成本。');
  if(c.mktRatio > 12) add('warn', '行銷與平台費太重', '行銷與平台抽成占營收 ' + r1(c.mktRatio) + '%，團購券客人回流率通常不高。', '把團購券當成拉新客的入口，第一次來就推會員或套票，追蹤回流率。', ['rfm']);
  if(c.margin >= 10 && c.payback <= 24 && c.laborRatio <= 58 && c.rentRatio <= 20 && c.util >= 30) add('good', '數字看起來健康', '淨利率 ' + r1(c.margin) + '%，約 ' + r1(c.payback) + ' 個月回本。', '開店後每月用實際數字回填健檢，對照這份預估。', ['checkup']);
  else if(c.profit < 0 && c.beReachable) add('bad', '目前每月虧損', '每月淨利 ' + fmt(c.profit) + ' 元。', '先看上面紅燈的項目，一次只調一個變數，觀察哪一個對淨利影響最大（可看「敏感度」表）。');
  else if(c.payback > 36 && c.profit > 0) add('warn', '回本太慢', '有賺錢，但開辦投資要 ' + (isFinite(c.payback) ? r1(c.payback) : '—') + ' 個月才回本，超過一般 3 年的裝潢折舊期。', '降低裝潢造價（先做必要的隔間與空調），或先用較少床位開幕、確認客源再擴充。');
  add('info', '廣告用語提醒', '養生、按摩、美容類的店家宣傳時，不要使用「治療、療效、改善疾病」等醫療用語，以免違反醫療廣告相關規定【請查證】。', '文案改用「放鬆、舒壓、保養、體驗」等描述感受的字眼。');
  var order = {bad:0, warn:1, info:2, good:3};
  return out.sort(function(a, b){ return order[a.lv] - order[b.lv]; });
}

/* ---------- 敏感度：定價 × 使用率 ---------- */
function sensitivity(s){
  s = normState(s);
  var prices = [-20, -10, 0, 10, 20], utils = [-15, -5, 0, 5, 15];
  return {prices:prices, utils:utils, grid:utils.map(function(du){
    return prices.map(function(dp){
      var t = Object.assign({}, s);
      t.price = s.price * (1 + dp / 100);
      t.wdUtil = clamp(s.wdUtil + du, 0, 100); t.weUtil = clamp(s.weUtil + du, 0, 100);
      return calc(t).profit;
    });
  })};
}

/* ---------- AI 回覆清理 ---------- */
function cleanAi(j){
  function tx(v, n){ return String(v == null ? '' : v).replace(/<[^>]*>/g, '').trim().slice(0, n); }
  j = j && typeof j === 'object' ? j : {};
  var acts = Array.isArray(j.actions) ? j.actions : [];
  return {summary:tx(j.summary, 400), actions:acts.map(function(a){ a = a || {}; return {what:tx(a.what, 40), how:tx(a.how, 120), check:tx(a.check, 60)}; }).filter(function(a){ return a.what; }).slice(0, 3), ask:tx(j.ask, 120)};
}

var API = {r1:r1, GROUPS:GROUPS, VARS:VARS, VMAP:VMAP, PRESETS:PRESETS, LIGHTS:LIGHTS, TOOL_LINKS:TOOL_LINKS,
  defaults:defaults, normState:normState, applyPreset:applyPreset, calc:calc, level:level, lights:lights, score:score,
  diagnose:diagnose, sensitivity:sensitivity, cleanAi:cleanAi};
if(typeof module !== 'undefined' && module.exports) module.exports = API; else root.WFC = API;
})(this);
