/* 오늘핏 데이터: 식단 메뉴 · 운동 라이브러리 · 주간 미션
   열량/단백질은 식약처 식품영양성분 DB를 참고한 1인분 대략값입니다. */
(function (g) {
  const OF = g.OF || (g.OF = {});

  OF.MEALS = {
    breakfast: [
      { name: '그릭요거트 + 바나나 + 견과류 한 줌', kcal: 330, p: 18 },
      { name: '통밀식빵 2장 + 삶은 계란 2개 + 우유 1컵', kcal: 470, p: 28 },
      { name: '오트밀(40g) + 우유 1컵 + 블루베리', kcal: 320, p: 14 },
      { name: '고구마 1개(150g) + 삶은 계란 2개 + 방울토마토', kcal: 340, p: 14 },
      { name: '잡곡밥 2/3공기 + 계란찜 + 김 + 배추김치', kcal: 400, p: 17 },
      { name: '닭가슴살 샐러드 + 통밀빵 1장', kcal: 350, p: 30 },
      { name: '두부부침 + 현미밥 1/2공기 + 시금치나물', kcal: 380, p: 18 },
      { name: '단백질 쉐이크 + 바나나 1개', kcal: 250, p: 25 },
      { name: '스크램블에그(계란 3개) + 통밀토스트 1장 + 아보카도 1/4', kcal: 420, p: 24 },
      { name: '누룽지 + 계란후라이 + 멸치볶음', kcal: 360, p: 15 },
      { name: '무가당 두유 + 찐 감자 1개 + 삶은 계란 1개', kcal: 330, p: 16 }
    ],
    lunch: [
      { name: '현미밥 1공기 + 닭가슴살 구이 + 나물 2종 + 김치', kcal: 560, p: 38 },
      { name: '비빔밥 (고추장은 반만)', kcal: 600, p: 20 },
      { name: '제육덮밥 (밥 2/3공기)', kcal: 650, p: 30 },
      { name: '연어 포케볼', kcal: 550, p: 32 },
      { name: '소고기 미역국 + 잡곡밥 + 계란말이', kcal: 580, p: 30 },
      { name: '닭가슴살 샌드위치 + 아메리카노', kcal: 450, p: 32 },
      { name: '순두부찌개 + 잡곡밥 2/3공기', kcal: 500, p: 24 },
      { name: '메밀소바 + 유부초밥 2개', kcal: 520, p: 16 },
      { name: '고등어구이 정식 (잡곡밥 2/3공기)', kcal: 600, p: 32 },
      { name: '쌀국수(소) + 스프링롤 1개', kcal: 520, p: 22 },
      { name: '김밥 1줄 + 삶은 계란 1개', kcal: 520, p: 18 },
      { name: '닭가슴살 볶음밥 + 미소된장국', kcal: 530, p: 33 },
      { name: '불고기 덮밥 (밥 2/3공기) + 샐러드', kcal: 620, p: 31 }
    ],
    dinner: [
      { name: '두부 샐러드 + 고구마 100g', kcal: 380, p: 20 },
      { name: '소고기 우둔 구이 + 쌈채소 + 잡곡밥 1/2공기', kcal: 480, p: 36 },
      { name: '닭가슴살 스테이크 + 구운 채소 + 현미밥 1/2공기', kcal: 450, p: 38 },
      { name: '연어구이 + 샐러드 + 찐 감자 1개', kcal: 480, p: 28 },
      { name: '오징어볶음 + 잡곡밥 1/2공기', kcal: 470, p: 28 },
      { name: '된장찌개 + 잡곡밥 2/3공기 + 계란찜', kcal: 500, p: 24 },
      { name: '닭백숙 1/4마리 (껍질 제거)', kcal: 480, p: 40 },
      { name: '곤약 비빔국수 + 삶은 계란 2개', kcal: 330, p: 16 },
      { name: '돼지 안심 수육 + 쌈채소 + 김치', kcal: 380, p: 34 },
      { name: '참치 김치찌개 + 잡곡밥 1/2공기', kcal: 450, p: 26 },
      { name: '새우 브로콜리 볶음 + 현미밥 1/2공기', kcal: 420, p: 28 },
      { name: '버섯 두부전골 + 잡곡밥 1/2공기', kcal: 410, p: 24 },
      { name: '훈제오리 샐러드 + 통밀빵 1장', kcal: 460, p: 26 }
    ],
    snack: [
      { name: '사과 1개', kcal: 100, p: 0 },
      { name: '무가당 두유 1팩', kcal: 120, p: 8 },
      { name: '아몬드 15알', kcal: 100, p: 4 },
      { name: '삶은 계란 2개', kcal: 150, p: 12 },
      { name: '그릭요거트 100g', kcal: 100, p: 9 },
      { name: '바나나 1개', kcal: 100, p: 1 },
      { name: '방울토마토 15개', kcal: 50, p: 2 },
      { name: '저지방 우유 1컵', kcal: 80, p: 7 },
      { name: '단백질바 1개', kcal: 200, p: 15 },
      { name: '고구마 100g', kcal: 130, p: 1 },
      { name: '닭가슴살 소시지 1개', kcal: 100, p: 12 },
      { name: '스트링 치즈 1개', kcal: 70, p: 6 }
    ]
  };

  // 운동 동작 라이브러리
  // part: lower / push / pull / core / full · lv: b(초보) / i(중급) / a(둘 다)
  // eq: body(맨몸·매트·의자) / band(밴드) / db(덤벨) / gym(헬스장 머신)
  // avoid: 불편하면 빼는 부위 (knee 무릎 / back 허리 / shoulder 어깨) · uni: 한쪽씩 하는 동작(좌우 불균형 교정)
  OF.EXERCISES = [
    // 하체
    { name: '의자 스쿼트', part: 'lower', lv: 'b', eq: 'body', avoid: [], how: '의자 앞에 서서 엉덩이를 뒤로 빼며 앉듯 내려갔다가, 엉덩이가 의자에 닿으면 일어나요.', tip: '무릎이 안쪽으로 모이지 않게' },
    { name: '맨몸 스쿼트', part: 'lower', lv: 'a', eq: 'body', avoid: ['knee'], how: '발을 어깨너비로 벌리고 허벅지가 바닥과 평행할 때까지 앉았다 일어나요.', tip: '뒤꿈치로 바닥을 민다는 느낌' },
    { name: '글루트 브릿지', part: 'lower', lv: 'a', eq: 'body', avoid: [], how: '누워서 무릎을 세우고 엉덩이를 들어 어깨-무릎이 일직선이 되게 해요.', tip: '위에서 1초 엉덩이에 힘주기' },
    { name: '한 다리 글루트 브릿지', part: 'lower', lv: 'i', eq: 'body', avoid: [], uni: true, how: '한쪽 다리를 펴서 든 채로 브릿지를 해요. 양쪽 같은 횟수.', tip: '골반이 기울지 않게' },
    { name: '뒤로 런지', part: 'lower', lv: 'a', eq: 'body', avoid: ['knee'], uni: true, how: '한 발을 뒤로 크게 빼며 두 무릎이 90도가 되게 내려갔다 돌아와요.', tip: '상체는 곧게' },
    { name: '스텝업 (낮은 계단)', part: 'lower', lv: 'b', eq: 'body', avoid: ['knee'], uni: true, how: '계단 한 칸에 한 발을 올리고 그 다리 힘으로 올라섰다 천천히 내려와요.', tip: '올린 발 뒤꿈치로 밀기' },
    { name: '옆으로 누워 다리 들기', part: 'lower', lv: 'b', eq: 'body', avoid: [], uni: true, how: '옆으로 누워 위쪽 다리를 곧게 편 채 천천히 들었다 내려요.', tip: '엉덩이 옆 근육으로 들기' },
    { name: '카프 레이즈', part: 'lower', lv: 'a', eq: 'body', avoid: [], how: '벽을 잡고 서서 발뒤꿈치를 최대한 들었다 천천히 내려요.', tip: '위에서 1초 멈추기' },
    { name: '밴드 옆걸음 (몬스터 워크)', part: 'lower', lv: 'a', eq: 'band', avoid: [], how: '무릎 위에 밴드를 걸고 살짝 앉은 자세로 옆으로 10걸음씩 걸어요.', tip: '밴드 장력을 끝까지 유지' },
    { name: '고블릿 스쿼트', part: 'lower', lv: 'i', eq: 'db', avoid: ['knee', 'back'], how: '덤벨을 가슴 앞에 들고 스쿼트해요.', tip: '팔꿈치가 무릎 안쪽을 지나가게' },
    { name: '덤벨 루마니안 데드리프트', part: 'lower', lv: 'i', eq: 'db', avoid: ['back'], how: '무릎을 살짝 굽힌 채 엉덩이를 뒤로 빼며 덤벨을 정강이까지 내려요.', tip: '허리는 끝까지 평평하게' },
    { name: '덤벨 힙 쓰러스트', part: 'lower', lv: 'i', eq: 'db', avoid: [], how: '등 윗부분을 소파·벤치에 기대고 골반 위 덤벨을 엉덩이 힘으로 밀어 올려요.', tip: '턱을 당기고 갈비뼈 내리기' },
    { name: '불가리안 스플릿 스쿼트', part: 'lower', lv: 'i', eq: 'db', avoid: ['knee'], uni: true, how: '뒷발을 의자에 올리고 앞다리로 앉았다 일어나요. 덤벨은 양손에.', tip: '앞무릎은 발끝 방향으로' },
    { name: '레그 프레스 (머신)', part: 'lower', lv: 'i', eq: 'gym', avoid: [], how: '발판을 어깨너비로 밀고, 무릎이 90도가 될 때까지 천천히 내려요.', tip: '무릎이 불편하면 내려가는 범위를 줄여요' },
    { name: '레그 컬 (머신)', part: 'lower', lv: 'a', eq: 'gym', avoid: [], how: '허벅지 뒤쪽 힘으로 패드를 당겼다 천천히 돌아와요.', tip: '엉덩이가 들리지 않게' },
    // 밀기 (가슴·어깨·팔 뒤)
    { name: '벽 푸시업', part: 'push', lv: 'b', eq: 'body', avoid: [], how: '벽에 손을 짚고 몸을 일자로 유지하며 가슴을 벽에 가까이 했다 밀어요.', tip: '발을 멀리 둘수록 어려워져요' },
    { name: '무릎 푸시업', part: 'push', lv: 'b', eq: 'body', avoid: ['shoulder'], how: '무릎을 바닥에 대고 머리-무릎 일직선으로 팔굽혀펴기를 해요.', tip: '팔꿈치는 몸통에서 45도' },
    { name: '푸시업', part: 'push', lv: 'i', eq: 'body', avoid: ['shoulder'], how: '몸을 일자로 유지한 채 가슴이 바닥 가까이 갈 때까지 내려갔다 밀어요.', tip: '엉덩이가 처지지 않게' },
    { name: '의자 딥스 (얕게)', part: 'push', lv: 'i', eq: 'body', avoid: ['shoulder'], how: '의자 끝을 손으로 잡고 팔꿈치를 90도까지만 굽혔다 펴요.', tip: '어깨가 귀 쪽으로 올라가지 않게' },
    { name: '밴드 체스트 프레스', part: 'push', lv: 'a', eq: 'band', avoid: [], how: '밴드를 등 뒤로 감아 잡고 가슴 앞으로 밀어요.', tip: '천천히 돌아오기' },
    { name: '덤벨 플로어 프레스', part: 'push', lv: 'a', eq: 'db', avoid: [], how: '바닥에 누워 덤벨을 가슴 위로 밀어 올려요. 바닥이 범위를 막아 어깨 부담이 적어요.', tip: '팔꿈치는 몸통에서 45도' },
    { name: '덤벨 숄더 프레스', part: 'push', lv: 'i', eq: 'db', avoid: ['shoulder', 'back'], how: '덤벨을 어깨 높이에서 머리 위로 밀어 올려요.', tip: '허리가 꺾이지 않게 배에 힘' },
    { name: '한 팔 덤벨 프레스', part: 'push', lv: 'i', eq: 'db', avoid: ['shoulder'], uni: true, how: '바닥이나 벤치에 누워 한 팔씩 덤벨을 밀어요. 약한 쪽부터.', tip: '몸통이 돌아가지 않게' },
    { name: '체스트 프레스 (머신)', part: 'push', lv: 'a', eq: 'gym', avoid: [], how: '손잡이를 가슴 높이에서 앞으로 밀었다 천천히 돌아와요.', tip: '어깨를 등 뒤로 고정' },
    // 당기기 (등·팔 앞)
    { name: '슈퍼맨', part: 'pull', lv: 'b', eq: 'body', avoid: ['back'], noArm: true, how: '엎드려서 팔과 다리를 동시에 살짝 들어 2초 버텨요.', tip: '고개는 바닥을 보기' },
    { name: 'Y-레이즈 (엎드려 팔 들기)', part: 'pull', lv: 'b', eq: 'body', avoid: [], noArm: true, how: '엎드려서 팔을 Y자로 뻗고 엄지를 위로 한 채 팔만 살짝 들었다 내려요.', tip: '날개뼈를 아래로 모으기' },
    { name: '밴드 로우', part: 'pull', lv: 'a', eq: 'band', avoid: [], how: '밴드를 발이나 기둥에 걸고 팔꿈치를 뒤로 당기며 날개뼈를 모아요.', tip: '어깨가 올라가지 않게' },
    { name: '밴드 풀어파트', part: 'pull', lv: 'a', eq: 'band', avoid: [], how: '밴드를 어깨너비로 잡고 팔을 편 채 양옆으로 벌려요.', tip: '가슴을 열고 날개뼈 모으기' },
    { name: '덤벨 원암 로우', part: 'pull', lv: 'a', eq: 'db', avoid: [], uni: true, how: '의자에 한 손을 짚고 반대 손으로 덤벨을 옆구리 쪽으로 당겨요.', tip: '허리를 평평하게, 약한 쪽부터' },
    { name: '덤벨 컬', part: 'pull', lv: 'a', eq: 'db', avoid: [], how: '팔꿈치를 옆구리에 붙이고 덤벨을 어깨 쪽으로 들어 올려요.', tip: '반동 없이' },
    { name: '랫풀다운 (머신)', part: 'pull', lv: 'a', eq: 'gym', avoid: [], how: '바를 쇄골 쪽으로 당기며 등을 조여요.', tip: '몸을 뒤로 젖히지 않기' },
    { name: '시티드 로우 (머신)', part: 'pull', lv: 'a', eq: 'gym', avoid: [], how: '앉아서 손잡이를 배꼽 쪽으로 당기며 날개뼈를 모아요.', tip: '상체는 고정' },
    // 코어
    { name: '무릎 플랭크', part: 'core', lv: 'b', eq: 'body', avoid: ['shoulder'], how: '팔꿈치와 무릎으로 버티며 머리-무릎을 일직선으로 유지해요.', tip: '숨 참지 말기' },
    { name: '플랭크', part: 'core', lv: 'i', eq: 'body', avoid: ['shoulder', 'back'], how: '팔꿈치와 발끝으로 몸을 일자로 유지하며 버텨요.', tip: '엉덩이 높이 유지' },
    { name: '데드버그', part: 'core', lv: 'a', eq: 'body', avoid: [], how: '누워서 팔·다리를 들고, 반대쪽 팔과 다리를 천천히 뻗었다 돌아와요.', tip: '허리가 바닥에서 뜨지 않게' },
    { name: '버드독', part: 'core', lv: 'b', eq: 'body', avoid: [], how: '네발 자세에서 반대쪽 팔과 다리를 동시에 뻗어 2초 버텨요.', tip: '골반이 기울지 않게' },
    { name: '사이드 플랭크', part: 'core', lv: 'i', eq: 'body', avoid: ['shoulder'], how: '옆으로 누워 팔꿈치로 몸을 들어 일직선으로 버텨요.', tip: '어려우면 아래 무릎을 바닥에' },
    { name: '맥길 컬업', part: 'core', lv: 'a', eq: 'body', avoid: [], how: '누워서 한쪽 무릎만 세우고 손을 허리 밑에 둔 채 머리·어깨만 살짝 들어 10초 버텨요.', tip: '허리가 불편한 사람에게 권장되는 복근 운동' },
    { name: '밴드 팔로프 프레스', part: 'core', lv: 'i', eq: 'band', avoid: [], how: '옆에 고정한 밴드를 가슴 앞에서 앞으로 밀고, 몸이 돌아가지 않게 버텨요.', tip: '허리에 부담 없는 코어 운동' },
    // 전신
    { name: '스텝 박스 (제자리 걷기 + 팔 올리기)', part: 'full', lv: 'b', eq: 'body', avoid: [], how: '제자리에서 무릎을 높이 들며 걷고 팔을 위로 뻗어요.', tip: '숨이 약간 찰 정도' },
    { name: '마운틴 클라이머', part: 'full', lv: 'i', eq: 'body', avoid: ['shoulder', 'knee'], how: '푸시업 자세에서 무릎을 번갈아 가슴 쪽으로 빠르게 당겨요.', tip: '어깨는 손목 위에' }
  ];

  // 유산소 (impact: 관절 충격 high/low · place: 어디서 가능한지)
  OF.CARDIO_LIB = [
    { name: '빠르게 걷기', impact: 'low', where: 'all', avoid: [], how: '대화는 되지만 노래는 힘든 속도로 걸어요.' },
    { name: '실내 자전거', impact: 'low', where: 'gym', avoid: [], how: '페달을 일정하게, 약간 숨이 찰 정도로 돌려요. 무릎 부담이 적어요.' },
    { name: '일립티컬', impact: 'low', where: 'gym', avoid: [], how: '발이 떨어지지 않아 무릎 충격이 적은 전신 유산소예요.' },
    { name: '트레드밀 경사 걷기', impact: 'low', where: 'gym', avoid: [], how: '경사 5~10%, 손잡이는 잡지 않고 걸어요.' },
    { name: '수영 · 아쿠아 워킹', impact: 'none', where: 'pool', avoid: ['shoulder'], how: '물이 체중을 받쳐 줘서 관절 부담이 가장 적어요.' },
    { name: '제자리 스텝 박스', impact: 'low', where: 'all', avoid: [], how: '집에서 무릎을 높이 들며 제자리 걷기 + 팔 흔들기.' },
    { name: '계단 오르기', impact: 'mid', where: 'all', avoid: ['knee'], how: '난간을 잡고 일정한 속도로 올라요. 내려올 땐 엘리베이터.' },
    { name: '로잉 머신', impact: 'low', where: 'gym', avoid: ['back'], how: '다리로 밀고 팔로 당기는 전신 유산소예요.' },
    { name: '가벼운 조깅', impact: 'high', where: 'all', avoid: ['knee'], lvMin: 'i', how: '대화가 짧게 가능한 속도로 달려요.' },
    { name: '줄넘기 (1분 + 휴식 1분)', impact: 'high', where: 'all', avoid: ['knee'], lvMin: 'i', how: '착지는 발 앞쪽으로 가볍게.' }
  ];
  // 예전 코드 호환
  OF.CARDIO = { b: OF.CARDIO_LIB.filter((c) => !c.lvMin), i: OF.CARDIO_LIB };

  OF.PLACES = { home: '집 (맨몸·밴드)', db: '집 + 덤벨 있음', gym: '헬스장' };
  OF.PAINS = { knee: '무릎', back: '허리', shoulder: '어깨' };
  OF.SEG = [
    { k: 'ra', t: '오른팔' }, { k: 'la', t: '왼팔' }, { k: 'tr', t: '몸통' }, { k: 'rl', t: '오른다리' }, { k: 'll', t: '왼다리' }
  ];
  // Noom 스타일 행동 미션 (주차별로 하나씩)
  OF.MISSIONS = [
    '매 끼니 사진 찍어 기록하기',
    '하루 물 1.5L 이상 마시기',
    '저녁 8시 이후 야식 안 먹기',
    '매 끼니 단백질 반찬 1개 이상',
    '하루 7,000보 이상 걷기',
    '음료는 물·아메리카노·차로만',
    '밥은 천천히, 한 끼 15분 이상',
    '7시간 이상 자기',
    '주말 외식은 1번만, 메뉴는 미리 정하기',
    '간식은 미리 정한 것만 (과자 대신 과일·견과)',
    '엘리베이터 대신 계단 이용하기',
    '운동 친구와 인증하기 (커뮤니티 활용)'
  ];

  OF.CHECKS = [
    { k: 'water', t: '물 1.5L 이상 마시기', e: '💧' },
    { k: 'meal', t: '추천 식단대로 먹기', e: '🥗' },
    { k: 'protein', t: '매끼 단백질 챙기기', e: '🍳' },
    { k: 'move', t: '오늘 운동 완료', e: '🏃' },
    { k: 'night', t: '야식 안 먹기', e: '🌙' },
    { k: 'sleep', t: '7시간 이상 자기', e: '😴' }
  ];
})(typeof window !== 'undefined' ? window : globalThis);
