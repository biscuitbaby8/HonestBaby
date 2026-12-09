// 本番サイトをスマホ1画面ずつ撮影する（SNS用の素材）。使い方: node shoot.cjs <出力フォルダ>
// 守ること: 商品写真（ショップの画像・パッケージのロゴ）が写る場所は使わない。告知バー・Cookie同意は閉じてから撮る。
const { chromium } = require('playwright');
const OUT = process.argv[2];
// [名前, パス, 画面の一番上に合わせる見出しの文字（なければ先頭）]
const SHOTS = [
  ['home', '/', null],
  ['home-bottom', '/', '今日の底値'],
  ['omutsu', '/omutsu', 'テープタイプ'],
  ['omutsu-pants', '/omutsu', 'パンツタイプ'],
  ['christmas', '/christmas', null],
];
(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, locale: 'ja-JP',
    userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
  });
  await ctx.addInitScript(() => { try { localStorage.setItem('honestBabyCookieConsent', '1'); } catch {} });
  const p = await ctx.newPage();
  for (const [name, path, anchor] of SHOTS) {
    await p.goto('https://honestbaby-care.com' + path, { waitUntil: 'load', timeout: 60000 });
    await p.waitForTimeout(3500);
    const close = p.getByRole('button', { name: '閉じる' });
    if (await close.count()) { await close.first().click().catch(() => {}); await p.waitForTimeout(500); }
    if (anchor) {
      await p.evaluate((t) => {
        const el = [...document.querySelectorAll('h2,h3')].find((e) => e.textContent.includes(t));
        if (el) window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY - 70);
      }, anchor);
      await p.waitForTimeout(1200);
    }
    await p.screenshot({ path: `${OUT}/${name}.png` });
    console.log('shot', name);
  }
  await b.close();
})();
