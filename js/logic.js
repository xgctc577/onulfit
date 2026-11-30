/* 오늘핏 분석·처방·계획 엔진 (규칙 기반 — 같은 입력이면 같은 결과, 메뉴는 날짜마다 바뀜)
   기준: 대한비만학회 BMI 기준(2022), 인바디 표준범위(BMI 22 기준 표준체중),
        2025 한국인 영양소 섭취기준(지방 15~30%, 탄수화물 최소 130g),
        ISSN 단백질 입장문(운동하는 성인 1.4~2.0g/kg),
        WHO 신체활동 지침(중강도 유산소 주 150~300분 + 근력 주 2일 이상),
        ACSM 운동 처방 지침(중강도 = 최대심박수 64~76%, 감량 속도 주 0.5~1%). */
(function (g) {
  const OF = g.OF || (g.OF = {});
  const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? null : Number(v));
  const r1 = (v) => Math.round(v * 10) / 10;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  OF.calcAge = function (birth) {
    if (!birth) return null;
    const b = new Date(birth), t = new Date();
    if (isNaN(b)) return null;
    let a = t.getFullYear() - b.getFullYear();
    const m = t.getMonth() - b.getMonth();
    if (m < 0 || (m === 0 && t.getDate() < b.getDate())) a--;
    return a;
  };

  // ---------- 시드 랜덤 (같은 날엔 같은 메뉴, 날이 바뀌면 다른 메뉴) ----------
  function hash(s) { let h = 1779033703 ^ s.length; for (let i = 0; i < s.length; i++) { h = Math.imul(h ^ s.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); } return h >>> 0; }
  function rng(seed) { let a = hash(String(seed)); return function () { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function shuffle(arr, rand) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
  OF.rng = rng; OF.shuffle = shuffle;

  // ---------- 1. 인바디 분석 ----------
  const BODY_TYPES = {
    skinnyfat: { name: '마른 비만형', emoji: '🫥', color: '#f08c3a', dir: 'recomp', desc: '체중은 정상인데 근육은 적고 체지방이 많은 상태예요. 굶어서 빼면 근육이 더 빠져 오히려 악화돼요. 체중계 숫자보다 "근육↑ 지방↓"가 목표예요.' },
    obeseLowM: { name: '근육 부족 비만형', emoji: '⚠️', color: '#e5484d', dir: 'loss', desc: '체지방이 많고 근육량은 표준보다 적어요. 식단으로 체지방을 줄이면서 근력운동으로 근육을 지키는 것이 핵심이에요.' },
    hidden: { name: '숨은 비만형', emoji: '🔍', color: '#f08c3a', dir: 'recomp', desc: '체중·근육은 표준인데 체지방률이 높은 상태예요. 겉보기엔 괜찮아 보여도 내장지방이 쌓이기 쉬워요. 체지방만 줄이면 돼요.' },
    overweight: { name: '과체중형', emoji: '📈', color: '#e5484d', dir: 'loss', desc: '체중과 체지방이 표준보다 많아요. 근육은 어느 정도 있으니 식단 조절 + 유산소를 늘리면 빠르게 좋아질 수 있어요.' },
    bigMuscleFat: { name: '근육 많은 과체중형', emoji: '🏋️', color: '#f08c3a', dir: 'loss', desc: '근육이 많은 편이지만 체지방도 많아요. 근육은 유지하면서 체지방만 천천히 줄이면 탄탄한 몸이 돼요.' },
    muscular: { name: '근육형', emoji: '💪', color: '#12a150', dir: 'maintain', desc: '근육이 표준보다 많고 체지방은 적정해요. 아주 좋은 상태! 지금 습관을 유지하세요.' },
    standard: { name: '표준형', emoji: '✅', color: '#12a150', dir: 'maintain', desc: '체중·근육·체지방 모두 표준 범위예요. 근력운동을 더하면 더 탄탄한 근육형으로 갈 수 있어요.' },
    lowMuscle: { name: '근육 부족형', emoji: '🪶', color: '#3b82f6', dir: 'gain', desc: '체지방은 괜찮은데 근육이 부족해요. 잘 먹으면서 근력운동을 하는 것이 우선이에요. 무리한 다이어트는 피하세요.' },
    weak: { name: '허약형(저체중)', emoji: '🌱', color: '#3b82f6', dir: 'gain', desc: '체중과 근육이 모두 부족해요. 감량이 아니라 충분히 먹고 근육을 키워야 해요.' },
    athlete: { name: '운동선수형', emoji: '🏅', color: '#12a150', dir: 'maintain', desc: '체지방이 적고 근육이 충분한 상태예요. 너무 낮은 체지방은 피로·호르몬에 영향을 줄 수 있으니 잘 챙겨 드세요.' },
    unknown: { name: '기본 분석', emoji: '📋', color: '#64748b', dir: 'maintain', desc: '골격근량·체지방 값이 없어 BMI 위주로 분석했어요. 인바디 값을 더 넣으면 정확해져요.' }
  };
  OF.BODY_TYPES = BODY_TYPES;

  OF.analyze = function (rec) {
    const M = rec.gender === 'M';
    const height = num(rec.height), weight = num(rec.weight), age = num(rec.age);
    const h = height / 100;
    const bmi = weight / (h * h);
    let fat = num(rec.fat), pbf = num(rec.pbf);
    const smm = num(rec.smm), visceral = num(rec.visceral);
    if (fat == null && pbf != null) fat = (weight * pbf) / 100;
    if (pbf == null && fat != null) pbf = (fat / weight) * 100;
    const ffm = fat != null ? weight - fat : null;

    const stdWeight = 22 * h * h;
    const smmStd = stdWeight * (M ? 0.47 : 0.39);
    const fatStd = stdWeight * (M ? 0.15 : 0.23);
    const pbfRange = M ? [10, 20] : [18, 28];
    const pbfHigh = M ? 25 : 33;

    const wPct = (weight / stdWeight) * 100;
    const mPct = smm != null ? (smm / smmStd) * 100 : null;
    const fPct = fat != null ? (fat / fatStd) * 100 : null;

    // BMI (대한비만학회)
    let bmiCat;
    if (bmi < 18.5) bmiCat = { label: '저체중', lv: 'low' };
    else if (bmi < 23) bmiCat = { label: '정상', lv: 'ok' };
    else if (bmi < 25) bmiCat = { label: '비만 전단계', lv: 'warn' };
    else if (bmi < 30) bmiCat = { label: '1단계 비만', lv: 'bad' };
    else if (bmi < 35) bmiCat = { label: '2단계 비만', lv: 'bad' };
    else bmiCat = { label: '3단계 비만', lv: 'bad' };

    let pbfCat = null;
    if (pbf != null) {
      if (pbf < pbfRange[0]) pbfCat = { label: '낮음', lv: 'low' };
      else if (pbf <= pbfRange[1]) pbfCat = { label: '표준', lv: 'ok' };
      else if (pbf <= pbfHigh) pbfCat = { label: '약간 높음', lv: 'warn' };
      else pbfCat = { label: '높음', lv: 'bad' };
    }
    let smmCat = null;
    if (mPct != null) {
      if (mPct < 90) smmCat = { label: '부족', lv: 'low' };
      else if (mPct <= 110) smmCat = { label: '표준', lv: 'ok' };
      else smmCat = { label: '발달', lv: 'good' };
    }
    let visCat = null;
    if (visceral != null) visCat = visceral < 10 ? { label: '정상', lv: 'ok' } : visceral < 15 ? { label: '높음', lv: 'warn' } : { label: '매우 높음', lv: 'bad' };

    // 체형 분류
    const W = wPct < 85 ? 'low' : wPct <= 115 ? 'std' : 'high';
    const F = pbf == null ? null : pbf < pbfRange[0] ? 'low' : pbf <= pbfRange[1] ? 'std' : 'high';
    const Mm = mPct == null ? null : mPct < 90 ? 'low' : mPct <= 110 ? 'std' : 'high';
    let type = 'unknown';
    if (F && Mm) {
      if (F === 'high' && Mm === 'low') type = W === 'high' ? 'obeseLowM' : 'skinnyfat';
      else if (F === 'high' && Mm === 'std') type = W === 'high' ? 'overweight' : 'hidden';
      else if (F === 'high' && Mm === 'high') type = 'bigMuscleFat';
      else if (F === 'std' && Mm === 'high') type = 'muscular';
      else if (F === 'std' && Mm === 'std') type = 'standard';
      else if (F === 'std' && Mm === 'low') type = 'lowMuscle';
      else if (F === 'low' && Mm === 'low') type = W === 'low' ? 'weak' : 'lowMuscle';
      else type = 'athlete';
    } else if (F) {
      type = F === 'high' ? (W === 'high' ? 'overweight' : 'hidden') : F === 'low' ? (W === 'low' ? 'weak' : 'athlete') : 'standard';
    }
    // BMI만 있을 땐 방향만 보정
    let dir = BODY_TYPES[type].dir;
    if (type === 'unknown') dir = bmi >= 23 ? 'loss' : bmi < 18.5 ? 'gain' : 'maintain';

    // 오늘핏 점수 (인바디 점수 방식을 단순화한 참고용 점수)
    let score = 80;
    if (smm != null) score += clamp(smm - smmStd, -10, 12);
    if (fat != null) {
      if (fat > fatStd * 1.2) score -= (fat - fatStd * 1.2) * 0.9;
      if (fat < fatStd * 0.6) score -= (fatStd * 0.6 - fat) * 0.9;
    } else score -= Math.abs(bmi - 22) * 1.5;
    score = Math.round(clamp(score, 40, 100));

    // 쉬운 말 설명
    const notes = [];
    notes.push(`키 ${height}cm의 표준체중은 약 ${r1(stdWeight)}kg이에요. 지금 체중은 표준의 ${Math.round(wPct)}%예요.`);
    if (pbf != null) {
      const okFat = r1(fatStd * 1.2);
      notes.push(`체지방률 ${r1(pbf)}% — ${M ? '남성' : '여성'} 표준은 ${pbfRange[0]}~${pbfRange[1]}%예요.` + (F === 'high' ? ` 체지방량 기준으로 약 ${r1(Math.max(0, fat - okFat))}kg 정도 줄이면 표준 범위에 들어와요.` : ''));
    }
    if (smm != null) {
      notes.push(`골격근량 ${r1(smm)}kg — 내 키의 표준은 약 ${r1(smmStd * 0.9)}~${r1(smmStd * 1.1)}kg이에요.` + (Mm === 'low' ? ` 약 ${r1(smmStd * 0.9 - smm)}kg 더 늘리면 표준이에요.` : ''));
    }
    if (visceral != null) notes.push(`내장지방 레벨 ${visceral} — 10 이상이면 대사질환 위험이 커지는 구간이에요.`);
    if (rec.bmr) notes.push(`기초대사량 ${rec.bmr}kcal — 하루 종일 누워만 있어도 쓰는 에너지예요. 이보다 적게 먹는 건 권하지 않아요.`);

    return {
      M, age, height, weight, bmi: r1(bmi), fat: fat != null ? r1(fat) : null, pbf: pbf != null ? r1(pbf) : null, smm, visceral, ffm,
      stdWeight: r1(stdWeight), smmStd: r1(smmStd), fatStd: r1(fatStd), pbfRange,
      wPct, mPct, fPct, bmiCat, pbfCat, smmCat, visCat, type, typeInfo: BODY_TYPES[type], dir, score, notes
    };
  };

  OF.DIRS = {
    loss: { name: '체지방 감량', short: '감량' },
    recomp: { name: '체형 개선 (지방↓ 근육↑)', short: '체형개선' },
    gain: { name: '근육 늘리기', short: '근육증가' },
    maintain: { name: '유지·관리', short: '유지' }
  };
  OF.ACTIVITY = [
    { v: 1.2, t: '거의 안 움직여요 (앉아서 생활)' },
    { v: 1.375, t: '가벼운 활동 (주 1~3회 운동)' },
    { v: 1.55, t: '보통 활동 (주 3~5회 운동)' },
    { v: 1.725, t: '활동 많음 (거의 매일 운동)' }
  ];

  // ---------- 2. 식단 처방 ----------
  OF.nutrition = function (rec, an, dir, activity) {
    const w = an.weight;
    let bmr = num(rec.bmr), bmrSrc = '인바디 측정값';
    if (!bmr && an.ffm) { bmr = 370 + 21.6 * an.ffm; bmrSrc = '제지방량으로 계산 (Katch-McArdle)'; }
    if (!bmr) { bmr = 10 * w + 6.25 * an.height - 5 * (an.age || 30) + (an.M ? 5 : -161); bmrSrc = '키·체중·나이로 추정 (Mifflin-St Jeor)'; }
    const tdee = bmr * (activity || 1.375);
    const floor = Math.min(tdee, Math.max(bmr, an.M ? 1500 : 1200));
    let kcal;
    if (dir === 'loss') kcal = Math.max(tdee - Math.min(500, tdee * 0.2), floor);
    else if (dir === 'recomp') kcal = Math.max(tdee - Math.min(300, tdee * 0.1), floor);
    else if (dir === 'gain') kcal = tdee + 300;
    else kcal = tdee;
    kcal = Math.round(kcal / 10) * 10;

    const perKg = { loss: 1.8, recomp: 2.0, gain: 1.8, maintain: 1.4 }[dir];
    const refW = an.bmi >= 25 ? an.stdWeight + 0.25 * (w - an.stdWeight) : w; // 비만이면 보정체중 사용
    const protein = Math.round(perKg * refW);
    let fatPct = 0.25;
    let fatG = (kcal * fatPct) / 9;
    let carb = (kcal - protein * 4 - fatG * 9) / 4;
    if (carb < 130) { fatPct = 0.2; fatG = (kcal * fatPct) / 9; carb = (kcal - protein * 4 - fatG * 9) / 4; }
    return {
      bmr: Math.round(bmr), bmrSrc, tdee: Math.round(tdee), kcal, diff: Math.round(kcal - tdee),
      protein, perKg, fat: Math.round(fatG), carb: Math.round(carb),
      pct: { c: Math.round((carb * 4 / kcal) * 100), p: Math.round((protein * 4 / kcal) * 100), f: Math.round(fatPct * 100) },
      water: r1((w * 30) / 1000)
    };
  };

  OF.mealPlan = function (kcal, protein, seed) {
    const rand = rng(seed);
    const M = OF.MEALS;
    const score = (it, tk, tp) => Math.abs(it.kcal - tk) + Math.max(0, tp - it.p) * 6;
    const pick = (list, share) => shuffle(list, rand).slice(0, 5).sort((a, b) => score(a, kcal * share, protein * share) - score(b, kcal * share, protein * share))[0];
    const meals = [
      { slot: '아침', item: pick(M.breakfast, 0.25) },
      { slot: '점심', item: pick(M.lunch, 0.35) },
      { slot: '저녁', item: pick(M.dinner, 0.3) }
    ];
    let tot = meals.reduce((s, m) => s + m.item.kcal, 0);
    let pro = meals.reduce((s, m) => s + m.item.p, 0);
    const snacks = shuffle(M.snack, rand);
    let n = 0;
    while (kcal - tot >= 60 && n < 3) {
      const room = kcal - tot;
      const needP = protein - pro > 20;
      let cand = snacks.filter((s) => s.kcal <= room + 40 && !meals.some((m) => m.item === s));
      if (needP) cand.sort((a, b) => b.p - a.p);
      if (!cand.length) break;
      const s = cand[0];
      meals.push({ slot: '간식', item: s });
      tot += s.kcal; pro += s.p; n++;
    }
    if (kcal - tot > 120) {
      const n2 = Math.min(5, Math.round((kcal - tot) / 100));
      const add = { name: `밥 1/3공기 × ${n2} 추가 (점심·저녁에 나눠서)`, kcal: n2 * 100, p: n2 * 2 };
      meals.push({ slot: '추가', item: add });
      tot += add.kcal; pro += add.p;
    }
    const tips = [];
    if (tot - kcal > 120) tips.push(`목표보다 약 ${tot - kcal}kcal 많아요 → 밥을 1/3공기 줄이면 약 100kcal가 줄어요.`);
    if (kcal - tot > 150) tips.push(`목표보다 약 ${kcal - tot}kcal 적어요 → 밥 1/3공기(약 100kcal)나 간식을 하나 더 추가하세요.`);
    if (protein - pro > 15) tips.push(`단백질이 약 ${protein - pro}g 부족해요 → 계란 2개(12g)나 두유(8g)를 더하세요.`);
    return { meals, total: tot, protein: pro, tips };
  };

  OF.dietTips = function (an, dir) {
    const t = [];
    if (dir === 'loss' || dir === 'recomp') {
      t.push('굶지 마세요. 처방 칼로리보다 너무 적게 먹으면 근육이 먼저 빠져요.');
      t.push('먹는 순서: 채소 → 단백질 → 밥. 혈당이 천천히 올라 덜 배고파요.');
    }
    if (dir === 'gain') { t.push('끼니를 거르지 말고, 하루 3끼 + 간식 1~2번으로 나눠 드세요.'); t.push('운동 후 1~2시간 안에 단백질 + 탄수화물을 함께 드세요.'); }
    if (an.visceral != null && an.visceral >= 10) t.push('내장지방이 높아요. 단 음료·술·튀김을 먼저 줄이는 게 가장 효과가 커요.');
    if (an.type === 'skinnyfat' || an.type === 'hidden') t.push('체중계 숫자에 집착하지 마세요. 체중이 그대로여도 체지방률이 내려가면 성공이에요.');
    t.push('국물·찌개는 건더기 위주로, 소스·드레싱은 따로 찍어 드세요.');
    return t;
  };

  // ---------- 부위별 근육 분석 (인바디 '부위별 근육분석'의 % 값) ----------
  OF.analyzeSeg = function (seg) {
    if (!seg) return null;
    const g = (k) => (seg[k] == null || seg[k] === '' || isNaN(seg[k]) ? null : Number(seg[k]));
    const v = { ra: g('ra'), la: g('la'), tr: g('tr'), rl: g('rl'), ll: g('ll') };
    if (Object.values(v).every((x) => x == null)) return null;
    const avg = (a, b) => (a != null && b != null ? (a + b) / 2 : a != null ? a : b);
    const arm = avg(v.ra, v.la), leg = avg(v.rl, v.ll), tr = v.tr;
    const cat = (p) => (p == null ? null : p < 90 ? { label: '부족', lv: 'low' } : p <= 110 ? { label: '표준', lv: 'ok' } : { label: '발달', lv: 'good' });
    const weak = { arm: arm != null && arm < 90, leg: leg != null && leg < 90, trunk: tr != null && tr < 90 };
    const strong = { arm: arm != null && arm > 110, leg: leg != null && leg > 110, trunk: tr != null && tr > 110 };
    const imb = { arm: v.ra != null && v.la != null && Math.abs(v.ra - v.la) >= 10, leg: v.rl != null && v.ll != null && Math.abs(v.rl - v.ll) >= 10 };
    const weaker = { arm: imb.arm ? (v.ra < v.la ? '오른팔' : '왼팔') : null, leg: imb.leg ? (v.rl < v.ll ? '오른다리' : '왼다리') : null };
    const parts = OF.SEG.map((s) => ({ ...s, pct: v[s.k], cat: cat(v[s.k]) }));
    const notes = [];
    if (weak.leg) notes.push(`다리 근육이 표준보다 부족해요 (평균 ${r1(leg)}%). 하체는 몸 전체 근육의 큰 부분이라 늘리면 기초대사량에도 도움이 돼요.`);
    if (weak.arm) notes.push(`팔 근육이 표준보다 부족해요 (평균 ${r1(arm)}%).`);
    if (weak.trunk) notes.push(`몸통 근육이 표준보다 부족해요 (${r1(tr)}%). 자세와 허리 건강을 위해 코어 운동이 필요해요.`);
    if (imb.arm) notes.push(`팔 좌우 차이가 커요 (오른 ${v.ra}% / 왼 ${v.la}%). ${weaker.arm}이 약해요.`);
    if (imb.leg) notes.push(`다리 좌우 차이가 커요 (오른 ${v.rl}% / 왼 ${v.ll}%). ${weaker.leg}가 약해요.`);
    if (strong.leg && weak.arm) notes.push('하체에 비해 상체가 약한 편이에요.');
    if (strong.arm && weak.leg) notes.push('상체에 비해 하체가 약한 편이에요.');
    if (!notes.length) notes.push('부위별 근육 균형이 좋아요.');
    return { v, arm, leg, tr, parts, weak, strong, imb, weaker, notes };
  };

  // ---------- 공통 운동 선택기: 장소·불편 부위·레벨·부위별 근육·좌우 균형 반영 ----------
  const EQ_OK = { home: ['body', 'band'], db: ['body', 'band', 'db'], gym: ['body', 'band', 'db', 'gym'] };
  OF.buildRoutine = function (slots, o) {
    const lv = o.lv || 'b', place = o.place || 'home', pain = o.pain || [], sa = o.sa, rand = o.rand;
    const used = o.used || [];
    const ok = (e, strictLv) => EQ_OK[place].includes(e.eq) && !e.avoid.some((x) => pain.includes(x)) && (!strictLv || e.lv === 'a' || e.lv === lv);
    const pick = (part, armOnly) => {
      const base = (e) => e.part === part && !used.includes(e) && !(armOnly && e.noArm);
      let pool = OF.EXERCISES.filter((e) => base(e) && ok(e, true));
      if (!pool.length) pool = OF.EXERCISES.filter((e) => base(e) && ok(e, false));
      if (!pool.length) return null;
      pool = shuffle(pool, rand);
      // 장비가 있으면 장비 동작을 먼저 (중급)
      const pref = place === 'gym' ? ['gym', 'db'] : place === 'db' && lv === 'i' ? ['db'] : [];
      if (pref.length && rand() < 0.75) pool.sort((a, b) => pref.includes(b.eq) - pref.includes(a.eq));
      // 좌우 불균형이면 한쪽씩 하는 동작 우선
      const region = part === 'lower' ? 'leg' : part === 'push' || part === 'pull' ? 'arm' : null;
      if (sa && region && sa.imb[region]) pool.sort((a, b) => !!b.uni - !!a.uni);
      used.push(pool[0]);
      return pool[0];
    };
    const out = [];
    slots.forEach((s) => {
      const part = typeof s === 'string' ? s : s.part;
      const e = pick(part, s.focus === '팔 보강');
      if (e) out.push({ ...e, focus: s.focus || null, uniNote: e.uni && sa && ((part === 'lower' && sa.imb.leg) || (part !== 'lower' && part !== 'core' && sa.imb.arm)) ? `약한 쪽(${part === 'lower' ? sa.weaker.leg : sa.weaker.arm})부터 시작해서 양쪽 같은 횟수` : null });
    });
    return out;
  };
  // 부위별 근육에 따라 슬롯 조정
  OF.slotsFor = function (kind, sa, variant) {
    let full = ['lower', 'push', 'pull', 'core', 'lower'];
    let up = ['push', 'pull', 'push', 'pull', 'core'];
    let lo = ['lower', 'lower', 'lower', 'core'];
    if (sa) {
      if (sa.weak.arm && sa.strong.leg) full = ['lower', 'push', 'pull', 'core'];
      if (sa.weak.leg) { full.push({ part: 'lower', focus: '다리 보강' }); lo.push({ part: 'lower', focus: '다리 보강' }); }
      if (sa.weak.arm) { const p = variant === 'B' ? 'push' : 'pull'; full.push({ part: p, focus: '팔 보강' }); up.push({ part: p === 'push' ? 'pull' : 'push', focus: '팔 보강' }); }
      if (sa.weak.trunk) { full.push({ part: 'core', focus: '몸통 보강' }); lo.push({ part: 'core', focus: '몸통 보강' }); }
    }
    return kind === 'upper' ? up : kind === 'lower' ? lo : full;
  };
  OF.cardioPick = function (o) {
    const pain = o.pain || [], heavy = (o.bmi || 0) >= 30, lv = o.lv || 'b';
    let list = OF.CARDIO_LIB.filter((c) => !c.avoid.some((x) => pain.includes(x)) && (c.where === 'all' || (c.where === 'gym' && o.place === 'gym') || c.where === 'pool'));
    if (heavy || pain.includes('knee') || lv === 'b') list = list.filter((c) => c.impact !== 'high');
    if (heavy) list = list.filter((c) => c.impact !== 'mid');
    if (!heavy && !pain.includes('knee')) list = list.filter((c) => c.where !== 'pool');
    list = shuffle(list, o.rand);
    list.sort((a, b) => ['none', 'low', 'mid', 'high'].indexOf(a.impact) - ['none', 'low', 'mid', 'high'].indexOf(b.impact)); // 충격 적은 것 먼저
    let interval;
    if (o.place === 'gym') interval = { name: '실내 자전거 인터벌', how: '빠르게 1분 + 천천히 2분 × 6~7번' };
    else if (!heavy && !pain.includes('knee') && lv === 'i') interval = { name: '걷기-달리기 인터벌', how: '가볍게 달리기 1분 + 걷기 2분 × 6~7번' };
    else interval = { name: '빠르게 걷기 인터벌', how: '아주 빠르게 걷기 1분 + 보통 걷기 2분 × 6~7번 (오르막이면 더 좋아요)' };
    return { list, interval };
  };
  OF.personalNotes = function (o) {
    const n = [];
    const pain = o.pain || [];
    n.push(`운동 장소: ${OF.PLACES[o.place || 'home']} — 이 장비로 할 수 있는 동작만 넣었어요.`);
    if (pain.includes('knee')) n.push('무릎: 깊은 스쿼트·런지·계단·달리기를 빼고 브릿지·의자 스쿼트·걷기처럼 무릎 부담이 적은 동작으로 바꿨어요.');
    if (pain.includes('back')) n.push('허리: 데드리프트·슈퍼맨·일반 플랭크를 빼고 데드버그·버드독·맥길 컬업 같은 허리 부담 적은 코어 운동으로 바꿨어요.');
    if (pain.includes('shoulder')) n.push('어깨: 머리 위로 미는 동작·푸시업을 빼고 플로어 프레스·밴드 동작처럼 범위가 안전한 동작으로 바꿨어요.');
    if ((o.bmi || 0) >= 30) n.push(`BMI ${o.bmi}: 관절 보호를 위해 달리기·줄넘기·계단 대신 걷기·자전거·수영 같은 충격 적은 유산소로 했어요.`);
    if (o.sa) {
      if (o.sa.weak.leg) n.push('다리 근육 부족 → 하체 동작을 1개 더 넣었어요.');
      if (o.sa.weak.arm) n.push('팔 근육 부족 → 팔(밀기·당기기) 동작을 1개 더 넣었어요.');
      if (o.sa.weak.trunk) n.push('몸통 근육 부족 → 코어 동작을 1개 더 넣었어요.');
      if (o.sa.imb.arm || o.sa.imb.leg) n.push('좌우 차이 → 한쪽씩 하는 동작을 우선 넣었어요. 약한 쪽부터 시작해 같은 횟수만 해요.');
    }
    if (pain.length) n.push('통증이 생기면 바로 멈추고, 계속 아프면 전문가(의사·물리치료사)와 상담하세요.');
    return n;
  };

  // ---------- 3. 운동 처방 ----------
  const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
  OF.DAY_NAMES = DAY_NAMES;
  OF.exercisePlan = function (an, dir, level, seed, po) {
    po = po || {};
    const sa = OF.analyzeSeg(po.seg);
    const lv = level === 'intermediate' ? 'i' : 'b';
    const age = an.age || 30;
    const hrMax = Math.round(208 - 0.7 * age);
    const zone = [Math.round(hrMax * 0.64), Math.round(hrMax * 0.76)];
    const T = {
      loss: lv === 'b' ? 'S C R S C L R' : 'S C S I S L R',
      recomp: lv === 'b' ? 'S C R S C S R' : 'S C S I S C R',
      gain: lv === 'b' ? 'S c S R S c R' : 'S S c S S c R',
      maintain: lv === 'b' ? 'S C R S C L R' : 'S C S I S L R'
    }[dir].split(' ');
    const baseMin = { loss: 30, recomp: 25, gain: 20, maintain: 30 }[dir] + (lv === 'i' ? 10 : 0);
    const sets = lv === 'b' ? '2~3세트' : dir === 'gain' ? '3~4세트' : '3세트';
    const reps = lv === 'b' ? '12~15회' : dir === 'gain' ? '8~12회' : '10~12회';
    const rest = lv === 'b' ? '60~90초' : dir === 'gain' ? '90~120초' : '60~90초';
    const rand = rng(seed);
    const routine = (variant) => {
      const r2 = rng(seed + variant);
      const list = OF.buildRoutine(OF.slotsFor('full', sa, variant), { lv, place: po.place, pain: po.pain, sa, rand: r2 });
      return list.map((e) => ({ ...e, sets: e.part === 'core' ? (lv === 'b' ? '2~3세트' : '3세트') : sets, reps: e.part === 'core' && /플랭크|컬업/.test(e.name) ? (lv === 'b' ? '20~30초' : '30~60초') : reps }));
    };
    const cp = OF.cardioPick({ place: po.place, pain: po.pain, bmi: an.bmi, lv, rand });
    const cardioList = cp.list;
    let ci = 0, si = 0, aerobic = 0;
    const days = T.map((code, i) => {
      if (code === 'S') { const v = si++ % 2 === 0 ? 'A' : 'B'; return { day: DAY_NAMES[i], kind: 'strength', title: `근력 루틴 ${v}`, items: routine(v), min: lv === 'b' ? 30 : 45 }; }
      if (code === 'C' || code === 'L' || code === 'c' || code === 'I') {
        const c = code === 'I' ? cp.interval : cardioList[ci++ % cardioList.length];
        const min = code === 'L' ? baseMin + 15 : code === 'c' ? 20 : baseMin;
        aerobic += min;
        return { day: DAY_NAMES[i], kind: 'cardio', title: code === 'L' ? '긴 유산소' : code === 'c' ? '가벼운 유산소' : code === 'I' ? '인터벌 유산소' : '유산소', items: [{ name: c.name, how: c.how, reps: `${min}분`, sets: code === 'c' ? '편한 강도' : `심박수 ${zone[0]}~${zone[1]}` }], min };
      }
      return { day: DAY_NAMES[i], kind: 'rest', title: '휴식 · 스트레칭', items: [{ name: '전신 스트레칭 10분', how: '목·어깨·허리·허벅지 앞뒤를 20~30초씩 늘려요.', reps: '10분', sets: '' }], min: 10 };
    });
    // 근력 수행 시간의 절반 정도를 중강도 활동으로 인정하지 않고, 유산소만 합산
    return { days, hrMax, zone, aerobic, sets, reps, rest, strengthDays: days.filter((d) => d.kind === 'strength').length, sa, notes: OF.personalNotes({ ...po, bmi: an.bmi, sa }) };
  };

  // ---------- 4. 목표 & 기간별 계획 ----------
  OF.GOAL_TYPES = {
    weight: { name: '체중', unit: 'kg' },
    pbf: { name: '체지방률', unit: '%' },
    muscle: { name: '골격근량', unit: 'kg' }
  };

  OF.checkGoal = function (base, g) {
    const an = OF.analyze(base);
    const weeks = Math.max(1, Math.round(num(g.weeks) || 0));
    const target = num(g.target);
    const res = { ok: true, warn: [], weeks, target };
    if (target == null || !weeks) return { ok: false, err: '목표값과 기간을 입력하세요.' };
    if (g.type === 'weight') {
      res.start = an.weight; res.targetWeight = target;
      const diff = target - an.weight;
      if (Math.abs(diff) < 0.3) return { ok: false, err: '지금 체중과 거의 같아요. 목표값을 다시 정해 보세요.' };
      const tb = target / (an.height / 100) ** 2;
      if (tb < 18.5) res.warn.push(`목표 체중의 BMI가 ${r1(tb)}로 저체중 범위예요. 목표를 올리는 것을 권해요.`);
      if (diff < 0) {
        const rate = (-diff / weeks / an.weight) * 100;
        res.weekly = r1(diff / weeks); res.ratePct = r1(rate);
        res.speed = rate > 1 ? 'fast' : rate >= 0.5 ? 'good' : 'slow';
        res.recWeeks = Math.ceil(-diff / (an.weight * 0.0075));
      } else {
        const wk = diff / weeks;
        res.weekly = r1(wk); res.speed = wk > 0.5 ? 'fast' : wk >= 0.2 ? 'good' : 'slow';
        res.recWeeks = Math.ceil(diff / 0.35);
      }
    } else if (g.type === 'pbf') {
      if (an.pbf == null || an.ffm == null) return { ok: false, err: '체지방률 목표를 쓰려면 인바디에 체지방량 또는 체지방률이 있어야 해요.' };
      res.start = an.pbf;
      if (target >= an.pbf) return { ok: false, err: '목표 체지방률은 지금보다 낮아야 해요.' };
      const minP = an.M ? 8 : 15;
      if (target < minP) res.warn.push(`${an.M ? '남성' : '여성'} 체지방률 ${minP}% 미만은 건강에 무리가 갈 수 있어요.`);
      res.targetWeight = r1(an.ffm / (1 - target / 100));
      const loss = an.weight - res.targetWeight;
      const rate = (loss / weeks / an.weight) * 100;
      res.weekly = r1((target - an.pbf) / weeks); res.ratePct = r1(rate);
      res.speed = rate > 1 ? 'fast' : rate >= 0.5 ? 'good' : 'slow';
      res.recWeeks = Math.ceil(loss / (an.weight * 0.0075));
    } else {
      if (an.smm == null) return { ok: false, err: '근육 목표를 쓰려면 인바디에 골격근량이 있어야 해요.' };
      res.start = an.smm;
      const diff = target - an.smm;
      if (diff <= 0) return { ok: false, err: '목표 골격근량은 지금보다 높아야 해요.' };
      const perMonth = diff / (weeks / 4.345);
      res.weekly = r1(diff / weeks); res.perMonth = r1(perMonth);
      res.speed = perMonth > 1 ? 'fast' : perMonth >= 0.3 ? 'good' : 'slow';
      res.recWeeks = Math.ceil((diff / 0.75) * 4.345);
    }
    res.speedText = { fast: '너무 빨라요 ⚠️', good: '적당한 속도예요 ✅', slow: '여유로운 속도예요 👍' }[res.speed];
    return res;
  };

  // ---------- 목표별 주차 계획 (체중 감량 / 체지방률 / 근육 증가가 각각 다른 원리로 진행) ----------
  const PLAN_KIND = {
    loss: {
      label: '체중 감량', curve: [1.7, 1.3], mid: 1.0, end: 0.6,
      phases: [
        { name: '1단계 · 적응기', color: '#3b82f6', desc: '하루 약 300kcal만 덜 먹고, 걷기 위주 유산소로 몸을 적응시켜요. 첫 1~2주는 수분이 빠져 체중이 빨리 줄어요.' },
        { name: '2단계 · 감량 집중기', color: '#12a150', desc: (I) => `하루 약 ${I.D}kcal 적자 + 유산소를 매주 10% 안팎으로 늘려 주 ${I.cMax}분까지. 근력운동은 근육을 지키려고 계속해요. 체중이 줄면 칼로리를 다시 계산해요.` },
        { name: '3단계 · 유지 전환기', color: '#a855f7', desc: '칼로리를 매주 100kcal씩 늘려 요요를 막아요. 유산소는 주 200~300분을 유지해요(감량 후 유지 권장량).' }
      ],
      diet: [(I) => `평소보다 약 ${I.d0}kcal 덜 먹기: 밥 양 줄이기 + 단 음료·간식 끊기부터`, (I) => `하루 약 ${I.D}kcal 적자 → 주 약 ${I.kgWk}kg 감량 속도 (체지방 1kg ≈ 7,700kcal)`, () => '매주 +100kcal씩 늘려 체중이 유지되는 칼로리 찾기 (요요 방지)'],
      tips: [
        ['체중은 매일 아침 기상·화장실 후 같은 조건에서 재고 7일 평균으로 비교해요. 하루 1kg 오르내림은 수분 때문이라 정상이에요.', '첫 1~2주에 빠지는 무게는 상당 부분이 수분과 글리코겐이에요. 이후 속도가 느려져도 정상이에요.', '음료부터 바꾸기: 달달한 커피·탄산·술 한 잔이 밥 반 공기~한 공기 칼로리예요.', '먹은 것을 기록해 보세요. 적기만 해도 무심코 먹는 양이 줄어들어요.', '하루 물 1.5~2L: 갈증을 배고픔으로 착각하는 일이 줄어요.', '저녁을 너무 늦게 먹지 않기: 잠들기 3시간 전에는 식사를 마쳐요.'],
        ['일상 활동(걸음 수)을 늘리면 운동만큼 소비가 커요. 이번 주 하루 8,000보 도전.', '근력운동을 빼면 체중과 함께 근육도 빠져요. 주 2회 이상 꼭 지키기 (WHO).', '배고픔 관리: 채소와 단백질 반찬을 먼저 먹으면 포만감이 오래가요.', '체중이 줄면 하루 소비 칼로리도 줄어요. 그래서 이번 주 목표 칼로리를 다시 계산했어요.', '정체기가 와도 2주는 그대로 유지해 보세요. 수분 때문에 숫자가 멈춰 보일 수 있어요.', '외식할 땐 국물·소스는 남기고 밥은 2/3만. 메뉴를 미리 정하고 가요.', '유산소가 주 200분을 넘는 구간이에요. 주 250분 이상이면 감량 효과가 더 커져요 (ACSM).', '잠이 7시간보다 적으면 식욕 호르몬이 늘어 과식하기 쉬워요.', '주말에 무너지기 쉬워요. 주말 식사도 평일 칼로리 안에서 미리 계획해요.', '운동 후 보상 간식 주의: 걷기 30분은 약 100~150kcal, 과자 한 봉지는 300~500kcal예요.', '인바디로 골격근량이 유지되는지 확인: 근육이 줄었다면 단백질과 근력운동을 늘려요.'],
        ['목표 근처예요. 칼로리를 매주 100kcal씩 늘려 체중이 유지되는 지점을 찾아요.', '감량 후 유지에는 주 200~300분의 신체활동이 도움돼요 (ACSM). 운동량은 줄이지 마세요.', '체중이 ±1kg 안에서 2주 유지되면 성공! 그 칼로리가 새 유지 칼로리예요.', '체중계 숫자보다 습관 유지가 목표예요. 일주일에 한 번 체중 확인은 계속해요.', '조금 늘어도 괜찮아요. 2kg 이상 늘면 그때 2주 감량기로 돌아가요.']
      ]
    },
    fat: {
      label: '체지방률', curve: [0.8, 0.9], mid: 1.0, end: 0.7,
      phases: [
        { name: '1단계 · 근력 기초기', color: '#3b82f6', desc: '적자는 작게(-250kcal), 근력운동은 주 3회로 자세부터 익혀요. 근육이 지켜져야 체지방"률"이 내려가요.' },
        { name: '2단계 · 체지방 연소기', color: '#12a150', desc: (I) => `약 -${I.D}kcal + 단백질 체중당 2g. 근력은 무게·횟수를 조금씩 늘리고(점진적 과부하), 인터벌 유산소를 주 ${I.intervals}회 더해요. 체중보다 체지방률을 봐요.` },
        { name: '3단계 · 유지기', color: '#a855f7', desc: '칼로리를 유지 수준으로 올리고 근력운동은 그대로. 근육을 지키면 체지방이 다시 붙기 어려워요.' }
      ],
      diet: [(I) => `적자는 작게(약 -${I.d0}kcal), 단백질은 크게: 매끼 손바닥 크기 단백질 반찬`, (I) => `약 -${I.D}kcal (체지방 주 ${I.kgWk}kg 감량 속도) + 단백질 체중당 2g. 탄수화물은 운동 전후 끼니에`, () => '유지 칼로리로 올리면서 체지방률이 유지되는지 확인'],
      tips: [
        ['체지방률은 체중계가 아니라 인바디로 봐요. 아침 공복·운동 전·화장실 후 같은 조건에서 재요. 수분에 따라 1~2%가 흔들려요.', '근력운동 자세 익히는 주간: 가벼운 무게로 천천히, 정확하게.', '허리둘레도 재 두세요(배꼽 높이). 남 90cm·여 85cm 이상이면 복부비만 기준이에요 (대한비만학회).', '단백질 식품 5가지를 정해 두세요: 닭가슴살·계란·두부·생선·그릭요거트처럼 쉽게 먹을 것.', '근력운동 뒤 근육통은 보통 2~3일이면 풀려요. 가벼운 걷기가 회복을 도와요.', '운동 기록을 시작하세요: 동작·무게·횟수를 적어야 다음 주에 늘릴 수 있어요.'],
        ['점진적 과부하: 목표 횟수를 다 채우면 다음 주에 무게를 2.5~5% 늘리거나 1~2회 더 해요.', '단백질은 한 번에 몰지 말고 끼니마다 20~40g씩 나눠 먹어야 근육 합성에 유리해요 (ISSN).', '체중이 그대로여도 체지방률이 내려가면 근육은 늘고 지방은 빠지는 중이에요.', '잠이 부족하면 같은 식단에서도 지방보다 근육이 더 빠진다는 연구가 있어요. 7시간 이상 자기.', '탄수화물은 운동 전후 끼니에 먹으면 운동 강도를 유지하기 좋아요.', '술은 지방 연소를 늦추고 근육 회복을 방해해요. 이번 주는 금주 도전.', '원하는 부위의 지방만 골라 뺄 수는 없어요. 복근운동만으로 뱃살이 빠지지 않아요. 전신 운동 + 식단이 답이에요.', '인터벌은 주 1~2회면 충분해요. 매일 하면 회복이 안 돼 근력운동 질이 떨어져요.', '4주마다 인바디를 재서 체지방량과 골격근량을 따로 확인해요.'],
        ['칼로리를 유지 수준으로 올리되 근력운동은 그대로 유지해요.', '마지막 인바디로 시작 때와 비교: 체지방량↓ 골격근량 유지·↑ 이면 성공이에요.', '근력 주 2~3회는 평생 루틴으로 가져가요.', '유지기에도 단백질은 체중당 1.6g 이상 유지하면 근육을 지키기 좋아요.', '4주 뒤 인바디를 한 번 더 재서 유지되는지 확인해요.']
      ]
    },
    muscle: {
      label: '골격근량', curve: [0.45, 0.6], mid: 1.0, end: 0.8,
      phases: [
        { name: '1단계 · 신경 적응기', color: '#3b82f6', desc: '처음 2~4주는 근육을 쓰는 요령(신경 적응)이 먼저 늘어요. 전신 운동 주 3회, +200kcal로 시작해요.' },
        { name: '2단계 · 근비대기', color: '#12a150', desc: (I) => I.isB ? `전신 운동 주 3회를 유지하면서 세트(2→3)와 무게를 조금씩 늘려요. 초보자는 처음 몇 달 전신 주 2~3회가 가장 효율적이에요 (ACSM). +${I.D}kcal, 단백질 체중당 1.8g, 4~5주마다 디로드.` : `상·하체 분할 주 4회, 부위별 주 10~20세트로 볼륨을 늘려요. +${I.D}kcal, 단백질 체중당 1.8g. 4~5주마다 쉬어 가는 디로드 주간을 넣어요.` },
        { name: '3단계 · 정착기', color: '#a855f7', desc: '늘어난 근육을 지키는 구간이에요. 무게는 유지하고 잉여 칼로리를 +250kcal로 낮춰 체지방 증가를 막아요.' }
      ],
      diet: [(I) => `약 +${I.d0}kcal: 끼니 거르지 않기, 하루 4번 단백질 나눠 먹기`, (I) => `약 +${I.D}kcal 잉여 (근육 월 ${I.perMonth}kg 목표). 체중이 주 0.25~0.5% 늘면 적당, 더 빠르면 지방이 같이 늘어요`, (I) => `약 +${I.d2}kcal로 낮춰 체지방 증가 막기`],
      tips: [
        ['처음 2~4주에 늘어나는 힘은 주로 신경 적응이에요. 근육량 변화는 그 뒤부터 보여요.', '운동 일지를 시작하세요: 동작·무게·횟수를 적어야 다음 주에 늘릴 수 있어요.', '먹는 양이 부족하면 근육이 안 늘어요. 끼니 거르지 않기부터.', '스쿼트·푸시업처럼 여러 관절을 쓰는 동작이 초보자 근육 성장에 가장 효율적이에요.', '근육통은 성장의 필수 조건이 아니에요. 통증보다 기록이 느는지를 보세요.', '하루 단백질을 4번(끼니 3 + 간식 1)에 20~40g씩 나눠 먹어요 (ISSN).'],
        ['부위별로 주 10~20세트가 근육 성장에 효과적인 범위예요. 이번 주부터 상·하체 분할로 볼륨을 늘려요.', '세트마다 1~3회 더 할 수 있을 정도(RIR 1~3)까지 해야 충분한 자극이 가요.', '목표 횟수 상단(12회)을 채우면 무게를 2.5~5% 올려요 (점진적 과부하).', '자기 전 단백질(우유·그릭요거트 등 30~40g)은 밤사이 근육 합성에 도움이 돼요 (ISSN).', '근육은 쉬는 동안 자라요. 같은 부위는 48시간 이상 쉬게 해요.', '체중이 주 0.25~0.5% 범위로 늘고 있는지 확인하세요. 더 빠르면 지방이 같이 늘어요.', '잠 7~9시간: 회복과 근육 합성의 상당 부분이 자는 동안 일어나요.', '맨몸 동작이 15회 이상 쉽게 되면 덤벨·밴드로 저항을 더해요.', '탄수화물도 충분히: 운동 에너지가 있어야 세트 수를 채울 수 있어요.', '4주 전 같은 동작의 무게·횟수와 비교해 보세요. 늘었다면 계획대로 가고 있어요.'],
        ['늘어난 근육을 지키는 구간: 무게는 유지하고 잉여 칼로리는 조금 줄여요.', '마지막 인바디로 골격근량·체지방량을 함께 확인하세요. 근육만 늘었는지가 중요해요.', '체지방이 많이 늘었다면 다음엔 4~6주 짧은 감량기를 넣는 것도 방법이에요.', '주 2~3회 운동만으로도 늘어난 근육은 상당 부분 유지돼요.', '같은 방법으로 다음 8~12주 블록을 이어가면 근육은 계속 늘 수 있어요.']
      ]
    }
  };
  PLAN_KIND.gainw = { ...PLAN_KIND.muscle, label: '체중' };

  // 한 주의 운동 루틴
  function weekWorkout(kind, ph, w, info) {
    const { lv, hr, deload, intervalOn } = info;
    const block = Math.floor((w - 1) / 4); // 같은 동작으로 4주 진행 → 무게 비교 가능
    const rand = rng(info.seed + '#' + block + lv);
    const bo = { lv, place: info.place, pain: info.pain, sa: info.sa, rand, used: [] };
    const cp = OF.cardioPick({ place: info.place, pain: info.pain, bmi: info.bmi, lv, rand });
    const cnames = cp.list.slice(0, 3).map((c) => c.name);
    let S, C;
    if (kind === 'loss') {
      S = ph === 0 ? { days: 2, sets: '2세트', reps: '12~15회', rest: '60초' } : { days: ph === 1 && info.late ? 3 : 2, sets: info.I.isB ? '2~3세트' : '3세트', reps: info.I.isB ? '12~15회' : '10~12회', rest: '60~90초' };
      const I = info.I; const total = I.cardio[w - 1];
      const days = total >= 200 ? 5 : total >= 150 ? 4 : 3;
      C = { days, min: Math.round(total / days / 5) * 5, total, kind: '중강도', zone: hr.mod, names: cnames };
    } else if (kind === 'fat') {
      S = ph === 0 ? { days: info.I.isB ? 2 : 3, sets: '2세트', reps: '12~15회', rest: '60초' } : { days: 3, sets: ph === 1 && info.late && !info.I.isB ? '4세트' : info.I.isB ? '2~3세트' : '3세트', reps: info.I.isB ? '10~15회' : '8~12회', rest: '60~90초' };
      const I = info.I; const total = I.cardio[w - 1];
      const cd = total > 150 ? 4 : 3; C = { days: cd, min: Math.round(total / cd / 5) * 5, total, kind: '중강도', zone: hr.mod, names: cnames, interval: intervalOn ? cp.interval : null, intervalN: intervalOn ? I.intervals : 0 };
    } else {
      S = info.I.isB ? { days: 3, sets: ph === 0 ? '2세트' : deload ? '2세트 (디로드)' : '3세트', reps: ph === 0 ? '12~15회' : '8~12회', rest: '60~90초' } : ph === 0 ? { days: 3, sets: '2~3세트', reps: '10~12회', rest: '60~90초' } : ph === 1 ? { days: 4, sets: deload ? '2세트 (디로드)' : info.I.sets, reps: '6~12회 (RIR 1~3)', rest: '90~120초' } : { days: 4, sets: '3세트', reps: '8~12회', rest: '90초' };
      C = { days: 2, min: ph === 2 ? 25 : 20, total: ph === 2 ? 50 : 40, kind: '가벼운 강도', zone: hr.low, names: cnames };
    }
    let routines;
    if (S.days === 4) {
      routines = [{ t: '상체', list: OF.buildRoutine(OF.slotsFor('upper', info.sa, 'A'), bo) }, { t: '하체', list: OF.buildRoutine(OF.slotsFor('lower', info.sa, 'A'), bo) }];
    } else {
      routines = [{ t: '전신', list: OF.buildRoutine(OF.slotsFor('full', info.sa, w % 2 ? 'A' : 'B'), bo) }];
    }
    const days = S.days === 4 ? '월(상체)·화(하체)·목(상체)·금(하체)' : S.days === 3 ? '월·수·금' : '월·목';
    const cdays = C.days >= 5 ? '화·수·목·토·일 중' : C.days === 4 ? '화·수·토·일' : C.days === 3 ? '화·목·토' : '수·토';
    return { S, C, routines, days, cdays, block };
  }

  OF.makePlan = function (goal, activity, po) {
    po = po || {};
    const chk = OF.checkGoal(goal.base, goal);
    if (!chk.ok) return { err: chk.err };
    const base = goal.base;
    const an = OF.analyze(base);
    const weeks = chk.weeks;
    const start = new Date(goal.startDate + 'T00:00:00');
    const total = chk.target - chk.start;
    const kind = goal.type === 'muscle' ? 'muscle' : goal.type === 'pbf' ? 'fat' : total < 0 ? 'loss' : 'gainw';
    const K = PLAN_KIND[kind];
    let p1, p3;
    if (weeks >= 6) { p1 = Math.max(2, Math.round(weeks * 0.25)); p3 = Math.max(1, Math.round(weeks * 0.2)); }
    else { p1 = 1; p3 = weeks >= 3 ? 1 : 0; }
    const p2 = weeks - p1 - p3;
    const phaseOf = (w) => (w <= p1 ? 0 : w <= p1 + p2 ? 1 : 2);

    // 주차별 변화량: 감량은 초반이 빠르고(수분), 근육은 초반이 느림(신경 적응)
    const wts = [];
    for (let w = 1; w <= weeks; w++) {
      const ph = phaseOf(w);
      wts.push(w <= 2 ? K.curve[w - 1] : ph === 2 ? K.end : K.mid);
    }
    const sumW = wts.reduce((a, b) => a + b, 0);

    const nuM = OF.nutrition(base, an, 'maintain', activity || 1.375);
    const tdee0 = nuM.tdee, bmr0 = nuM.bmr;
    const perKg = { loss: 1.6, fat: 2.0, muscle: 1.8, gainw: 1.8 }[kind];
    const userLv = po.level || goal.level || 'beginner';
    const isB = userLv !== 'intermediate';
    // 목표에서 거꾸로 계산한 강도: 빼야 할 체지방(또는 늘릴 근육) ÷ 기간
    const I = { isB };
    if (kind === 'loss' || kind === 'fat') {
      const lossKg = kind === 'loss' ? an.weight - chk.target : an.weight - chk.targetWeight;
      const kgWk = lossKg / weeks;
      const need = (kgWk * 7700) / 7;
      let cap = Math.min(750, tdee0 * 0.25);
      if (kind === 'fat' && an.pbfCat && (an.pbfCat.lv === 'ok' || an.pbfCat.lv === 'low')) cap = Math.min(cap, 500); // 이미 마른 편이면 근육 보호 위해 적자 제한
      I.need = Math.round(need / 10) * 10;
      I.D = Math.round(Math.max(200, Math.min(need, cap)) / 10) * 10;
      I.d0 = Math.round((I.D * 0.6) / 10) * 10;
      I.kgWk = r1((I.D * 7) / 7700);
      I.lossKg = r1(lossKg);
      I.level = need > cap + 20 ? 'over' : need >= 550 ? 'high' : need >= 300 ? 'mid' : 'low';
      // 식단으로 못 채우는 적자는 유산소 시간을 늘려 채움 (중강도 약 4 MET)
      const kpm = (4 * 3.5 * an.weight) / 200; // 분당 소비 kcal
      const base0 = kind === 'loss' ? 200 : 120;
      const extra = Math.max(0, need - I.D) * 7 / kpm;
      // 초보자는 유산소 상한을 낮게 (감량 주 200분 / 체지방 주 150분), 중급은 주 300분
      const capC = isB ? (kind === 'loss' ? 200 : 150) : 300;
      const want = Math.round((base0 + (I.level === 'low' ? 0 : 30) + extra) / 10) * 10;
      I.cMax = Math.min(capC, want);
      I.cCapped = want > capC;
      I.kpm = r1(kpm);
      I.intervals = isB ? 1 : I.level === 'high' || I.level === 'over' ? 2 : 1;
      // 주별 유산소: 첫 주는 가볍게 시작해서 매주 10% 이내로만 늘림
      const start = kind === 'loss' ? (isB ? 60 : 120) : isB ? 60 : 90;
      const cap0 = kind === 'loss' ? (isB ? 150 : 200) : isB ? 90 : 120;
      const ct = []; let prev = 0;
      for (let w = 1; w <= weeks; w++) {
        const ph = phaseOf(w);
        const lim = ph === 0 ? Math.min(cap0, I.cMax) : I.cMax;
        let t = w === 1 ? Math.min(start, lim) : ph === 2 ? prev : Math.min(lim, Math.ceil((prev * 1.1) / 5) * 5);
        if (w > 1 && t < prev && ph !== 2) t = prev;
        ct.push(t); prev = t;
      }
      I.cardio = ct;
      // 실제로 가능한 감량: 식단 적자 + (평소보다 늘어난 유산소) 소비
      let def = 0;
      for (let w = 1; w <= weeks; w++) { const ph = phaseOf(w); def += (ph === 0 ? I.d0 : ph === 1 ? I.D : I.D / 2) * 7 + Math.max(0, ct[w - 1] - 60) * kpm; }
      const doable = def / 7700;
      I.short = doable < lossKg * 0.9;
      if (I.short) {
        I.reach = kind === 'loss' ? r1(an.weight - doable) : r1(((an.fat - doable) / (an.weight - doable)) * 100);
        I.recWeeks = Math.max(chk.recWeeks || 0, Math.ceil((lossKg / (doable / weeks)) * 1.05));
      }
      if (I.short) I.level = 'over';
      else if (need > I.D + 20) I.level = 'high';
    } else {
      const perMonth = kind === 'muscle' ? (chk.target - chk.start) / (weeks / 4.345) : ((chk.target - chk.start) / 2) / (weeks / 4.345);
      I.perMonth = r1(perMonth);
      I.D = perMonth >= 0.75 ? 400 : perMonth >= 0.4 ? 300 : 200;
      I.d0 = Math.max(150, I.D - 100); I.d2 = Math.max(150, I.D - 100);
      I.sets = isB ? '3세트' : perMonth >= 0.75 ? '3~4세트' : '3세트';
      const limM = isB ? 1.0 : 0.75; // 초보자는 처음 몇 달 근육이 비교적 잘 늘어요 (월 약 0.5~1kg)
      I.level = perMonth > limM ? 'over' : perMonth >= 0.6 ? 'high' : perMonth >= 0.35 ? 'mid' : 'low';
      if (I.level === 'over') { I.recWeeks = Math.ceil(((chk.target - chk.start) / (isB ? 0.75 : 0.5)) * 4.345); I.reachM = r1(chk.start + 0.75 * (weeks / 4.345)); }
    }
    I.label = { low: '여유', mid: '보통', high: '높음', over: '무리' }[I.level];
    const age = an.age || 30, hrMax = 208 - 0.7 * age;
    const hr = { mod: [Math.round(hrMax * 0.64), Math.round(hrMax * 0.76)], low: [Math.round(hrMax * 0.57), Math.round(hrMax * 0.64)], high: [Math.round(hrMax * 0.77), Math.round(hrMax * 0.9)] };
    const sa = OF.analyzeSeg(po.seg || base.seg);
    const smmGainToWeight = 2; // 골격근 1kg 늘 때 체중은 수분·지방 포함 약 2kg 늘어나는 것으로 근사

    const rows = [];
    let v = chk.start, cum = 0, lastKcal = null;
    const tipIdx = [0, 0, 0];
    for (let w = 1; w <= weeks; w++) {
      const ph = phaseOf(w);
      cum += wts[w - 1];
      v = chk.start + (total * cum) / sumW;
      // 이번 주 예상 체중
      let expW;
      if (kind === 'loss' || kind === 'gainw') expW = v;
      else if (kind === 'fat') expW = an.ffm / (1 - v / 100);
      else expW = an.weight + (v - chk.start) * smmGainToWeight;
      const scale = expW / an.weight;
      const tdeeW = tdee0 * scale;
      const floor = Math.min(tdeeW, Math.max(bmr0 * scale, an.M ? 1500 : 1200));
      let kcal;
      if (kind === 'loss') {
        if (ph === 0) kcal = tdeeW - I.d0;
        else if (ph === 1) kcal = tdeeW - I.D;
        else kcal = Math.min(tdeeW, (lastKcal || tdeeW - I.D) + 100);
      } else if (kind === 'fat') {
        if (ph === 0) kcal = tdeeW - I.d0;
        else if (ph === 1) kcal = tdeeW - I.D;
        else kcal = Math.min(tdeeW, (lastKcal || tdeeW - I.D) + 150);
      } else {
        kcal = tdeeW + (ph === 0 ? I.d0 : ph === 1 ? I.D : I.d2);
      }
      kcal = Math.round(Math.max(kcal, floor) / 10) * 10;
      lastKcal = kcal;
      const refW = expW / (an.height / 100) ** 2 >= 25 ? an.stdWeight + 0.25 * (expW - an.stdWeight) : expW;
      const protein = Math.round(perKg * refW);

      const inP2 = w - p1;
      const late = ph === 1 && inP2 > Math.ceil(p2 / 2);
      const lv = ph === 0 ? 'b' : userLv === 'intermediate' || late || ph === 2 ? 'i' : 'b';
      const deload = (kind === 'muscle' || kind === 'gainw') && ph === 1 && inP2 >= 4 && inP2 % 5 === 4 && w !== weeks;
      const intervalOn = kind === 'fat' && ph >= 1 && inP2 >= 2;
      const wo = weekWorkout(kind === 'gainw' ? 'muscle' : kind, ph, w, { I, lv, hr, deload, intervalOn, late, p1, seed: goal.startDate + kind, place: po.place, pain: po.pain, sa, bmi: an.bmi });

      // 이번 주 포인트 (목표·단계별로 다른 내용, 순서대로)
      let tip;
      if (deload) tip = '디로드 주간: 세트 수를 절반으로 줄여 쌓인 피로를 풀어요. 쉬고 나면 다음 주에 더 강해져요.';
      else if (kind === 'fat' && ph >= 1 && inP2 === 2) tip = `이번 주부터 인터벌 유산소를 주 1회 넣어요: ${wo.C.interval ? wo.C.interval.name + ' (' + wo.C.interval.how + ')' : '빠르게 1분 + 천천히 2분 × 6~7번'}.`;
      else if (kind === 'loss' && ph === 1 && w > p1 + 1 && Math.abs(Math.round(tdeeW) - Math.round(tdee0)) >= 50 && tipIdx[1] === 3) { tip = K.tips[1][3] + ` (시작 ${Math.round(tdee0)} → 지금 약 ${Math.round(tdeeW)}kcal)`; tipIdx[1]++; }
      else { const arr = K.tips[ph]; tip = arr[tipIdx[ph] % arr.length]; tipIdx[ph]++; if (isB && /분할|RIR/.test(tip)) tip = /분할/.test(tip) ? '초보자는 전신 운동 주 3회로도 근육이 충분히 늘어요. 세트 수보다 정확한 자세와 꾸준함이 먼저예요.' : '마지막 2~3회가 힘들지만 자세는 유지되는 정도까지 해요. 실패할 때까지 할 필요는 없어요.'; }

      const d0 = new Date(start); d0.setDate(d0.getDate() + (w - 1) * 7);
      const d1 = new Date(d0); d1.setDate(d1.getDate() + 6);
      rows.push({
        week: w, phase: ph, from: d0, to: d1, expect: r1(v), expW: r1(expW),
        kcal, protein, diet: K.diet[ph](I), workout: wo, tip, deload,
        check: w % 4 === 0 || w === weeks, newBlock: w > 1 && (w - 1) % 4 === 0
      });
    }
    const end = new Date(start); end.setDate(end.getDate() + weeks * 7);
    return {
      chk, kind, kindLabel: K.label, hr,
      phases: K.phases.map((p, i) => ({ ...p, desc: typeof p.desc === 'function' ? p.desc(I) : p.desc, weeks: [p1, p2, p3][i] })).filter((p) => p.weeks > 0),
      rows, end, unit: OF.GOAL_TYPES[goal.type].unit, label: OF.GOAL_TYPES[goal.type].name, tdee0, allPhases: K.phases, I, sa, notes: OF.personalNotes({ ...po, bmi: an.bmi, sa })
    };
  };

  OF.goalProgress = function (goal, plan, records) {
    const start = new Date(goal.startDate + 'T00:00:00');
    const today = new Date();
    const week = Math.floor((today - start) / (7 * 864e5)) + 1;
    const after = records.filter((r) => r.measured_at >= goal.startDate);
    const latest = after[after.length - 1];
    let actual = null;
    if (latest) {
      const a = OF.analyze(latest);
      actual = goal.type === 'weight' ? a.weight : goal.type === 'pbf' ? a.pbf : a.smm;
    }
    const row = plan.rows[Math.min(Math.max(week, 1), plan.rows.length) - 1];
    const expect = week < 1 ? plan.chk.start : row.expect;
    const total = plan.chk.target - plan.chk.start;
    const done = actual != null ? clamp(((actual - plan.chk.start) / total) * 100, 0, 100) : 0;
    let status = null;
    if (actual != null && latest.measured_at > goal.startDate) {
      const ahead = total < 0 ? actual <= expect + 0.2 : actual >= expect - 0.1;
      status = ahead ? 'ahead' : 'behind';
    }
    return { week: clamp(week, 0, plan.rows.length + 1), expect, actual, done: Math.round(done), status, latest, row };
  };
})(typeof window !== 'undefined' ? window : globalThis);
