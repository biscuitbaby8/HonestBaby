// Groq（OpenAI互換API）の呼び出しとモデル選び。サーバー専用（APIキーを使うため route handler からだけ呼ぶ）。
//
// Groq はモデルを予告少なめで廃止する（2026-12 に qwen/qwen3.6-27b が消え、AI相談が無言で止まっていた）。
// モデル名を1つに決め打ちせず、/models で「今このキーで使えるもの」を確かめ、希望順の先頭を使う。
// 希望のどれも無いときは、条件に合うモデルを一覧から拾う。

const API = 'https://api.groq.com/openai/v1';

// 文章用：日本語がそこそこ書けて速いもの（上から順に試す）
const TEXT_PREFS = [
  'qwen/qwen3.8-27b',
  'qwen/qwen3-32b',
  'llama-3.3-70b-versatile',
  'openai/gpt-oss-120b',
  'openai/gpt-oss-20b',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'meta-llama/llama-4-scout-17b-16e-instruct',
];
// 画像を読めるもの
const VISION_PREFS = [
  'qwen/qwen3.8-27b',
  'meta-llama/llama-4-maverick-17b-128e-instruct',
  'meta-llama/llama-4-scout-17b-16e-instruct',
];
const VISION_HINT = /qwen3\.[5-9]|llama-4|vision|-vl|vl-|pixtral|gemma-3|maverick|scout/i;
const NOT_CHAT = /whisper|tts|guard|embed|playai|orpheus|compound|distil/i;

let cache = { at: 0, ids: null };

async function listModels(apiKey) {
  if (cache.ids && Date.now() - cache.at < 30 * 60 * 1000) return cache.ids;
  try {
    const r = await fetch(`${API}/models`, { headers: { Authorization: `Bearer ${apiKey}` } });
    if (!r.ok) return cache.ids || [];
    const data = await r.json();
    const ids = (data.data || []).filter((m) => m.active !== false).map((m) => m.id);
    cache = { at: Date.now(), ids };
    return ids;
  } catch {
    return cache.ids || [];
  }
}

export async function pickModel(apiKey, kind = 'text') {
  const ids = await listModels(apiKey);
  const prefs = kind === 'vision' ? VISION_PREFS : TEXT_PREFS;
  const hit = prefs.find((p) => ids.includes(p));
  if (hit) return hit;
  // 希望に無い新しい版の Qwen3.x（画像も読める）があればそれを使う
  const qwen = ids.filter((id) => /^qwen\/qwen3\.\d+-\d+b$/.test(id)).sort().pop();
  if (qwen) return qwen;
  const chat = ids.filter((id) => !NOT_CHAT.test(id));
  if (kind === 'vision') return chat.find((id) => VISION_HINT.test(id)) || null;
  return chat[0] || prefs[0];
}

// 1回の問い合わせ。失敗時は { error } を返す（例外を投げない）
export async function groqChat({ apiKey, kind = 'text', messages, maxTokens = 1024, temperature = 0.3, json = false }) {
  const model = await pickModel(apiKey, kind);
  if (!model) return { error: `no-model (available: ${(await listModels(apiKey)).join(',')})` };
  const body = { model, messages, max_tokens: maxTokens, temperature };
  if (json) body.response_format = { type: 'json_object' };
  // qwen3 は考えた過程を本文に混ぜることがあるので隠す
  if (/qwen3/.test(model)) { body.reasoning_format = 'hidden'; body.reasoning_effort = 'none'; }
  try {
    const r = await fetch(`${API}/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify(body),
    });
    const data = await r.json();
    if (!r.ok) {
      // モデルが消えた直後は一覧の記憶を捨てて次回取り直す
      if (r.status === 404 || /does not exist|decommissioned/i.test(data?.error?.message || '')) cache = { at: 0, ids: null };
      return { error: data?.error?.message || `status ${r.status}`, model };
    }
    const raw = data.choices?.[0]?.message?.content || '';
    return { text: raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim(), model };
  } catch (e) {
    return { error: e.message, model };
  }
}
