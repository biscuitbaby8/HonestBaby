// SNS宣伝画像 12/3 分（クリスマスプレゼント特設ページ /christmas）— 値札 → 予算別のおもちゃ棚 → 贈る前の安全メモ
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!のいまの最安のみ）。ロゴ・キャラクター画像・商品写真は使わない（商品名の文字のみ）。
// 品の選び方（好みで選ばない）: 予算3段（〜3千円／3千〜5千円／5千〜1万円）× 年齢3区分（0〜1歳／2〜3歳／4〜8歳・対象年齢の下限で分ける）で、
//                               辞書の並び（ページの表示順）で最初の品。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const DAYS_TO_XMAS = Math.round((Date.UTC(jst.getUTCFullYear(), 11, 25) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);
const COUNT = data.items.length;

const BUDGETS = [
  { label: '〜3千円', lo: 0, hi: 3000 },
  { label: '3千〜5千円', lo: 3000, hi: 5000 },
  { label: '5千〜1万円', lo: 5000, hi: 10000 },
];
const BANDS = [
  { label: '0〜1歳', keys: ['0', '6m', '1'] },
  { label: '2〜3歳', keys: ['2', '3'] },
  { label: '4〜8歳', keys: ['4', '6'] },
];
const shelves = BUDGETS.map((b) => ({
  ...b,
  items: BANDS.map((a) => {
    const it = data.items.find((x) => x.price && x.price > b.lo && x.price <= b.hi && a.keys.includes(x.ages[0]));
    return it ? { band: a.label, ...it, age: it.tags[0] || a.label } : null;
  }).filter(Boolean),
}));
const yen = (n) => `¥${Number(n).toLocaleString()}`;

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--deep:#2F4A2B;--green:#5E7259;--orange:#FF9F43;--navy:#232F3E;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--mint:#D9E4D5;--wood:#C9A67A;--wood2:#A9855A}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px}
.logo{width:46px;height:46px;border-radius:14px;background:var(--deep);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
.shelf{position:relative}
.shelf .lab{display:inline-block;background:var(--deep);color:#fff;font-size:28px;font-weight:900;border-radius:14px 14px 0 0;padding:6px 22px}
.shelf .row{display:grid;grid-template-columns:repeat(3,1fr);gap:14px;align-items:end;padding:0 12px}
.shelf .board{height:22px;background:linear-gradient(var(--wood),var(--wood2));border-radius:6px;box-shadow:0 8px 14px rgba(0,0,0,.10)}
.gift{position:relative;background:#fff;border:3px solid var(--line);border-bottom:none;border-radius:18px 18px 4px 4px;padding:30px 16px 14px;display:flex;flex-direction:column;justify-content:space-between;min-height:220px}
.gift:before{content:"";position:absolute;top:-3px;bottom:0;left:50%;width:12px;margin-left:-6px;background:rgba(255,159,67,.22)}
.gift:after{content:"";position:absolute;top:-20px;left:50%;width:40px;height:26px;margin-left:-20px;border:7px solid var(--orange);border-radius:50% 50% 0 0;border-bottom:none}
.gift .ag{position:relative;font-size:21px;color:var(--green);font-weight:900}
.gift .nm{position:relative;font-size:25px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:4px;word-break:auto-phrase}
.gift .pr{position:relative;font-size:36px;font-weight:900;color:var(--navy);margin-top:10px;line-height:1}
.gift .pr small{font-size:18px;color:var(--sub);margin-left:4px}
.tag{position:relative;background:var(--bg);color:var(--deep);border-radius:16px 16px 16px 16px;padding:26px 34px 26px 64px;font-size:54px;font-weight:900;box-shadow:0 10px 24px rgba(0,0,0,.18)}
.tag:before{content:"";position:absolute;left:24px;top:50%;width:20px;height:20px;margin-top:-10px;border-radius:50%;background:var(--deep)}
.card{background:#fff;border-radius:28px;padding:56px 52px;border:3px solid var(--line);position:relative}
.card:before{content:"";position:absolute;top:22px;right:28px;width:26px;height:26px;border-radius:50%;border:4px solid var(--mint)}
.pt{display:grid;grid-template-columns:72px 1fr;gap:20px;align-items:start}
.pt .n{width:72px;height:72px;border-radius:50%;background:var(--deep);color:#fff;display:grid;place-items:center;font-size:32px;font-weight:900}
.pt b{display:block;font-size:44px;color:var(--navy);line-height:1.4}
.pt span{display:block;font-size:32px;line-height:1.5;margin-top:4px}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = (c) => `<div class="brand" style="color:${c}">${LOGO}HonestBaby</div>`;
const NOTE = `価格は楽天市場・Yahoo!ショッピングのいまの最安（${ASOF}）。変わることがあります。Amazonの価格は掲載していません。対象年齢はメーカー表示をご確認ください。`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const shelfHtml = (s) => `<div class="shelf"><div class="lab">${s.label}</div>
  <div class="row">${s.items.map((g) => `<div class="gift"><div><div class="ag">${g.band}</div><div class="nm">${g.name}</div></div><div class="pr">${yen(g.price)}<small>最安</small></div></div>`).join('')}</div>
  <div class="board"></div></div>`;
const POINTS = [
  ['対象年齢は箱の表示で', 'メーカーの表示（◯歳以上）を確認。サイトにも対象年齢を書いています'],
  ['3歳未満は小さな部品に注意', 'ブロックやビーズは、下の子がいる家でも気をつけて'],
  ['電池・別売りのものはある？', '当日すぐ遊べるように、届いたら中身を確認'],
];

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-tags': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <div style="font-size:34px;color:var(--mint);margin-top:64px">クリスマスまで あと${DAYS_TO_XMAS}日</div>
    <h1 style="font-size:108px;font-weight:900;line-height:1.2;margin-top:12px">予算、<br>どのくらい？</h1>
    <p style="font-size:34px;line-height:1.6;margin-top:24px;color:var(--mint)">3千円・5千円・1万円まで。<br>予算ごとに、年齢別の定番を棚に並べました。</p>
    <div style="margin-top:auto;display:flex;flex-direction:column;gap:22px;align-items:flex-start">
      ${BUDGETS.map((b, i) => `<div class="tag" style="transform:rotate(${[-3, 2, -1][i]}deg);margin-left:${[0, 120, 40][i]}px">${b.label}</div>`).join('')}
    </div>
    <div style="margin-top:28px;text-align:right;font-size:30px;font-weight:900">棚を見る →</div>
  </div>`, 'var(--deep)'),

  'ig-02-shelf': doc(IG.w, IG.h, `
  <div style="padding:50px 52px 40px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:48px;font-weight:900;color:var(--deep);margin-top:16px">予算別 プレゼントの棚</h2>
    <div style="display:flex;flex-direction:column;gap:30px;margin-top:22px">${shelves.map(shelfHtml).join('')}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-safety': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:62px;font-weight:900;color:var(--deep);line-height:1.3;margin-top:44px">贈る前の<br><span class="em">安全メモ</span></h2>
    <div class="card" style="margin-top:44px;display:flex;flex-direction:column;gap:52px">
      ${POINTS.map(([t, s], i) => `<div class="pt"><div class="n">${i + 1}</div><div><b>${t}</b><span>${s}</span></div></div>`).join('')}
    </div>
    <div style="margin-top:auto">
      <p style="font-size:30px;line-height:1.55">${COUNT}品目それぞれの対象年齢・部品のメモは、<br>プロフィールのリンク（クリスマス特設ページ）に</p>
    </div>
  </div>`),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-shelf': doc(1080, 1920, `
  <div style="padding:230px 52px 0;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h1 style="font-size:76px;font-weight:900;color:var(--deep);line-height:1.25;margin-top:40px">予算、<span class="em">どのくらい？</span></h1>
    <div style="display:flex;flex-direction:column;gap:30px;margin-top:34px">${shelves.map(shelfHtml).join('')}</div>
    <div style="margin-top:40px;text-align:center;font-size:36px;font-weight:900;color:var(--deep)">年齢・テーマでも選べます ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-shelf': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:380px 1fr;gap:36px">
    <div style="background:var(--deep);color:#fff;border-radius:32px;padding:36px;display:flex;flex-direction:column">
      ${BRAND('#fff')}
      <div style="font-size:26px;color:var(--mint);margin-top:44px;white-space:nowrap">クリスマスまで あと${DAYS_TO_XMAS}日</div>
      <h1 style="font-size:56px;white-space:nowrap;font-weight:900;line-height:1.25;margin-top:10px">予算、<br>どのくらい？</h1>
      <p style="font-size:24px;line-height:1.55;margin-top:20px;color:var(--mint)">予算ごとに年齢別の定番を1つずつ。楽天・Yahoo!のいまの最安（${ASOF}）。</p>
      <p style="font-size:18px;line-height:1.5;margin-top:auto;color:var(--mint)">価格は変わることがあります。Amazonの価格は掲載していません。</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:20px;justify-content:center">${shelves.map(shelfHtml).join('').replace(/class="gift"/g, 'class="gift" style="min-height:160px;padding:24px 14px 10px"')}</div>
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
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${COUNT}品目・クリスマスまであと${DAYS_TO_XMAS}日）`);
  shelves.forEach((s) => console.log(`  ${s.label}: ` + s.items.map((g) => `${g.band} ${g.name} ${yen(g.price)}`).join(' / ')));
})();
