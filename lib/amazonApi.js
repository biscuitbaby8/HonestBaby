// Amazon Creators API（PA-API 5.0の後継）の利用資格の確認。サーバー専用。
//
// Amazon の価格は載せない・保存しない（アソシエイト規約 参加要件2(b)、docs/staples.md）。
// ここでは「資格が付いたか」だけを確かめ、価格や商品は返さない。
// 以前は資格が付いた時点で価格の表示と記録が自動で始まる作りだったが、取得時刻や注意書きが無いため 2026-12-23 に外した。
// 資格の条件：承認済みアソシエイト + 直近30日間に発送済みの注文10件以上。
//
// 環境変数:
//   AMZ_CREATORS_CLIENT_ID / AMZ_CREATORS_CLIENT_SECRET（Associate Centralで発行）
//   任意: AMZ_CREATORS_TOKEN_URL / AMZ_CREATORS_API_BASE（既定は日本向け）

const CLIENT_ID = process.env.AMZ_CREATORS_CLIENT_ID;
const CLIENT_SECRET = process.env.AMZ_CREATORS_CLIENT_SECRET;
const PARTNER_TAG = process.env.NEXT_PUBLIC_AMAZON_TAG || 'honestbaby-22';
// 極東リージョン（日本のアソシエイトアカウント）のLWAトークンエンドポイント
const TOKEN_URL = process.env.AMZ_CREATORS_TOKEN_URL || 'https://api.amazon.co.jp/auth/o2/token';
const API_BASE = process.env.AMZ_CREATORS_API_BASE || 'https://creatorsapi.amazon';
const MARKETPLACE = 'www.amazon.co.jp';

export function isAmazonApiConfigured() {
  return !!(CLIENT_ID && CLIENT_SECRET);
}

// キー設定と利用資格の診断（/api/amazon から呼ぶ）。
// どの段階まで成功したかを真偽値・件数・HTTPステータスだけで返す（秘密情報は返さない）。
// 資格未達(401/403)とキー誤り(トークン401)を切り分けられるようにするのが目的。
export async function diagnoseAmazonApi(keyword = 'diaper') {
  const out = {
    configured: isAmazonApiConfigured(),
    tokenOk: false,
    tokenStatus: null,
    itemsOk: false,
    itemsStatus: null,
    eligible: false,
    itemCount: 0,
  };
  if (!out.configured) return out;

  let token;
  try {
    const body = new URLSearchParams({
      grant_type: 'client_credentials',
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      scope: 'creatorsapi::default',
    });
    const res = await fetch(TOKEN_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
      signal: AbortSignal.timeout(5000),
    });
    out.tokenStatus = res.status;
    if (!res.ok) return out; // トークン失敗＝キーの値が誤り or リージョン不一致
    const data = await res.json();
    token = data.access_token;
    out.tokenOk = true;
  } catch (e) {
    out.tokenStatus = e?.name === 'TimeoutError' ? 'timeout' : 'error';
    return out;
  }

  try {
    const res = await fetch(`${API_BASE}/catalog/v1/searchItems`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
        'x-marketplace': MARKETPLACE,
      },
      body: JSON.stringify({
        keywords: keyword,
        searchIndex: 'All',
        itemCount: 1,
        partnerTag: PARTNER_TAG,
        partnerType: 'Associates',
        marketplace: MARKETPLACE,
        resources: ['itemInfo.title'], // 価格は取らない
      }),
      signal: AbortSignal.timeout(6000),
    });
    out.itemsStatus = res.status;
    if (res.ok) {
      const data = await res.json();
      out.itemsOk = true;
      out.eligible = true;
      out.itemCount = (data?.searchResult?.items || data?.itemsResult?.items || data?.items || []).length;
    } else {
      // 非2xxはAmazonのエラー本文を診断に含める（400の原因＝リクエスト形式か資格かを切り分ける）
      out.itemsError = (await res.text().catch(() => '')).slice(0, 1500);
    }
  } catch (e) {
    out.itemsStatus = e?.name === 'TimeoutError' ? 'timeout' : 'error';
  }
  return out;
}
