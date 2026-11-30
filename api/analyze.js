// 인바디 결과지 사진 → 숫자 판독 (Gemini). API 키는 서버(Vercel 환경변수)에만 보관돼요.
const FIELDS = ['age', 'height', 'weight', 'smm', 'fat', 'pbf', 'visceral', 'bmr'];

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST만 가능해요' });
  const key = process.env.GEMINI_API_KEY;
  if (!key) return res.status(500).json({ error: '서버에 GEMINI_API_KEY가 설정되지 않았어요' });
  const { image, mimeType } = req.body || {};
  if (!image || typeof image !== 'string') return res.status(400).json({ error: '이미지가 없어요' });
  if (image.length > 6_000_000) return res.status(413).json({ error: '이미지가 너무 커요' });

  const prompt = `이 이미지는 인바디(InBody) 등 체성분 분석기 결과지입니다. 결과지에 인쇄된 '측정값'만 읽어서 JSON으로 답하세요.
- weight: 체중(kg), smm: 골격근량(kg), fat: 체지방량(kg), pbf: 체지방률(%), visceral: 내장지방레벨(정수),
  bmr: 기초대사량(kcal), height: 키(cm), age: 나이, gender: 남성이면 "M", 여성이면 "F", measured_at: 측정일 "YYYY-MM-DD"
- seg: '부위별 근육분석'의 표준 대비 % 값 (kg 아님). ra 오른팔, la 왼팔, tr 몸통, rl 오른다리, ll 왼다리
- 표준범위·그래프 눈금 숫자가 아니라 실제 측정값을 읽으세요.
- 보이지 않거나 확실하지 않은 값은 null로 두세요. 추측하지 마세요.`;

  const body = {
    contents: [{ parts: [{ text: prompt }, { inlineData: { mimeType: mimeType || 'image/jpeg', data: image } }] }],
    generationConfig: {
      temperature: 0,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          gender: { type: 'STRING', nullable: true }, age: { type: 'NUMBER', nullable: true }, height: { type: 'NUMBER', nullable: true },
          weight: { type: 'NUMBER', nullable: true }, smm: { type: 'NUMBER', nullable: true }, fat: { type: 'NUMBER', nullable: true },
          pbf: { type: 'NUMBER', nullable: true }, visceral: { type: 'NUMBER', nullable: true }, bmr: { type: 'NUMBER', nullable: true },
          measured_at: { type: 'STRING', nullable: true },
          seg: { type: 'OBJECT', nullable: true, properties: { ra: { type: 'NUMBER', nullable: true }, la: { type: 'NUMBER', nullable: true }, tr: { type: 'NUMBER', nullable: true }, rl: { type: 'NUMBER', nullable: true }, ll: { type: 'NUMBER', nullable: true } } }
        }
      }
    }
  };
  try {
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash';
    const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body)
    });
    const j = await r.json();
    if (!r.ok) {
      const m = (j.error && j.error.message) || '';
      return res.status(r.status === 429 ? 429 : 502).json({ error: r.status === 429 ? 'AI 사용량이 많아요. 1분 뒤 다시 시도하세요.' : 'AI 판독 실패: ' + m.slice(0, 120) });
    }
    const text = (j.candidates?.[0]?.content?.parts || []).map((p) => p.text || '').join('');
    let raw = {};
    try { raw = JSON.parse(text); } catch { raw = {}; }
    const data = {};
    FIELDS.forEach((k) => { const v = Number(raw[k]); data[k] = raw[k] != null && isFinite(v) && v > 0 ? v : null; });
    data.gender = raw.gender === 'M' || raw.gender === 'F' ? raw.gender : null;
    data.measured_at = typeof raw.measured_at === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw.measured_at) ? raw.measured_at : null;
    if (raw.seg && typeof raw.seg === 'object') {
      const seg = {};
      ['ra', 'la', 'tr', 'rl', 'll'].forEach((k) => { const v = Number(raw.seg[k]); if (raw.seg[k] != null && isFinite(v) && v >= 40 && v <= 200) seg[k] = v; });
      if (Object.keys(seg).length) data.seg = seg;
    }
    return res.status(200).json({ data });
  } catch (e) {
    return res.status(500).json({ error: '서버 오류: ' + e.message });
  }
}
