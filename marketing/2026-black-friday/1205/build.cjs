// SNS宣伝画像 12/5 分（Amazonブラックフライデー 2026）— お風呂まわり（ソープ詰め替え・保湿ローション）：図解（洗う → 保湿）→ 残り3日のカレンダー
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から出した単価・買いラインのみ）。ロゴ・商品写真は使わない。効能はうたわない（薬機法）。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const Y = jst.getUTCFullYear();
const DAYS_LEFT = Math.round((Date.UTC(Y, 11, 7) - Date.UTC(Y, jst.getUTCMonth(), jst.getUTCDate())) / 864e5);
const WD = ['日', '月', '火', '水', '木', '金', '土'];
const CAL = Array.from({ length: DAYS_LEFT + 1 }, (_, i) => {
  const t = new Date(Date.UTC(Y, jst.getUTCMonth(), jst.getUTCDate() + i));
  return { m: t.getUTCMonth() + 1, d: t.getUTCDate(), w: WD[t.getUTCDay()], last: i === DAYS_LEFT };
});

// ---------- データ ----------
const yen = (s) => (s.match(/¥[\d,]+(?!.*¥)/) || [''])[0];
const items = (id) => data.sections.find((s) => s.id === id).groups.map((g) => {
  const it = g.items[0];
  const p = it.packs[0];
  const [desc, total] = p.label.split('計');
  const [maker, ...rest] = g.title.split(' ');
  const u = it.sub.split('/')[0].replace(/¥(\d{4,})/, (m, n) => `¥${Number(n).toLocaleString()}`);
  return { maker, product: rest.join(' '), unit: u, total, buy: yen(p.buy) };
});
const soap = items('soap');
const lotion = items('hoshitsu');

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--aqua:#E6F0F2;--aqua2:#9CC3CB;--blush:#FBEDE6}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px;color:var(--navy)}
.logo{width:46px;height:46px;border-radius:14px;background:var(--navy);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
.step{position:relative;border-radius:30px;padding:24px 26px 18px}
.step .hd{display:flex;align-items:center;gap:16px;margin-bottom:10px}
.step .num{width:58px;height:58px;border-radius:50%;background:var(--navy);color:#fff;display:grid;place-items:center;font-size:30px;font-weight:900}
.step .tt{font-size:38px;font-weight:900;color:var(--navy)}
.step .tt small{font-size:24px;color:var(--sub);margin-left:10px}
.it{display:grid;grid-template-columns:1fr auto auto;gap:18px;align-items:center;background:#fff;border-radius:18px;padding:12px 20px;margin-top:10px}
.it .mk{font-size:21px;color:var(--sub)}.it .pd{font-size:27px;font-weight:900;color:var(--navy);line-height:1.25;word-break:auto-phrase}
.it .u{text-align:right;font-size:22px;color:var(--sub);line-height:1.2}.it .u b{display:block;font-size:30px;color:var(--green)}
.it .b{text-align:right;line-height:1.1}.it .b small{display:block;font-size:20px;color:var(--sub)}.it .b b{font-size:38px;color:var(--navy)}
.arrow{height:70px;display:flex;align-items:center;justify-content:center}
.arrow:before{content:"";width:0;height:0;border-left:34px solid transparent;border-right:34px solid transparent;border-top:40px solid var(--aqua2)}
.xs .it .u{display:none}.xs .it{grid-template-columns:1fr auto}
.cal{display:grid;gap:26px}
.day{display:grid;grid-template-columns:200px 1fr;background:#fff;border-radius:26px;overflow:hidden;border:3px solid var(--line)}
.day .dt{background:var(--aqua);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:18px 0;color:var(--navy)}
.day .dt b{font-size:84px;font-weight:900;line-height:1}.day .dt span{font-size:26px;margin-top:4px}
.day.last{border-color:var(--orange)}.day.last .dt{background:var(--orange)}
.day .tx{padding:34px 32px;display:flex;flex-direction:column;justify-content:center}
.day .tx b{font-size:42px;color:var(--navy);line-height:1.35}.day .tx span{word-break:auto-phrase;font-size:31px;line-height:1.5;margin-top:4px}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = `<div class="brand">${LOGO}HonestBaby</div>`;
const NOTE = `100mlあたり＝楽天・Yahoo!の今日の最安単価。買いライン＝その単価×同じ量（${ASOF}）。価格は変動します。※HonestBabyはAmazonの公式サイトではありません。`;
// お風呂の図（湯船・泡・ボトル。図形のみ）
const BATH = (w) => `<svg width="${w}" viewBox="0 0 600 300" xmlns="http://www.w3.org/2000/svg">
  <circle cx="190" cy="70" r="34" fill="#fff" stroke="#9CC3CB" stroke-width="6"/><circle cx="250" cy="44" r="22" fill="#fff" stroke="#9CC3CB" stroke-width="6"/><circle cx="292" cy="86" r="16" fill="#fff" stroke="#9CC3CB" stroke-width="6"/>
  <path d="M40 150h420v40a80 80 0 0 1-80 80H120a80 80 0 0 1-80-80z" fill="#E6F0F2" stroke="#232F3E" stroke-width="8"/>
  <rect x="24" y="136" width="452" height="22" rx="11" fill="#232F3E"/>
  <rect x="100" y="270" width="20" height="24" rx="6" fill="#232F3E"/><rect x="380" y="270" width="20" height="24" rx="6" fill="#232F3E"/>
  <rect x="500" y="120" width="70" height="150" rx="18" fill="#FBEDE6" stroke="#232F3E" stroke-width="8"/>
  <rect x="518" y="88" width="34" height="34" rx="6" fill="#FF9F43"/><rect x="545" y="94" width="38" height="12" rx="6" fill="#FF9F43"/>
</svg>`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const row = (r) => `<div class="it"><div><div class="mk">${r.maker}</div><div class="pd">${r.product}</div></div>
  <div class="u">100mlあたり<b>${r.unit}</b></div><div class="b"><small>${r.total}なら</small><b>${r.buy}</b></div></div>`;
const step = (n, t, sub, rows, bg) => `<div class="step" style="background:${bg}"><div class="hd"><div class="num">${n}</div><div class="tt">${t}<small>${sub}</small></div></div>${rows.map(row).join('')}</div>`;
const flow = () => `${step(1, '洗う', 'ベビーソープ（詰め替え）', soap, 'var(--aqua)')}<div class="arrow"></div>${step(2, '保湿', 'ベビーローション', lotion, 'var(--blush)')}`;
const TIPS = [
  ['買いラインをメモ', 'いつも使っているソープとローションの金額だけ控えておく'],
  ['カートと見比べる', 'Amazonの値段がメモより下なら、楽天・Yahoo!より安い'],
  ['最終日', '迷ったら、買いラインより下のものだけにしておく'],
];

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-bath': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <div style="font-size:34px;color:var(--green);margin-top:64px">ブラックフライデー あと${DAYS_LEFT}日</div>
    <h1 style="font-size:92px;font-weight:900;color:var(--navy);line-height:1.25;margin-top:12px">お風呂まわりも、<br><span class="em">いくらまで</span>なら<br>買い？</h1>
    <p style="font-size:34px;line-height:1.6;margin-top:26px">ソープの詰め替えと、お風呂あがりのローション。<br>地味に減るものを、まとめて出してみました。</p>
    <div style="margin-top:auto;display:flex;justify-content:center">${BATH(820)}</div>
    <div style="margin-top:16px;text-align:right;font-size:30px;font-weight:900;color:var(--navy)">洗う → 保湿 の順に →</div>
  </div>`),

  'ig-02-flow': doc(IG.w, IG.h, `
  <div style="padding:46px 52px 36px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:46px;font-weight:900;color:var(--navy);margin-top:14px">Amazonで<span class="em">この金額以下</span>なら買い</h2>
    <div style="margin-top:16px">${flow()}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-calendar': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:64px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:44px">セールは<span class="em">あと${DAYS_LEFT}日</span>。<br>週末の使いかた</h2>
    <div class="cal" style="margin-top:44px">${CAL.map((c, i) => `<div class="day ${c.last ? 'last' : ''}"><div class="dt"><b>${c.d}</b><span>${c.m}月・${c.w}</span></div>
      <div class="tx"><b>${(TIPS[i] || TIPS[TIPS.length - 1])[0]}</b><span>${(TIPS[i] || TIPS[TIPS.length - 1])[1]}</span></div></div>`).join('')}</div>
    <p style="font-size:30px;line-height:1.55;margin-top:auto">おむつ・ミルクの買いラインもプロフィールのリンクから</p>
  </div>`),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-flow': doc(1080, 1920, `
  <div style="padding:230px 52px 0;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h1 style="font-size:66px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:36px">お風呂まわり、<br><span class="em">いくらまで</span>なら買い？</h1>
    <div style="margin-top:26px">${flow()}</div>
    <div style="margin-top:36px;text-align:center;font-size:36px;font-weight:900;color:var(--navy)">ほかの日用品はここから ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-flow': doc(1600, 900, `
  <div class="xs" style="padding:40px 48px;height:100%;display:grid;grid-template-columns:380px 1fr 1fr;gap:28px">
    <div style="display:flex;flex-direction:column">
      ${BRAND}
      <div style="font-size:26px;color:var(--green);margin-top:40px">ブラックフライデー あと${DAYS_LEFT}日</div>
      <h1 style="font-size:52px;font-weight:900;color:var(--navy);line-height:1.35;margin-top:10px">お風呂まわり、<br><span class="em">いくらまで</span><br>なら買い？</h1>
      <div style="margin-top:24px">${BATH(330)}</div>
      <p class="foot" style="margin-top:auto;font-size:19px">${NOTE}</p>
    </div>
    <div style="display:flex;align-items:center">${step(1, '洗う', 'ソープ詰め替え', soap, 'var(--aqua)')}</div>
    <div style="display:flex;align-items:center">${step(2, '保湿', 'ローション', lotion, 'var(--blush)')}</div>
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
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・終了まであと${DAYS_LEFT}日）`);
  [...soap, ...lotion].forEach((r) => console.log(`  ${r.maker} ${r.product}: ${r.unit}/100ml ${r.total} ${r.buy}`));
})();
