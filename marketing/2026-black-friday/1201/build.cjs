// SNS宣伝画像 12/1 分（Amazonブラックフライデー 2026）— チャット風の会話＋レシート風の一覧＋ポスター・テーマは粉ミルク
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

// ---------- デザイン（チャット風・レシート風・ポスター） ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--sub:#8A7C7C;--tint:#E9EFE6;--line:#E6DED6}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px;color:var(--navy)}
.logo{width:46px;height:46px;border-radius:14px;background:var(--navy);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
/* チャット */
.chat{display:flex;flex-direction:column;gap:26px}
.msg{display:flex;gap:18px;align-items:flex-end}
.msg.me{flex-direction:row-reverse}
.av{width:84px;height:84px;border-radius:50%;flex:none;display:grid;place-items:center}
.av.mama{background:#fff;border:3px solid var(--line)}
.av.hb{background:var(--navy)}
.bub{max-width:760px;padding:26px 34px;border-radius:36px;font-size:44px;line-height:1.45;font-weight:900}
.mama-b{background:#fff;color:var(--navy);border-bottom-left-radius:8px;box-shadow:0 2px 0 rgba(0,0,0,.04)}
.hb-b{background:var(--navy);color:#fff;border-bottom-right-radius:8px}
.time{font-size:22px;color:var(--sub);margin-bottom:6px}
/* レシート */
.receipt{background:#fff;position:relative;padding:34px 50px 30px;box-shadow:0 18px 40px rgba(35,47,62,.13);font-feature-settings:"tnum"}
.receipt:before,.receipt:after{content:"";position:absolute;left:0;right:0;height:18px;background:linear-gradient(-45deg,transparent 12px,#fff 0) 0 0/24px 18px repeat-x,linear-gradient(45deg,transparent 12px,#fff 0) 0 0/24px 18px repeat-x}
.receipt:before{top:-17px;transform:scaleY(-1)}
.receipt:after{bottom:-17px}
.dash{border-top:3px dashed #D9D0C7;margin:14px 0}
.li{display:grid;grid-template-columns:52px 1fr auto;align-items:baseline;gap:0 10px;padding:4px 0}
.li .n{font-size:30px;color:var(--sub)}
.li .t{font-size:36px;font-weight:900;color:var(--navy);display:flex;align-items:baseline;gap:10px;white-space:nowrap;overflow:hidden}
.li .t:after{content:"";flex:1;border-bottom:3px dotted #CFC5BB;transform:translateY(-8px)}
.li .p{font-size:44px;font-weight:900;color:var(--navy)}
.li .s{grid-column:2/4;font-size:25px;color:var(--sub);margin-top:-2px}
.li .s b{color:var(--green)}
.bar{height:50px;background:repeating-linear-gradient(90deg,var(--navy) 0 3px,transparent 3px 6px,var(--navy) 6px 11px,transparent 11px 14px,var(--navy) 14px 15px,transparent 15px 20px)}
.foot{font-size:23px;color:var(--sub);line-height:1.5}
`;
const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = `<div class="brand">${LOGO}HonestBaby</div>`;
const MAMA = `<div class="av mama"><svg width="56" viewBox="0 0 56 56"><circle cx="28" cy="30" r="20" fill="#F6E3D3"/><path d="M8 28a20 20 0 0 1 40 0c-6-8-14-10-20-10S14 20 8 28Z" fill="#5A4C4C"/><circle cx="21" cy="31" r="2.5" fill="#5A4C4C"/><circle cx="35" cy="31" r="2.5" fill="#5A4C4C"/><path d="M23 39q5 4 10 0" stroke="#5A4C4C" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg></div>`;
const HB = `<div class="av hb"><svg width="50" viewBox="0 0 24 24"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const NOTE = `買いライン＝楽天・Yahoo!の今日の最安単価×同じ数量（${ASOF}）。価格は変動します。送料別の出品は送料を含みません。※HonestBabyはAmazonの公式サイトではありません。`;
const hohoemi = milk.find((r) => r.product === 'ほほえみ');

function doc(w, h, body, bg = 'var(--bg)') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px;background:${bg}}</style></head><body><div class="page">${body}</div></body></html>`;
}
const mama = (t) => `<div class="msg">${MAMA}<div class="bub mama-b">${t}</div></div>`;
const hb = (t, extra = '') => `<div class="msg me">${HB}<div class="bub hb-b" ${extra}>${t}</div></div>`;
const answerBubble = hb(`楽天・Yahoo!の最安値で<br>計算すると…<div style="margin-top:14px;background:#fff;color:var(--navy);border-radius:22px;padding:18px 24px">
  <div style="font-size:28px;color:var(--sub)">明治 ほほえみ ${hohoemi.size} ${hohoemi.pack}</div>
  <div style="font-size:64px;line-height:1.1"><span class="em">${hohoemi.buy}</span><span style="font-size:36px"> 以下なら買い！</span></div></div>`);
const receiptRows = (rows) => rows.map((r, i) => `
  <div class="li"><span class="n">${String(i + 1).padStart(2, '0')}</span><span class="t">${r.product}</span><span class="p">${r.buy}</span>
  <span class="s">${r.maker}・${r.pack} ／ 100gあたり <b>${r.unit.split('/')[0]}</b></span></div>`).join('');
const receipt = (rows, w) => `
  <div class="receipt" style="width:${w}px">
    <div style="text-align:center"><div style="font-size:30px;color:var(--sub);letter-spacing:.2em">HonestBaby</div>
      <div style="font-size:46px;font-weight:900;color:var(--navy);margin-top:4px">粉ミルク 買いライン</div>
      <div style="font-size:26px;color:var(--sub);margin-top:4px">${ASOF}｜100gあたり安い順</div></div>
    <div class="dash"></div>
    ${receiptRows(rows)}
    <div class="dash"></div>
    <div style="display:flex;justify-content:space-between;font-size:32px;font-weight:900;color:var(--navy)"><span>Amazonで</span><span>この金額<span class="em">以下</span>なら買い</span></div>
    <div class="bar" style="margin-top:22px"></div>
  </div>`;

// ---------- Instagram（Threads は 01・02 を流用） 1080×1350 ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-chat': doc(IG.w, IG.h, `
  <div style="padding:56px 56px 48px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--green)">Amazonブラックフライデー 〜12/7</div></div>
    <div style="text-align:center;margin-top:34px" class="time">${ASOF}</div>
    <div class="chat" style="margin-top:10px">
      ${mama('Amazonで粉ミルクが<br>セールになってる！')}
      ${mama('これって本当に安いの？')}
      ${answerBubble}
      ${mama('ほかのミルクは？')}
      ${hb('7銘柄まとめたよ →')}
    </div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`, 'var(--tint)'),

  'ig-02-receipt': doc(IG.w, IG.h, `
  <div style="padding:44px 0 36px;height:100%;display:flex;flex-direction:column;align-items:center">
    <div style="transform:rotate(-1.2deg);margin-top:10px">${receipt(milk, 900)}</div>
    <p class="foot" style="margin-top:auto;padding:30px 64px 0">${NOTE}</p>
  </div>`),

  'ig-03-poster': doc(IG.w, IG.h, `
  <div style="padding:64px;height:100%;display:flex;flex-direction:column;color:#fff">
    <div style="display:flex;justify-content:space-between;align-items:center"><div class="brand" style="color:#fff">${LOGO}HonestBaby</div><div style="font-size:26px;opacity:.85">${ASOF}</div></div>
    <h1 style="font-size:104px;line-height:1.2;font-weight:900;margin-top:70px">カートに<br>入れる前に、<br><span style="color:var(--orange)">1回だけ</span>見て。</h1>
    <div style="margin-top:50px;background:rgba(255,255,255,.12);border-radius:28px;padding:26px 32px">
      <div style="font-size:30px;color:var(--orange);font-weight:900">NEW 液体ミルクも追加</div>
      ${ekitai.map((r) => `<div style="display:flex;justify-content:space-between;align-items:baseline;margin-top:12px;font-size:32px"><span>${r.product} ${r.desc}</span><b style="font-size:42px">${r.buy}</b></div>`).join('')}
    </div>
    <div style="margin-top:auto">
      <p style="font-size:32px;line-height:1.5">おむつ・ベビーカーも全${ITEM_LABEL}の買いライン</p>
      <div style="display:inline-block;margin-top:20px;background:#fff;color:var(--green);border-radius:999px;padding:24px 52px;font-size:42px;font-weight:900">プロフィールのリンクから ↗</div>
    </div>
  </div>`, 'var(--green)'),
};

// ---------- ストーリーズ 1080×1920（会話形式・答えはリンク先） ----------
const st = {
  'st-01-chat': doc(1080, 1920, `
  <div style="padding:230px 56px 0;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND}<div style="font-size:26px;color:var(--green)">${ASOF}</div></div>
    <div class="chat" style="margin-top:50px">
      ${mama('Amazonで粉ミルクが<br>セールになってる！')}
      ${mama('これって本当に安いの？')}
      ${answerBubble}
      ${mama('ほかの銘柄も知りたい！')}
      ${hb('全部ここにあるよ ↓')}
    </div>
  </div>`, 'var(--tint)'),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-chat-receipt': doc(1600, 900, `
  <div style="padding:40px 48px;height:100%;display:grid;grid-template-columns:1fr 760px;gap:40px;align-items:center">
    <div style="display:flex;flex-direction:column">
      ${BRAND}
      <div class="chat" style="margin-top:36px;gap:18px">
        ${mama('Amazonで粉ミルクが<br>セールになってる！<br>本当に安いの？').replace('class="bub', 'style="font-size:34px" class="bub')}
        ${hb('100gあたりで比べた<br>買いラインはこちら →').replace('class="bub', 'style="font-size:34px" class="bub')}
      </div>
      <p class="foot" style="margin-top:48px;font-size:22px">買いライン＝楽天・Yahoo!の最安単価×同じ数量（${ASOF}）。<br>価格は変動します。※Amazonの公式サイトではありません。</p>
    </div>
    <div style="transform:rotate(-1deg) scale(.8);transform-origin:center">${receipt(milk.slice(0, 5), 760)}</div>
  </div>`, 'var(--tint)'),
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
