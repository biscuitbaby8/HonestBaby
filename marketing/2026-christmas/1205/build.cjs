// SNS宣伝画像 12/5 分（クリスマス /christmas/2sai）— ガーランド（大きな「2」）→ 吊るした値札（2歳からの6品）→ YES/NO チャート
// 使い方: node ../scrape.cjs data.json && node build.cjs
// 守ること: Amazonの価格は載せない（楽天・Yahoo!のいまの最安のみ）。ロゴ・キャラクター画像・商品写真は使わない（商品名の文字のみ）。
// 品の選び方（好みで選ばない）: 対象年齢の下限が2歳の品（ages[0] === '2'）をページの表示順で。チャートの行き先はサイトのテーマ分けで決める。
//                               リンクは /christmas/2sai へ直接。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const jst = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3);
const ASOF = `${jst.getUTCMonth() + 1}月${jst.getUTCDate()}日時点`;
const DAYS_TO_XMAS = Math.round((Date.UTC(jst.getUTCFullYear(), 11, 25) - Date.UTC(jst.getUTCFullYear(), jst.getUTCMonth(), jst.getUTCDate())) / 864e5);
const AGE = { key: '2', label: '2歳', slug: '2sai' };

const all2 = data.items.filter((x) => x.ages.includes(AGE.key) && x.price);
const debut = data.items.filter((x) => x.ages[0] === AGE.key && x.price).map((x) => ({ ...x, theme: x.tags[1] || '' }));
const byTheme = (...themes) => debut.filter((x) => themes.includes(x.theme));
const CHART = [
  { q: '体を動かすのが好き？', yes: byTheme('乗用・外遊び') },
  { q: 'ごっこ遊び・お世話が好き？', yes: byTheme('ごっこ・おままごと', '人形・お世話') },
  { q: 'つなげる・組み立てるのが好き？', yes: byTheme('ブロック・積み木', '乗り物') },
];
const LAST = byTheme('パズル・ゲーム');
const yen = (n) => `¥${Number(n).toLocaleString()}`;
const shortMall = (m) => m.replace('ショッピング', '').replace('市場', '').replace('・送料無料', '');

// ---------- デザイン ----------
const CSS = `
:root{--bg:#FBF9F7;--deep:#2F4A2B;--green:#5E7259;--orange:#FF9F43;--navy:#232F3E;--text:#5A4C4C;--sub:#8A7C7C;--line:#EFE7E0;--mint:#D9E4D5;--berry:#C9584B}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;display:flex;flex-direction:column}
.em{color:var(--orange)}
.brand{display:flex;align-items:center;gap:12px;font-weight:900;font-size:30px}
.logo{width:46px;height:46px;border-radius:14px;background:var(--deep);display:grid;place-items:center}
.logo svg{width:30px;height:30px}
.foot{font-size:22px;color:var(--sub);line-height:1.5}
.string{position:relative;height:60px}
.string:before{content:"";position:absolute;left:-40px;right:-40px;top:0;height:90px;border-bottom:5px solid var(--green);border-radius:0 0 50% 50%}
.flags{display:flex;justify-content:space-between;padding:0 10px}
.flag{width:0;height:0;border-left:34px solid transparent;border-right:34px solid transparent;border-top:58px solid var(--orange)}
.flag:nth-child(3n+2){border-top-color:var(--green)}.flag:nth-child(3n){border-top-color:var(--berry)}
.tags{display:grid;grid-template-columns:repeat(3,1fr);gap:46px 20px}
.tg{position:relative;background:#fff;border:3px solid var(--line);border-radius:12px 12px 22px 22px;padding:40px 18px 18px;text-align:center;min-height:250px;display:flex;flex-direction:column;justify-content:space-between}
.tg:before{content:"";position:absolute;top:-36px;left:50%;width:3px;height:40px;background:var(--green)}
.tg:after{content:"";position:absolute;top:14px;left:50%;width:16px;height:16px;margin-left:-8px;border-radius:50%;border:4px solid var(--green);background:var(--bg)}
.tg .th{font-size:21px;color:var(--green);font-weight:900}
.tg .nm{font-size:27px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:6px;word-break:auto-phrase}
.tg .pr{font-size:38px;font-weight:900;color:var(--navy);margin-top:10px;line-height:1}
.tg .pr small{display:block;font-size:19px;color:var(--sub);margin-top:6px}
.q{background:var(--deep);color:#fff;border-radius:22px;padding:18px 26px;font-size:34px;font-weight:900}
.yes{display:flex;gap:14px;align-items:stretch;margin:12px 0 0 40px}
.yes .lb{flex:none;width:86px;border-radius:16px;background:var(--orange);color:var(--navy);display:grid;place-items:center;font-size:26px;font-weight:900}
.yes .go{flex:1;background:#fff;border:3px solid var(--line);border-radius:16px;padding:12px 18px;font-size:26px;line-height:1.45;color:var(--navy);font-weight:900}
.yes .go small{color:var(--sub);font-size:22px;margin-left:6px}
.no{margin:10px 0 10px 40px;font-size:24px;color:var(--sub);font-weight:900}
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
const garland = (n) => `<div class="string"></div><div class="flags" style="margin-top:-26px">${'<div class="flag"></div>'.repeat(n)}</div>`;
const tags = (rows) => `<div class="tags">${rows.map((g) => `<div class="tg"><div><div class="th">${g.theme}</div><div class="nm">${g.name}</div></div>
  <div class="pr">${yen(g.price)}<small>いまの最安・${shortMall(g.mall)}</small></div></div>`).join('')}</div>`;
const goList = (arr) => arr.map((g) => `${g.name}<small>${yen(g.price)}</small>`).join('<br>');

// ---------- Instagram（Threads は 01・02） ----------
const IG = { w: 1080, h: 1350 };
const ig = {
  'ig-01-garland': doc(IG.w, IG.h, `
  <div style="padding:56px 64px 52px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <div style="margin-top:30px">${garland(9)}</div>
    <div style="display:flex;align-items:flex-end;gap:20px;margin-top:40px">
      <div style="font-size:400px;font-weight:900;color:var(--deep);line-height:.85">2</div>
      <div style="font-size:84px;font-weight:900;color:var(--deep);margin-bottom:30px">歳の<br>クリスマス</div>
    </div>
    <h1 style="font-size:110px;font-weight:900;color:var(--navy);line-height:1.3;margin-top:60px">なに贈る？</h1>
    <p style="font-size:38px;line-height:1.6;margin-top:24px">2歳から遊べるおもちゃを、吊るしてみました。</p>
    <div style="margin-top:auto;display:flex;justify-content:space-between;align-items:flex-end">
      <div style="font-size:30px;color:var(--green)">クリスマスまで あと${DAYS_TO_XMAS}日</div>
      <div style="font-size:30px;font-weight:900;color:var(--navy)">値札を見る →</div>
    </div>
  </div>`),

  'ig-02-tags': doc(IG.w, IG.h, `
  <div style="padding:50px 52px 40px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:52px;font-weight:900;color:var(--deep);margin-top:16px">2歳から遊べる <span class="em">${debut.length}つ</span></h2>
    <p style="font-size:26px;margin-top:4px">対象年齢が2歳からのもの（サイトの表示順）</p>
    <div style="margin-top:20px">${garland(11)}</div>
    <div style="margin-top:10px">${tags(debut)}</div>
    <p class="foot" style="margin-top:auto">${NOTE}</p>
  </div>`),

  'ig-03-chart': doc(IG.w, IG.h, `
  <div style="padding:50px 56px 44px;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h2 style="font-size:54px;font-weight:900;color:var(--deep);line-height:1.3;margin-top:24px">迷ったら<span class="em">YES/NO</span>で</h2>
    <div style="margin-top:24px">
      ${CHART.map((c) => `<div class="q">${c.q}</div><div class="yes"><div class="lb">YES</div><div class="go">${goList(c.yes)}</div></div><div class="no">NO ↓</div>`).join('')}
      <div class="q" style="background:var(--green)">じっくり1人で遊ぶのが好き？</div>
      <div class="yes"><div class="lb">YES</div><div class="go">${goList(LAST)}</div></div>
    </div>
    <p style="font-size:28px;line-height:1.55;margin-top:auto">2歳向けは全部で${all2.length}品。テーマや予算で絞れる2歳のページは、プロフィールのリンクから。</p>
  </div>`),
};

// ---------- ストーリーズ 1080×1920 ----------
const st = {
  'st-01-tags': doc(1080, 1920, `
  <div style="padding:230px 52px 0;height:100%;display:flex;flex-direction:column">
    <div style="display:flex;justify-content:space-between;align-items:center">${BRAND('var(--deep)')}<div style="font-size:26px;color:var(--sub)">${ASOF}</div></div>
    <h1 style="font-size:70px;font-weight:900;color:var(--deep);line-height:1.3;margin-top:36px">2歳のクリスマス、<br><span class="em">なに贈る？</span></h1>
    <div style="margin-top:30px">${garland(11)}</div>
    <div style="margin-top:10px">${tags(debut)}</div>
    <div style="margin-top:44px;text-align:center;font-size:36px;font-weight:900;color:var(--deep)">2歳のページはここから ↓</div>
  </div>`),
};

// ---------- X 1600×900 ----------
const x = {
  'x-01-tags': doc(1600, 900, `
  <div style="padding:36px 48px;height:100%;display:grid;grid-template-columns:400px 1fr;gap:40px">
    <div style="display:flex;flex-direction:column">
      ${BRAND('var(--deep)')}
      <div style="display:flex;align-items:flex-end;gap:10px;margin-top:40px"><div style="font-size:220px;font-weight:900;color:var(--deep);line-height:.85">2</div><div style="font-size:48px;font-weight:900;color:var(--deep);margin-bottom:14px">歳の<br>クリスマス</div></div>
      <h1 style="font-size:52px;font-weight:900;color:var(--navy);margin-top:30px">なに贈る？</h1>
      <p style="font-size:24px;line-height:1.5;margin-top:12px;color:var(--green)">2歳から遊べる${debut.length}つ（${ASOF}）</p>
      <p style="font-size:18px;line-height:1.5;margin-top:auto;color:var(--sub)">価格は楽天・Yahoo!のいまの最安。変わることがあります。Amazonの価格は掲載していません。</p>
    </div>
    <div>${garland(9)}<div style="margin-top:6px">${tags(debut).replace(/class="tg"/g, 'class="tg" style="min-height:0;padding:34px 14px 14px"')}</div></div>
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
      return [...p.querySelectorAll('*')].some((el) => !el.classList.contains('string') && (el.getBoundingClientRect().bottom > p.clientHeight + 1));
    });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: size.w, height: size.h } });
    console.log(`${name}.png ${size.w}x${size.h}${overflow ? '  ⚠ はみ出しあり' : ''}`);
    await page.close();
  }
  await browser.close();
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・2歳 ${all2.length}品目・2歳から ${debut.length}品・クリスマスまであと${DAYS_TO_XMAS}日）`);
  debut.forEach((g) => console.log(`  ${g.theme}: ${g.name} ${yen(g.price)}（${g.mall}）`));
})();
