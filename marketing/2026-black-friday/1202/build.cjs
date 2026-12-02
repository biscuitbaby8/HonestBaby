// SNS宣伝画像 12/2 分（Amazonブラックフライデー 2026）— おしりふき：大きな数字のポスター → タイル格子 → カウントダウン
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から計算した買いライン・単価のみ）。ロゴ・商品写真は使わない。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const ITEM_COUNT = data.sections.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.items.length, 0), 0);
const ITEM_LABEL = `${Math.floor(ITEM_COUNT / 10) * 10}品目以上`;
const SALE_END = { m: 12, d: 7 }; // 本セール最終日
const DAYS_LEFT = Math.round((Date.UTC(jst.getUTCFullYear(), SALE_END.m - 1, SALE_END.d) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);

// ---------- データ ----------
const yen = (s) => (s.match(/¥[\d,]+(?!.*¥)/) || [''])[0];
const sec = data.sections.find((s) => s.id === 'oshirifuki');
if (!sec) throw new Error('oshirifuki not found');
const wipes = sec.groups.map((g) => {
  const it = g.items[0];
  const big = it.packs[it.packs.length - 1]; // まとめ買い（大きい方のパック）
  const [desc, total] = big.label.split('計');
  const words = g.title.split(' ');
  const maker = words[0];
  const product = words.slice(1).join(' ').replace(/^おしりふき\s*/, '').replace(/\s*おしりふき$/, '') || 'おしりふき';
  return { maker, product, unit: it.sub.split('/')[0], unitNum: Number(it.sub.replace(/[^\d.]/g, '').split('.').slice(0, 2).join('.')), desc, total, buy: yen(big.buy) };
}).sort((a, b) => a.unitNum - b.unitNum);
const cheapest = wipes[0];

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--cream:#FFF1E2}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px;color:var(--navy)}
.logo{width:46px;height:46px;border-radius:14px;background:var(--navy);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:23px;color:var(--sub);line-height:1.5}
.tiles{display:grid;grid-template-columns:1fr 1fr 1fr;gap:14px}
.tile{background:#fff;border-radius:26px;padding:18px 20px;display:flex;flex-direction:column;border:3px solid var(--line)}
.tile .mk{font-size:22px;color:var(--sub)}
.tile .pd{font-size:26px;font-weight:900;color:var(--navy);line-height:1.25;min-height:65px}
.tile .big{font-size:62px;font-weight:900;color:var(--navy);line-height:1;margin-top:8px;letter-spacing:-.02em}
.tile .big small{font-size:24px;color:var(--sub);margin-left:4px}
.tile .bl{margin-top:10px;font-size:22px;color:var(--green);border-top:3px dotted var(--line);padding-top:10px}
.tile .bl b{font-size:32px;color:var(--navy)}
.tile.first{background:var(--navy);border-color:var(--navy)}
.tile.first .pd,.tile.first .big{color:#fff}.tile.first .mk,.tile.first .big small{color:#B9C2CE}
.tile.first .bl{color:#C9D6C6;border-color:#3B4A5D}.tile.first .bl b{color:var(--orange)}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = (c = 'var(--navy)') => `<div class="brand" style="color:${c}">${LOGO}HonestBaby</div>`;
const NOTE = `楽天・Yahoo!の今日の最安単価から計算（${ASOF}）。価格は変動します。送料別の出品は送料を含みません。※HonestBabyはAmazonの公式サイトではありません。`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const tile = (r, i) => `<div class="tile ${i === 0 ? 'first' : ''}">
  <div class="mk">${r.maker}</div><div class="pd">${r.product}</div>
  <div class="big">${r.unit}<small>/枚</small></div>
  <div class="bl">まとめ買い ${r.total}<br><b>${r.buy}</b> 以下なら買い</div></div>`;
// 大きな数字ポスター（Instagram 1枚目・ストーリーズで共用）
const poster = (h, pad) => `
  <div style="padding:${pad};height:100%;display:flex;flex-direction:column;color:var(--navy)">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND()}<div style="font-size:26px">${ASOF}</div></div>
    <div style="font-size:40px;margin-top:${h > 1500 ? 140 : 60}px;line-height:1.5">Amazonブラックフライデー<br><b style="font-size:64px;font-weight:900">おしりふき、1枚</b></div>
    <div style="font-size:${h > 1500 ? 400 : 330}px;font-weight:900;line-height:.95;letter-spacing:-.05em;margin-top:10px">${cheapest.unit}</div>
    <div style="font-size:60px;font-weight:900;line-height:1.35;margin-top:24px">より高ければ、<br><span style="background:var(--navy);color:var(--orange);padding:0 14px;border-radius:12px">見送りでOK</span></div>
    <p style="font-size:${h > 1500 ? 36 : 32}px;margin-top:${h > 1500 ? '60px' : 'auto'};line-height:1.6">今日の1枚あたり最安：${cheapest.maker} ${cheapest.product}<br>（楽天・Yahoo!の最安値から計算）<br>Amazonの値段 ÷ 枚数 と比べてね。</p>`;

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-bignumber': doc(IG.w, IG.h, `${poster(1350, '56px 64px 52px')}
    <div style="margin-top:28px;display:flex;justify-content:flex-end"><div style="background:var(--navy);color:#fff;border-radius:999px;padding:16px 34px;font-size:32px;font-weight:900">7銘柄の単価 →</div></div>
  </div>`, 'var(--orange)'),

  'ig-02-tiles': doc(IG.w, IG.h, `
  <div style="padding:52px 56px 44px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND()}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:52px;font-weight:900;color:var(--navy);margin-top:22px">おしりふき <span class="em">1枚あたり</span>安い順</h2>
    <div class="tiles" style="margin-top:22px">
      ${wipes.map(tile).join('')}
      <div class="tile" style="grid-column:span 2;background:var(--cream);border-color:var(--cream);justify-content:center">
        <div style="font-size:30px;font-weight:900;color:var(--navy);line-height:1.5">比べかた</div>
        <div style="font-size:28px;line-height:1.55;margin-top:6px">Amazonの値段 ÷ 枚数 が<br>左の単価以下なら<b class="em">買い</b></div>
      </div>
    </div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-countdown': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;align-items:center;text-align:center;color:#fff">
    <div style="align-self:stretch;display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:#B9C2CE">${ASOF}</div></div>
    <div style="font-size:44px;margin-top:80px">Amazonブラックフライデー 終了まで</div>
    <div style="display:flex;align-items:flex-end;gap:10px;margin-top:10px"><span style="font-size:400px;font-weight:900;line-height:.9;color:var(--orange)">${DAYS_LEFT}</span><span style="font-size:110px;font-weight:900;margin-bottom:30px">日</span></div>
    <div style="font-size:34px;color:#B9C2CE">${SALE_END.m}/${SALE_END.d}まで</div>
    <p style="font-size:40px;font-weight:900;line-height:1.5;margin-top:56px">おむつ・ミルク・おしりふき<br>ベビーカーまで全${ITEM_LABEL}の<br><span class="em">「この金額以下なら買い」</span></p>
    <div style="margin-top:auto;background:var(--orange);color:var(--navy);border-radius:999px;padding:26px 56px;font-size:42px;font-weight:900">プロフィールのリンクから ↗</div>
  </div>`, 'var(--navy)'),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-bignumber': doc(1080, 1920, `${poster(1920, '230px 64px 0')}
    <div style="margin-top:40px;font-size:38px;font-weight:900">7銘柄の単価はここから ↓</div>
  </div>`, 'var(--orange)'),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-tiles': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:400px 1fr;gap:36px">
    <div style="display:flex;flex-direction:column">
      ${BRAND()}
      <div style="font-size:30px;margin-top:40px;color:var(--navy)">Amazonブラックフライデー</div>
      <h1 style="font-size:58px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:8px">おしりふき<br><span class="em">1枚あたり</span><br>安い順</h1>
      <p style="font-size:26px;line-height:1.55;margin-top:24px">Amazonの値段 ÷ 枚数 が単価以下なら買い。終了まであと${DAYS_LEFT}日（${SALE_END.m}/${SALE_END.d}まで）。</p>
      <p class="foot" style="margin-top:auto;font-size:20px">${NOTE}</p>
    </div>
    <div class="tiles" style="grid-template-columns:1fr 1fr 1fr;gap:12px;align-content:center">${wipes.slice(0, 6).map(tile).join('').replace(/class="tile/g, 'style="padding:14px 20px" class="tile')}</div>
  </div>`),
};

// ---------- 書き出し・撮影 ----------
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
  const only = process.argv[2];
  const browser = await chromium.launch();
  for (const [name, html, size] of jobs) {
    if (only && !name.startsWith(only)) continue;
    const file = path.join(htmlDir, `${name}.html`);
    fs.writeFileSync(file, html);
    const page = await browser.newPage({ viewport: { width: size.w, height: size.h }, deviceScaleFactor: 1 });
    await page.goto('file://' + file, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(800);
    const overflow = await page.evaluate(() => {
      const p = document.querySelector('.page');
      return [...p.querySelectorAll('*')].some((el) => el.getBoundingClientRect().bottom > p.clientHeight + 1 || el.getBoundingClientRect().right > p.clientWidth + 1);
    });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: size.w, height: size.h } });
    console.log(`${name}.png ${size.w}x${size.h}${overflow ? '  ⚠ はみ出しあり' : ''}`);
    await page.close();
  }
  await browser.close();
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${ITEM_COUNT}品目・終了まであと${DAYS_LEFT}日）`);
})();
