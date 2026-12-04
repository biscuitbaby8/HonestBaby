// SNS宣伝画像 12/3 分（Amazonブラックフライデー 2026）— 大物：A vs B の比べっこ → 買う前のチェックメモ
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から出した買いラインのみ）。ロゴ・商品写真は使わない。
//          A vs B は「どちらが良い」とは言わない。同じ分類の定番の買いラインを並べるだけ。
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
function big(sectionId, name) {
  const s = data.sections.find((x) => x.id === sectionId);
  const it = s && (s.groups[0].items.find((x) => x.head === name) || s.groups[0].items.find((x) => x.head.startsWith(name)));
  if (!it) throw new Error(`not found: ${sectionId} ${name}`);
  const [maker, ...rest] = it.head.split(' ');
  return { maker, model: rest.join(' '), buy: yen(it.packs[0].buy) };
}
const MATCHES = [
  { cat: 'ベビーカー（A型）', a: big('big-stroller', 'アップリカ カルーンエアー AD'), b: big('big-stroller', 'サイベックス リベル') },
  { cat: '抱っこ紐', a: big('big-carrier', 'エルゴベビー オムニ クラシック'), b: big('big-carrier', 'ベビービョルン ONE KAI Air') },
  { cat: 'ハイローチェア', a: big('big-hilow', 'コンビ ネムリラ Fit AQ'), b: big('big-hilow', 'アップリカ ユラリズム オート ライト') },
  { cat: 'ベビーチェア', a: big('big-highchair', '大和屋 すくすくチェア スリムJ'), b: big('big-highchair', 'ストッケ トリップトラップ') },
];

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--paper:#FFF8E7}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px;color:var(--navy)}
.logo{width:46px;height:46px;border-radius:14px;background:var(--navy);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
.vs{position:relative;display:grid;grid-template-columns:1fr 1fr;border-radius:28px;overflow:hidden}
.vs .side{padding:16px 22px 18px;min-height:150px;display:flex;flex-direction:column;justify-content:space-between}
.vs .l{background:#fff;padding-right:50px !important}.vs .r{background:var(--navy);color:#fff;text-align:right;padding-left:50px !important}
.vs .mk{font-size:22px;color:var(--sub)}.vs .r .mk{color:#B9C2CE}
.vs .md{font-size:30px;font-weight:900;line-height:1.2;color:var(--navy);word-break:auto-phrase}.vs .r .md{color:#fff}
.vs .pr{font-size:46px;font-weight:900;line-height:1;margin-top:8px;color:var(--navy)}.vs .r .pr{color:var(--orange)}
.vs .pr small{font-size:20px;color:var(--sub);font-weight:700;margin-left:6px}.vs .r .pr small{color:#B9C2CE}
.vs .badge{position:absolute;left:50%;top:50%;width:74px;height:74px;margin:-37px 0 0 -37px;border-radius:50%;background:var(--orange);color:var(--navy);display:grid;place-items:center;font-size:30px;font-weight:900;border:6px solid var(--bg)}
.xs .vs .md{font-size:25px}.xs .vs .pr{font-size:38px}.xs .vs .pr small{display:none}.xs .vs .side{min-height:130px;padding:14px 20px}.xs .cat{font-size:24px}
.cat{font-size:26px;font-weight:900;color:var(--green);margin:0 0 8px 6px}
.memo{background:var(--paper);border-radius:6px;padding:64px 56px;box-shadow:0 14px 30px rgba(35,47,62,.12);position:relative;background-image:repeating-linear-gradient(transparent 0 63px,#F0E2C4 63px 65px)}
.memo:before{content:"";position:absolute;top:-22px;left:50%;width:180px;height:44px;margin-left:-90px;background:rgba(255,159,67,.55);transform:rotate(-2deg)}
.chk{display:flex;gap:20px;align-items:flex-start;font-size:42px;line-height:1.75;color:var(--navy);font-weight:900}
.chk:before{content:"";flex:none;width:44px;height:44px;border:4px solid var(--navy);border-radius:8px;margin-top:13px}
.chk small{display:block;font-size:30px;margin-top:4px;line-height:1.5;color:var(--text);font-weight:700}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = `<div class="brand">${LOGO}HonestBaby</div>`;
const NOTE = `数字はAmazonで「この金額以下なら買い」の目安＝楽天・Yahoo!の今日の最安（${ASOF}）。どちらがおすすめという意味ではありません。価格は変動します。※HonestBabyはAmazonの公式サイトではありません。`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const vs = (m) => `<div><div class="cat">${m.cat}</div><div class="vs">
  <div class="side l"><div><div class="mk">${m.a.maker}</div><div class="md">${m.a.model}</div></div><div class="pr">${m.a.buy}<small>以下なら</small></div></div>
  <div class="side r"><div><div class="mk">${m.b.maker}</div><div class="md">${m.b.model}</div></div><div class="pr">${m.b.buy}<small>以下なら</small></div></div>
  <div class="badge">VS</div></div></div>`;
const CHECKS = [
  ['型番の「世代」まで同じ？', '同じ名前でも AC と AD のように世代で値段が違うことがあります'],
  ['セット品・付属品じゃない？', 'クッションやカバーだけ、レンタルの出品がまざることも'],
  ['買いラインより下？', '下なら、楽天・Yahoo!より安く買えています'],
];

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-hook': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <div style="font-size:36px;color:var(--green);margin-top:70px">Amazonブラックフライデー あと${DAYS_LEFT}日</div>
    <h1 style="font-size:96px;font-weight:900;color:var(--navy);line-height:1.25;margin-top:16px">迷ってる大物、<br>どっちも<br><span class="em">いくらまで</span>なら<br>買い？</h1>
    <p style="font-size:34px;line-height:1.6;margin-top:30px">ベビーカー・抱っこ紐・チェア。<br>よく比べられる2つを、並べてみました。</p>
    <div style="margin-top:auto;display:flex;align-items:center;gap:26px">
      <div style="flex:1;height:120px;border-radius:26px;background:#fff;border:3px solid var(--line);display:grid;place-items:center;font-size:48px;font-weight:900;color:var(--navy)">A</div>
      <div style="width:96px;height:96px;border-radius:50%;background:var(--orange);display:grid;place-items:center;font-size:38px;font-weight:900;color:var(--navy)">VS</div>
      <div style="flex:1;height:120px;border-radius:26px;background:var(--navy);display:grid;place-items:center;font-size:48px;font-weight:900;color:#fff">B</div>
    </div>
    <div style="margin-top:24px;text-align:right;font-size:30px;font-weight:900;color:var(--navy)">4組あります →</div>
  </div>`),

  'ig-02-vs': doc(IG.w, IG.h, `
  <div style="padding:50px 56px 40px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:46px;font-weight:900;color:var(--navy);margin-top:18px">Amazonで<span class="em">この金額以下</span>なら買い</h2>
    <div style="display:flex;flex-direction:column;gap:18px;margin-top:20px">${MATCHES.map(vs).join('')}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-memo': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:60px;font-weight:900;color:var(--navy);margin-top:44px">大物を買う前の<br><span class="em">3つのチェック</span></h2>
    <div class="memo" style="margin-top:50px;transform:rotate(-1deg)">
      ${CHECKS.map(([t, s]) => `<div class="chk"><div>${t}<small>${s}</small></div></div>`).join('<div style="height:44px"></div>')}
    </div>
    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">
      <p style="font-size:30px;line-height:1.55">ほかの大物やおむつ・ミルクの<br>買いラインはプロフィールのリンクから</p>
      <div style="font-size:26px;color:var(--sub);text-align:right">セールは12/7まで</div>
    </div>
  </div>`),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-vs': doc(1080, 1920, `
  <div style="padding:230px 56px 0;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h1 style="font-size:70px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:44px">迷ってる大物、<br><span class="em">いくらまで</span>なら買い？</h1>
    <div style="display:flex;flex-direction:column;gap:18px;margin-top:36px">${MATCHES.map(vs).join('')}</div>
    <div style="margin-top:40px;text-align:center;font-size:36px;font-weight:900;color:var(--navy)">ほかの組み合わせはここから ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-vs': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:420px 1fr;gap:36px">
    <div style="display:flex;flex-direction:column">
      ${BRAND}
      <div style="font-size:28px;color:var(--green);margin-top:44px">ブラックフライデー あと${DAYS_LEFT}日</div>
      <h1 style="font-size:60px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:10px">迷ってる大物、<br><span class="em">いくらまで</span><br>なら買い？</h1>
      <p class="foot" style="margin-top:auto;font-size:20px">${NOTE}</p>
    </div>
    <div class="xs" style="display:grid;grid-template-columns:1fr 1fr;gap:16px 18px;align-content:center">${MATCHES.map(vs).join('')}</div>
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
  MATCHES.forEach((m) => console.log(`  ${m.cat}: ${m.a.maker} ${m.a.model} ${m.a.buy} vs ${m.b.maker} ${m.b.model} ${m.b.buy}`));
})();
