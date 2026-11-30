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

  // ---------- 3. 운동 처방 ----------
  const DAY_NAMES = ['월', '화', '수', '목', '금', '토', '일'];
  OF.DAY_NAMES = DAY_NAMES;
  OF.exercisePlan = function (an, dir, level, seed) {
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
    const pool = (part) => OF.EXERCISES.filter((e) => e.part === part && (e.lv === 'a' || e.lv === lv));
    const routine = (variant) => {
      const r2 = rng(seed + variant);
      const pk = (part) => shuffle(pool(part), r2)[0];
      const list = [pk('lower'), pk('push'), pk('pull'), pk('core')];
      const extra = shuffle(pool('lower').concat(pool('full')), r2).find((e) => !list.includes(e));
      if (extra) list.push(extra);
      return list.map((e) => ({ ...e, sets: e.part === 'core' ? (lv === 'b' ? '2~3세트' : '3세트') : sets, reps: e.part === 'core' && /플랭크/.test(e.name) ? (lv === 'b' ? '20~30초' : '30~60초') : reps }));
    };
    const cardioList = shuffle(OF.CARDIO[lv], rand).concat(shuffle(OF.CARDIO.b, rand));
    let ci = 0, si = 0, aerobic = 0;
    const days = T.map((code, i) => {
      if (code === 'S') { const v = si++ % 2 === 0 ? 'A' : 'B'; return { day: DAY_NAMES[i], kind: 'strength', title: `근력 루틴 ${v}`, items: routine(v), min: lv === 'b' ? 30 : 45 }; }
      if (code === 'C' || code === 'L' || code === 'c' || code === 'I') {
        const c = code === 'I' ? OF.CARDIO.i[0] : cardioList[ci++ % cardioList.length];
        const min = code === 'L' ? baseMin + 15 : code === 'c' ? 20 : baseMin;
        aerobic += min;
        return { day: DAY_NAMES[i], kind: 'cardio', title: code === 'L' ? '긴 유산소' : code === 'c' ? '가벼운 유산소' : code === 'I' ? '인터벌 유산소' : '유산소', items: [{ name: c.name, how: c.how, reps: `${min}분`, sets: code === 'c' ? '편한 강도' : `심박수 ${zone[0]}~${zone[1]}` }], min };
      }
      return { day: DAY_NAMES[i], kind: 'rest', title: '휴식 · 스트레칭', items: [{ name: '전신 스트레칭 10분', how: '목·어깨·허리·허벅지 앞뒤를 20~30초씩 늘려요.', reps: '10분', sets: '' }], min: 10 };
    });
    // 근력 수행 시간의 절반 정도를 중강도 활동으로 인정하지 않고, 유산소만 합산
    return { days, hrMax, zone, aerobic, sets, reps, rest, strengthDays: days.filter((d) => d.kind === 'strength').length };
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

  OF.makePlan = function (goal) {
    const chk = OF.checkGoal(goal.base, goal);
    if (!chk.ok) return { err: chk.err };
    const weeks = chk.weeks;
    const start = new Date(goal.startDate + 'T00:00:00');
    const total = chk.target - chk.start;
    let p1, p3;
    if (weeks >= 6) { p1 = Math.max(2, Math.round(weeks * 0.25)); p3 = Math.max(1, Math.round(weeks * 0.2)); }
    else { p1 = 1; p3 = weeks >= 3 ? 1 : 0; }
    const p2 = weeks - p1 - p3;
    const shares = [0.2, 0.65, 0.15];
    const lens = [p1, p2, p3];
    // 단계 길이가 0이면 그 몫을 집중기로
    if (p3 === 0) { shares[1] += shares[2]; shares[2] = 0; }
    const gain = goal.type === 'muscle' || (goal.type === 'weight' && total > 0);
    const PH = [
      { name: '1단계 · 적응기', desc: gain ? '근력운동 자세 익히기 + 끼니 거르지 않기. 운동은 주 3회부터.' : '식습관 바꾸기 + 운동 습관 만들기. 처음엔 처방 칼로리보다 100~200kcal 여유 있게, 운동은 주 3회부터.', color: '#3b82f6' },
      { name: '2단계 · 집중기', desc: gain ? '처방 칼로리 꽉 채우기 + 근력 세트·무게를 2주마다 조금씩 올리기.' : '처방 칼로리 그대로 지키기 + 운동 주 4~5회. 근력운동은 계속해서 근육 지키기.', color: '#12a150' },
      { name: '3단계 · 마무리·유지기', desc: gain ? '늘어난 근육 유지 + 체지방이 같이 늘지 않았는지 인바디로 확인.' : '요요 방지 구간. 칼로리를 1~2주마다 100kcal씩 올리며 체중 유지 연습.', color: '#a855f7' }
    ];
    const rand = rng(goal.startDate + goal.type);
    const missions = shuffle(OF.MISSIONS, rand);
    const rows = [];
    let v = chk.start, w = 0;
    lens.forEach((len, pi) => {
      for (let k = 0; k < len; k++) {
        w++;
        v += (total * shares[pi]) / len;
        const d0 = new Date(start); d0.setDate(d0.getDate() + (w - 1) * 7);
        const d1 = new Date(d0); d1.setDate(d1.getDate() + 6);
        rows.push({ week: w, phase: pi, from: d0, to: d1, expect: r1(v), mission: missions[(w - 1) % missions.length], check: w % 4 === 0 || w === weeks });
      }
    });
    const end = new Date(start); end.setDate(end.getDate() + weeks * 7);
    return { chk, phases: PH.map((p, i) => ({ ...p, weeks: lens[i] })).filter((p) => p.weeks > 0), rows, end, unit: OF.GOAL_TYPES[goal.type].unit, label: OF.GOAL_TYPES[goal.type].name };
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
