/* 오늘핏 화면 */
(function () {
  const OF = window.OF, Store = window.Store;
  const app = document.getElementById('app');
  const S = { profile: {}, records: [], goal: null, dir: null, mealShuffle: 0, aiText: {}, installEvt: null };

  // ---------- 유틸 ----------
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const f1 = (n, d = 1) => (n == null || isNaN(n) ? '-' : (Math.round(Number(n) * 10 ** d) / 10 ** d).toString());
  const todayStr = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const dstr = (d) => `${d.getMonth() + 1}/${d.getDate()}`;
  const ago = (iso) => { const s = (Date.now() - new Date(iso)) / 1000; if (s < 60) return '방금'; if (s < 3600) return Math.floor(s / 60) + '분 전'; if (s < 86400) return Math.floor(s / 3600) + '시간 전'; if (s < 604800) return Math.floor(s / 86400) + '일 전'; return new Date(iso).toLocaleDateString('ko-KR'); };
  const latest = () => S.records[S.records.length - 1];
  const weekKey = () => { const d = new Date(); const j = new Date(d.getFullYear(), 0, 1); return d.getFullYear() + '-w' + Math.ceil(((d - j) / 864e5 + j.getDay() + 1) / 7); };
  const todayIdx = () => (new Date().getDay() + 6) % 7; // 월=0
  const LV = { ok: 'ok', good: 'good', low: 'low', warn: 'warn', bad: 'bad' };

  function toast(msg) {
    const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(() => t.classList.add('show'), 10); setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 300); }, 2600);
  }
  function go(h) { if (location.hash === '#' + h) render(); else location.hash = h; }
  async function busy(btn, fn) { const t = btn.innerHTML; btn.disabled = true; btn.innerHTML = '<span class="spin"></span>'; try { return await fn(); } finally { btn.disabled = false; btn.innerHTML = t; } }
  const prefs = () => ({ activity: Number(S.profile.activity) || 1.375, level: S.profile.level || 'beginner', place: S.profile.place || 'home', pain: String(S.profile.pain || '').split(',').filter(Boolean) });
  const po = (rec) => { const p = prefs(); return { place: p.place, pain: p.pain, level: p.level, seg: rec && rec.seg }; };
  async function savePrefs(obj) { Object.assign(S.profile, obj); try { S.profile = await Store.personal().saveProfile(obj); } catch (e) { } }
  function exSettingsHtml() {
    const p = prefs();
    return `<div class="card form exset">
      <div class="fh">🏋️ 운동 맞춤 설정</div>
      <label>운동 장소<select id="ex-place">${Object.entries(OF.PLACES).map(([k, t]) => `<option value="${k}" ${k === p.place ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>불편한 부위 <small>(있으면 눌러서 선택 — 그 부위에 부담 주는 동작을 빼요)</small></label>
      <div class="chips" id="ex-pain">${Object.entries(OF.PAINS).map(([k, t]) => `<button type="button" data-p="${k}" class="${p.pain.includes(k) ? 'on' : ''}">${t}</button>`).join('')}</div>
    </div>`;
  }
  function bindExSettings(onChange) {
    const pl = app.querySelector('#ex-place'); if (!pl) return;
    pl.addEventListener('change', async () => { await savePrefs({ place: pl.value }); onChange(); });
    app.querySelectorAll('#ex-pain button').forEach((b) => b.addEventListener('click', async () => {
      b.classList.toggle('on');
      const v = [...app.querySelectorAll('#ex-pain button.on')].map((x) => x.dataset.p).join(',');
      await savePrefs({ pain: v }); onChange();
    }));
  }
  const notesHtml = (notes) => `<div class="card pnotes"><b>🎯 내 정보에 맞춘 점</b><ul class="notes">${notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`;
  const exItem = (e) => `${e.focus ? ` <span class="pill sm low">${esc(e.focus)}</span>` : ''}${e.uni ? ' <span class="pill sm">한쪽씩</span>' : ''}`;

  async function loadData() {
    const P = Store.personal();
    const [p, r, g] = await Promise.all([P.getProfile(), P.listRecords(), P.getGoal()]);
    S.profile = p || {}; S.records = r || []; S.goal = g || null;
  }

  // 목표가 있으면 이번 주 계획의 칼로리·단백질을 우선 사용
  function goalNow() {
    if (!S.goal) return null;
    const plan = OF.makePlan(S.goal, prefs().activity, po(latest()));
    if (plan.err) return null;
    const pg = OF.goalProgress(S.goal, plan, S.records);
    if (pg.week < 1 || pg.week > plan.rows.length) return null;
    return { plan, row: plan.rows[pg.week - 1], week: pg.week };
  }
  function withGoal(nu, r) {
    const g = r && latest() && r.id === latest().id ? goalNow() : null;
    if (!g) return nu;
    const kcal = g.row.kcal, protein = g.row.protein;
    let fatPct = 0.25, fat = (kcal * fatPct) / 9, carb = (kcal - protein * 4 - fat * 9) / 4;
    if (carb < 130) { fatPct = 0.2; fat = (kcal * fatPct) / 9; carb = (kcal - protein * 4 - fat * 9) / 4; }
    return { ...nu, base: nu.kcal, kcal, protein, perKg: Math.round((protein / r.weight) * 10) / 10, fat: Math.round(fat), carb: Math.round(carb), diff: kcal - nu.tdee,
      pct: { c: Math.round((carb * 4 / kcal) * 100), p: Math.round((protein * 4 / kcal) * 100), f: Math.round(fatPct * 100) }, goal: g };
  }

  // ---------- 헤더·하단 메뉴 ----------
  function renderHeader() {
    const u = Store.user;
    document.getElementById('hdr-right').innerHTML = u
      ? `<a href="#my" class="chip-user">👤 ${esc(u.nickname)}</a>`
      : `<a href="#auth" class="btn sm">로그인</a>`;
    document.getElementById('mode-badge').hidden = Store.mode !== 'demo';
  }
  function setNav(name) {
    const map = { result: 'inbody', post: 'community', write: 'community' };
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('on', a.dataset.v === (map[name] || name)));
  }

  // ---------- 공통 조각 ----------
  const pill = (cat) => (cat ? `<span class="pill ${LV[cat.lv] || ''}">${esc(cat.label)}</span>` : '<span class="pill">-</span>');
  function bar(label, val, unit, pct, range, sub) {
    // 인바디 결과지처럼: 40%~220% 스케일, 표준 범위 음영
    const pos = (v) => Math.max(0, Math.min(100, ((v - 40) / 180) * 100));
    const p = pct == null ? null : pos(pct);
    return `<div class="bar-row"><div class="bar-lab">${label}</div><div class="bar-track">
      <div class="bar-std" style="left:${pos(range[0])}%;width:${pos(range[1]) - pos(range[0])}%"></div>
      ${p == null ? '' : `<div class="bar-fill ${pct < range[0] ? 'low' : pct > range[1] ? 'high' : ''}" style="width:${p}%"></div>`}
    </div><div class="bar-val">${val == null ? '-' : f1(val)}<small>${unit}</small></div></div>${sub ? `<div class="bar-sub">${sub}</div>` : ''}`;
  }
  function guestNote() {
    return Store.user ? '' : `<div class="note">💡 지금은 <b>로그인 없이</b> 쓰는 중이에요. 기록은 이 기기에만 남아요. <a href="#auth">로그인</a>하면 기록이 계정에 저장되고, 지금까지 입력한 것도 자동으로 옮겨져요.</div>`;
  }

  // =====================================================================
  const views = {};

  // ---------- 홈 ----------
  views.home = {
    async html() {
      const r = latest();
      if (!r) {
        return `
        <section class="hero">
          <div class="hero-emoji">🥗🏃‍♀️</div>
          <h1>인바디만 넣으면<br><span class="hl">식단·운동 처방</span>이 나와요</h1>
          <p>결과지 숫자가 무슨 뜻인지 쉽게 설명해 주고, 목표까지 주차별 계획을 짜 드려요.</p>
          <a href="#inbody" class="btn big block">인바디 입력하고 시작하기</a>
          <a href="#inbody/photo" class="btn ghost block">📷 결과지 사진으로 입력</a>
        </section>
        <h3 class="sec">오늘핏은 이런 걸 해요</h3>
        <div class="feat">
          <div><b>📊 인바디 해석</b><span>체형 유형 + 쉬운 설명</span></div>
          <div><b>🍱 맞춤 식단</b><span>매일 바뀌는 한식 메뉴</span></div>
          <div><b>🏋️ 운동 처방</b><span>초보용 주간 루틴</span></div>
          <div><b>🎯 기간별 계획</b><span>주차별 목표·미션</span></div>
          <div><b>📈 변화 기록</b><span>그래프로 한눈에</span></div>
          <div><b>💬 커뮤니티</b><span>인증·질문·응원</span></div>
        </div>
        ${guestNote()}`;
      }
      const an = OF.analyze(r);
      const dir = S.goal ? goalDir(S.goal) : an.dir;
      const nu = withGoal(OF.nutrition(r, an, dir, prefs().activity), r);
      const ex = OF.exercisePlan(an, dir, prefs().level, (Store.user ? Store.user.id : 'g') + weekKey(), po(r));
      const today = ex.days[todayIdx()];
      const prev = S.records[S.records.length - 2];
      const dlt = (k) => { if (!prev || r[k] == null || prev[k] == null) return ''; const d = r[k] - prev[k]; return `<em class="${d > 0 ? 'up' : d < 0 ? 'down' : ''}">${d > 0 ? '▲' : d < 0 ? '▼' : ''}${f1(Math.abs(d))}</em>`; };
      const checks = await Store.personal().getCheck(todayStr());
      const all = await Store.personal().listChecks();
      const streak = calcStreak(all);
      let goalBox = '';
      if (S.goal) {
        const plan = OF.makePlan(S.goal, prefs().activity, po(latest()));
        if (!plan.err) {
          const pg = OF.goalProgress(S.goal, plan, S.records);
          goalBox = `<a href="#goal" class="card link">
            <div class="row"><b>🎯 ${plan.label} ${f1(plan.chk.start)} → ${f1(plan.chk.target)}${plan.unit}</b><span class="muted">${pg.week >= 1 && pg.week <= plan.rows.length ? pg.week + '주차' : pg.week < 1 ? '시작 전' : '기간 종료'}</span></div>
            <div class="prog"><div style="width:${pg.done}%"></div></div>
            ${pg.row ? `<div class="small">🍱 ${pg.row.kcal.toLocaleString()}kcal · 단백질 ${pg.row.protein}g &nbsp; 🏋️ 근력 주 ${pg.row.workout.S.days}회 · 유산소 주 ${pg.row.workout.C.total}분</div><div class="muted small">💡 ${esc(pg.row.tip)}</div>` : ''}</a>`;
        }
      } else goalBox = `<a href="#goal" class="card link cta">🎯 목표를 정하면 주차별 계획을 짜 드려요 →</a>`;

      return `
      <div class="hello">${Store.user ? esc(Store.user.nickname) + '님, ' : ''}오늘도 한 걸음 💚</div>
      <a href="#result/${r.id}" class="card link sum">
        <div class="row"><div><div class="type" style="color:${an.typeInfo.color}">${an.typeInfo.emoji} ${an.typeInfo.name}</div><div class="muted small">${esc(r.measured_at)} 측정 · 추천 방향: ${OF.DIRS[dir].name}</div></div>
        <div class="score"><b>${an.score}</b><span>점</span></div></div>
        <div class="kpis">
          <div><span>체중</span><b>${f1(r.weight)}<small>kg</small></b>${dlt('weight')}</div>
          <div><span>골격근량</span><b>${f1(r.smm)}<small>kg</small></b>${dlt('smm')}</div>
          <div><span>체지방률</span><b>${f1(an.pbf)}<small>%</small></b>${dlt('pbf')}</div>
        </div>
      </a>
      ${goalBox}
      <div class="card">
        <div class="row"><b>✅ 오늘의 체크리스트</b><span class="muted small">🔥 ${streak}일 연속</span></div>
        <div class="checks">${OF.CHECKS.map((c) => `<label class="ck ${checks[c.k] ? 'on' : ''}"><input type="checkbox" data-ck="${c.k}" ${checks[c.k] ? 'checked' : ''}><span>${c.e} ${c.t}</span></label>`).join('')}</div>
      </div>
      <div class="grid2">
        <a href="#result/${r.id}?tab=diet" class="card link mini"><span class="muted small">오늘 목표 섭취</span><b>${nu.kcal.toLocaleString()} kcal</b><span class="small">단백질 ${nu.protein}g · 물 ${nu.water}L${nu.goal ? ` · 🎯 목표 ${nu.goal.week}주차` : ''}</span></a>
        <a href="#result/${r.id}?tab=ex" class="card link mini"><span class="muted small">오늘의 운동 (${today.day})</span><b>${today.title}</b><span class="small">${today.kind === 'rest' ? '푹 쉬기' : '약 ' + today.min + '분'}</span></a>
      </div>
      <div class="row gap"><a href="#inbody" class="btn block">+ 새 인바디 입력</a><a href="#community" class="btn ghost block">커뮤니티</a></div>
      ${guestNote()}`;
    },
    bind() {
      app.querySelectorAll('[data-ck]').forEach((cb) => cb.addEventListener('change', async () => {
        const items = {}; app.querySelectorAll('[data-ck]').forEach((x) => (items[x.dataset.ck] = x.checked));
        cb.closest('.ck').classList.toggle('on', cb.checked);
        try { await Store.personal().saveCheck(todayStr(), items); if (Object.values(items).filter(Boolean).length === OF.CHECKS.length) toast('🎉 오늘 체크리스트 완료!'); } catch (e) { toast('저장 실패: ' + Store.krError(e)); }
      }));
    }
  };
  function calcStreak(all) {
    let n = 0; const d = new Date();
    for (let i = 0; i < 60; i++) {
      const k = new Date(d - d.getTimezoneOffset() * 6e4 - i * 864e5).toISOString().slice(0, 10);
      const c = all[k]; const cnt = c ? Object.values(c).filter(Boolean).length : 0;
      if (cnt >= 3) n++; else if (i > 0) break;
    }
    return n;
  }
  function goalDir(g) {
    if (g.type === 'muscle') return 'gain';
    if (g.type === 'pbf') { const an = OF.analyze(g.base); return an.smmCat && an.smmCat.lv === 'low' ? 'recomp' : 'loss'; }
    return Number(g.target) > Number(g.base.weight) ? 'gain' : 'loss';
  }

  // ---------- 인바디 입력 ----------
  views.inbody = {
    async html(arg) {
      const p = S.profile, last = latest() || {};
      const editId = (arg || '').startsWith('edit/') ? arg.slice(5) : null;
      const E = editId ? S.records.find((x) => x.id === editId) : null;
      if (editId && !E) return '<div class="empty"><p>수정할 기록을 찾을 수 없어요.</p><a href="#records" class="btn">기록으로</a></div>';
      S.editRec = E || null;
      const base = (k) => (E ? E[k] : p[k] != null ? p[k] : last[k]);
      const v = (k) => esc(base(k) != null ? base(k) : '');
      const ev = (k) => esc(E && E[k] != null ? E[k] : '');
      const ph = (k, ex) => (!E && last[k] != null ? `지난번 ${last[k]}` : `예) ${ex}`);
      const sv = (k) => esc(E && E.seg && E.seg[k] != null ? E.seg[k] : '');
      const sph = (k) => (!E && last.seg && last.seg[k] != null ? `지난번 ${last.seg[k]}` : '예) 95');
      const g = base('gender') || '';
      const lastCard = !E && last.id ? (() => {
        const an = OF.analyze(last);
        const it = (t, val, u) => `<div><span>${t}</span><b>${val == null || val === '' ? '-' : f1(val) + (u || '')}</b></div>`;
        return `<div class="card lastrec">
          <div class="row"><b>📋 최근 입력한 인바디</b><span class="muted small">${esc(last.measured_at)}</span></div>
          <div class="vals">${it('체중', last.weight, 'kg')}${it('골격근량', last.smm, 'kg')}${it('체지방량', an.fat, 'kg')}${it('체지방률', an.pbf, '%')}${it('내장지방', last.visceral)}${it('기초대사량', last.bmr)}${it('키', last.height, 'cm')}${it('나이', last.age, '세')}</div>
          ${last.seg ? `<div class="vals five">${OF.SEG.map((sg) => it(sg.t, last.seg[sg.k], '%')).join('')}</div>` : ''}
          <div class="row gap"><a href="#inbody/edit/${last.id}" class="btn ghost block">✏️ 이 기록 수정</a><a href="#result/${last.id}" class="btn ghost block">분석 보기</a></div>
          ${S.records.length > 1 ? `<a href="#records" class="muted small center block">이전 기록 ${S.records.length - 1}개 더 보기 →</a>` : ''}
        </div>
        <h3 class="sec">새로 측정했다면 입력하세요</h3>`;
      })() : '';
      return `
      <h2 class="title">${E ? '인바디 기록 수정' : '인바디 입력'}</h2>
      ${E ? `<div class="note">📝 ${esc(E.measured_at)} 기록을 고치는 중이에요. 고친 뒤 <b>저장</b>을 누르세요.</div>` : lastCard}
      <div class="card photo">
        <b>📷 결과지 사진으로 자동 입력</b>
        <p class="muted small">AI가 숫자를 읽어 아래 칸을 채워요. 읽은 값은 꼭 결과지와 비교해 확인하세요.</p>
        <label class="btn ghost block" id="photo-btn">사진 선택 / 촬영<input type="file" id="photo" accept="image/*" capture="environment" hidden></label>
        <div id="photo-msg"></div>
      </div>
      <form id="f" class="card form" novalidate>
        <div class="fh">기본 정보</div>
        <div class="seg" id="gender"><button type="button" data-g="M" class="${g === 'M' ? 'on' : ''}">남성</button><button type="button" data-g="F" class="${g === 'F' ? 'on' : ''}">여성</button></div>
        <div class="grid2">
          <label>나이<input name="age" type="number" inputmode="numeric" placeholder="예) 22" value="${v('age')}"></label>
          <label>생년월일 <small>(선택)</small><input name="birth" type="date" value="${esc(p.birth || '')}"></label>
        </div>
        <label>키 (cm)<input name="height" type="number" step="0.1" inputmode="decimal" placeholder="예) 165" value="${v('height')}"></label>
        <div class="fh">인바디 결과 <small>결과지 왼쪽 위 '체성분 분석' / '골격근·지방 분석' 칸</small></div>
        <div class="grid2">
          <label>체중 (kg) *<input name="weight" type="number" step="0.1" inputmode="decimal" placeholder="${ph('weight', '60.5')}" value="${ev('weight')}"></label>
          <label>골격근량 (kg)<input name="smm" type="number" step="0.1" inputmode="decimal" placeholder="${ph('smm', '23.4')}" value="${ev('smm')}"></label>
          <label>체지방량 (kg)<input name="fat" type="number" step="0.1" inputmode="decimal" placeholder="${ph('fat', '18.2')}" value="${ev('fat')}"></label>
          <label>체지방률 (%)<input name="pbf" type="number" step="0.1" inputmode="decimal" placeholder="${ph('pbf', '30.1')}" value="${ev('pbf')}"></label>
          <label>내장지방 레벨 <small>(선택)</small><input name="visceral" type="number" step="1" inputmode="numeric" placeholder="${ph('visceral', '8')}" value="${ev('visceral')}"></label>
          <label>기초대사량 kcal <small>(선택)</small><input name="bmr" type="number" inputmode="numeric" placeholder="${ph('bmr', '1350')}" value="${ev('bmr')}"></label>
        </div>
        <details class="segbox" ${E && E.seg ? 'open' : ''}><summary>💪 부위별 근육 입력 <small>(선택 · 운동 처방이 더 정확해져요)</small></summary>
          <p class="muted small">결과지 <b>'부위별 근육분석'</b> 칸의 막대 옆 <b>% 숫자</b>(표준 대비)를 넣어요. 예) 오른팔 92.5%</p>
          <div class="grid2">${OF.SEG.map((sg) => `<label>${sg.t} (%)<input name="seg_${sg.k}" type="number" step="0.1" inputmode="decimal" placeholder="${sph(sg.k)}" value="${sv(sg.k)}"></label>`).join('')}</div>
        </details>
        <label>측정일<input name="measured_at" type="date" value="${E ? esc(E.measured_at) : todayStr()}"></label>
        <p class="muted small">* 체중은 필수예요. 골격근량과 체지방(량 또는 률)까지 넣으면 체형 분석이 정확해져요.${!E && last.id ? ' 회색 글씨는 지난번에 입력한 값이에요.' : ''}</p>
        <div id="err" class="err"></div>
        <button class="btn big block" type="submit">${E ? '저장' : '분석하기'}</button>
        ${E ? `<a href="#result/${E.id}" class="muted small center block">취소</a>` : ''}
      </form>`;
    },
    bind(arg) {
      const f = app.querySelector('#f'); if (!f) return;
      const E = S.editRec;
      let gender = (E && E.gender) || S.profile.gender || (latest() || {}).gender || '';
      app.querySelectorAll('#gender button').forEach((b) => b.addEventListener('click', () => { gender = b.dataset.g; app.querySelectorAll('#gender button').forEach((x) => x.classList.toggle('on', x === b)); }));
      f.birth.addEventListener('change', () => { const a = OF.calcAge(f.birth.value); if (a) f.age.value = a; });
      const photo = app.querySelector('#photo');
      photo.addEventListener('change', () => readPhoto(photo.files[0], f, (g) => { if (g) { gender = g; app.querySelectorAll('#gender button').forEach((x) => x.classList.toggle('on', x.dataset.g === g)); } }));
      if (arg === 'photo') setTimeout(() => app.querySelector('#photo-btn').scrollIntoView({ block: 'center' }), 50);
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const val = (k) => (f[k].value === '' ? null : Number(f[k].value));
        const rec = { gender, age: val('age'), height: val('height'), weight: val('weight'), smm: val('smm'), fat: val('fat'), pbf: val('pbf'), visceral: val('visceral'), bmr: val('bmr'), measured_at: f.measured_at.value || todayStr() };
        const seg = {}; OF.SEG.forEach((sg) => { const x = val('seg_' + sg.k); if (x != null) seg[sg.k] = x; });
        rec.seg = Object.keys(seg).length ? seg : null;
        // 수정할 때 체지방량·체지방률 중 하나만 고쳤으면 나머지는 다시 계산
        if (E && rec.fat != null && rec.pbf != null) {
          const fatCh = rec.fat !== Number(E.fat), pbfCh = rec.pbf !== Number(E.pbf), wCh = rec.weight !== Number(E.weight);
          if (fatCh && !pbfCh) rec.pbf = null; else if (pbfCh && !fatCh) rec.fat = null; else if (wCh && !fatCh && !pbfCh) rec.fat = null;
        }
        const err = [];
        if (!gender) err.push('성별을 선택하세요.');
        if (!rec.age || rec.age < 10 || rec.age > 100) err.push('나이를 확인하세요 (10~100).');
        if (!rec.height || rec.height < 120 || rec.height > 220) err.push('키를 확인하세요 (120~220cm).');
        if (!rec.weight || rec.weight < 25 || rec.weight > 250) err.push('체중을 확인하세요 (25~250kg).');
        if (rec.smm != null && (rec.smm < 8 || rec.smm > rec.weight * 0.7)) err.push('골격근량이 이상해요. 결과지를 다시 확인하세요.');
        if (rec.fat != null && (rec.fat < 1 || rec.fat >= rec.weight)) err.push('체지방량이 이상해요.');
        if (rec.pbf != null && (rec.pbf < 3 || rec.pbf > 65)) err.push('체지방률이 이상해요 (3~65%).');
        if (rec.seg && Object.values(rec.seg).some((x) => x < 40 || x > 200)) err.push('부위별 근육 %는 40~200 사이여야 해요. kg이 아니라 % 값을 넣어 주세요.');
        if (rec.fat != null && rec.pbf != null && Math.abs((rec.fat / rec.weight) * 100 - rec.pbf) > 3) err.push('체지방량과 체지방률이 서로 맞지 않아요. 둘 중 하나만 넣어도 돼요.');
        app.querySelector('#err').innerHTML = err.map(esc).join('<br>');
        if (err.length) return;
        if (rec.pbf == null && rec.fat != null) rec.pbf = Math.round((rec.fat / rec.weight) * 1000) / 10;
        if (rec.fat == null && rec.pbf != null) rec.fat = Math.round(rec.weight * rec.pbf) / 100;
        const btn = f.querySelector('[type=submit]');
        await busy(btn, async () => {
          try {
            const P = Store.personal();
            const saved = E ? await P.updateRecord(E.id, rec) : await P.addRecord(rec);
            S.profile = await P.saveProfile({ gender, age: rec.age, birth: f.birth.value || null, height: rec.height });
            S.records = await P.listRecords();
            if (E) toast('수정했어요');
            go('result/' + saved.id);
          } catch (e2) { app.querySelector('#err').textContent = '저장 실패: ' + Store.krError(e2); }
        });
      });
    }
  };

  async function readPhoto(file, f, setGender) {
    if (!file) return;
    const msg = app.querySelector('#photo-msg');
    msg.innerHTML = '<div class="note"><span class="spin dark"></span> AI가 결과지를 읽는 중… (5~15초)</div>';
    try {
      const { data, mime } = await shrink(file);
      const res = await fetch('/api/analyze', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ image: data, mimeType: mime }) });
      const j = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(j.error || '서버 응답 오류 (' + res.status + ')');
      const d = j.data || {};
      const filled = [];
      ['age', 'height', 'weight', 'smm', 'fat', 'pbf', 'visceral', 'bmr'].forEach((k) => { if (d[k] != null && !isNaN(d[k])) { f[k].value = d[k]; f[k].classList.add('ai'); filled.push(k); } });
      if (d.seg) { let any = false; OF.SEG.forEach((sg) => { const x = d.seg[sg.k]; if (x != null && !isNaN(x)) { f['seg_' + sg.k].value = x; f['seg_' + sg.k].classList.add('ai'); filled.push(sg.k); any = true; } }); if (any) app.querySelector('.segbox').open = true; }
      if (d.measured_at && /^\d{4}-\d{2}-\d{2}$/.test(d.measured_at)) f.measured_at.value = d.measured_at;
      if (d.gender === 'M' || d.gender === 'F') setGender(d.gender);
      msg.innerHTML = filled.length
        ? `<div class="note ok">✅ ${filled.length}개 값을 읽었어요. <b>노란 칸</b>을 결과지와 비교하고, 틀리면 직접 고쳐 주세요.</div>`
        : '<div class="note warn">숫자를 찾지 못했어요. 결과지 전체가 밝고 반듯하게 나오도록 다시 찍거나 직접 입력해 주세요.</div>';
    } catch (e) {
      const local = location.protocol === 'file:' || /Failed to fetch|404|405/.test(e.message);
      msg.innerHTML = `<div class="note warn">사진 판독을 못 했어요: ${esc(e.message)}${local ? '<br>※ 사진 판독은 Vercel에 배포하고 GEMINI_API_KEY를 넣어야 작동해요. 지금은 직접 입력해 주세요.' : ''}</div>`;
    }
  }
  function shrink(file) {
    return new Promise((res, rej) => {
      const img = new Image(); const url = URL.createObjectURL(file);
      img.onload = () => {
        const max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
        c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
        res({ data: c.toDataURL('image/jpeg', 0.85).split(',')[1], mime: 'image/jpeg' });
      };
      img.onerror = () => rej(new Error('이미지를 열 수 없어요'));
      img.src = url;
    });
  }

  // ---------- 분석 결과 + 처방 ----------
  views.result = {
    async html(arg) {
      const [id, q] = (arg || '').split('?');
      const r = S.records.find((x) => x.id === id) || latest();
      if (!r) return emptyRecord();
      S.cur = r;
      const an = OF.analyze(r);
      if (!S.dir || S.dirFor !== r.id) { S.dir = S.goal ? goalDir(S.goal) : an.dir; S.dirFor = r.id; }
      S.tab = (q && q.includes('tab=ex')) ? 'ex' : (q && q.includes('tab=diet')) ? 'diet' : (S.tab || 'diet');
      const ti = an.typeInfo;
      return `
      <div class="row"><h2 class="title">분석 결과</h2><span class="muted small">${esc(r.measured_at)} 측정</span></div>
      <div class="card type-card" style="border-color:${ti.color}">
        <div class="row"><div class="type big" style="color:${ti.color}">${ti.emoji} ${ti.name}</div><div class="score"><b>${an.score}</b><span>점</span></div></div>
        <p>${ti.desc}</p>
      </div>
      <div class="card">
        <b>내 몸 한눈에</b> <span class="muted small">회색 띠 = 표준 범위</span>
        <div class="bars">
          ${bar('체중', an.weight, 'kg', an.wPct, [85, 115], `표준체중 ${an.stdWeight}kg`)}
          ${bar('골격근량', an.smm, 'kg', an.mPct, [90, 110], an.smm == null ? '값을 넣으면 분석돼요' : `표준 ${f1(an.smmStd * 0.9)}~${f1(an.smmStd * 1.1)}kg`)}
          ${bar('체지방량', an.fat, 'kg', an.fPct, [80, 160], an.fat == null ? '값을 넣으면 분석돼요' : `표준 ${f1(an.fatStd * 0.8)}~${f1(an.fatStd * 1.6)}kg`)}
        </div>
      </div>
      <div class="judge">
        <div><span>BMI</span><b>${an.bmi}</b>${pill(an.bmiCat)}</div>
        <div><span>체지방률</span><b>${f1(an.pbf)}%</b>${pill(an.pbfCat)}</div>
        <div><span>골격근</span><b>${an.mPct ? Math.round(an.mPct) + '%' : '-'}</b>${pill(an.smmCat)}</div>
        <div><span>내장지방</span><b>${an.visceral != null ? an.visceral : '-'}</b>${pill(an.visCat)}</div>
      </div>
      <div class="card"><b>🗣 쉽게 말하면</b><ul class="notes">${an.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>
      ${(() => { const sa = OF.analyzeSeg(r.seg); if (!sa) return `<a href="#inbody" class="card link cta small">💪 부위별 근육(팔·다리·몸통 %)을 넣으면 약한 부위를 보강하는 운동을 짜 드려요 →</a>`; return `<div class="card"><b>💪 부위별 근육</b><div class="segs">${sa.parts.map((p) => `<div><span>${p.t}</span><b>${p.pct != null ? f1(p.pct) + '%' : '-'}</b>${pill(p.cat)}</div>`).join('')}</div><ul class="notes">${sa.notes.map((n) => `<li>${esc(n)}</li>`).join('')}</ul></div>`; })()}

      <h3 class="sec">맞춤 처방</h3>
      <div class="card form">
        <label>방향 ${an.dir === S.dir ? '<small class="good-t">추천</small>' : `<small>(추천: ${OF.DIRS[an.dir].name})</small>`}
          <select id="dir">${Object.entries(OF.DIRS).map(([k, d]) => `<option value="${k}" ${k === S.dir ? 'selected' : ''}>${d.name}${k === an.dir ? ' ⭐' : ''}</option>`).join('')}</select></label>
        <div class="grid2">
          <label>평소 활동량<select id="act">${OF.ACTIVITY.map((a) => `<option value="${a.v}" ${a.v === prefs().activity ? 'selected' : ''}>${a.t}</option>`).join('')}</select></label>
          <label>운동 경험<select id="lvl"><option value="beginner" ${prefs().level === 'beginner' ? 'selected' : ''}>처음이에요 (초보)</option><option value="intermediate" ${prefs().level === 'intermediate' ? 'selected' : ''}>꾸준히 해봤어요 (중급)</option></select></label>
        </div>
      </div>
      ${exSettingsHtml()}
      <div class="tabs"><button data-tab="diet" class="${S.tab === 'diet' ? 'on' : ''}">🍱 식단 처방</button><button data-tab="ex" class="${S.tab === 'ex' ? 'on' : ''}">🏋️ 운동 처방</button></div>
      <div id="rx"></div>
      <div class="row gap"><a href="#goal" class="btn block">🎯 목표 세우기</a><button class="btn ghost block" id="share">💬 커뮤니티에 공유</button></div>
      <details class="src"><summary>처방 기준 보기</summary>
        <p>BMI: 대한비만학회 진료지침(2022) · 표준체중: BMI 22 기준(인바디 방식) · 칼로리: 인바디 기초대사량 또는 Katch-McArdle/Mifflin-St Jeor 공식 × 활동계수, 감량 시 하루 최대 500kcal 감소·기초대사량 이하 금지 · 단백질: ISSN 입장문(운동하는 성인 1.4~2.0g/kg) · 지방 15~30%, 탄수화물 최소 130g: 2025 한국인 영양소 섭취기준 · 운동: WHO 신체활동 지침(중강도 유산소 주 150~300분 + 근력 주 2일 이상), ACSM(중강도 = 최대심박수 64~76%, 최대심박수 = 208 − 0.7×나이) · 음식 열량: 식약처 식품영양성분 DB 참고 대략값</p>
        <p>※ 오늘핏은 건강관리 참고용이며 의학적 진단이 아니에요. 질환이 있거나 임신 중이면 전문가와 상담하세요.</p>
      </details>`;
    },
    bind() {
      const r = S.cur; if (!r) return;
      const an = OF.analyze(r);
      const draw = () => { app.querySelector('#rx').innerHTML = S.tab === 'diet' ? dietHtml(r, an) : exHtml(an, r); bindRx(); };
      const bindRx = () => {
        const sh = app.querySelector('#shuffle'); if (sh) sh.addEventListener('click', () => { S.mealShuffle++; draw(); });
        app.querySelectorAll('.day').forEach((d) => d.addEventListener('click', () => d.classList.toggle('open')));
      };
      draw();
      app.querySelector('#dir').addEventListener('change', (e) => { S.dir = e.target.value; draw(); });
      const savePref = async (k, v) => { S.profile[k] = v; draw(); try { S.profile = await Store.personal().saveProfile({ [k]: v }); } catch (e) { } };
      app.querySelector('#act').addEventListener('change', (e) => savePref('activity', Number(e.target.value)));
      app.querySelector('#lvl').addEventListener('change', (e) => savePref('level', e.target.value));
      bindExSettings(() => { if (S.tab !== 'ex') { S.tab = 'ex'; app.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x.dataset.tab === 'ex')); } draw(); });
      app.querySelectorAll('[data-tab]').forEach((b) => b.addEventListener('click', () => { S.tab = b.dataset.tab; app.querySelectorAll('[data-tab]').forEach((x) => x.classList.toggle('on', x === b)); draw(); }));
      app.querySelector('#share').addEventListener('click', () => { S.shareRecord = r.id; go('write'); });
    }
  };

  function dietHtml(r, an) {
    const nu = withGoal(OF.nutrition(r, an, S.dir, prefs().activity), r);
    const mp = OF.mealPlan(nu.kcal, nu.protein, (Store.user ? Store.user.id : 'g') + todayStr() + '#' + S.mealShuffle);
    const tips = OF.dietTips(an, S.dir);
    return `<div class="card">
      <div class="kcal"><span>하루 목표</span><b>${nu.kcal.toLocaleString()}</b><span>kcal</span></div>
      <p class="muted small center">하루 소비 ${nu.tdee.toLocaleString()}kcal ${nu.diff ? `(${nu.diff > 0 ? '+' : ''}${nu.diff}kcal)` : '(유지)'} · 기초대사량 ${nu.bmr.toLocaleString()}kcal <br>(${nu.bmrSrc})</p>
      ${nu.goal ? `<div class="note ok">🎯 <b>목표 계획 ${nu.goal.week}주차</b> 기준이에요 (${esc(nu.goal.plan.label)} 목표에서 거꾸로 계산). 목표 없이 보면 ${nu.base.toLocaleString()}kcal예요. <a href="#goal">계획 보기</a></div>` : ''}
      <div class="macro">
        <div style="flex:${nu.pct.c}" class="c">탄 ${nu.pct.c}%</div><div style="flex:${nu.pct.p}" class="p">단 ${nu.pct.p}%</div><div style="flex:${nu.pct.f}" class="f">지 ${nu.pct.f}%</div>
      </div>
      <div class="kpis three">
        <div><span>탄수화물</span><b>${nu.carb}g</b></div><div><span>단백질</span><b>${nu.protein}g</b><em class="muted">체중당 ${nu.perKg}g</em></div><div><span>지방</span><b>${nu.fat}g</b></div>
      </div>
      <div class="muted small center">💧 물 하루 ${nu.water}L 이상</div>
    </div>
    <div class="card">
      <div class="row"><b>오늘의 추천 식단</b><button class="btn sm ghost" id="shuffle">🔄 다른 메뉴</button></div>
      <ul class="meals">${mp.meals.map((m) => `<li><span class="slot">${m.slot}</span><span class="mname">${esc(m.item.name)}</span><span class="mk">${m.item.kcal}kcal<br><small>단백질 ${m.item.p}g</small></span></li>`).join('')}</ul>
      <div class="row total"><span>합계</span><b>${mp.total.toLocaleString()}kcal · 단백질 ${mp.protein}g</b></div>
      ${mp.tips.map((t) => `<div class="note">${esc(t)}</div>`).join('')}
      <p class="muted small">메뉴는 매일 자동으로 바뀌어요. 양은 1인분 기준 대략값이에요.</p>
    </div>
    <div class="card"><b>🥢 식단 팁</b><ul class="notes">${tips.map((t) => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  }

  function exHtml(an, r) {
    const ex = OF.exercisePlan(an, S.dir, prefs().level, (Store.user ? Store.user.id : 'g') + weekKey(), po(r));
    const ti = todayIdx();
    return `<div class="card">
      <div class="kpis three">
        <div><span>유산소</span><b>주 ${ex.aerobic}분</b><em class="muted">WHO 권장 150분↑</em></div>
        <div><span>근력</span><b>주 ${ex.strengthDays}일</b><em class="muted">${ex.sets} · ${ex.reps}</em></div>
        <div><span>목표 심박수</span><b>${ex.zone[0]}~${ex.zone[1]}</b><em class="muted">중강도 (bpm)</em></div>
      </div>
      ${ex.aerobic < 150 ? `<div class="note">유산소가 주 150분보다 적은 대신 근력 위주예요. 평소에 걷기(하루 7,000보 이상)로 채워 주세요.</div>` : ''}
      <p class="muted small">세트 사이 휴식 ${ex.rest}. "약간 힘들다" 정도(10점 중 5~6점)가 적당해요. 통증이 있으면 바로 멈추세요.</p>
    </div>
    ${notesHtml(ex.notes)}
    <div class="week">${ex.days.map((d, i) => `
      <div class="day ${d.kind} ${i === ti ? 'today open' : ''}">
        <div class="dh"><span class="dn">${d.day}${i === ti ? ' · 오늘' : ''}</span><b>${d.title}</b><span class="muted small">${d.kind === 'rest' ? '' : '약 ' + d.min + '분'}</span><span class="chev">›</span></div>
        <div class="db">${d.items.map((it) => `<div class="exi"><div class="row"><b>${esc(it.name)}${exItem(it)}</b><span class="small">${esc(it.sets)}${it.sets && it.reps ? ' · ' : ''}${esc(it.reps)}</span></div><div class="small">${esc(it.how)}</div>${it.tip ? `<div class="small tip">👉 ${esc(it.tip)}</div>` : ''}${it.uniNote ? `<div class="small tip">↔️ ${esc(it.uniNote)}</div>` : ''}</div>`).join('')}</div>
      </div>`).join('')}</div>
    <p class="muted small center">루틴은 매주 조금씩 바뀌어요. 요일을 누르면 운동 방법이 보여요.</p>`;
  }

  function emptyRecord() {
    return `<div class="empty"><div class="hero-emoji">📋</div><p>아직 인바디 기록이 없어요.</p><a href="#inbody" class="btn">인바디 입력하기</a></div>`;
  }

  // ---------- 목표 ----------
  function weekCard(w, plan, cur) {
    const W = w.workout, ph = plan.allPhases[w.phase];
    const open = w.week === cur || (cur < 1 && w.week === 1);
    const ex = W.routines.map((r) => `<div class="exi"><b>${r.t} 루틴</b> <span class="small muted">${W.S.sets} × ${W.S.reps} · 휴식 ${W.S.rest}</span>${r.list.map((e) => `<div class="small">• <b>${esc(e.name)}</b>${exItem(e)} — ${esc(e.how)}${e.uniNote ? ` <span class="tip">(${esc(e.uniNote)})</span>` : ''}</div>`).join('')}</div>`).join('');
    const cardio = `<div class="exi"><b>유산소</b> <span class="small muted">주 ${W.C.days}회 × ${W.C.min}분 = ${W.C.total}분 · ${W.C.kind} (심박수 ${W.C.zone[0]}~${W.C.zone[1]})</span><div class="small">• ${W.C.names.join(' / ')} 중 골라서</div>${W.C.interval ? `<div class="small">• 1회는 인터벌로: 빠르게 1분 + 천천히 2분 × 6~7번 (심박수 ${plan.hr.high[0]}~${plan.hr.high[1]}까지)</div>` : ''}</div>`;
    return `<div class="wk ${open ? 'open' : ''} ${w.week === cur ? 'cur' : ''}" style="border-left-color:${ph.color}">
      <div class="wh"><span class="wn">${w.week}주차</span><span class="muted small">${dstr(w.from)}~${dstr(w.to)}</span><b class="we">${f1(w.expect)}${plan.unit}</b><span class="chev">›</span></div>
      <div class="wsum small">🍱 ${w.kcal.toLocaleString()}kcal · 단백질 ${w.protein}g &nbsp;🏋️ 근력 ${W.S.days}회 · 유산소 ${W.C.total}분${w.deload ? ' <span class="pill sm low">디로드</span>' : ''}${w.newBlock ? ' <span class="pill sm">🔄 새 동작</span>' : ''}${w.check ? ' <span class="pill sm">📏 인바디 측정</span>' : ''}</div>
      <div class="wtip small">💡 ${esc(w.tip)}</div>
      <div class="wb">
        ${plan.kind !== 'loss' && plan.kind !== 'gainw' ? `<div class="small muted">예상 체중 약 ${f1(w.expW)}kg</div>` : ''}
        <div class="small"><b>식단</b> · ${esc(w.diet)}</div>
        <div class="small"><b>운동 요일</b> · 근력 ${W.days} / 유산소 ${W.cdays}</div>
        ${ex}${cardio}
      </div></div>`;
  }

  function intenHtml(plan) {
    const I = plan.I, c = plan.chk, u = plan.unit;
    let body;
    if (plan.kind === 'loss' || plan.kind === 'fat') {
      body = `<div class="small">목표까지 체지방 약 <b>${I.lossKg}kg</b>을 ${c.weeks}주에 빼려면 하루 약 <b>${I.need.toLocaleString()}kcal</b> 적자가 필요해요.</div>
        <div class="kpis three"><div><span>식단 적자</span><b>-${I.D}</b><em class="muted">kcal/일</em></div><div><span>유산소 최대</span><b>주 ${I.cMax}분</b><em class="muted">약 ${I.kpm}kcal/분</em></div><div><span>인터벌</span><b>주 ${I.intervals}회</b><em class="muted">${plan.kind === 'fat' ? '2단계부터' : '-'}</em></div></div>
        ${I.need > I.D ? `<div class="small muted">식단 적자는 안전 상한(하루 소비의 25%, 최대 750kcal)까지만 잡고, 나머지는 유산소 시간을 늘려 채웠어요.</div>` : ''}
        <div class="small muted">유산소는 첫 주 ${I.cardio[0]}분에서 시작해 매주 10% 안팎으로만 늘려요${I.isB ? ` (초보 상한 주 ${plan.kind === 'loss' ? 200 : 150}분)` : ''}.</div>`;
    } else {
      body = `<div class="small">근육을 월 약 <b>${I.perMonth}kg</b> 늘리는 계획이에요 (초보자는 보통 월 0.5~1kg 안팎).</div>
        <div class="kpis three"><div><span>잉여 칼로리</span><b>+${I.D}</b><em class="muted">kcal/일 (집중기)</em></div><div><span>세트 수</span><b>${I.sets}</b><em class="muted">집중기</em></div><div><span>근력</span><b>${I.isB ? '주 3회' : '주 3→4회'}</b><em class="muted">${I.isB ? '전신 (초보)' : '상·하체 분할'}</em></div></div>`;
    }
    const warn = I.level === 'over'
      ? `<div class="note warn">⚠️ 이 기간에는 안전한 방법으로 <b>약 ${I.reach != null ? I.reach + u : I.reachM != null ? I.reachM + u : '목표의 일부'}</b>까지가 현실적이에요. 목표까지 가려면 <b>${I.recWeeks || c.recWeeks}주</b> 이상을 추천해요.${I.isB && I.cCapped ? ' 초보자라 운동량을 무리하게 늘리지 않고 기간을 늘리는 쪽을 권해요.' : ''} <button class="btn sm" id="ext-weeks" data-w="${I.recWeeks || c.recWeeks}">${I.recWeeks || c.recWeeks}주로 늘리기</button></div>` : '';
    return `<div class="card inten"><div class="row"><b>📊 이 목표에 필요한 강도</b><span class="pill ${I.level === 'low' ? 'ok' : I.level === 'mid' ? 'low' : I.level === 'high' ? 'warn' : 'bad'}">${I.label}</span></div>${body}${warn}</div>`;
  }

  views.goal = {
    async html(arg) {
      const r = latest();
      if (!r) return `<h2 class="title">목표 설정</h2>` + emptyRecord();
      if (S.goal && arg !== 'edit') {
        const plan = OF.makePlan(S.goal, prefs().activity, po(latest()));
        if (plan.err) return `<div class="card err">${esc(plan.err)}</div><a href="#goal/edit" class="btn">목표 다시 정하기</a>`;
        const pg = OF.goalProgress(S.goal, plan, S.records);
        const c = plan.chk;
        const status = pg.status === 'ahead' ? '<span class="pill good">계획대로 잘 가고 있어요 👏</span>' : pg.status === 'behind' ? '<span class="pill warn">계획보다 조금 느려요. 이번 주 포인트를 확인하세요!</span>' : '<span class="pill">새 인바디를 입력하면 진행 상황이 보여요</span>';
        return `
        <div class="row"><h2 class="title">나의 목표</h2><a href="#goal/edit" class="btn sm ghost">수정</a></div>
        <div class="card goal-sum">
          <div class="gs"><div><span>시작</span><b>${f1(c.start)}${plan.unit}</b></div><div class="arrow">→</div><div><span>목표</span><b>${f1(c.target)}${plan.unit}</b></div></div>
          <p class="center">${plan.label} · ${c.weeks}주 (${esc(S.goal.startDate)} ~ ${dstr(plan.end)}) · 주당 ${c.weekly > 0 ? '+' : ''}${c.weekly}${plan.unit}</p>
          ${c.targetWeight && S.goal.type === 'pbf' ? `<p class="muted small center">근육을 유지하면 목표 체중은 약 ${c.targetWeight}kg이에요.</p>` : ''}
          <div class="prog big"><div style="width:${pg.done}%"></div></div>
          <div class="row small"><span>달성률 ${pg.done}%</span><span>${pg.actual != null ? `현재 ${f1(pg.actual)}${plan.unit}` : ''} · 이번 주 예상 ${f1(pg.expect)}${plan.unit}</span></div>
          <div class="center">${status}</div>
        </div>
        <h3 class="sec">${plan.kindLabel} 목표 전략</h3>
        ${plan.phases.map((p) => `<div class="card phase" style="border-left-color:${p.color}"><div class="row"><b>${p.name}</b><span class="muted small">${p.weeks}주</span></div><p class="small">${p.desc}</p></div>`).join('')}
        ${intenHtml(plan)}
        ${exSettingsHtml()}
        ${notesHtml(plan.notes)}
        <h3 class="sec">주차별 계획 <span class="muted small">주차를 누르면 운동 루틴이 보여요</span></h3>
        <div class="weeks">${plan.rows.map((w) => weekCard(w, plan, pg.week)).join('')}</div>
        <details class="src"><summary>계획 기준 보기</summary><p>체중 감량: 하루 300→500kcal 적자, 유산소 주 150분에서 250분까지 증량(ACSM: 의미 있는 감량에 주 250분 이상, 감량 후 유지에 주 200~300분), 근력 주 2회 이상(WHO). 체중이 줄면 소비 칼로리도 비례해 줄어 매주 다시 계산. 체지방률: 작은 적자(-250~-400kcal) + 단백질 2.0g/kg(ISSN), 근력 주 3회 점진적 과부하, 주 1회 인터벌. 근육: +200~350kcal, 단백질 1.8g/kg을 하루 4번 나눠 섭취(ISSN), 부위별 주 10~20세트, RIR 1~3, 4~5주마다 디로드. 운동 동작은 4주 단위로 바뀌어요(같은 동작으로 무게 변화를 비교하기 위해). 칼로리는 기초대사량·성별 최소량(남 1,500 / 여 1,200kcal) 아래로 내려가지 않아요.</p></details>
        <button class="btn ghost block" id="del-goal">목표 삭제</button>`;
      }
      const an = OF.analyze(r);
      const g = S.goal || {};
      const sug = an.dir === 'gain' ? 'muscle' : an.pbf != null && (an.dir === 'recomp') ? 'pbf' : 'weight';
      const type = g.type || sug;
      return `
      <h2 class="title">목표 설정</h2>
      <div class="card muted small">최근 인바디(${esc(r.measured_at)}) 기준: 체중 ${f1(an.weight)}kg · 골격근 ${f1(an.smm)}kg · 체지방률 ${f1(an.pbf)}%<br>추천 방향: <b>${OF.DIRS[an.dir].name}</b></div>
      <form id="gf" class="card form">
        <div class="fh">무엇을 바꾸고 싶나요?</div>
        <div class="seg" id="gtype">${Object.entries(OF.GOAL_TYPES).map(([k, t]) => `<button type="button" data-t="${k}" class="${k === type ? 'on' : ''}">${k === 'weight' ? '⚖️ 체중' : k === 'pbf' ? '🔥 체지방률' : '💪 근육'}</button>`).join('')}</div>
        <label id="tlab">목표값<input name="target" type="number" step="0.1" inputmode="decimal" value="${esc(g.target || '')}"></label>
        <div class="fh">기간</div>
        <div class="chips" id="wk">${[4, 8, 12, 16, 24].map((w) => `<button type="button" data-w="${w}">${w}주</button>`).join('')}</div>
        <label>직접 입력 (주)<input name="weeks" type="number" inputmode="numeric" value="${esc(g.weeks || 12)}"></label>
        <label>시작일<input name="startDate" type="date" value="${esc(g.startDate || todayStr())}"></label>
        <div id="gcheck"></div>
        <button class="btn big block" type="submit">이 계획으로 시작하기</button>
      </form>`;
    },
    bind(arg) {
      app.querySelectorAll('.wk .wh').forEach((h) => h.addEventListener('click', () => h.parentElement.classList.toggle('open')));
      bindExSettings(() => { const y = window.scrollY; render().then(() => window.scrollTo(0, y)); });
      const ext = app.querySelector('#ext-weeks');
      if (ext) ext.addEventListener('click', async () => { const g = { ...S.goal, weeks: Number(ext.dataset.w) }; try { S.goal = await Store.personal().saveGoal(g); toast(`기간을 ${g.weeks}주로 늘렸어요`); render(); } catch (e) { toast(Store.krError(e)); } });
      const del = app.querySelector('#del-goal');
      if (del) del.addEventListener('click', async () => { if (!confirm('목표를 삭제할까요?')) return; await Store.personal().saveGoal(null); S.goal = null; go('goal/edit'); });
      const f = app.querySelector('#gf'); if (!f) return;
      const r = latest(); const an = OF.analyze(r);
      let type = app.querySelector('#gtype .on').dataset.t;
      const cur = { weight: an.weight, pbf: an.pbf, muscle: an.smm };
      const suggest = () => {
        if (type === 'weight') return an.dir === 'gain' ? f1(an.weight + 3) : f1(Math.max(an.stdWeight, an.weight * 0.92));
        if (type === 'pbf') return an.pbf != null ? f1(Math.max(an.pbfRange[1] - 2, an.pbf - 5)) : '';
        return an.smm != null ? f1(an.smm + 2) : '';
      };
      const label = () => { app.querySelector('#tlab').firstChild.textContent = `목표 ${OF.GOAL_TYPES[type].name} (${OF.GOAL_TYPES[type].unit}) — 현재 ${f1(cur[type])}`; };
      const check = () => {
        const g = { type, target: f.target.value, weeks: f.weeks.value, startDate: f.startDate.value, base: r };
        app.querySelectorAll('#wk button').forEach((b) => b.classList.toggle('on', b.dataset.w === f.weeks.value));
        const c = OF.checkGoal(r, g); const box = app.querySelector('#gcheck');
        if (!c.ok) { box.innerHTML = `<div class="note warn">${esc(c.err)}</div>`; return null; }
        const unit = OF.GOAL_TYPES[type].unit;
        box.innerHTML = `<div class="note ${c.speed === 'fast' ? 'warn' : 'ok'}">
          <b>${c.speedText}</b><br>주당 ${c.weekly > 0 ? '+' : ''}${c.weekly}${unit}${c.ratePct ? ` (체중의 ${c.ratePct}%/주)` : ''}${c.perMonth ? ` (월 ${c.perMonth}kg)` : ''}
          ${c.targetWeight && type === 'pbf' ? `<br>근육 유지 시 목표 체중 약 ${c.targetWeight}kg` : ''}
          ${c.speed === 'fast' ? `<br>안전한 속도로 하려면 <b>${c.recWeeks}주</b> 이상을 추천해요. <button type="button" class="btn sm" id="use-rec">${c.recWeeks}주로 바꾸기</button>` : ''}
          ${c.warn.map((w) => `<br>⚠️ ${esc(w)}`).join('')}</div>`;
        const ur = box.querySelector('#use-rec'); if (ur) ur.addEventListener('click', () => { f.weeks.value = c.recWeeks; check(); });
        return c;
      };
      app.querySelectorAll('#gtype button').forEach((b) => b.addEventListener('click', () => {
        type = b.dataset.t; app.querySelectorAll('#gtype button').forEach((x) => x.classList.toggle('on', x === b));
        f.target.value = suggest(); label(); check();
      }));
      app.querySelectorAll('#wk button').forEach((b) => b.addEventListener('click', () => { f.weeks.value = b.dataset.w; check(); }));
      ['input', 'change'].forEach((ev) => f.addEventListener(ev, check));
      if (!f.target.value) f.target.value = suggest();
      label(); check();
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const c = check(); if (!c) return;
        if (c.speed === 'fast' && !confirm('권장 속도보다 빠른 계획이에요. 그래도 이대로 시작할까요?')) return;
        const base = { gender: r.gender, age: r.age, height: r.height, weight: r.weight, smm: r.smm, fat: r.fat, pbf: r.pbf, visceral: r.visceral, bmr: r.bmr, measured_at: r.measured_at };
        const goal = { type, target: Number(f.target.value), weeks: Number(f.weeks.value), startDate: f.startDate.value, base, level: prefs().level, createdAt: new Date().toISOString() };
        await busy(f.querySelector('[type=submit]'), async () => {
          try { S.goal = await Store.personal().saveGoal(goal); S.dir = null; toast('🎯 목표 계획이 만들어졌어요!'); go('goal'); } catch (err) { toast('저장 실패: ' + Store.krError(err)); }
        });
      });
    }
  };

  // ---------- 기록 ----------
  views.records = {
    async html() {
      if (!S.records.length) return `<h2 class="title">변화 기록</h2>` + emptyRecord();
      const list = S.records.slice().reverse();
      return `
      <h2 class="title">변화 기록</h2>
      <div class="card">
        <div class="seg sm" id="metric"><button data-m="weight" class="on">체중</button><button data-m="smm">골격근량</button><button data-m="pbf">체지방률</button></div>
        <div id="chart"></div>
      </div>
      ${S.records.length > 1 ? (() => { const a = S.records[0], b = latest(); const d = (k) => (a[k] != null && b[k] != null ? b[k] - a[k] : null); const s = (v, u, good) => (v == null ? '-' : `<b class="${(good ? v > 0 : v < 0) ? 'good-t' : v === 0 ? '' : 'bad-t'}">${v > 0 ? '+' : ''}${f1(v)}${u}</b>`); return `<div class="card"><b>처음 대비 변화</b> <span class="muted small">${esc(a.measured_at)} → ${esc(b.measured_at)}</span><div class="kpis three"><div><span>체중</span>${s(d('weight'), 'kg', false)}</div><div><span>골격근량</span>${s(d('smm'), 'kg', true)}</div><div><span>체지방률</span>${s(d('pbf'), '%', false)}</div></div></div>`; })() : ''}
      <h3 class="sec">측정 기록 (${S.records.length})</h3>
      ${list.map((r) => { const an = OF.analyze(r); return `<div class="card rec"><a href="#result/${r.id}" class="rec-main"><div><b>${esc(r.measured_at)}</b><div class="small" style="color:${an.typeInfo.color}">${an.typeInfo.emoji} ${an.typeInfo.name}</div></div><div class="small right">체중 <b>${f1(r.weight)}</b> · 근육 <b>${f1(r.smm)}</b> · 체지방 <b>${f1(an.pbf)}%</b></div></a><a class="x" href="#inbody/edit/${r.id}" title="수정">✏️</a><button class="x" data-del="${r.id}" title="삭제">✕</button></div>`; }).join('')}`;
    },
    bind() {
      const chart = app.querySelector('#chart'); if (!chart) return;
      const draw = (m) => (chart.innerHTML = lineChart(S.records.filter((r) => r[m] != null).map((r) => ({ x: r.measured_at, y: Number(r[m]) })), { weight: 'kg', smm: 'kg', pbf: '%' }[m]));
      draw('weight');
      app.querySelectorAll('#metric button').forEach((b) => b.addEventListener('click', () => { app.querySelectorAll('#metric button').forEach((x) => x.classList.toggle('on', x === b)); draw(b.dataset.m); }));
      app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!confirm('이 기록을 삭제할까요?')) return;
        try { await Store.personal().deleteRecord(b.dataset.del); S.records = await Store.personal().listRecords(); render(); } catch (e) { toast('삭제 실패: ' + Store.krError(e)); }
      }));
    }
  };
  function lineChart(pts, unit) {
    if (!pts.length) return '<p class="muted small center">이 항목의 기록이 없어요.</p>';
    const W = 340, H = 170, P = { l: 34, r: 14, t: 16, b: 26 };
    const ys = pts.map((p) => p.y); let lo = Math.min(...ys), hi = Math.max(...ys);
    if (hi - lo < 2) { lo -= 1; hi += 1; } const pad = (hi - lo) * 0.15; lo -= pad; hi += pad;
    const x = (i) => P.l + (pts.length === 1 ? (W - P.l - P.r) / 2 : (i * (W - P.l - P.r)) / (pts.length - 1));
    const y = (v) => P.t + ((hi - v) / (hi - lo)) * (H - P.t - P.b);
    const grid = [0, 0.5, 1].map((k) => { const v = lo + (hi - lo) * (1 - k); return `<line x1="${P.l}" x2="${W - P.r}" y1="${y(v)}" y2="${y(v)}" class="gl"/><text x="${P.l - 4}" y="${y(v) + 4}" class="ax" text-anchor="end">${f1(v)}</text>`; }).join('');
    const path = pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)},${y(p.y)}`).join('');
    const dots = pts.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.y)}" r="4" class="pt"/>${i === pts.length - 1 || i === 0 || pts.length <= 6 ? `<text x="${x(i)}" y="${y(p.y) - 9}" class="lbl" text-anchor="middle">${f1(p.y)}</text>` : ''}`).join('');
    const xl = pts.map((p, i) => (i === 0 || i === pts.length - 1 || pts.length <= 5 ? `<text x="${x(i)}" y="${H - 6}" class="ax" text-anchor="middle">${p.x.slice(5).replace('-', '/')}</text>` : '')).join('');
    return `<svg viewBox="0 0 ${W} ${H}" class="chart">${grid}<path d="${path}" class="ln"/>${dots}${xl}<text x="${W - P.r}" y="12" class="ax" text-anchor="end">${unit}</text></svg>`;
  }

  // ---------- 커뮤니티 ----------
  const CATS = ['전체', '인증', '식단', '질문', '자유'];
  views.community = {
    async html(arg) {
      const cat = CATS.includes(decodeURIComponent(arg || '')) ? decodeURIComponent(arg) : '전체';
      const posts = await Store.board.list(cat);
      return `
      <div class="row"><h2 class="title">커뮤니티</h2><a href="#write" class="btn sm">✏️ 글쓰기</a></div>
      <div class="chips scroll">${CATS.map((c) => `<a href="#community/${encodeURIComponent(c)}" class="${c === cat ? 'on' : ''}">${c}</a>`).join('')}</div>
      ${Store.mode === 'demo' ? '<div class="note">체험 모드라 게시글이 이 기기에만 보여요. 배포(Supabase 연결) 후엔 모두와 공유돼요.</div>' : ''}
      ${posts.length ? posts.map((p) => `
        <a href="#post/${p.id}" class="card link post">
          <div class="row"><span class="pill sm">${esc(p.category)}</span><span class="muted small">${ago(p.created_at)}</span></div>
          <b class="pt">${esc(p.title)}</b>
          <div class="muted small clamp">${esc(p.content)}</div>
          ${p.shared ? `<div class="shared sm">📊 ${esc(p.shared.type || '')} · 체중 ${f1(p.shared.weight)}kg · 체지방 ${f1(p.shared.pbf)}%</div>` : ''}
          <div class="row small muted"><span>${esc(p.nickname)}</span><span>❤️ ${p.like_count} · 💬 ${p.comment_count}</span></div>
        </a>`).join('') : '<div class="empty"><p>아직 글이 없어요. 첫 글을 남겨 보세요!</p></div>'}`;
    }
  };

  views.write = {
    async html() {
      if (!Store.user) return loginNeeded('글을 쓰려면 로그인이 필요해요.');
      const r = S.records.find((x) => x.id === S.shareRecord) || latest();
      const an = r ? OF.analyze(r) : null;
      const from = !!S.shareRecord;
      return `
      <h2 class="title">글쓰기</h2>
      <form id="wf" class="card form">
        <label>분류<select name="category">${CATS.slice(1).map((c) => `<option ${from && c === '인증' ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>제목<input name="title" maxlength="100" placeholder="제목" value="${from && an ? esc(`${an.typeInfo.name} 인바디 결과 공유해요`) : ''}"></label>
        <label>내용<textarea name="content" rows="7" maxlength="3000" placeholder="오늘의 식단, 운동 인증, 궁금한 점을 자유롭게 남겨요"></textarea></label>
        ${r ? `<label class="ck ${from ? 'on' : ''}"><input type="checkbox" name="attach" ${from ? 'checked' : ''}><span>📊 내 인바디 요약 첨부 (${esc(r.measured_at)} · 체중 ${f1(r.weight)}kg · 근육 ${f1(r.smm)}kg · 체지방 ${f1(an.pbf)}%)</span></label>` : ''}
        <p class="muted small">이름·나이는 공유되지 않고 닉네임과 첨부한 숫자만 보여요.</p>
        <div id="err" class="err"></div>
        <button class="btn big block" type="submit">등록</button>
      </form>`;
    },
    bind() {
      const f = app.querySelector('#wf'); if (!f) return bindLoginNeeded();
      if (f.attach) f.attach.addEventListener('change', () => f.attach.closest('.ck').classList.toggle('on', f.attach.checked));
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const title = f.title.value.trim(), content = f.content.value.trim();
        if (!title || !content) { app.querySelector('#err').textContent = '제목과 내용을 입력하세요.'; return; }
        let shared = null;
        if (f.attach && f.attach.checked) {
          const r = S.records.find((x) => x.id === S.shareRecord) || latest(); const an = OF.analyze(r);
          shared = { date: r.measured_at, weight: r.weight, smm: r.smm, pbf: an.pbf, bmi: an.bmi, score: an.score, type: an.typeInfo.name, emoji: an.typeInfo.emoji };
          if (S.goal) shared.goal = `${OF.GOAL_TYPES[S.goal.type].name} ${S.goal.target}${OF.GOAL_TYPES[S.goal.type].unit} / ${S.goal.weeks}주`;
        }
        await busy(f.querySelector('[type=submit]'), async () => {
          try { const p = await Store.board.add(Store.user, { category: f.category.value, title, content, shared }); S.shareRecord = null; toast('등록했어요!'); go('post/' + p.id); }
          catch (err) { app.querySelector('#err').textContent = '등록 실패: ' + Store.krError(err); }
        });
      });
    }
  };

  views.post = {
    async html(id) {
      const p = await Store.board.get(id);
      if (!p) return '<div class="empty"><p>삭제되었거나 없는 글이에요.</p><a href="#community" class="btn">목록으로</a></div>';
      const [cm, likes] = await Promise.all([Store.board.comments(id), Store.user ? Store.board.myLikes(Store.user) : new Set()]);
      S.liked = likes.has(id); S.likeCount = p.like_count;
      const mine = Store.user && Store.user.id === p.user_id;
      const s = p.shared;
      return `
      <a href="#community" class="back">‹ 목록</a>
      <article class="card">
        <div class="row"><span class="pill sm">${esc(p.category)}</span><span class="muted small">${ago(p.created_at)}</span></div>
        <h2 class="ptitle">${esc(p.title)}</h2>
        <div class="muted small">${esc(p.nickname)}</div>
        <div class="pcontent">${esc(p.content).replace(/\n/g, '<br>')}</div>
        ${s ? `<div class="shared"><b>${esc(s.emoji || '📊')} ${esc(s.type || '인바디 결과')}</b> <span class="muted small">${esc(s.date || '')}</span>
          <div class="kpis"><div><span>체중</span><b>${f1(s.weight)}kg</b></div><div><span>골격근</span><b>${f1(s.smm)}kg</b></div><div><span>체지방률</span><b>${f1(s.pbf)}%</b></div></div>
          ${s.goal ? `<div class="small">🎯 목표: ${esc(s.goal)}</div>` : ''}</div>` : ''}
        <div class="row"><button class="btn sm ${S.liked ? '' : 'ghost'}" id="like">❤️ <span>${S.likeCount}</span></button>${mine ? '<button class="btn sm ghost danger" id="pdel">삭제</button>' : ''}</div>
      </article>
      <h3 class="sec">댓글 ${cm.length}</h3>
      ${cm.map((c) => `<div class="card cmt"><div class="row"><b class="small">${esc(c.nickname)}</b><span class="muted small">${ago(c.created_at)} ${Store.user && Store.user.id === c.user_id ? `<button class="x" data-cdel="${c.id}">✕</button>` : ''}</span></div><div>${esc(c.content).replace(/\n/g, '<br>')}</div></div>`).join('')}
      ${Store.user ? `<form id="cf" class="cform"><input name="c" maxlength="1000" placeholder="응원 댓글을 남겨요"><button class="btn">등록</button></form>` : `<div class="note"><a href="#auth">로그인</a>하면 댓글과 좋아요를 남길 수 있어요.</div>`}`;
    },
    bind(id) {
      const like = app.querySelector('#like');
      if (like) like.addEventListener('click', async () => {
        if (!Store.user) return go('auth');
        try { await Store.board.toggleLike(Store.user, id, S.liked); S.liked = !S.liked; S.likeCount += S.liked ? 1 : -1; like.querySelector('span').textContent = S.likeCount; like.classList.toggle('ghost', !S.liked); } catch (e) { toast(Store.krError(e)); }
      });
      const pd = app.querySelector('#pdel');
      if (pd) pd.addEventListener('click', async () => { if (!confirm('글을 삭제할까요?')) return; try { await Store.board.remove(id); toast('삭제했어요'); go('community'); } catch (e) { toast(Store.krError(e)); } });
      app.querySelectorAll('[data-cdel]').forEach((b) => b.addEventListener('click', async () => { if (!confirm('댓글을 삭제할까요?')) return; await Store.board.removeComment(b.dataset.cdel).catch((e) => toast(Store.krError(e))); render(); }));
      const cf = app.querySelector('#cf');
      if (cf) cf.addEventListener('submit', async (e) => {
        e.preventDefault(); const c = cf.c.value.trim(); if (!c) return;
        await busy(cf.querySelector('button'), async () => { try { await Store.board.addComment(Store.user, id, c); render(); } catch (err) { toast(Store.krError(err)); } });
      });
    }
  };

  function loginNeeded(msg) { return `<div class="empty"><div class="hero-emoji">🔒</div><p>${msg}</p><a href="#auth" class="btn">로그인 / 회원가입</a></div>`; }
  function bindLoginNeeded() { }

  // ---------- 로그인 ----------
  views.auth = {
    async html(arg) {
      if (Store.user) return `<div class="empty"><p>이미 로그인했어요.</p><a href="#home" class="btn">홈으로</a></div>`;
      const signup = arg === 'signup';
      return `
      <div class="auth">
        <div class="logo-big">오늘<span>핏</span></div>
        <div class="seg"><a href="#auth" class="${signup ? '' : 'on'}">로그인</a><a href="#auth/signup" class="${signup ? 'on' : ''}">회원가입</a></div>
        <form id="af" class="card form">
          <label>아이디<input name="u" autocomplete="username" placeholder="영문·숫자 4~20자" autocapitalize="none"></label>
          <label>비밀번호<input name="p" type="password" autocomplete="${signup ? 'new-password' : 'current-password'}" placeholder="6자 이상"></label>
          ${signup ? '<label>닉네임<input name="n" maxlength="12" placeholder="커뮤니티에 보일 이름"></label>' : ''}
          <div id="err" class="err"></div>
          <button class="btn big block" type="submit">${signup ? '가입하고 시작하기' : '로그인'}</button>
          ${signup ? '<p class="muted small">이메일 없이 아이디로 가입해요. 비밀번호를 잊으면 찾을 수 없으니 꼭 기억해 주세요.</p>' : ''}
        </form>
        ${Store.mode === 'demo' ? '<div class="note">체험 모드: 계정이 이 기기 브라우저에만 저장돼요.</div>' : ''}
        <a href="#home" class="muted small center block">로그인 없이 둘러보기 →</a>
      </div>`;
    },
    bind(arg) {
      const f = app.querySelector('#af'); if (!f) return;
      const signup = arg === 'signup';
      f.addEventListener('submit', async (e) => {
        e.preventDefault();
        const u = f.u.value.trim(), p = f.p.value, n = signup ? f.n.value.trim() : '';
        const er = app.querySelector('#err');
        if (!/^[a-zA-Z0-9_]{4,20}$/.test(u)) { er.textContent = '아이디는 영문·숫자·_ 4~20자로 입력하세요.'; return; }
        if (p.length < 6) { er.textContent = '비밀번호는 6자 이상이에요.'; return; }
        if (signup && (n.length < 2)) { er.textContent = '닉네임을 2자 이상 입력하세요.'; return; }
        await busy(f.querySelector('[type=submit]'), async () => {
          try {
            const moved = signup ? await Store.signUp(u, p, n) : await Store.signIn(u, p);
            await loadData();
            toast(signup ? `환영해요, ${Store.user.nickname}님!` : `${Store.user.nickname}님, 반가워요!`);
            if (moved) setTimeout(() => toast(`로그인 전 기록 ${moved}개를 내 계정으로 옮겼어요`), 1200);
            go('home');
          } catch (err) { er.textContent = err.message; }
        });
      });
    }
  };

  // ---------- 내 정보 ----------
  views.my = {
    async html() {
      const url = location.href.split('#')[0];
      const qr = `https://api.qrserver.com/v1/create-qr-code/?size=360x360&margin=10&data=${encodeURIComponent(url)}`;
      const p = S.profile;
      return `
      <h2 class="title">내 정보</h2>
      ${Store.user ? `
      <form id="pf" class="card form">
        <div class="muted small">아이디: ${esc(Store.user.username)}</div>
        <label>닉네임<input name="nickname" maxlength="12" value="${esc(Store.user.nickname)}"></label>
        <div class="grid2"><label>나이<input name="age" type="number" value="${esc(p.age || '')}"></label><label>키 (cm)<input name="height" type="number" step="0.1" value="${esc(p.height || '')}"></label></div>
        <label>평소 활동량<select name="activity">${OF.ACTIVITY.map((a) => `<option value="${a.v}" ${a.v === prefs().activity ? 'selected' : ''}>${a.t}</option>`).join('')}</select></label>
        <label>운동 경험<select name="level"><option value="beginner" ${prefs().level === 'beginner' ? 'selected' : ''}>초보</option><option value="intermediate" ${prefs().level === 'intermediate' ? 'selected' : ''}>중급</option></select></label>
        <label>운동 장소<select name="place">${Object.entries(OF.PLACES).map(([k, t]) => `<option value="${k}" ${k === prefs().place ? 'selected' : ''}>${t}</option>`).join('')}</select></label>
        <label>불편한 부위</label><div class="chips" id="my-pain">${Object.entries(OF.PAINS).map(([k, t]) => `<button type="button" data-p="${k}" class="${prefs().pain.includes(k) ? 'on' : ''}">${t}</button>`).join('')}</div>
        <button class="btn block" type="submit">저장</button>
      </form>` : loginNeeded('로그인하면 기록이 계정에 안전하게 저장돼요.')}
      <div class="card center">
        <b>📱 QR로 친구 초대</b>
        <p class="muted small">발표 때 화면에 띄우면 누구나 휴대폰으로 바로 들어올 수 있어요.</p>
        ${location.protocol === 'file:' ? '<p class="note">배포 후 주소가 생기면 QR이 표시돼요.</p>' : `<img src="${qr}" alt="QR" class="qr"><div class="small url">${esc(url)}</div>`}
        <div class="row gap"><button class="btn ghost block" id="copy">주소 복사</button><a href="#qr" class="btn ghost block">크게 보기</a></div>
      </div>
      <div class="card">
        <b>앱처럼 설치하기</b>
        <p class="muted small">아이폰: 사파리 공유 버튼 → '홈 화면에 추가' / 안드로이드: 크롬 메뉴 → '앱 설치'</p>
        ${S.installEvt ? '<button class="btn block" id="install">홈 화면에 설치</button>' : ''}
      </div>
      ${Store.user ? '<button class="btn ghost block danger" id="logout">로그아웃</button>' : ''}
      <p class="muted small center">오늘핏 v1.0 · ${Store.mode === 'demo' ? '체험 모드 (기기 저장)' : '서버 연결됨'}</p>`;
    },
    bind() {
      const pf = app.querySelector('#pf');
      app.querySelectorAll('#my-pain button').forEach((b) => b.addEventListener('click', () => b.classList.toggle('on')));
      if (pf) pf.addEventListener('submit', async (e) => {
        e.preventDefault();
        await busy(pf.querySelector('button'), async () => {
          try {
            const nick = pf.nickname.value.trim() || Store.user.nickname;
            S.profile = await Store.personal().saveProfile({ nickname: nick, age: pf.age.value ? Number(pf.age.value) : null, height: pf.height.value ? Number(pf.height.value) : null, activity: Number(pf.activity.value), level: pf.level.value, place: pf.place.value, pain: [...app.querySelectorAll('#my-pain button.on')].map((x) => x.dataset.p).join(',') });
            await Store.setNickname(nick); renderHeader(); toast('저장했어요');
          } catch (err) { toast('저장 실패: ' + Store.krError(err)); }
        });
      });
      const cp = app.querySelector('#copy'); if (cp) cp.addEventListener('click', () => { navigator.clipboard.writeText(location.href.split('#')[0]).then(() => toast('주소를 복사했어요')); });
      const ins = app.querySelector('#install'); if (ins) ins.addEventListener('click', async () => { S.installEvt.prompt(); S.installEvt = null; });
      const lo = app.querySelector('#logout'); if (lo) lo.addEventListener('click', async () => { await Store.signOut(); await loadData(); toast('로그아웃했어요'); go('home'); });
    }
  };

  views.qr = {
    async html() {
      const url = location.href.split('#')[0];
      return `<div class="qr-full"><div class="logo-big">오늘<span>핏</span></div><p>휴대폰 카메라로 찍고 바로 시작하세요!</p>
        <img src="https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=10&data=${encodeURIComponent(url)}" alt="QR">
        <div class="url">${esc(url)}</div><a href="#home" class="btn ghost">닫기</a></div>`;
    }
  };

  // ---------- 라우터 ----------
  async function render() {
    const h = decodeURIComponent(location.hash.slice(1)) || 'home';
    const i = h.indexOf('/');
    const name = i < 0 ? h : h.slice(0, i), arg = i < 0 ? '' : h.slice(i + 1);
    const V = views[name] || views.home;
    setNav(name); renderHeader();
    document.body.classList.toggle('bare', name === 'qr');
    try {
      app.innerHTML = '<div class="loading"><span class="spin dark"></span></div>';
      app.innerHTML = await V.html(arg);
      V.bind && V.bind(arg);
    } catch (e) {
      console.error(e);
      app.innerHTML = `<div class="card err">문제가 생겼어요: ${esc(Store.krError(e))}<br><button class="btn sm" onclick="location.reload()">새로고침</button></div>`;
    }
    window.scrollTo(0, 0);
  }

  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); S.installEvt = e; });
  window.addEventListener('hashchange', render);
  (async function boot() {
    try { await Store.init(); await loadData(); } catch (e) { console.error(e); }
    render();
  })();
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
})();
