// SNS宣伝画像 12/4 分（クリスマス /christmas/1sai）— 封筒 → 手紙（1歳の「まずはこの3つ」）→ 切手（1歳向けのテーマ別品目数）
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!のいまの最安のみ）。ロゴ・キャラクター画像・商品写真は使わない（商品名の文字のみ）。
//          1歳の3品はサイトの1歳ページ「まずはこの3つ」と同じ規則（1歳を含む品のうち表示順で先頭3つ・価格あり）。リンクは /christmas/1sai へ直接。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const DAYS_TO_XMAS = Math.round((Date.UTC(jst.getUTCFullYear(), 11, 25) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);
const AGE = { key: '1', label: '1歳', slug: '1sai' };

const list = data.items.filter((x) => x.ages.includes(AGE.key) && x.price);
const picks = list.slice(0, 3).map((x) => ({ ...x, theme: x.tags[1] || '' }));
const themeCount = Object.entries(list.reduce((m, x) => ((m[x.tags[1]] = (m[x.tags[1]] || 0) + 1), m), {})).sort((a, b) => b[1] - a[1]);
const yen = (n) => `¥${Number(n).toLocaleString()}`;
const shortMall = (m) => m.replace('ショッピング', '').replace('市場', '');

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--deep:#2F4A2B;--green:#5E7259;--orange:#FF9F43;--navy:#232F3E;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--mint:#D9E4D5;--paper:#FFFDF6;--rule:#E9DFC9}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px}
.logo{width:46px;height:46px;border-radius:14px;background:var(--bg);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.env{position:relative;background:var(--paper);border-radius:18px;box-shadow:0 20px 40px rgba(0,0,0,.25);overflow:hidden}
.env:before{content:"";position:absolute;left:0;right:0;top:0;height:58%;background:#F3EBD9;clip-path:polygon(0 0,100% 0,50% 100%)}
.env .seal{position:absolute;left:50%;top:58%;width:110px;height:110px;margin:-55px 0 0 -55px;border-radius:50%;background:var(--orange);display:grid;place-items:center;box-shadow:0 4px 0 rgba(0,0,0,.12)}
.letter{background:var(--paper);border-radius:10px;padding:48px 52px;box-shadow:0 14px 30px rgba(35,47,62,.12);background-image:repeating-linear-gradient(transparent 0 58px,var(--rule) 58px 60px);background-position:0 30px}
.letter .to{font-size:40px;font-weight:900;color:var(--deep)}
.entry{display:grid;grid-template-columns:1fr auto;gap:8px 18px;padding:28px 0;border-bottom:3px dashed var(--rule)}
.entry:last-child{border-bottom:none}
.entry .no{font-size:24px;color:var(--orange);font-weight:900}
.entry .nm{font-size:40px;font-weight:900;color:var(--navy);line-height:1.3;word-break:auto-phrase}
.entry .pr{text-align:right;align-self:end;line-height:1.05}
.entry .pr b{font-size:44px;color:var(--navy)}.entry .pr small{display:block;font-size:20px;color:var(--sub);margin-top:4px}
.entry .why{grid-column:1/3;font-size:29px;line-height:1.55;color:var(--text)}
.entry .sf{grid-column:1/3;font-size:25px;color:var(--green)}
.stamps{display:grid;grid-template-columns:repeat(3,1fr);gap:34px}
.stamp{background:#fff;padding:34px 14px;text-align:center;position:relative;border:5px dashed var(--mint);outline:8px solid #fff;outline-offset:0;border-radius:4px}
.stamp b{display:block;font-size:84px;font-weight:900;color:var(--deep);line-height:1}
.stamp span{display:block;font-size:28px;font-weight:900;color:var(--navy);margin-top:8px;word-break:auto-phrase}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = (c) => `<div class="brand" style="color:${c}">${LOGO}HonestBaby</div>`;
const NOTE = `価格は楽天市場・Yahoo!ショッピングのいまの最安（${ASOF}）。変わることがあります。Amazonの価格は掲載していません。対象年齢はメーカー表示をご確認ください。`;
const HEART = `<svg width="56" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FBF9F7"/></svg>`;
function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const envelope = (w, h) => `<div class="env" style="width:${w}px;height:${h}px"><div class="seal">${HEART}</div>
  <div style="position:absolute;left:0;right:0;bottom:36px;text-align:center;font-size:32px;font-weight:900;color:var(--deep)">${AGE.label}の子へ</div></div>`;
const letter = (rows, { why = true } = {}) => `<div class="letter"><div class="to">サンタさんへ　${AGE.label}なら、まずはこの3つ</div>
  ${rows.map((p, i) => `<div class="entry"><div><div class="no">${i + 1}・${p.theme}</div><div class="nm">${p.name}</div></div>
    <div class="pr"><b>${yen(p.price)}</b><small>いまの最安・${shortMall(p.mall)}</small></div>
    ${why ? `<div class="why">${p.why}</div>` : ''}<div class="sf">${p.safety}</div></div>`).join('')}</div>`;

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-envelope': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <div style="font-size:34px;color:var(--mint);margin-top:60px">クリスマスまで あと${DAYS_TO_XMAS}日</div>
    <h1 style="font-size:100px;font-weight:900;line-height:1.2;margin-top:10px">${AGE.label}の<br>クリスマス、<br><span class="em">何にする？</span></h1>
    <div style="margin-top:auto;display:flex;justify-content:center;transform:rotate(-3deg)">${envelope(760, 440)}</div>
    <div style="margin-top:36px;text-align:right;font-size:30px;font-weight:900">手紙をひらく →</div>
  </div>`, 'var(--deep)'),

  'ig-02-letter': doc(IG.w, IG.h, `
  <div style="padding:46px 52px 36px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)').replace('background:var(--bg)', 'background:var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <div style="margin-top:22px;transform:rotate(-.6deg)">${letter(picks)}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-stamps': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <h2 style="font-size:66px;font-weight:900;line-height:1.3;margin-top:50px">${AGE.label}向けは<br>ほかに<span class="em">${list.length - picks.length}品</span>あります</h2>
    <p style="font-size:30px;color:var(--mint);margin-top:14px">テーマ別の品目数（${AGE.label}ページ・全${list.length}品目）</p>
    <div class="stamps" style="margin-top:40px">${themeCount.slice(0, 9).map(([t, n]) => `<div class="stamp"><b>${n}</b><span>${t}</span></div>`).join('')}</div>
    <div style="margin-top:auto">
      <p style="font-size:32px;line-height:1.55">知育・絵本・ブロック、予算でも絞れます。<br>${AGE.label}のページへは、プロフィールのリンクから。</p>
    </div>
  </div>`, 'var(--deep)'),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-letter': doc(1080, 1920, `
  <div style="padding:230px 52px 0;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('#fff')}<div style="font-size:26px;color:var(--mint)">${ASOF}</div></div>
    <h1 style="font-size:74px;font-weight:900;line-height:1.25;margin-top:40px">${AGE.label}のクリスマス、<br><span class="em">何にする？</span></h1>
    <div style="margin-top:36px;color:var(--text);transform:rotate(-.6deg)">${letter(picks, { why: false })}</div>
    <div style="margin-top:44px;text-align:center;font-size:36px;font-weight:900">${AGE.label}のページはここから ↓</div>
  </div>`, 'var(--deep)'),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-letter': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:420px 1fr;gap:40px;align-items:center">
    <div style="background:var(--deep);color:#fff;border-radius:32px;padding:36px;height:100%;display:flex;flex-direction:column">
      ${BRAND('#fff')}
      <div style="font-size:26px;color:var(--mint);margin-top:44px;white-space:nowrap">クリスマスまで あと${DAYS_TO_XMAS}日</div>
      <h1 style="font-size:54px;font-weight:900;line-height:1.3;margin-top:10px;white-space:nowrap">${AGE.label}の<br>クリスマス、<br><span class="em">何にする？</span></h1>
      <p style="font-size:19px;line-height:1.5;margin-top:auto;color:var(--mint)">価格は楽天・Yahoo!のいまの最安（${ASOF}）。変わることがあります。Amazonの価格は掲載していません。</p>
    </div>
    <div style="transform:rotate(-.5deg)">${letter(picks, { why: false }).replace('padding:48px 52px', '')}</div>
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
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${AGE.label} ${list.length}品目・クリスマスまであと${DAYS_TO_XMAS}日）`);
  picks.forEach((p) => console.log(`  ${p.name} ${yen(p.price)}（${p.mall}）`));
  console.log('  テーマ別:', themeCount.map(([t, n]) => `${t}${n}`).join(' / '));
})();
