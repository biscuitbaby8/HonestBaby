import { checkRateLimit } from '@/lib/rateLimit';
import { groqChat } from '@/src/lib/groq';
import { validJan } from '@/src/lib/storeMatch';

// お店で撮った写真から「商品名・メーカー・容量・店頭価格」を読み取る（docs/store-scan.md）。
// 写真は読み取りに使うだけで、サーバーにもDBにも保存しない。
export const maxDuration = 30;
export const dynamic = 'force-dynamic';

const MAX_BYTES = 1_600_000; // 端末側で長辺1280pxのJPEGに縮めて送るので、通常は300KB前後

const PROMPT = `この写真は、日本のお店の棚で撮ったベビー用品（または日用品）と、その値札です。
写っている商品を1つ選び、次のJSONだけを返してください。説明文は不要です。
{
 "maker": "メーカー名（例: アップリカ、コンビ、明治。読めなければ空）",
 "name": "商品名。シリーズ名を省かず書く（例: ココネル エアー、おやさいきなこ、ほほえみ）。容量・対象月齢・宣伝文・味・サイズ・色は含めない",
 "variant": "同じ商品名の中の種類（例: テープ 新生児、パンツ Mサイズ、りんご味、AB。色名は入れない。無ければ空）",
 "volume": "内容量（例: 60g, 200ml, 64枚。読めなければ空）",
 "priceTaxIn": 税込価格の数字（値札に税込が書かれていればそれ。無ければ null）,
 "priceTaxEx": 本体価格（税抜）の数字（無ければ null）,
 "jan": "値札やパッケージのバーコード下の数字（13桁か8桁。読めなければ空）",
 "confidence": "high か low（商品名や値段がはっきり読めないときは low）"
}
値札の大きい数字は税抜の本体価格で、小さい数字が税込のことが多いです。値札が写っていないときは価格を null にしてください。
文字は推測で補わず、読めた文字だけを書いてください。`;

const str = (v, max = 80) => (typeof v === 'string' ? v.replace(/[<>\u0000-\u001f]/g, '').trim().slice(0, max) : '');
const yen = (v) => {
  const n = Number(String(v ?? '').replace(/[^\d.]/g, ''));
  return Number.isFinite(n) && n >= 10 && n <= 300000 ? Math.round(n) : null;
};

export async function POST(request) {
  // 写真の読み取りは1回ごとにAIを使うので、APIの濫用を防ぐ（1人1分に5回まで）
  const limited = checkRateLimit(request, { limit: 5, windowMs: 60 * 1000, prefix: 'store-scan' });
  if (limited) return limited;

  const apiKey = process.env.GROQ_API_KEY;
  if (!apiKey) return Response.json({ error: 'not-configured' }, { status: 503 });

  let body;
  try { body = await request.json(); } catch { return Response.json({ error: 'bad-request' }, { status: 400 }); }
  const image = typeof body?.image === 'string' ? body.image : '';
  if (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(image)) {
    return Response.json({ error: 'bad-image' }, { status: 400 });
  }
  if (image.length > MAX_BYTES * 1.37) return Response.json({ error: 'too-large' }, { status: 413 });

  const r = await groqChat({
    apiKey,
    kind: 'vision',
    json: true,
    maxTokens: 400,
    temperature: 0,
    messages: [{
      role: 'user',
      content: [
        { type: 'text', text: PROMPT },
        { type: 'image_url', image_url: { url: image } },
      ],
    }],
  });
  if (r.error) return Response.json({ error: 'ai-failed', detail: r.error.replace(/org_\w+/g, 'org').slice(0, 200), model: r.model }, { status: 502 });

  let j = {};
  try { j = JSON.parse(r.text.match(/\{[\s\S]*\}/)?.[0] || '{}'); } catch { j = {}; }

  const jan = str(j.jan, 20).replace(/\D/g, '');
  const result = {
    maker: str(j.maker, 40),
    name: str(j.name, 60),
    variant: str(j.variant, 30),
    volume: str(j.volume, 20),
    priceTaxIn: yen(j.priceTaxIn),
    priceTaxEx: yen(j.priceTaxEx),
    jan: validJan(jan) ? jan : '',
    confidence: j.confidence === 'high' ? 'high' : 'low',
    model: r.model,
  };
  if (!result.name) return Response.json({ error: 'not-found', ...result }, { status: 200 });
  return Response.json(result, { status: 200, headers: { 'Cache-Control': 'no-store' } });
}
