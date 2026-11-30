// 분석 결과를 바탕으로 AI 코치의 짧은 응원·실천 팁 (Gemini)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 가능해요' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: '서버에 GEMINI_API_KEY가 설정되지 않았어요' });
  const b = req.body || {};
  const s = (v) => String(v == null ? '-' : v).slice(0, 60);
  const info = `성별 ${s(b.gender)}, 나이 ${s(b.age)}, 키 ${s(b.height)}cm, 체중 ${s(b.weight)}kg, BMI ${s(b.bmi)}, 체지방률 ${s(b.pbf)}%, 골격근량 ${s(b.smm)}kg, 내장지방 ${s(b.visceral)}
체형 유형: ${s(b.type)} / 추천 방향: ${s(b.direction)} / 하루 목표 ${s(b.kcal)}kcal, 단백질 ${s(b.protein)}g / 목표: ${s(b.goal)} / 변화: ${s(b.trend)}`;
  const prompt = `너는 다이어트 초보자를 돕는 친절한 한국어 건강 코치야. 아래 인바디 분석을 보고 답해.
${info}

형식(이모지 조금, 전체 6~8줄):
1) 지금 몸 상태를 칭찬 한 가지 + 개선점 한 가지로 2문장
2) 이번 주에 바로 할 수 있는 구체적 실천 3가지 (번호 목록, 숫자 포함)
3) 짧은 응원 한 문장
규칙: 의학적 진단·약·보충제 추천 금지, 극단적 식단 금지, 위 숫자와 모순되는 말 금지.`;
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }], generationConfig: { temperature: 0.9, maxOutputTokens: 800 } })
    });
    const j = await r.json();
    if (!r.ok) return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? 'AI 사용량이 많아요. 1분 뒤 다시 시도하세요.' : 'AI 응답 실패' });
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('').replace(/\*\*/g, '').trim();
    return res.status(200).json({ text: text || '지금은 코칭을 만들지 못했어요. 다시 시도해 주세요.' });
  } catch (e) {
    return res.status(500).json({ error: '서버 오류: ' + e.message });
  }
}
