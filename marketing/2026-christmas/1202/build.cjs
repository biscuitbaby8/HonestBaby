// SNS宣伝画像 12/2 分（クリスマスプレゼント特設ページ /christmas）— 年齢タイル → 成長の年表 → 案内
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!のいまの最安のみ）。ロゴ・キャラクター画像・商品写真は使わない（商品名の文字のみ）。
//          値動き（12月の価格）は、サイトに判定が出ている品目だけ書く。各年齢の1品はサイトの「まずはこの3つ」と同じ規則（辞書の並びで先頭）で選ぶ。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const DAYS_TO_XMAS = Math.round((Date.UTC(jst.getUTCFullYear(), 11, 25) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);
const COUNT = data.items.length;

const AGES = [
  { key: '0', label: '0〜6ヶ月', hint: '見る・握る' },
  { key: '6m', label: '6〜12ヶ月', hint: 'つかむ・鳴らす' },
  { key: '1', label: '1歳', hint: '押す・積む' },
  { key: '2', label: '2歳', hint: 'まねっこ' },
  { key: '3', label: '3歳', hint: 'ごっこ・組み立て' },
  { key: '4', label: '4〜5歳', hint: 'ルール遊び' },
  { key: '6', label: '6〜8歳', hint: '作る・競う' },
];
const picks = AGES.map((a) => {
  const it = data.items.find((x) => x.price && x.ages[0] === a.key);
  if (!it) throw new Error(`no pick for ${a.key}`);
  return { age: a, ...it, theme: it.tags[1] || '', mallShort: it.mall.replace('ショッピング', '').replace('市場', '') };
});
const yen = (n) => `¥${Number(n).toLocaleString()}`;

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--deep:#2F4A2B;--green:#5E7259;--orange:#FF9F43;--navy:#232F3E;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--mint:#D9E4D5}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px}
.logo{width:46px;height:46px;border-radius:14px;background:var(--bg);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.snow{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(rgba(255,255,255,.16) 3px,transparent 3.5px),radial-gradient(rgba(255,255,255,.10) 2px,transparent 2.5px);background-size:90px 90px,60px 60px;background-position:0 0,30px 40px}
.box{position:relative;background:var(--bg);border-radius:22px;padding:36px 10px 20px;text-align:center;color:var(--deep)}
.box:before{content:"";position:absolute;top:0;bottom:0;left:50%;width:14px;margin-left:-7px;background:rgba(255,159,67,.28)}
.box:after{content:"";position:absolute;top:-16px;left:50%;width:44px;height:30px;margin-left:-22px;border:8px solid var(--orange);border-radius:50% 50% 0 0;border-bottom:none}
.box b{position:relative;display:block;font-size:42px;font-weight:900}
.box span{position:relative;display:block;font-size:24px;color:var(--sub);margin-top:4px}
.tl{position:relative;padding-left:44px}
.tl:before{content:"";position:absolute;left:14px;top:20px;bottom:20px;width:6px;border-radius:3px;background:var(--mint)}
.node{position:relative;display:grid;grid-template-columns:185px 1fr auto;gap:16px;align-items:center;background:#fff;border:3px solid var(--line);border-radius:24px;padding:11px 22px}
.node:before{content:"";position:absolute;left:-40px;top:50%;width:24px;height:24px;margin-top:-12px;border-radius:50%;background:var(--deep);border:5px solid var(--bg)}
.node .ag{font-size:30px;font-weight:900;color:var(--deep);line-height:1.1}
.node .ag small{display:block;font-size:20px;color:var(--sub);margin-top:4px}
.node .nm{word-break:auto-phrase;font-size:28px;font-weight:900;color:var(--navy);line-height:1.3}
.node .th{font-size:21px;color:var(--sub);margin-top:2px}
.node .pr{text-align:right;line-height:1.1}
.node .pr small{display:block;font-size:19px;color:var(--green)}
.node .pr b{font-size:38px;color:var(--navy)}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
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
const boxes = (cols) => `<div style="display:grid;grid-template-columns:repeat(${cols},1fr);gap:34px 18px">
  ${AGES.map((a) => `<div class="box"><b>${a.label}</b><span>${a.hint}</span></div>`).join('')}
  <div class="box" style="background:var(--orange);color:var(--navy)"><b style="font-size:34px">すべて</b><span style="color:var(--navy)">${COUNT}品目</span></div></div>`;
const timeline = (rows) => `<div class="tl"><div style="display:flex;flex-direction:column;gap:12px">${rows.map((p) => `
  <div class="node"><div class="ag">${p.age.label}<small>${p.age.hint}</small></div>
    <div><div class="nm">${p.name}</div><div class="th">${p.theme}・${p.brand}</div></div>
    <div class="pr"><small>いまの最安</small><b>${yen(p.price)}</b><small style="color:var(--sub)">${p.mallShort}</small></div></div>`).join('')}</div></div>`;

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-ages': doc(IG.w, IG.h, `<div class="snow"></div>
  <div style="position:relative;padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <div style="margin-top:56px;font-size:36px;color:var(--mint)">クリスマスまで あと<b style="font-size:64px;color:var(--orange);margin:0 6px">${DAYS_TO_XMAS}</b>日</div>
    <h1 style="font-size:104px;font-weight:900;line-height:1.2;margin-top:14px">何歳の子に<br>贈る？</h1>
    <p style="font-size:34px;line-height:1.55;margin-top:20px;color:var(--mint)">年齢ごとの定番おもちゃを、<br>楽天・Yahoo!の最安値つきでまとめました</p>
    <div style="margin-top:auto">${boxes(4)}</div>
    <div style="margin-top:30px;text-align:right;font-size:32px;font-weight:900">年齢ごとの1品 →</div>
  </div>`, 'var(--deep)'),

  'ig-02-timeline': doc(IG.w, IG.h, `
  <div style="padding:52px 56px 44px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:52px;font-weight:900;color:var(--deep);margin-top:20px">迷ったら<span class="em">この1つ</span>｜年齢別</h2>
    <p style="font-size:26px;margin-top:6px">各年齢の定番から1品（サイトの「まずはこの3つ」の1つめ）</p>
    <div style="margin-top:22px">${timeline(picks)}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-cta': doc(IG.w, IG.h, `<div class="snow"></div>
  <div style="position:relative;padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <h2 style="font-size:76px;font-weight:900;line-height:1.3;margin-top:70px">年齢・テーマ・予算で<br><span class="em">${COUNT}品目</span>から選べる</h2>
    <div style="display:flex;flex-direction:column;gap:26px;margin-top:70px">
      ${[
        ['楽天・Yahoo!の最安を毎日チェック', '送料無料の出品を優先して表示'],
        ['知育・ブロック・乗り物・ごっこ遊び…', 'テーマと予算で絞り込める'],
        ['安全メモつき', '対象年齢（メーカー表示）と小さな部品の注意'],
      ].map(([t, s]) => `<div style="background:rgba(255,255,255,.1);border-radius:24px;padding:30px 32px">
        <div style="font-size:36px;font-weight:900">${t}</div><div style="font-size:27px;color:var(--mint);margin-top:4px">${s}</div></div>`).join('')}
    </div>
    <div style="margin-top:auto;text-align:center">
      <div style="display:inline-block;background:var(--orange);color:var(--navy);border-radius:999px;padding:26px 56px;font-size:42px;font-weight:900">プロフィールのリンクから ↗</div>
      <p style="font-size:26px;color:var(--mint);margin-top:16px">honestbaby-care.com/christmas</p>
    </div>
  </div>`, 'var(--deep)'),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-ages': doc(1080, 1920, `<div class="snow"></div>
  <div style="position:relative;padding:230px 64px 0;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <div style="margin-top:60px;font-size:38px;color:var(--mint)">クリスマスまで あと<b style="font-size:72px;color:var(--orange);margin:0 6px">${DAYS_TO_XMAS}</b>日</div>
    <h1 style="font-size:110px;font-weight:900;line-height:1.2;margin-top:14px">何歳の子に<br>贈る？</h1>
    <div style="margin-top:56px">${boxes(4)}</div>
    <div style="margin-top:50px;text-align:center;font-size:38px;font-weight:900">年齢をえらんでね ↓</div>
  </div>`, 'var(--deep)'),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-timeline': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:430px 1fr;gap:36px">
    <div style="background:var(--deep);color:#fff;border-radius:32px;padding:36px;display:flex;flex-direction:column;position:relative;overflow:hidden"><div class="snow"></div>
      <div style="position:relative">${BRAND('#fff')}</div>
      <div style="position:relative;font-size:28px;color:var(--mint);margin-top:40px;white-space:nowrap">クリスマスまで あと<b style="font-size:50px;color:var(--orange);margin:0 4px">${DAYS_TO_XMAS}</b>日</div>
      <h1 style="position:relative;font-size:66px;font-weight:900;line-height:1.25;margin-top:10px">何歳の子に<br>贈る？</h1>
      <p style="position:relative;font-size:26px;line-height:1.55;margin-top:20px;color:var(--mint)">年齢別の定番から1品ずつ。楽天・Yahoo!のいまの最安つき（${ASOF}）。</p>
      <p style="position:relative;font-size:19px;line-height:1.5;margin-top:auto;color:var(--mint)">価格は変わることがあります。Amazonの価格は掲載していません。</p>
    </div>
    <div style="display:flex;align-items:center">${timeline(picks).replace(/class="node"/g, 'class="node" style="padding:7px 20px"')}</div>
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
      return [...p.querySelectorAll('*')].some((el) => !el.classList.contains('snow') && (el.getBoundingClientRect().bottom > p.clientHeight + 1 || el.getBoundingClientRect().right > p.clientWidth + 1));
    });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: size.w, height: size.h } });
    console.log(`${name}.png ${size.w}x${size.h}${overflow ? '  ⚠ はみ出しあり' : ''}`);
    await page.close();
  }
  await browser.close();
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${COUNT}品目・クリスマスまであと${DAYS_TO_XMAS}日）`);
  picks.forEach((p) => console.log(`  ${p.age.label}: ${p.name} ${yen(p.price)}（${p.mall}）`));
})();
