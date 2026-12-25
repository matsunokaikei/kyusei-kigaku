// 九星気学の計算（画面には依存しない）
const Kyusei = (() => {
  const RAD = Math.PI / 180;
  const mod = (n, m) => ((n % m) + m) % m;
  const wrap9 = n => mod(n - 1, 9) + 1;

  // ---- 太陽黄経（VSOP87の主要項）から節入り時刻を求める ----
  const L0 = [[175347046,0,0],[3341656,4.6692568,6283.07585],[34894,4.6261,12566.1517],[3497,2.7441,5753.3849],[3418,2.8289,3.5231],[3136,3.6277,77713.7715],[2676,4.4181,7860.4194],[2343,6.1352,3930.2097],[1324,0.7425,11506.7698],[1273,2.0371,529.691],[1199,1.1096,1577.3435],[990,5.233,5884.927],[902,2.045,26.298],[857,3.508,398.149],[780,1.179,5223.694],[753,2.533,5507.553],[505,4.583,18849.228],[492,4.205,775.523],[357,2.92,0.067],[317,5.849,11790.629],[284,1.899,796.298],[271,0.315,10977.079],[243,0.345,5486.778],[206,4.806,2544.314],[205,1.869,5573.143],[202,2.458,6069.777],[156,0.833,213.299],[132,3.411,2942.463],[126,1.083,20.775],[115,0.645,0.98],[103,0.636,4694.003],[102,0.976,15720.839],[102,4.267,7.114],[99,6.21,2146.17],[98,0.68,155.42],[86,5.98,161000.69],[85,1.3,6275.96],[85,3.67,71430.7],[80,1.81,17260.15],[79,3.04,12036.46],[75,1.76,5088.63],[74,3.5,3154.69],[74,4.68,801.82],[70,0.83,9437.76],[62,3.98,8827.39],[61,1.82,7084.9],[57,2.78,6286.6],[56,4.39,14143.5],[56,3.47,6279.55],[52,0.19,12139.55],[52,1.33,1748.02],[51,0.28,5856.48],[49,0.49,1194.45]];
  const L1 = [[628331966747,0,0],[206059,2.678235,6283.07585],[4303,2.6351,12566.1517],[425,1.59,3.523],[119,5.796,26.298],[109,2.966,1577.344],[93,2.59,18849.23],[72,1.14,529.69],[68,1.87,398.15],[67,4.41,5507.55],[59,2.89,5223.69],[56,2.17,155.42],[45,0.4,796.3],[36,0.47,775.52]];
  const L2 = [[52919,0,0],[8720,1.0721,6283.0758],[309,0.867,12566.152]];
  const series = (terms, t) => terms.reduce((s, [a, b, c]) => s + a * Math.cos(b + c * t), 0);

  function sunLongitude(jde) {
    const t = (jde - 2451545) / 365250, T = t * 10;
    const L = (series(L0, t) + series(L1, t) * t + series(L2, t) * t * t) / 1e8;
    const M = (357.52911 + 35999.05029 * T) * RAD;
    const R = 1.00014 - 0.01671 * Math.cos(M) - 0.00014 * Math.cos(2 * M);
    const om = (125.04452 - 1934.136261 * T) * RAD;
    const ls = (280.4665 + 36000.7698 * T) * RAD, lm = (218.3165 + 481267.8813 * T) * RAD;
    const nut = -17.2 * Math.sin(om) - 1.32 * Math.sin(2 * ls) - 0.23 * Math.sin(2 * lm) + 0.21 * Math.sin(2 * om);
    return mod(L / RAD + 180 + (nut - 0.0903 - 20.4898 / R) / 3600, 360);
  }

  // 地球時と世界時の差（秒）。NASAの近似式
  function deltaT(y) {
    let t;
    if (y < 1920) { t = y - 1900; return -2.79 + 1.494119*t - 0.0598939*t**2 + 0.0061966*t**3 - 0.000197*t**4; }
    if (y < 1941) { t = y - 1920; return 21.2 + 0.84493*t - 0.0761*t**2 + 0.0020936*t**3; }
    if (y < 1961) { t = y - 1950; return 29.07 + 0.407*t - t**2/233 + t**3/2547; }
    if (y < 1986) { t = y - 1975; return 45.45 + 1.067*t - t**2/260 - t**3/718; }
    if (y < 2005) { t = y - 2000; return 63.86 + 0.3345*t - 0.060374*t**2 + 0.0017275*t**3 + 0.000651814*t**4 + 0.00002373599*t**5; }
    return 69.2; // 2005年以降はほぼ横ばい
  }

  // 西暦 year 年 month 月の「節」の入り（日本時間）
  const cache = {};
  function setsuiri(year, month) {
    const key = year * 100 + month;
    if (cache[key]) return cache[key];
    const target = mod(285 + (month - 1) * 30, 360);
    let jde = Date.UTC(year, month - 1, 6) / 86400000 + 2440587.5;
    for (let i = 0; i < 8; i++) {
      const diff = mod(target - sunLongitude(jde) + 180, 360) - 180;
      jde += diff * 365.2422 / 360;
    }
    const d = new Date((jde - 2440587.5) * 86400000 - deltaT(year) * 1000 + 9 * 3600000);
    return cache[key] = { year, month, day: d.getUTCDate(), hour: d.getUTCHours(), minute: d.getUTCMinutes() };
  }

  // 日付 → 気学の年と月（月は 2=寅月 … 12=子月, 1=丑月。1月は前年の年に属する）
  function kigakuDate(y, m, d) {
    if (d < setsuiri(y, m).day) { m--; if (m === 0) { m = 12; y--; } }
    return { year: m === 1 ? y - 1 : y, month: m };
  }

  // ---- 九星 ----
  const yearStar = y => wrap9(2027 - y);           // 2026年 = 一白
  const branchOfYear = y => mod(y - 4, 12);        // 0=子
  const branchOfMonth = m => m % 12;               // 12月=子, 1月=丑, 2月=寅
  function monthStar(y, m) {
    const first = [8, 5, 2][branchOfYear(y) % 3];  // 寅月の星：子卯午酉=八白, 丑辰未戌=五黄, 寅巳申亥=二黒
    return wrap9(first - mod(m - 2, 12));
  }
  function starsOf(y, m, d) {
    const k = kigakuDate(y, m, d);
    return { honmei: yearStar(k.year), getsumei: monthStar(k.year, k.month), kYear: k.year, kMonth: k.month };
  }

  // ---- 方位盤：宮は定位の星の番号で表す（1=北 … 5=中央 … 9=南） ----
  const palaceOf = (star, center) => wrap9(star - center + 5);
  const starAt = (palace, center) => wrap9(palace - 5 + center);
  const opposite = p => 10 - p;
  const BRANCH_PALACE = [1, 8, 8, 3, 4, 4, 9, 2, 2, 7, 6, 6];

  function badPalaces(center, branch) {
    const go = palaceOf(5, center);
    return { goou: go === 5 ? null : go, anken: go === 5 ? null : opposite(go), ha: opposite(BRANCH_PALACE[branch]) };
  }

  const ELEMENT = [null, '水', '土', '木', '木', '土', '金', '金', '土', '火'];
  const BIRTH = { 木: '火', 火: '土', 土: '金', 金: '水', 水: '木' };
  const CONTROL = { 木: '土', 土: '水', 水: '火', 火: '金', 金: '木' };
  // a から見た b：same / peer / gives（aがbを助ける）/ receives / controls / controlled
  function relation(a, b) {
    if (a === b) return 'same';
    const x = ELEMENT[a], z = ELEMENT[b];
    if (x === z) return 'peer';
    if (BIRTH[x] === z) return 'gives';
    if (BIRTH[z] === x) return 'receives';
    return CONTROL[x] === z ? 'controls' : 'controlled';
  }

  // 凶方位（五黄殺・暗剣殺・破・本命殺・本命的殺）
  function avoided(star, center, branch) {
    const b = badPalaces(center, branch), own = palaceOf(star, center);
    const list = [b.goou, b.anken, b.ha];
    if (own !== 5) list.push(own, opposite(own));
    return new Set(list.filter(Boolean));
  }
  function luckyPalaces(star, center, branch, alsoAvoid = new Set()) {
    const ng = avoided(star, center, branch);
    return [1, 8, 3, 4, 9, 2, 7, 6].filter(p => !ng.has(p) && !alsoAvoid.has(p)
      && ['peer', 'gives', 'receives'].includes(relation(star, starAt(p, center))));
  }

  // 運気の目安（1〜5）
  const BASE = [null, 2, 3, 4, 5, 3, 5, 4, 3, 4];
  function reading(star, center, branch, alsoAvoid) {
    const palace = palaceOf(star, center), bad = badPalaces(center, branch);
    const anken = bad.anken === palace, ha = bad.ha === palace;
    return { center, palace, anken, ha, bad,
      score: Math.max(1, BASE[palace] - (anken ? 1 : 0) - (ha ? 1 : 0)),
      lucky: luckyPalaces(star, center, branch, alsoAvoid) };
  }
  const yearReading = (star, y) => ({ year: y, ...reading(star, yearStar(y), branchOfYear(y)) });
  function monthReadings(star, y) {
    const ng = avoided(star, yearStar(y), branchOfYear(y));
    return [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 1].map(m => {
      const cy = m === 1 ? y + 1 : y;
      const from = setsuiri(cy, m), next = m === 12 ? setsuiri(cy + 1, 1) : setsuiri(cy, m + 1);
      const e = new Date(Date.UTC(next.year, next.month - 1, next.day - 1));
      return { month: m, calYear: cy, from, to: { month: e.getUTCMonth() + 1, day: e.getUTCDate() },
        ...reading(star, monthStar(y, m), branchOfMonth(m), ng) };
    });
  }

  // 暦どおりの1月〜12月。1月は気学では前年の最後の月なので、前年の盤から取る
  const calendarMonths = (star, y) => [monthReadings(star, y - 1)[11], ...monthReadings(star, y).slice(0, 11)];

  // 相性：本命星7割・月命星3割
  const REL_SCORE = { same: 75, peer: 82, gives: 92, receives: 92, controls: 50, controlled: 50 };
  function compatibility(a, b) {
    const main = relation(a.honmei, b.honmei), sub = relation(a.getsumei, b.getsumei);
    return { main, sub, score: Math.round(REL_SCORE[main] * 0.7 + REL_SCORE[sub] * 0.3) };
  }

  return { setsuiri, kigakuDate, yearStar, monthStar, starsOf, palaceOf, starAt, badPalaces, relation,
    yearReading, monthReadings, calendarMonths, compatibility, sunLongitude, branchOfYear, ELEMENT };
})();
if (typeof module !== 'undefined') module.exports = Kyusei;
