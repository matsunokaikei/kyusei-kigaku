// 実行方法: node test.js
const assert = require('assert');
const K = require('./kyusei.js');
const near = (y, m, d, h, min) => {
  const s = K.setsuiri(y, m);
  assert.strictEqual(s.day, d, `${y}/${m} 節入り日 ${JSON.stringify(s)}`);
  assert.ok(Math.abs(s.hour * 60 + s.minute - h * 60 - min) <= 2, `${y}/${m} 時刻 ${JSON.stringify(s)}`);
};
// 国立天文台が公表している節入り時刻
near(2021, 2, 3, 23, 59); near(2024, 2, 4, 17, 27); near(2025, 2, 3, 23, 10); near(2026, 2, 4, 5, 2);
near(2026, 3, 5, 22, 59); near(2026, 6, 6, 0, 48); near(2026, 9, 7, 23, 41); near(2026, 12, 7, 11, 53);
near(1984, 2, 5, 0, 19);
// 本命星
for (const y of [1942, 1951, 1960, 1969, 1978, 1987, 1996, 2005, 2014, 2023]) assert.strictEqual(K.starsOf(y, 6, 1).honmei, 4);
assert.strictEqual(K.starsOf(1978, 2, 3).honmei, 5);
assert.strictEqual(K.starsOf(1978, 2, 4).honmei, 4);
assert.strictEqual(K.starsOf(2021, 2, 3).honmei, 6);
assert.strictEqual(K.starsOf(1978, 1, 2).kYear, 1977);
// 月の星は12か月を通して1つずつ下がり、年をまたいでも連続する
let prev = null;
for (let y = 1900; y < 2100; y++) for (const m of [2,3,4,5,6,7,8,9,10,11,12,1]) {
  const s = K.monthStar(y, m);
  if (prev) assert.strictEqual(s, prev === 1 ? 9 : prev - 1);
  prev = s;
}
// 2026年：五黄殺は南、暗剣殺と歳破は北。2027年：五黄殺は北、暗剣殺は南、歳破は北東
assert.deepStrictEqual(K.badPalaces(K.yearStar(2026), K.branchOfYear(2026)), { goou: 9, anken: 1, ha: 1 });
assert.deepStrictEqual(K.badPalaces(K.yearStar(2027), K.branchOfYear(2027)), { goou: 1, anken: 9, ha: 8 });
const a = K.yearReading(4, 2026), b = K.yearReading(4, 2027);
assert.strictEqual(a.palace, 8); assert.strictEqual(b.palace, 9); assert.ok(b.anken);
// 相性は入れ替えても同じ点数
for (let i = 1; i <= 9; i++) for (let j = 1; j <= 9; j++) {
  const p = { honmei: i, getsumei: j }, q = { honmei: j, getsumei: 5 };
  assert.strictEqual(K.compatibility(p, q).score, K.compatibility(q, p).score);
}
// すべての年で月の期間に切れ目がない
for (let y = 1990; y < 2060; y++) assert.strictEqual(K.monthReadings(1, y).length, 12);
// 暦の1月〜12月が順に並び、1月は前年の最後の月と同じ
for (let y = 1990; y < 2060; y++) {
  const c = K.calendarMonths(4, y);
  assert.deepStrictEqual(c.map(m => m.month), [1,2,3,4,5,6,7,8,9,10,11,12]);
  assert.ok(c.every(m => m.calYear === y && m.from.year === y));
  assert.deepStrictEqual(c[0], K.monthReadings(4, y - 1)[11]);
}
// 366日すべてに、重なりのない有名人が3人いる
const B = require('./birthdays.js');
for (let m = 1; m <= 12; m++) for (let d = 1; d <= new Date(2024, m, 0).getDate(); d++) {
  const list = B[`${m}-${d}`];
  assert.strictEqual(new Set(list.map(p => p[0])).size, 3, `${m}/${d}`);
  assert.ok(list.every(p => p[0] && p[1] && p[2] > 0));
}
assert.strictEqual(Object.keys(B).length, 366);
// おみくじ：18枚すべてに文がそろい、続けて同じ番号は出ず、出やすさが決めた割合になる
const O = require('./omikuji.js');
assert.strictEqual(O.OMIKUJI.length, 18);
assert.ok(O.OMIKUJI.every(o => o.length === O.OMIKUJI_ITEMS.length + 3 && o.every(Boolean)));
assert.strictEqual(Object.values(O.OMIKUJI_RATE).reduce((x, y) => x + y), 100);
for (const [rank] of Object.entries(O.OMIKUJI_RATE)) assert.strictEqual(O.OMIKUJI.filter(o => o[0] === rank).length, 3, rank);
for (let last = -1; last < 18; last++) for (let r = 0; r <= 1; r += 0.001) {
  const n = O.drawOmikuji(last, () => r); assert.ok(n >= 0 && n < 18 && n !== last);
}
const hit = {}; for (let k = 0; k < 100000; k++) { const g = O.OMIKUJI[O.drawOmikuji(-1, () => (k + 0.5) / 100000)][0]; hit[g] = (hit[g] || 0) + 1; }
for (const g in O.OMIKUJI_RATE) assert.ok(Math.abs(hit[g] / 1000 - O.OMIKUJI_RATE[g]) < 0.01, g);
const close = [];
for (let y = 1900; y <= 2060; y++) for (let m = 1; m <= 12; m++) { const s = K.setsuiri(y, m), t = s.hour * 60 + s.minute; if (t < 2 || t > 1437) close.push(`${y}/${m}/${s.day} ${s.hour}:${s.minute}`); }
console.log('すべて合格。日付の境目に近い節入り:', close.join(', ') || 'なし');
