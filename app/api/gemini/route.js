import { checkRateLimit } from '@/lib/rateLimit';
import { groqChat } from '@/src/lib/groq';

// AI相談（App.jsx）の文章生成。名前は昔の名残で gemini だが中身は Groq。
// モデルは src/lib/groq.js が「今使えるもの」から選ぶ（決め打ちすると廃止で止まる）。
export async function POST(request) {
  const limited = checkRateLimit(request, { limit: 10, windowMs: 60 * 1000, prefix: 'gemini' });
  if (limited) return limited;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) {
    return Response.json({ text: '', error: 'Groq API key not configured on server' }, { status: 200 });
  }

  let body = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }
  const { prompt } = body;
  if (!prompt || typeof prompt !== 'string') {
    return Response.json({ error: 'Missing prompt' }, { status: 400 });
  }
  if (prompt.length > 30000) {
    return Response.json({ error: 'Prompt too long' }, { status: 400 });
  }

  const r = await groqChat({ apiKey, messages: [{ role: 'user', content: prompt }], maxTokens: 1024, temperature: 0.3 });
  if (r.error) return Response.json({ text: '', error: r.error }, { status: 200 });
  return Response.json({ text: r.text }, { status: 200 });
}
