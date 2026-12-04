// SNS宣伝画像 12/4 分（Amazonブラックフライデー 2026）— 新生児・Sのテープおむつ：紺地のクイズ（Q→A）→ クリップボードの出産準備メモ
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から出した単価・買いラインのみ）。ロゴ・商品写真は使わない。
//          クイズに架空の選択肢（金額）は作らない。伏せるときは「¥？？？」。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const DAYS_LEFT = Math.round((Date.UTC(jst.getUTCFullYear(), 11, 7) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);

// ---------- データ ----------
const yen = (s) => (s.match(/¥[\d,]+(?!.*¥)/) || [''])[0];
const sec = data.sections.find((s) => s.id === 'omutsu');
const cell = (it) => {
  if (!it) return null;
  const p = it.packs[0];
  const [desc, total] = p.label.split('計');
  return { unit: it.sub.split('/')[0], unitNum: Number(it.sub.match(/[\d.]+/)[0]), total, desc, buy: yen(p.buy) };
};
const rows = sec.groups
  .map((g) => ({
    name: g.title.replace(/\s*テープ$/, ''),
    nb: cell(g.items.find((i) => i.type === 'tape' && i.size === 'nb')),
    s: cell(g.items.find((i) => i.type === 'tape' && i.size === 's')),
  }))
  .filter((r) => r.nb && r.s);
const minNb = Math.min(...rows.map((r) => r.nb.unitNum));
const minS = Math.min(...rows.map((r) => r.s.unitNum));

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--card:#2E3B4C;--line2:#3B4A5D;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--sub2:#B9C2CE;--line:#EFE7E0}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px}
.logo{width:46px;height:46px;border-radius:14px;background:var(--bg);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:22px;line-height:1.5}
.hid{display:flex;justify-content:space-between;align-items:center;background:var(--card);border-radius:22px;padding:20px 28px}
.hid .nm{font-size:34px;font-weight:900;color:#fff}
.hid .q{font-size:46px;font-weight:900;color:var(--orange);letter-spacing:.08em}
.mx{width:100%;border-collapse:separate;border-spacing:0 16px}
.mx th{font-size:30px;color:var(--sub2);font-weight:900;text-align:right;padding:0 20px}
.mx th:first-child{text-align:left}
.mx td{background:var(--card);padding:24px 22px;vertical-align:middle}
.mx td:first-child{border-radius:20px 0 0 20px;font-size:34px;font-weight:900;color:#fff;line-height:1.25;word-break:auto-phrase}
.mx td:last-child{border-radius:0 20px 20px 0}
.mx .u{text-align:right;line-height:1.1}
.mx .u b{display:block;font-size:50px;color:#fff}
.mx .u b.low{color:var(--orange)}
.mx .u small{display:block;font-size:23px;color:var(--sub2);margin-top:4px}
.clip{position:relative;background:#fff;border-radius:24px;padding:80px 52px 46px;border:4px solid var(--line)}
.clip:before{content:"";position:absolute;top:-34px;left:50%;width:220px;height:70px;margin-left:-110px;background:var(--navy);border-radius:16px}
.clip:after{content:"";position:absolute;top:-14px;left:50%;width:90px;height:22px;margin-left:-45px;background:var(--bg);border-radius:11px}
.li{display:grid;grid-template-columns:64px 1fr;gap:22px;padding:36px 0;border-bottom:3px dashed var(--line)}
.li:last-child{border-bottom:none}
.li .n{width:60px;height:60px;border-radius:50%;border:4px solid var(--navy);display:grid;place-items:center;font-size:30px;font-weight:900;color:var(--navy)}
.li b{display:block;font-size:44px;color:var(--navy);line-height:1.35}
.li span{word-break:auto-phrase;display:block;font-size:32px;line-height:1.5;margin-top:4px}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = (c) => `<div class="brand" style="color:${c}">${LOGO}HonestBaby</div>`;
const NOTE = `1枚あたり＝楽天・Yahoo!の今日の最安単価。買いライン＝その単価×同じ枚数（${ASOF}）。価格は変動します。※HonestBabyはAmazonの公式サイトではありません。`;
function doc(w, h, body, bg = 'var(--navy)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const hidden = (rs) => rs.map((r) => `<div class="hid"><div class="nm">${r.name}</div><div class="q">¥？？？</div></div>`).join('');
const u = (c, low) => `<div class="u"><b class="${c.unitNum === low ? 'low' : ''}">${c.unit}<span style="font-size:22px">/枚</span></b><small>${c.total} ${c.buy}以下</small></div>`;
const matrix = (rs) => `<table class="mx"><tr><th></th><th>新生児</th><th>Sサイズ</th></tr>
  ${rs.map((r) => `<tr><td>${r.name}</td><td>${u(r.nb, minNb)}</td><td>${u(r.s, minS)}</td></tr>`).join('')}</table>`;
const CHECKS = [
  ['サイズはパッケージの体重表示で', '新生児・Sの体重の目安はメーカーごとに少しずつ違います'],
  ['「1枚あたり」で比べる', 'Amazonの値段 ÷ 枚数 が、2枚目の単価以下なら買い'],
  ['セールは12/7まで', `あと${DAYS_LEFT}日。ほかのサイズや銘柄も早見表にあります`],
];

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-quiz': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--sub2)">${ASOF}</div></div>
    <div style="font-size:30px;color:var(--sub2);margin-top:50px">出産準備のおむつ・ブラックフライデーあと${DAYS_LEFT}日</div>
    <div style="font-size:110px;font-weight:900;color:var(--orange);line-height:1;margin-top:16px">Q.</div>
    <h1 style="font-size:72px;font-weight:900;line-height:1.3;margin-top:14px">新生児・Sの<br>テープおむつ、<br>1枚<span class="em">いくら</span>なら買い？</h1>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:auto;padding-top:30px">${hidden(rows)}</div>
    <div style="margin-top:24px;text-align:right;font-size:32px;font-weight:900">答えは次へ →</div>
  </div>`),

  'ig-02-answer': doc(IG.w, IG.h, `
  <div style="padding:50px 52px 40px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--sub2)">${ASOF}</div></div>
    <div style="font-size:32px;color:var(--orange);font-weight:900;margin-top:30px">A. テープおむつ 1枚あたり</div>
    <h2 style="font-size:50px;font-weight:900;line-height:1.3;margin-top:6px">この単価以下なら買い<span style="font-size:30px;color:var(--sub2)">（オレンジ＝今日の最安）</span></h2>
    <div style="margin-top:14px">${matrix(rows)}</div>
    <p class="foot" style="margin-top:auto;color:var(--sub2)">${NOTE}</p>
  </div>`),

  'ig-03-clip': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--navy)').replace('background:var(--bg)', 'background:var(--navy)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:62px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:40px">出産準備の<br><span class="em">おむつメモ</span></h2>
    <div class="clip" style="margin-top:70px">${CHECKS.map(([t, s], i) => `<div class="li"><div class="n">${i + 1}</div><div><b>${t}</b><span>${s}</span></div></div>`).join('')}</div>
    <p style="font-size:30px;line-height:1.55;margin-top:auto">おむつ・ミルク・ベビーカーの買いラインは<br>プロフィールのリンクから</p>
  </div>`, 'var(--bg)'),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-quiz': doc(1080, 1920, `
  <div style="padding:230px 64px 0;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--sub2)">${ASOF}</div></div>
    <div style="font-size:130px;font-weight:900;color:var(--orange);line-height:1;margin-top:50px">Q.</div>
    <h1 style="font-size:74px;font-weight:900;line-height:1.3;margin-top:14px">新生児・Sの<br>テープおむつ、<br>1枚<span class="em">いくら</span>なら買い？</h1>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:44px">${hidden(rows)}</div>
    <div style="margin-top:40px;text-align:center;font-size:38px;font-weight:900">答えはここから ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-quiz': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:440px 1fr;gap:40px;color:#fff">
    <div style="display:flex;flex-direction:column">
      ${BRAND('#fff')}
      <div style="font-size:100px;font-weight:900;color:var(--orange);line-height:1;margin-top:40px">Q.</div>
      <h1 style="font-size:50px;font-weight:900;line-height:1.35;margin-top:10px">新生児・Sの<br>テープおむつ、<br>1枚<span class="em">いくら</span>なら<br>買い？</h1>
      <p style="font-size:19px;line-height:1.5;margin-top:auto;color:var(--sub2)">${NOTE}</p>
    </div>
    <div style="display:flex;flex-direction:column;justify-content:center">
      <div style="font-size:28px;color:var(--orange);font-weight:900">A. 1枚あたり（オレンジ＝今日の最安）</div>
      ${matrix(rows).replace('border-spacing:0 12px', 'border-spacing:0 8px')}
    </div>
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
  rows.forEach((r) => console.log(`  ${r.name}: 新生児 ${r.nb.unit}（${r.nb.total} ${r.nb.buy}） / S ${r.s.unit}（${r.s.total} ${r.s.buy}）`));
})();
