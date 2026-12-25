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
    return y === eras[i][1] ? `${label(eras[i + 1])}・${label(eras[i])}` : label(eras[i]);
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
  const dirs = list => list.length ? list.map(p => PALACES[p].dir).join('、') : 'なし';
  function warning(r, unit) {
    const names = [r.anken && '暗剣殺', r.ha && (unit === '年' ? '歳破' : '月破')].filter(Boolean);
    if (!names.length) return '';
    const why = [r.anken && '思いがけないもらい事故のような出来事に注意し、', r.ha && '約束や計画が崩れやすいので余裕を持ち、'].filter(Boolean).join('');
    return `<p class="warn"><b>${names.join('・')}</b>が重なる${unit}です。${why}大事なことは確認を重ねましょう。</p>`;
  }

  // 節入り当日の生まれは、時刻によって星が変わることがある
  function boundaryNote(p) {
    const s = Kyusei.setsuiri(p.y, p.m);
    if (s.day !== p.d) return '';
    const what = p.m === 2 ? '本命星と月命星' : '月命星';
    return `<p class="note">この日は節の変わり目です（${s.hour}時${String(s.minute).padStart(2, '0')}分ごろ）。それより前の時刻に生まれた方は、${what}が一つ前の期間の星になる場合があります。</p>`;
  }

  // 南を上にした方位盤
  function board(r) {
    const order = [9, 2, 7, 6, 1, 8, 3, 4], C = 170, pt = (rad, deg) => [C + rad * Math.sin(deg * Math.PI / 180), C - rad * Math.cos(deg * Math.PI / 180)];
    let out = '';
    order.forEach((p, i) => {
      const a = i * 45, corners = [pt(52, a - 22.5), pt(142, a - 22.5), pt(142, a + 22.5), pt(52, a + 22.5)];
      const mine = p === r.palace, on = mine ? ' on' : '', [x, y] = pt(98, a), [dx, dy] = pt(151, a);
      const marks = [r.bad.goou === p && '五黄殺', r.bad.anken === p && '暗剣殺', r.bad.ha === p && '歳破'].filter(Boolean);
      const small = marks.length ? marks : r.lucky.includes(p) ? ['吉'] : [];
      out += `<path class="${mine ? 'me' : ''}" d="M${corners.map(c => c.map(n => n.toFixed(1)).join(' ')).join('L')}Z"/>`
        + `<text class="st${on}" x="${x}" y="${y + (small.length ? 0 : 6)}">${STARS[Kyusei.starAt(p, r.center)].name.slice(0, 2)}</text>`
        + small.map((t, k) => `<text class="${on}" x="${x}" y="${y + 16 + k * 13}">${t}</text>`).join('')
        + `<text class="dir" x="${dx}" y="${dy + 5}">${PALACES[p].dir}</text>`;
    });
    const mid = Array.from({ length: 8 }, (_, i) => pt(52, i * 45 - 22.5).map(n => n.toFixed(1)).join(' ')).join('L'), c = r.palace === 5;
    out += `<path class="${c ? 'me' : ''}" d="M${mid}Z"/><text class="st${c ? ' on' : ''}" x="${C}" y="${C + 6}">${STARS[r.center].name.slice(0, 2)}</text>`;
    return `<svg class="board" viewBox="0 0 340 340" role="img" aria-label="${r.year}年の方位盤。あなたの星は${PALACES[r.palace].dir}にあります">${out}</svg>`;
  }

  function showStar() {
    const s = STARS[me.honmei];
    $('star').innerHTML = `<p class="starsub">あなたの本命星</p><p class="starname">${s.name}</p>
      <p><b>${s.keyword}</b>。「${s.sign}」にたとえられる星です。${s.good}</p>
      <p>${s.care}</p><p>向いている仕事：${s.work}</p>
      <p>月命星（内面を表す星）：${STARS[me.getsumei].name}</p>
      ${me.m <= 2 && me.kYear < me.y ? `<p class="note">九星気学の一年は立春から始まるため、${me.kYear}年の生まれとして見ています。</p>` : ''}${boundaryNote(me)}`;
  }

  function showYear() {
    const r = Kyusei.yearReading(me.honmei, shownYear), p = PALACES[r.palace];
    const a = Kyusei.setsuiri(shownYear, 2), b = Kyusei.setsuiri(shownYear + 1, 2);
    // 立春の前は、まだ前の年の運気が続いている
    const old = PALACES[Kyusei.yearReading(me.honmei, today.year).palace];
    const carry = shownYear === TODAY.y && today.year < TODAY.y
      ? `<p><b>今は2月${a.day - 1}日まで、${today.year}年の「${old.theme}」の運気が続いています。</b></p>` : '';
    $('year').innerHTML = `<div class="yearhead"><div><h3>${shownYear}年は「${p.theme}」の年</h3>${level(r)}
      <p>${p.year}</p>${warning(r, '年')}
      <p class="note">${p.name}（${p.dir}）に入る年です。期間は${shownYear}年2月${a.day}日から${shownYear + 1}年2月${b.day - 1}日まで。</p>${carry}</div>${board(r)}</div>
      <dl><dt>仕事</dt><dd>${p.work}</dd><dt>お金</dt><dd>${p.money}</dd><dt>人間関係</dt><dd>${p.people}</dd><dt>健康</dt><dd>${p.body}</dd><dt>吉方位</dt><dd>${dirs(r.lucky)}</dd></dl>`;
    $('months').innerHTML = Kyusei.calendarMonths(me.honmei, shownYear).map(m => {
      const q = PALACES[m.palace], cur = m.calYear === todayCalYear && m.month === today.month;
      return `<details class="${cur ? 'now' : ''}"${cur ? ' open' : ''}><summary><span><b>${m.month}月</b>${cur ? '<span class="tag">今月</span>' : ''}</span>
        <span class="span">${m.from.month}/${m.from.day}〜${m.to.month}/${m.to.day}</span><span class="th">${q.theme}</span>
        <span role="img" aria-label="5段階の${m.score}">${bar(m.score)}</span></summary>
        <div class="body"><p><b>${SCORE_LABEL[m.score]}。</b>${q.month}</p>${warning(m, '月')}
        <p>おすすめの行動：${q.tip}</p><p>吉方位：${dirs(m.lucky)}</p></div></details>`;
    }).join('');
  }

  // 見出し（現在の年・翌年・相性）の切り替え
  function showView(v) {
    view = v;
    const tabs = [['now', '現在の年', `${TODAY.y}年`], ['next', '翌年', `${TODAY.y + 1}年`], ['match', '相性', '相手と比べる']];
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
      <dl><dt>星の関係</dt><dd>本命星は${t.name}、月命星は${RELATIONS[c.sub].name}</dd><dt>恋愛・家庭</dt><dd>${fill(t.love)}</dd><dt>仕事</dt><dd>${fill(t.work)}</dd><dt>仲よくするコツ</dt><dd>${fill(t.tip)}</dd></dl>${boundaryNote(you)}</div>`;
  }

  dateFields($('self'), 'self');
  dateFields($('partner'), 'partner');
  $('form').addEventListener('submit', e => {
    e.preventDefault();
    const p = readDate('self', $('error'));
    if (!p) return;
    me = p;
    document.documentElement.style.setProperty('--accent', STARS[me.honmei].color);
    showStar(); showView('now');
    $('matchResult').innerHTML = '';
    $('result').hidden = false;
    $('star').focus({ preventScroll: true });
    $('star').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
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
