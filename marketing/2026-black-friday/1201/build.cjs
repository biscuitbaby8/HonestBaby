// SNS宣伝画像 12/1 分（Amazonブラックフライデー 2026）— 紺地のクイズ＋ランキング形式・テーマは粉ミルク
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から計算した買いラインのみ）。ロゴ・商品写真は使わない。クイズに架空の選択肢（金額）を作らない。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const d = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3); // JST
const ASOF = `${d.getUTCMonth() + 1}月${d.getUTCDate()}日時点`;
const ASOF_S = `${d.getUTCMonth() + 1}/${d.getUTCDate()}時点`;
const ITEM_COUNT = data.sections.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.items.length, 0), 0);
const ITEM_LABEL = `${Math.floor(ITEM_COUNT / 10) * 10}品目以上`;

// ---------- データ ----------
const sec = (id) => {
  const s = data.sections.find((x) => x.id === id);
  if (!s) throw new Error(`section not found: ${id}`);
  return s;
};
const yen = (s) => (s.match(/¥[\d,]+(?!.*¥)/) || [''])[0];
const num = (s) => Number(String(s).replace(/[^\d.]/g, ''));

// 「雪印メグミルク ぴゅあ 820g缶」→ メーカー「雪印メグミルク」・商品「ぴゅあ」
function splitName(title) {
  const words = title.replace(/\s*\d+(g缶|ml)$/, '').split(' ');
  return { maker: words.slice(0, -1).join(' '), product: words[words.length - 1] };
}
function staples(id) {
  return sec(id).groups.map((g) => {
    const it = g.items[0];
    const p = it.packs[0];
    const [desc, total] = p.label.split('計');
    const cnt = (desc.match(/×(\d+)(缶|本)/) || [])[1];
    const unitWord = id === 'milk' ? '缶' : '本';
    return {
      ...splitName(g.title),
      size: (g.title.match(/(\d+(?:g|ml))缶?$/) || [])[1] || '',
      unit: it.sub.split('・')[0], // 例 ¥461/100g
      unitNum: num(it.sub.split('/')[0]),
      pack: cnt ? `${cnt}${unitWord}` : `1${unitWord}`,
      total,
      buy: yen(p.buy),
    };
  });
}
const milk = staples('milk').sort((a, b) => a.unitNum - b.unitNum);
const ekitai = staples('ekitai').map((r) => {
  // 液体ミルクはまとめ買い（2つ目のパック）の方が実用的
  const g = sec('ekitai').groups.find((x) => x.title.endsWith(r.product + ' ' + r.size) || x.title.includes(r.product));
  const p = g.items[0].packs[g.items[0].packs.length - 1];
  const [desc, total] = p.label.split('計');
  return { ...r, pack: desc.replace(/^\d+ml/, '').replace('×', ''), desc, total, buy: yen(p.buy) };
});

// ---------- デザイン（紺地） ----------
const CSS = `
:root{--bg:#232F3E;--card:#2E3B4C;--line:#3B4A5D;--orange:#FF9F43;--green:#9CB396;--white:#FFFFFF;--sub:#B9C2CE;--beige:#FBF9F7}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--white);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;background:var(--bg);display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px;font-weight:900;font-size:34px}
.logo{width:52px;height:52px;border-radius:16px;background:var(--beige);display:grid;place-items:center}
.logo svg{width:34px;height:34px}
.asof{font-size:26px;color:var(--sub)}
.top{display:flex;justify-content:space-between;align-items:center}
.em{color:var(--orange)}
.pill{display:inline-block;border:3px solid var(--orange);color:var(--orange);font-weight:900;border-radius:999px;padding:6px 24px;font-size:30px}
h1,h2{font-weight:900;line-height:1.25}
.foot{font-size:23px;color:var(--sub);line-height:1.5}
.ring{position:absolute;border-radius:50%;border:40px solid rgba(255,159,67,.10);pointer-events:none}
.rank{display:grid;grid-template-columns:72px 1fr 190px 230px;align-items:center;gap:16px;background:var(--card);border-radius:24px;padding:17px 24px}
.no{width:64px;height:64px;border-radius:50%;display:grid;place-items:center;font-size:34px;font-weight:900;background:var(--line);color:var(--sub)}
.no.top3{background:var(--orange);color:var(--bg)}
.mk{font-size:24px;color:var(--sub)}
.pd{font-size:36px;font-weight:900;line-height:1.15}
.u{text-align:right;line-height:1.05}.u small{display:block;font-size:22px;color:var(--sub)}.u b{font-size:38px;color:var(--orange)}
.b{text-align:right;line-height:1.05}.b small{display:block;font-size:22px;color:var(--green)}.b b{font-size:46px}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = `<div class="brand">${LOGO}HonestBaby</div>`;
const NOTE = `買いライン＝楽天・Yahoo!の今日の最安単価×同じ数量（${ASOF}）。価格は変動します。送料別の出品は送料を含みません。※HonestBabyはAmazonの公式サイトではありません。`;
// 哺乳びん風の缶アイコン（図形のみ・特定商品ではない）
const CAN = (w) => `<svg width="${w}" viewBox="0 0 200 240" xmlns="http://www.w3.org/2000/svg">
  <rect x="30" y="40" width="140" height="190" rx="22" fill="#FBF9F7"/>
  <rect x="22" y="20" width="156" height="40" rx="14" fill="#FF9F43"/>
  <rect x="58" y="110" width="84" height="60" rx="12" fill="#232F3E"/>
  <text x="100" y="152" text-anchor="middle" font-family="Zen Maru Gothic" font-weight="900" font-size="34" fill="#FF9F43">¥?</text>
</svg>`;

function doc(w, h, body) {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px}</style></head><body><div class="page">${body}</div></body></html>`;
}
const rankRows = (rows) => rows.map((r, i) => `
  <div class="rank">
    <div class="no ${i < 3 ? 'top3' : ''}">${i + 1}</div>
    <div><div class="mk">${r.maker}</div><div class="pd">${r.product}</div></div>
    <div class="u"><small>100gあたり</small><b>${r.unit.split('/')[0]}</b></div>
    <div class="b"><small>買いライン（${r.pack}）</small><b>${r.buy}</b></div>
  </div>`).join('');

// ---------- Instagram（Threads は 01・02 を流用） 1080×1350 ----------
const P = 'padding:60px 64px 52px';
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-quiz': doc(IG.w, IG.h, `
  <div class="ring" style="width:760px;height:760px;right:-260px;top:-200px"></div>
  <div style="position:relative;${P};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:70px"><span class="pill">Amazonブラックフライデー 〜12/7</span></div>
    <div style="font-size:150px;font-weight:900;color:var(--orange);line-height:1;margin-top:50px">Q.</div>
    <h1 style="font-size:92px;margin-top:20px">粉ミルク、<br>Amazonで<br><span class="em">いくら以下</span>なら<br>買い？</h1>
    <div style="margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between">
      <div style="font-size:32px;line-height:1.6;color:var(--sub)">人気7銘柄を<br>100gあたりで比べました</div>
      <div style="text-align:center">${CAN(210)}</div>
    </div>
    <div style="margin-top:28px;background:var(--orange);color:var(--bg);border-radius:999px;padding:18px 0;text-align:center;font-size:36px;font-weight:900">答えは次のページ →</div>
  </div>`),

  'ig-02-answer': doc(IG.w, IG.h, `
  <div style="${P};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="font-size:30px;color:var(--orange);margin-top:30px;font-weight:900">A. 粉ミルク 100gあたり安い順</div>
    <h2 style="font-size:54px;margin-top:8px">Amazonで<span class="em">この金額以下</span>なら買い</h2>
    <div style="display:flex;flex-direction:column;gap:12px;margin-top:26px">${rankRows(milk)}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-new': doc(IG.w, IG.h, `
  <div class="ring" style="width:700px;height:700px;left:-300px;bottom:-260px"></div>
  <div style="position:relative;${P};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:40px"><span class="pill">NEW 早見表に追加</span></div>
    <h2 style="font-size:66px;margin-top:20px">液体ミルクも<br><span class="em">買いライン</span>が出ます</h2>
    <div style="display:flex;flex-direction:column;gap:14px;margin-top:34px">
      ${ekitai.map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--card);border-radius:24px;padding:20px 28px">
        <div><div class="mk">${r.maker}</div><div class="pd" style="font-size:34px">${r.product} ${r.size}</div><div style="font-size:26px;color:var(--sub)">${r.desc}（計${r.total}）</div></div>
        <div class="b"><small>買いライン</small><b>${r.buy}</b></div>
      </div>`).join('')}
    </div>
    <div style="margin-top:auto;text-align:center">
      <p style="font-size:34px">おむつ・保湿ローション・鼻水吸引器も<br>全${ITEM_LABEL}は<span class="em">「買いライン早見表」</span>で</p>
      <div style="display:inline-block;margin-top:26px;background:var(--orange);color:var(--bg);border-radius:999px;padding:26px 56px;font-size:42px;font-weight:900">プロフィールのリンクから ↗</div>
      <p class="foot" style="margin-top:16px">${ASOF}の楽天・Yahoo!最安単価から計算。価格は変動します。</p>
    </div>
  </div>`),
};

// ---------- ストーリーズ 1080×1920（答えは伏せてリンクへ） ----------
const st = {
  'st-01-quiz': doc(1080, 1920, `
  <div class="ring" style="width:900px;height:900px;right:-380px;top:120px"></div>
  <div style="position:relative;padding:230px 64px 0;height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="font-size:130px;font-weight:900;color:var(--orange);line-height:1;margin-top:50px">Q.</div>
    <h1 style="font-size:84px;margin-top:14px">粉ミルク、Amazonで<br><span class="em">いくら以下</span>なら買い？</h1>
    <div style="display:flex;flex-direction:column;gap:14px;margin-top:44px">
      ${milk.slice(0, 3).map((r) => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:var(--card);border-radius:24px;padding:20px 28px">
        <div><div class="mk">${r.maker}</div><div class="pd">${r.product}（${r.pack}）</div></div>
        <div style="font-size:52px;font-weight:900;color:var(--orange);letter-spacing:.1em">¥？？？</div>
      </div>`).join('')}
    </div>
    <div style="margin-top:40px;text-align:center;font-size:38px;font-weight:900">答えはここから ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-ranking': doc(1600, 900, `
  <div style="padding:48px 56px;height:100%;display:grid;grid-template-columns:470px 1fr;gap:44px">
    <div style="display:flex;flex-direction:column">
      ${BRAND}
      <div style="font-size:110px;font-weight:900;color:var(--orange);line-height:1;margin-top:46px">Q.</div>
      <h1 style="font-size:58px;margin-top:12px">粉ミルク、<br>Amazonで<br><span class="em">いくら以下</span>なら<br>買い？</h1>
      <p style="font-size:26px;color:var(--sub);margin-top:auto;line-height:1.5">${ASOF}・楽天・Yahoo!の最安単価×同じ数量で計算。価格は変動します。※Amazonの公式サイトではありません。</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:10px;justify-content:center">
      <div style="font-size:30px;color:var(--orange);font-weight:900">A. 100gあたり安い順</div>
      ${rankRows(milk).replace(/class="rank"/g, 'class="rank" style="padding:8px 24px"')}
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
      return [...p.querySelectorAll('*')].some((el) => !el.classList.contains('ring') && el.getBoundingClientRect().bottom > p.clientHeight + 1);
    });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: size.w, height: size.h } });
    console.log(`${name}.png ${size.w}x${size.h}${overflow ? '  ⚠ はみ出しあり' : ''}`);
    await page.close();
  }
  await browser.close();
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${ITEM_COUNT}品目）`);
})();
