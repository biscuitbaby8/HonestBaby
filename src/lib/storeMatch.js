// 店頭で撮った商品と「まったく同じ商品・同じ容量・1個売り」のネット出品だけを選ぶ照合。
// サーバー（/api/store-search）とテストの両方から使う。ルールを変えたら docs/store-scan.md も直す。

// 全角→半角・小文字・記号と空白を除いた比較用の文字列
export function compact(s) {
  return String(s || '')
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[\s・、。,.'"’`()（）［］\[\]【】「」『』〈〉《》<>/／\\|｜!！?？:：;；~〜\-_+＋*＊#＃&＆]/g, '');
}

const UNITS = { g: 'g', グラム: 'g', kg: 'kg', ml: 'ml', ミリリットル: 'ml', l: 'l', リットル: 'l', 枚: '枚', 個: '個', 本: '本', 包: '包', 袋: '袋', 粒: '粒', 錠: '錠', 回分: '回分', 食: '食' };

// 「60g」「200ml」「64枚」などの容量を {n, unit} にする
export function parseVolume(s) {
  const t = String(s || '').normalize('NFKC').toLowerCase().replace(/\s/g, '');
  const m = t.match(/(\d+(?:\.\d+)?)(kg|g|グラム|ml|ミリリットル|l|リットル|枚|個|本|包|袋|粒|錠|回分|食)/);
  if (!m) return null;
  return { n: Number(m[1]), unit: UNITS[m[2]] || m[2] };
}

// 1個の中に何個入っているか（「80g×2」＝2トレー入りで1個。店頭の値札もこの1個の値段）
export function innerCount(volume) {
  const t = String(volume || '').normalize('NFKC').replace(/\s/g, '');
  const m = t.match(/\d+(?:\.\d+)?(?:kg|g|グラム|ml|l|枚|個|本|包|袋|粒|錠|食)[x×✕*]([2-9]|[1-9]\d)(?!\d)/i) || t.match(/([2-9]|[1-9]\d)(?:個|袋|食|本|パック)入/);
  return m ? Number(m[1]) : 1;
}

// 出品名から「1個の中身（80g×2・2個入り）」の書き方を消す。まとめ売りの判定がこれを数えないように
function stripInner(text, vol, inner) {
  if (!vol || inner < 2) return text;
  return String(text)
    .replace(new RegExp(`(${vol.n}\\s*(?:g|グラム|ml|${vol.unit})[^\\d×x✕]{0,3})[x×✕*]\\s*${inner}(?!\\d)\\s*(?:個|袋|食|本|パック|p|コ)?\\s*(?:入り?)?`, 'gi'), '$1 ')
    .replace(new RegExp(`(?<![\\d.])${inner}\\s*(?:個|袋|食|本|パック|コ)\\s*入り?`, 'g'), ' ');
}

// 出品名に、同じ単位で別の数量が書かれているか（「60g/120g」「80g×2」など）
function volumesIn(name, unit) {
  const t = String(name).normalize('NFKC').toLowerCase().replace(/\s/g, '');
  const re = unit === 'g' ? /(\d+(?:\.\d+)?)(?:g|グラム)(?![a-z])/g
    : unit === 'ml' ? /(\d+(?:\.\d+)?)(?:ml|ミリリットル)/g
      : new RegExp(`(\\d+(?:\\.\\d+)?)${unit}`, 'g');
  return [...t.matchAll(re)].map((x) => Number(x[1]));
}

// まとめ売り・セット・中古などの「1個の新品」ではない出品
const NOT_SINGLE = /レンタル|リース|中古|USED|used品|セット|まとめ買い|まとめ売り|ケース販売|ケース売り|箱買い|詰め合わせ|詰合せ|よりどり|選べる|福袋|お試し|サンプル|試供|中古|訳あり|わけあり|アウトレット|ふるさと納税|代引不可で同梱/;
const MULTI = /(?:[x×✕]\s*([2-9]|[1-9]\d)(?!\d)\s*(?:個|袋|箱|本|缶|パック|p|セット|コ)?)|(?:(?<![\d.])([2-9]|[1-9]\d)\s*(?:個|袋|箱|缶|パック|コ)(?:セット|入り|組)?)/i;

// 付属品・替えの部品を示す語（compact 済みの形で比べる）
const ACCESSORY = ['対応', '専用', 'カバー', 'シーツ', 'マットレス', 'マット', '敷きふとん', '敷布団', 'ふとん', '布団', 'パーツ', '部品', '交換用', '取替', '替え', 'スペア', '収納ケース', 'アタッチメント', 'オプション', 'レインカバー', 'ベルトカバー', 'よだれパッド'];

// 店頭の商品名を「必ず含む語」に分ける。2文字以上の語だけを使う（1文字はノイズが多い）
export function coreTokens(name) {
  return String(name || '')
    .normalize('NFKC')
    .split(/[\s・、,／/]+/)
    .map(compact)
    .filter((w) => w.length >= 2);
}

// おむつ等のサイズ表記。1文字の S/M/L は語の一部（SALE 等）と区別して読む
const SIZE_WORDS = [
  ['xbig', /(ビッグ|big)(サイズ)?より大|スーパービッグ|xxl/i],
  ['big', /ビッグ|big(?![a-z])|(?<![a-z])xl(?![a-z])/i],
  ['nb', /新生児/],
  ['s', /(?<![a-z0-9])s(?![a-z])/i],
  ['m', /(?<![a-z0-9])m(?![a-z])/i],
  ['l', /(?<![a-z0-9])l(?![a-z])/i],
];
function sizeOf(token) {
  const t = String(token).normalize('NFKC').toLowerCase().replace(/サイズ|用$/g, '');
  const map = { 新生児: 'nb', nb: 'nb', s: 's', m: 'm', l: 'l', xl: 'big', ビッグ: 'big', big: 'big', ビッグより大きい: 'xbig' };
  return map[t] || null;
}
function sizesIn(name) {
  let n = String(name).normalize('NFKC').replace(/\d+(\.\d+)?\s*(ml|l|g|kg)(?![a-z])/gi, ' ');
  const found = new Set();
  for (const [key, re] of SIZE_WORDS) {
    if (re.test(n)) { found.add(key); if (key === 'xbig') n = n.replace(/(ビッグ|big)(サイズ)?より大(きい)?|スーパービッグ|xxl/gi, ' '); }
  }
  return [...found];
}

// 出品が同じ商品か。理由つきで返す（テストで外れた理由を見るため）
// variant は「テープ 新生児」「りんご味」のような種類。サイズの語はサイズとして照合し、それ以外は含むかを見る
export function matchListing({ name, volume, variant, maker }, listingName) {
  const L = compact(listingName);
  let raw = String(listingName || '').normalize('NFKC');
  const tokens = coreTokens(name);
  if (!tokens.length) return { ok: false, why: 'no-name' };
  for (const w of tokens) if (!L.includes(w)) return { ok: false, why: `missing:${w}` };
  // 本体の名前を「〜対応」「〜専用」として含む付属品（ココネル エアー対応の敷きふとん・シーツなど）を外す。
  // その語が店頭の商品名・種類にも入っているとき（ベビー布団そのものを撮ったとき等）は外さない
  const own = compact(`${name} ${variant || ''}`);
  const acc = ACCESSORY.find((w) => L.includes(w) && !own.includes(w));
  if (acc) return { ok: false, why: `accessory:${acc}` };
  // 「エアー」のような短い名前だけだと別の物（エアー枕など）にも当たる。短いときはメーカー名も出品名に入っていることを求める
  if (compact(name).length <= 4 && compact(maker).length >= 2 && !coreTokens(maker).some((w) => L.includes(w))) {
    return { ok: false, why: 'short-name-needs-maker' };
  }
  const vparts = String(variant || '').normalize('NFKC').split(/[\s・、,／/]+/).filter(Boolean);
  for (const v of vparts) {
    const size = sizeOf(v);
    if (size) {
      const got = sizesIn(raw);
      if (got.length !== 1 || got[0] !== size) return { ok: false, why: `size:${size}` };
    } else if (compact(v).length >= 2 && !L.includes(compact(v))) {
      return { ok: false, why: `variant:${v}` };
    }
  }
  if (NOT_SINGLE.test(raw)) return { ok: false, why: 'not-single' };
  const vol0 = parseVolume(volume);
  raw = stripInner(raw, vol0, innerCount(volume));
  const vol = vol0;
  if (vol) {
    const nums = volumesIn(raw, vol.unit);
    if (!nums.includes(vol.n)) return { ok: false, why: 'volume-missing' };
    if (nums.some((n) => n !== vol.n)) return { ok: false, why: 'other-volume' };
    // 「60g×3」のように容量のすぐ後ろへ掛け算が続く出品はまとめ売り
    const after = new RegExp(`${vol.n}(?:g|ml|${vol.unit})\\s*[x×✕]\\s*([2-9]|[1-9]\\d)`, 'i');
    if (after.test(raw.replace(/\s/g, ''))) return { ok: false, why: 'multi' };
  }
  if (MULTI.test(raw)) return { ok: false, why: 'multi' };
  return { ok: true };
}

// JAN（13桁/8桁）の検査数字が合っているか。写真から読んだ数字の読み違いを弾く
export function validJan(code) {
  const s = String(code || '').replace(/\D/g, '');
  if (s.length !== 13 && s.length !== 8) return false;
  const d = s.split('').map(Number);
  const check = d.pop();
  const sum = d.reverse().reduce((a, n, i) => a + n * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === check;
}

// ---- まとめ買い（「まとめ買いも含める」をオンにしたとき） ----
// 同じ商品・同じ容量が K 個まとまった出品だけを拾い、1個あたりの値段で比べる。
// 中身が混ざる詰め合わせ・選べる・アソートや、個数が読めない／食い違う出品は外す（1個あたりを出せないため）。
const BULK_NG = /レンタル|リース|中古|USED|詰め合わせ|詰合せ|よりどり|選べる|選り取り|アソート|各種|組み合わせ|組合せ|福袋|お試し|サンプル|試供|中古|訳あり|わけあり|アウトレット|ふるさと納税|定期便/;

// 出品名から「何個まとめか」を読む。読み方が2通り以上あって食い違うときは null
export function parsePacks(listingName, vol) {
  // 空白は消さずに1つへまとめる（「60g×2 3個」を「×23」と読まないため）
  const t = String(listingName || '').normalize('NFKC').replace(/\s+/g, ' ');
  const found = new Set();
  const add = (k) => { const n = Number(k); if (n >= 2 && n <= 48) found.add(n); };
  if (vol) {
    for (const m of t.matchAll(new RegExp(`${vol.n}(?:g|グラム|ml|${vol.unit}) ?[x×✕*] ?([1-9]\\d?)(?!\\d)`, 'gi'))) add(m[1]);
  }
  for (const m of t.matchAll(/[x×✕] ?([1-9]\d?)(?![\d.])(?:個|袋|箱|本|缶|パック|p|コ|セット)?/gi)) add(m[1]);
  for (const m of t.matchAll(/(?<![\d.x×✕])([1-9]\d?) ?(?:個|袋|箱|缶|パック|コ)(?:セット|入り|組|まとめ)?/g)) add(m[1]);
  if (found.size !== 1) return null;
  return [...found][0];
}

export function matchBulk({ name, volume, variant, maker }, listingName) {
  const raw = String(listingName || '').normalize('NFKC');
  // 容量が分からないと「何個まとめか」の読み違いを確かめられない（エアー枕22個をベビーベッドと取り違えた、2026-12-13）
  if (!parseVolume(volume)) return { ok: false, why: 'bulk-needs-volume' };
  // 商品名・種類の照合は1個売りと同じルール（容量・まとめ売りの判定だけを差し替える）
  const base = matchListing({ name, variant, maker, volume: '' }, listingName.replace(/セット|まとめ買い|まとめ売り|ケース販売|ケース売り|箱買い|[x×✕]\s*\d+|\d+\s*(?:個|袋|箱|缶|パック|コ)/g, ' '));
  if (!base.ok) return base;
  if (BULK_NG.test(raw)) return { ok: false, why: 'bulk-ng' };
  const vol = parseVolume(volume);
  const inner = innerCount(volume);
  const stripped = stripInner(raw, vol, inner);
  let packs = parsePacks(stripped, vol);
  if (inner > 1 && vol) {
    // 「80g×4」は2トレー入り（80g×2）が2個分。トレーの数で書かれていたら1個の中身で割る
    const tray = raw.match(new RegExp(`${vol.n}\\s?(?:g|グラム|ml|${vol.unit})\\s?[x×✕*]\\s?([1-9]\\d?)(?![\\d.])`, 'i'));
    if (tray && Number(tray[1]) !== inner) {
      const n = Number(tray[1]);
      if (n % inner !== 0) return { ok: false, why: 'packs-unknown' };
      packs = n / inner;
      if (packs < 2) return { ok: false, why: 'packs-unknown' };
    }
  }
  if (!packs) return { ok: false, why: 'packs-unknown' };
  if (vol) {
    const nums = volumesIn(raw, vol.unit);
    if (!nums.includes(vol.n)) return { ok: false, why: 'volume-missing' };
    // 別の数量は「合計量（60g×3＝180g）」のときだけ許す
    if (nums.some((n) => n !== vol.n && Math.abs(n - vol.n * packs) > 0.01)) return { ok: false, why: 'other-volume' };
  }
  return { ok: true, packs };
}

