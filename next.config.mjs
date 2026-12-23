import withPWAInit from '@ducanh2912/next-pwa';

const withPWA = withPWAInit({
  dest: 'public',
  register: true,
  cacheOnFrontEndNav: true,
  // worker/index.js の Web Push ハンドラを自動生成 SW に取り込む
  customWorkerDir: 'worker',
  disable: process.env.NODE_ENV === 'development',
  // 起動を速くする（2026-12-13。docs/site-quality.md「起動の速さ」）
  // ・ページは3秒待って返事が無ければ保存済みを出す（既定は待ち続けるので、電波が弱いと起動が遅かった）
  // ・start-url の特別扱いをやめ、"/" も下の pages の規則に乗せる
  // ・JS を丸ごと先に保存しない。デプロイのたびに約540KBを取り直して、表示と回線を取り合っていた。
  //   JS は開いたページで使った分だけ next-static-js-assets（CacheFirst）に保存される
  dynamicStartUrl: false,
  // "/" の HTML を先に保存すると、ビルド時の古いホームが出続ける。保存はページの規則（3秒で切り替え）に任せる
  cacheStartUrl: false,
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    exclude: [/\/_next\/static\/.*(?<!\.p)\.woff2/, /\.map$/, /^manifest.*\.js$/, /(^|\/)static\/chunks\/.*\.js$/],
    runtimeCaching: [
      {
        // 自前の規則は既定より先に当たるので、対象をページの取得だけに絞る（JS・画像は既定の規則に任せる）
        urlPattern: ({ request, url: { pathname }, sameOrigin }) => request.headers.get('RSC') === '1' && request.headers.get('Next-Router-Prefetch') !== '1' && sameOrigin && !pathname.startsWith('/api/'),
        handler: 'NetworkFirst',
        options: { cacheName: 'pages-rsc', expiration: { maxEntries: 32, maxAgeSeconds: 86400 }, networkTimeoutSeconds: 3 },
      },
      {
        urlPattern: ({ request, url: { pathname }, sameOrigin }) => request.mode === 'navigate' && sameOrigin && !pathname.startsWith('/api/'),
        handler: 'NetworkFirst',
        options: { cacheName: 'pages', expiration: { maxEntries: 32, maxAgeSeconds: 86400 }, networkTimeoutSeconds: 3 },
      },
    ],
  },
});

// GA4・ValueCommerce（アフィリエイト）のインラインスクリプトを使っているため
// script-src/style-src は 'unsafe-inline' を許可しつつ、それ以外の経路
// (object-src, base-uri, form-action, frame-ancestors 等)を締める方針。
const csp = [
  "default-src 'self'",
  // ValueCommerce の AutoMyLink は aml から dalc / pti など別サブドメインのスクリプトを
  // 追加で読み込む。aml だけ許可していたため後続がブロックされ、リンクの
  // アフィリエイト変換が動いていなかった（実ブラウザで確認）。
  "script-src 'self' 'unsafe-inline' https://www.googletagmanager.com https://*.valuecommerce.com",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: https:",
  "font-src 'self' data:",
  // GA4 は計測の送信先に www.google.com/g/collect や analytics.google.com、
  // doubleclick を使うことがある（Googleの公式CSPガイドに記載）。google-analytics.com
  // だけ許可していたため、送信がブロックされて計測が欠けていた。
  "connect-src 'self' https://*.supabase.co https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://www.google.com https://www.google.co.jp https://*.g.doubleclick.net https://*.valuecommerce.com",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  "worker-src 'self'",
  "manifest-src 'self'",
  'upgrade-insecure-requests',
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: csp },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
];

const CDN_PAGES = ['/product/:path*', '/category/:path*', '/brand/:path+'];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // バンドルせず Node ランタイムで読み込む（独自のモジュール解決を持つパッケージ）
  serverExternalPackages: ['web-push'],
  images: {
    // 楽天・Yahoo・Amazon 等の外部商品画像を許可
    remotePatterns: [{ protocol: 'https', hostname: '**' }],
  },
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // OGP/Twitterカード用の動的画像ルートは「ページ」ではないため、
      // 検索結果に載せない（Search Console の
      // 「クロール済み - インデックス未登録」に画像URLが積み上がるのを防ぐ）。
      // クロール自体は許可したままなので、SNSのカード表示には影響しない。
      { source: '/opengraph-image', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      { source: '/twitter-image', headers: [{ key: 'X-Robots-Tag', value: 'noindex' }] },
      // 商品・カテゴリ・ブランドのページは ISR にせず（ISR Writes 対策）、開くたびに作って Vercel の CDN に24時間置く。
      // 期限切れのあと1日は古いものを返しつつ裏で1回作り直し、それより古ければその場で作り直す
      // （以前は7日で、めったに開かれないページに1週間前の価格が出ることがあった。作り直しの回数は変わらない）。
      // CDNキャッシュは ISR Writes に数えられない。デプロイ時に自動で消える。
      // ブラウザや他のCDN向けの Cache-Control は変えない（Vercel専用ヘッダー）。
      ...CDN_PAGES.map((source) => ({
        source,
        headers: [{ key: 'Vercel-CDN-Cache-Control', value: 'max-age=86400, stale-while-revalidate=86400' }],
      })),
    ];
  },
};

export default withPWA(nextConfig);
