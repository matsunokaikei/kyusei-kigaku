(() => {
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const now = new Date();
  const TODAY = { y: now.getFullYear(), m: now.getMonth() + 1, d: now.getDate() };
  const today = Kyusei.kigakuDate(TODAY.y, TODAY.m, TODAY.d);
  const todayCalYear = today.month === 1 ? today.year + 1 : today.year;
  let me = null, shownYear = TODAY.y, view = 'now';

  // 和暦（年の途中で改元した年は両方を示す）
  function wareki(y) {
    const eras = [['令和', 2019], ['平成', 1989], ['昭和', 1926], ['大正', 1912], ['明治', 1868]];
    const label = ([n, s]) => n + (y === s ? '元' : y - s + 1) + '年';
    const i = eras.findIndex(e => y >= e[1]);
    const short = e => label(e).replace(/^(.).(.+)年$/, '$1$2'); // 欄に収まるよう「昭64・平元」とする
    return y === eras[i][1] ? `${short(eras[i + 1])}・${short(eras[i])}` : label(eras[i]);
  }

  function dateFields(box, id) {
    const make = (part, label, first, items) => {
      const s = document.createElement('select');
      s.id = id + part; s.setAttribute('aria-label', label);
      s.append(new Option(first, ''));
      items.forEach(([v, t]) => s.append(new Option(t, v)));
      box.append(s);
    };
    const range = (n, f) => Array.from({ length: n }, (_, i) => f(i));
    make('Y', '年', '年を選ぶ', range(TODAY.y - 1900 + 1, i => { const y = TODAY.y - i; return [y, `${y}年（${wareki(y)}）`]; }));
    make('M', '月', '月', range(12, i => [i + 1, `${i + 1}月`]));
    make('D', '日', '日', range(31, i => [i + 1, `${i + 1}日`]));
  }

  function readDate(id, errorBox) {
    const [y, m, d] = ['Y', 'M', 'D'].map(p => Number($(id + p).value));
    let msg = '';
    if (!y || !m || !d) msg = '年・月・日をすべて選んでください。';
    else if (d > new Date(y, m, 0).getDate()) msg = `${y}年${m}月に${d}日はありません。日を選び直してください。`;
    else if (new Date(y, m - 1, d) > now) msg = '今日より後の日付です。生年月日を選び直してください。';
    errorBox.textContent = msg;
    return msg ? null : { y, m, d, ...Kyusei.starsOf(y, m, d) };
  }

  const bar = n => `<span class="bar" aria-hidden="true">${[1,2,3,4,5].map(i => `<i class="${i <= n ? 'f' : ''}"></i>`).join('')}</span>`;
  const level = r => `<div class="level">${bar(r.score)}<span>${SCORE_LABEL[r.score]}（5段階の${r.score}）</span></div>`;
  const paras = list => list.map((t, i) => `<p>${i === 2 ? '<b>気をつけること：</b>' : ''}${t}</p>`).join('');
  const dirs = list => list.length ? list.map(p => PALACES[p].dir).join('、') : 'なし';
  function warning(r, unit) {
    const names = [r.anken && '暗剣殺', r.ha && (unit === '年' ? '歳破' : '月破')].filter(Boolean);
    if (!names.length) return '';
    const why = [r.anken && '思いがけないもらい事故のような出来事に注意し、', r.ha && '約束や計画が崩れやすいので余裕を持ち、'].filter(Boolean).join('');
    return `<p class="warn"><b>${names.join('・')}</b>が重なる${unit}です。${why}大事なことは確認を重ねましょう。</p>`;
  }

  // 立春当日の生まれは、時刻によって本命星が変わることがある
  function boundaryNote(p) {
    const s = Kyusei.setsuiri(p.y, p.m);
    if (p.m !== 2 || s.day !== p.d) return '';
    return `<p class="note">この日は立春です（${s.hour}時${String(s.minute).padStart(2, '0')}分ごろ）。それより前の時刻に生まれた方は、本命星が前の年の星になる場合があります。</p>`;
  }

  // 月別の運気グラフ（横軸が月、縦軸が運気）。幅に合わせて描くので文字は縮まない
  let chartMonths = [], picked = 0;
  const isNow = m => m.calYear === todayCalYear && m.month === today.month;
  function drawChart() {
    const W = $('chart') ? $('chart').clientWidth : 0;
    if (!W || !chartMonths.length) return;
    const L = W > 480 ? 70 : 62, R = W > 480 ? 8 : 0, T = 14, STEP = 42, B = T + STEP * 4 + 16, H = B + 30, col = (W - L - R) / 12;
    const x = i => L + col * (i + 0.5), y = n => T + STEP * (5 - n);
    let out = `<rect class="pick" x="${L + col * picked}" y="2" width="${col}" height="${H - 2}" rx="4"/>`;
    for (let n = 5; n >= 1; n--) out += `<line class="grid" x1="${L}" x2="${W - R}" y1="${y(n)}" y2="${y(n)}"/><text class="lv" x="0" y="${y(n) + 4}">${SCORE_LABEL[n]}</text>`;
    out += `<polyline points="${chartMonths.map((m, i) => `${x(i)},${y(m.score)}`).join(' ')}"/>`;
    chartMonths.forEach((m, i) => {
      out += `<circle cx="${x(i)}" cy="${y(m.score)}" r="${i === picked ? 7 : 5}"/>`
        + `<text class="mo${isNow(m) ? ' cur' : ''}" x="${x(i)}" y="${B + 18}">${m.month}${W > 480 ? '月' : ''}</text>`
        + `<rect class="hit" data-i="${i}" x="${L + col * i}" y="0" width="${col}" height="${H}"/>`;
    });
    $('chart').innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="${shownYear}年の月別の運気。${chartMonths.map(m => `${m.month}月 ${SCORE_LABEL[m.score]}`).join('、')}">${out}</svg>`;
    const m = chartMonths[picked];
    $('chartNote').innerHTML = `<b>${m.month}月${isNow(m) ? '（今月）' : ''}：${SCORE_LABEL[m.score]}</b>　${PALACES[m.palace].theme}`;
  }
  const pick = e => {
    const hit = e.target.closest('[data-i]');
    if (hit && Number(hit.dataset.i) !== picked) { picked = Number(hit.dataset.i); drawChart(); }
  };

  function showStar() {
    const s = STARS[me.honmei];
    $('star').innerHTML = `<p class="starsub">あなたの本命星</p><p class="starname">${s.name}</p>
      <p><b>${s.keyword}</b>。「${s.sign}」にたとえられる星です。${s.good}</p>
      <p>${s.care}</p>
      <dl class="fit"><dt>向いている仕事</dt><dd><p><b>${s.work.type}</b></p><p>${s.work.jobs}</p></dd>
      <dt>向いている投資</dt><dd><p><b>${s.invest.type}</b></p><p>${s.invest.text}</p><p><b>気をつけること：</b>${s.invest.care}</p>
      <p class="note">占いとしての性格診断で、投資の助言や勧誘ではありません。投資には元本割れの恐れがあります。ご自身の判断でお願いします。</p></dd></dl>
      ${me.m <= 2 && me.kYear < me.y ? `<p class="note">九星気学の一年は立春から始まるため、${me.kYear}年の生まれとして見ています。</p>` : ''}${boundaryNote(me)}`;
  }

  function showFamous() {
    $('famous').innerHTML = `<p class="note">${me.m}月${me.d}日生まれの有名人です。</p><ul class="famous">${BIRTHDAYS[`${me.m}-${me.d}`].map(([name, job, year]) =>
      `<li><b>${esc(name)}</b><span>${esc(job)}</span><span>${year}年生まれ</span></li>`).join('')}</ul>`;
  }

  function showYear() {
    const r = Kyusei.yearReading(me.honmei, shownYear), p = PALACES[r.palace];
    const a = Kyusei.setsuiri(shownYear, 2);
    // 立春の前は、まだ前の年の運気が続いている
    const old = PALACES[Kyusei.yearReading(me.honmei, today.year).palace];
    const carry = shownYear === TODAY.y && today.year < TODAY.y
      ? `<p><b>今は2月${a.day - 1}日まで、${today.year}年の「${old.theme}」の運気が続いています。</b></p>` : '';
    $('year').innerHTML = `<h3>${shownYear}年は「${p.theme}」の年</h3>${level(r)}
      <p>${p.year}</p>${warning(r, '年')}${carry}
      <h4>${shownYear}年の月別の運気</h4><div id="chart"></div><p id="chartNote"></p>
      <dl><dt>仕事</dt><dd>${paras(YEAR_DETAIL[r.palace].work)}</dd><dt>お金</dt><dd>${paras(YEAR_DETAIL[r.palace].money)}</dd><dt>人間関係</dt><dd>${p.people}</dd><dt>健康</dt><dd>${p.body}</dd><dt>吉方位</dt><dd>${dirs(r.lucky)}</dd></dl>`;
    chartMonths = Kyusei.calendarMonths(me.honmei, shownYear);
    picked = Math.max(0, chartMonths.findIndex(isNow));
    drawChart();
    $('months').innerHTML = chartMonths.map(m => {
      const q = PALACES[m.palace], cur = isNow(m);
      return `<details class="${cur ? 'now' : ''}"${cur ? ' open' : ''}><summary><span><b>${m.month}月</b>${cur ? '<span class="tag">今月</span>' : ''}</span>
        <span class="span">${m.from.month}/${m.from.day}〜${m.to.month}/${m.to.day}</span><span class="th">${q.theme}</span>
        <span role="img" aria-label="5段階の${m.score}">${bar(m.score)}</span></summary>
        <div class="body"><p><b>${SCORE_LABEL[m.score]}。</b>${q.month}</p>${warning(m, '月')}
        <p>仕事：${q.work}</p><p>お金：${q.money}</p>
        <p>おすすめの行動：${q.tip}</p><p>吉方位：${dirs(m.lucky)}</p></div></details>`;
    }).join('');
  }

  // 見出し（現在の年・翌年・相性とおみくじ）の切り替え
  function showView(v) {
    view = v;
    const tabs = [['now', '現在の年', `${TODAY.y}年`], ['next', '翌年', `${TODAY.y + 1}年`], ['match', '相性・おみくじ', '比べる・引く']];
    $('tabs').innerHTML = tabs.map(([k, t, s]) =>
      `<button type="button" data-view="${k}" aria-pressed="${k === view}">${t}<small>${s}</small></button>`).join('');
    $('fortune').hidden = view === 'match';
    $('match').hidden = view !== 'match';
    if (view !== 'match') { shownYear = TODAY.y + (view === 'next' ? 1 : 0); showYear(); }
  }

  function showMatch(you, name) {
    const c = Kyusei.compatibility(me, you), t = RELATIONS[c.main];
    const fill = s => esc(s.replace(/\{a\}|\{b\}/g, k => k === '{a}' ? 'あなた' : name));
    const el = n => `${STARS[n].name}（${Kyusei.ELEMENT[n]}）`;
    $('matchResult').innerHTML = `<div class="matchbox"><div class="pair"><div>あなた<strong>${el(me.honmei)}</strong></div><div>${esc(name)}<strong>${el(you.honmei)}</strong></div></div>
      <div class="points">${c.score}<small>点</small></div><h3>${fill(t.head)}</h3><p>${fill(t.text)}${SUB_TEXT[c.sub]}</p>
      <dl><dt>星の関係</dt><dd>本命星どうしが「${t.name}」の関係</dd><dt>恋愛・家庭</dt><dd>${fill(t.love)}</dd><dt>仕事</dt><dd>${fill(t.work)}</dd><dt>仲よくするコツ</dt><dd>${fill(t.tip)}</dd></dl>${boundaryNote(you)}</div>`;
  }

  // おみくじ：筒を振る → 傾ける → 棒が出る → 紙が開く
  const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
  let omiLast = -1, omiTimers = [];
  function resetOmikuji() {
    omiTimers.forEach(clearTimeout); omiTimers = [];
    $('omiScene').className = ''; $('omiStatus').textContent = '';
    $('omiPaper').hidden = true; $('omiPaper').innerHTML = '';
    $('omiDraw').textContent = 'おみくじを引く'; $('omiDraw').removeAttribute('aria-disabled');
  }
  function startOmikuji() {
    if (omiTimers.length) return; // 引いている途中の二度押しは無視する
    const n = omiLast = drawOmikuji(omiLast), scene = $('omiScene');
    resetOmikuji();
    $('omiDraw').setAttribute('aria-disabled', 'true');
    $('omiStatus').textContent = 'カラカラ、カラカラ…';
    scene.className = 'shake';
    const box = scene.getBoundingClientRect(), head = $('tabs').offsetHeight + 8;
    if (box.top < head || box.bottom > innerHeight) scrollBy({ top: box.top - head, behavior: calm() ? 'auto' : 'smooth' });
    const t = calm() ? [200, 400, 900] : [1900, 2400, 3600];
    omiTimers = [
      setTimeout(() => { scene.className = 'tilt'; }, t[0]),
      setTimeout(() => { scene.className = 'tilt out'; $('omiStatus').textContent = `第${n + 1}番が出たにゃ！`; }, t[1]),
      setTimeout(() => {
        omiTimers = [];
        $('omiDraw').textContent = 'もう一度引く'; $('omiDraw').removeAttribute('aria-disabled');
        const [rank, lead, ...rest] = OMIKUJI[n], word = rest.pop();
        $('omiPaper').innerHTML = `<p class="no">第${n + 1}番</p><h3 class="rank">${rank}</h3><p class="lead">${lead}</p>
          <dl>${rest.map((s, i) => `<dt>${OMIKUJI_ITEMS[i]}</dt><dd>${s}</dd>`).join('')}</dl>
          <p class="word"><b>まつにゃんのひとこと</b>${word}</p>`;
        $('omiPaper').hidden = false;
        $('omiPaper').scrollIntoView({ block: 'nearest', behavior: calm() ? 'auto' : 'smooth' });
      }, t[2]),
    ];
  }
  $('omiScene').innerHTML = OMIKUJI_SVG;
  $('omiDraw').addEventListener('click', startOmikuji);

  dateFields($('self'), 'self');
  dateFields($('partner'), 'partner');
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const p = readDate('self', $('error'));
    if (!p) return;
    me = p;
    document.documentElement.style.setProperty('--accent', STARS[me.honmei].color);
    $('result').hidden = false;
    showStar(); showFamous(); showView('now');
    $('matchResult').innerHTML = ''; resetOmikuji();
    $('star').focus({ preventScroll: true });
    $('star').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  $('year').addEventListener('pointerover', pick);
  $('year').addEventListener('click', pick);
  addEventListener('resize', drawChart);
  $('tabs').addEventListener('click', e => {
    const b = e.target.closest('button');
    if (!b) return;
    showView(b.dataset.view);
    $('tabs').querySelector('[aria-pressed=true]').focus({ preventScroll: true });
    // 下まで読んでいたときは、切り替えた内容の先頭に戻す
    const top = $(view === 'match' ? 'match' : 'fortune').getBoundingClientRect().top;
    if (top < 0) scrollBy(0, top - $('tabs').offsetHeight);
  });
  $('matchForm').addEventListener('submit', e => {
    e.preventDefault();
    const you = readDate('partner', $('matchError'));
    if (you) showMatch(you, $('partnerName').value.trim() || 'お相手');
  });
})();
