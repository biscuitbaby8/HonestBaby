// SNS宣伝画像 12/9 分（サイト紹介・実際の画面のスクショ）— ホーム → おむつ単価表 → 今日の底値
// 使い方: node ../shoot.cjs shots && node build.cjs
// 守ること: 商品写真（ショップ画像・パッケージのロゴ）が写る画面は使わない。Amazonの価格は載せない（サイト自体が載せていない）。
//          架空の体験談・「損してる」系の煽りは書かない。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const shot = (n) => 'file://' + path.join(DIR, 'shots', `${n}.png`);

const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--sage:#E9EFE6}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--navy);font-weight:900;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden}
.em{color:var(--orange)}
.hl{background:linear-gradient(transparent 62%,#FFD9B0 62%)}
.phone{position:absolute;background:#1E2630;border-radius:70px;padding:22px;box-shadow:0 30px 60px rgba(35,47,62,.25)}
.phone .scr{border-radius:50px;overflow:hidden;background:#fff}
.phone img{display:block;width:100%}
.chip{display:inline-block;background:var(--navy);color:#fff;border-radius:999px;padding:10px 26px;font-size:30px}
.note{position:absolute;background:var(--orange);color:var(--navy);border-radius:22px;padding:16px 24px;font-size:30px;line-height:1.35;box-shadow:0 10px 20px rgba(0,0,0,.15)}
.brand{font-size:30px;color:var(--green)}
`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
// 画面の下側が切れるスマホ（left, top, 幅）
const phone = (img, left, top, w) => `<div class="phone" style="left:${left}px;top:${top}px;width:${w}px"><div class="scr"><img src="${shot(img)}"></div></div>`;

const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-home': doc(IG.w, IG.h, `
    <div style="position:absolute;left:64px;top:60px;right:64px">
      <div class="brand">HonestBaby（オネストベビー）</div>
      <h1 style="font-size:92px;line-height:1.2;margin-top:14px">おむつ1枚いくら？<br><span class="hl">開いた瞬間</span>わかる。</h1>
    </div>
    ${phone('home', 170, 420, 740)}`),

  'ig-02-table': doc(IG.w, IG.h, `
    <div style="position:absolute;left:64px;top:56px;right:64px">
      <span class="chip">保存版</span>
      <h1 style="font-size:74px;line-height:1.25;margin-top:18px">おむつ1枚あたり、<br><span class="em">全銘柄×全サイズ</span>並べた</h1>
    </div>
    ${phone('omutsu', 150, 400, 780)}
    <div class="note" style="right:40px;top:350px;transform:rotate(3deg)">緑の枠＝そのサイズの最安</div>`, 'var(--sage)'),

  'ig-03-unit': doc(IG.w, IG.h, `
    <div style="position:absolute;left:64px;top:60px;right:64px">
      <h1 style="font-size:78px;line-height:1.25">ミルクは100g、<br>おしりふきは1枚。</h1>
      <p style="font-size:44px;margin-top:14px">ぜんぶ<span class="em">“単価”</span>で比べる。</p>
    </div>
    ${phone('home-bottom', 170, 430, 740)}
    <div style="position:absolute;left:0;right:0;bottom:0;background:var(--navy);color:#fff;padding:26px 0;text-align:center;font-size:36px">ログイン不要・プロフィールのリンクから</div>`),
};

const st = {
  'st-01-table': doc(1080, 1920, `
    <div style="position:absolute;left:64px;top:240px;right:64px">
      <span class="chip">保存版</span>
      <h1 style="font-size:80px;line-height:1.25;margin-top:20px">おむつ1枚あたり、<br><span class="em">全銘柄×全サイズ</span></h1>
    </div>
    ${phone('omutsu', 150, 600, 780)}
    <div class="note" style="right:48px;top:510px;transform:rotate(3deg)">緑の枠＝<br>そのサイズの最安</div>`, 'var(--sage)'),
};

const x = {
  'x-01-home-table': doc(1600, 900, `
    <div style="position:absolute;left:64px;top:70px;width:560px">
      <div class="brand">HonestBaby（オネストベビー）</div>
      <h1 style="font-size:60px;line-height:1.3;margin-top:14px">おむつ1枚いくら？<br><span class="hl">開いた瞬間</span><br>わかる。</h1>
      <p style="font-size:32px;line-height:1.55;margin-top:24px;color:var(--text)">楽天・Yahoo!を毎日比較。<br>1枚・100gあたりの最安。</p>
    </div>
    ${phone('home', 660, 60, 420)}
    ${phone('omutsu', 1120, 120, 420)}`),
};

(async () => {
  const htmlDir = path.join(DIR, 'html');
  const outDir = path.join(DIR, 'out');
  fs.mkdirSync(htmlDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const jobs = [
    ...Object.entries(ig).map(([k, v]) => [k, v, IG]),
    ...Object.entries(st).map(([k, v]) => [k, v, { w: 1080, h: 1920 }]),
    ...Object.entries(x).map(([k, v]) => [k, v, { w: 1600, h: 900 }]),
  ];
  const browser = await chromium.launch();
  for (const [name, html, size] of jobs) {
    const file = path.join(htmlDir, `${name}.html`);
    fs.writeFileSync(file, html);
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h } });
    await page.goto('file://' + file, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    await page.screenshot({ path: path.join(outDir, `${name}.png`) });
    console.log(`${name}.png ${size.w}x${size.h}`);
    await page.close();
  }
  await browser.close();
})();
