import { checkRateLimit } from '@/lib/rateLimit';
import { groqChat } from '@/src/lib/groq';
import { buildChat, buildCurate, parseCurate } from '@/src/lib/aiPrompts';

// AI相談（App.jsx）の文章生成。名前は昔の名残で gemini だが中身は Groq。
// モデルは src/lib/groq.js が「今使えるもの」から選ぶ（決め打ちすると廃止で止まる）。
// 使いすぎ対策（docs/site-quality.md「AI相談の使いすぎ対策」）：
//   指示文はサーバー側で作る・自サイトの画面からだけ受ける・1人あたりの回数・文字数の上限。
export const maxDuration = 30;

const MAX_BODY = 16_000; // 商品20件＋質問で通常は5,000字ほど
const DAY = 24 * 60 * 60 * 1000;

// ブラウザは POST に必ず Origin を付ける。自サイトの画面以外からの呼び出しを断る
function isSameOrigin(request) {
  try {
    return new URL(request.headers.get('origin')).host === request.headers.get('host');
  } catch {
    return false;
  }
}

export async function POST(request) {
  if (!isSameOrigin(request)) return Response.json({ error: 'forbidden' }, { status: 403 });
  const limited = checkRateLimit(request, { limit: 8, windowMs: 60 * 1000, prefix: 'ai-min' })
    || checkRateLimit(request, { limit: 100, windowMs: DAY, prefix: 'ai-day' });
  if (limited) return limited;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Response.json({ error: 'AI相談は現在ご利用いただけません。' }, { status: 503 });

  let body;
  try {
    const raw = await request.text();
    if (raw.length > MAX_BODY) return Response.json({ error: '送信内容が長すぎます' }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: 'bad-request' }, { status: 400 });
  }

  const curate = body?.mode === 'curate';
  if (!curate && body?.mode !== 'chat') return Response.json({ error: 'bad-request' }, { status: 400 });
  const built = curate ? buildCurate(body) : buildChat(body);
  if (built.error) return Response.json({ error: built.error }, { status: 400 });

  const r = await groqChat({ apiKey, messages: built.messages, maxTokens: 1024, temperature: 0.3 });
  if (r.error) {
    // Groq のエラー文には組織IDが入ることがあるので、画面には返さずログにだけ残す
    console.error('[ai]', r.model, r.error);
    return Response.json({ error: 'AIが混み合っています。少し待ってからもう一度お試しください。' }, { status: 502 });
  }
  if (curate) return Response.json({ items: parseCurate(r.text, built.count) });
  return Response.json({ text: r.text });
}
