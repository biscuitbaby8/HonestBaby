import { createHmac, timingSafeEqual } from 'node:crypto';

// 検索API（/api/rakuten・/api/yahoo）が返した出品に、サーバーだけが作れる署名を付ける。
// 取り込みAPI（/api/ingest-product）は署名が合う出品だけを保存するので、
// ブラウザ側で商品名・価格・評価などを書き換えたものはDBに入らない。
// 同じ出品をもう一度モールに問い合わせずに済むため、楽天・Yahoo!のAPI回数も増えない。

const MAX_AGE_MS = 2 * 60 * 60 * 1000; // 検索してから2時間以内だけ有効（古い価格の使い回しを防ぐ）

// サーバーにしか無い鍵から、この用途専用の鍵を作る（元の鍵は外に出ない）
function signingKey() {
  const base = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SERVICE_KEY || process.env.CRON_SECRET;
  return base ? createHmac('sha256', base).update('honestbaby:listing-signature:v1').digest() : null;
}

const payload = (l, ts) => JSON.stringify([
  ts, l.code, l.name, l.price, l.url, l.image, l.source, l.rating, l.reviews_count,
].map((v) => String(v ?? '')));

const mac = (key, l, ts) => createHmac('sha256', key).update(payload(l, ts)).digest('base64url');

/** 出品に付ける署名。鍵が無い・コードが無いときは null（取り込まれないだけで、検索には影響しない） */
export function signListing(listing, now = Date.now()) {
  const key = signingKey();
  if (!key || !listing?.code) return null;
  return `${now}.${mac(key, listing, now)}`;
}

/** 署名が正しく、期限内なら true */
export function verifyListing(listing, now = Date.now()) {
  const key = signingKey();
  if (!key || typeof listing?.sig !== 'string') return false;
  const m = /^(\d{13})\.([A-Za-z0-9_-]{43})$/.exec(listing.sig);
  if (!m) return false;
  const age = now - Number(m[1]);
  if (age < -60000 || age > MAX_AGE_MS) return false;
  return timingSafeEqual(Buffer.from(mac(key, listing, m[1])), Buffer.from(m[2]));
}
