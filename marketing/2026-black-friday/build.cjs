// SNS宣伝画像のビルド（Amazonブラックフライデー 2026）
// 使い方: node scrape.cjs data.json && node build.cjs
//   data.json（本番 /sale/amazon から取得した実データ）を読んで html/*.html を作り、Playwright で out/*.png に撮影する。
// 守ること: Amazonの価格は載せない（楽天・Yahoo!から計算した買いラインのみ）。Amazonのロゴ・メーカーのロゴ・商品写真は使わない。
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');

const DIR = __dirname;
const data = JSON.parse(fs.readFileSync(path.join(DIR, 'data.json'), 'utf8'));
const d = new Date(new Date(data.fetchedAt).getTime() + 9 * 3600e3); // JST
const ASOF = `${d.getUTCMonth() + 1}月${d.getUTCDate()}日時点`;
const ITEM_COUNT = data.sections.reduce((a, s) => a + s.groups.reduce((b, g) => b + g.items.length, 0), 0);
const ITEM_LABEL = `${Math.floor(ITEM_COUNT / 10) * 10}品目以上`;

// ---------- データ取り出し ----------
const sec = (id) => {
  const s = data.sections.find((x) => x.id === id);
  if (!s) throw new Error(`section not found: ${id}`);
  return s;
};
const yen = (s) => (s.match(/¥[\d,]+(?!.*¥)/) || [''])[0];
const splitPack = (label) => {
  const [desc, total] = label.split('計');
  return { desc: desc || '', total: total || label };
};
// 定番（おむつ・ミルク）: グループ名の先頭一致 + 見出し（Mサイズ等）
function staple(id, groupTitle, head, short, packIndex = 0) {
  const g = sec(id).groups.find((x) => x.title.startsWith(groupTitle));
  if (!g) throw new Error(`group not found: ${groupTitle}`);
  const it = head ? g.items.find((x) => x.head === head) : g.items[0];
  if (!it) throw new Error(`item not found: ${groupTitle} ${head}`);
  const p = it.packs[packIndex] || it.packs[0];
  const { desc, total } = splitPack(p.label);
  return { name: short || g.title, desc, total, buy: yen(p.buy), unit: it.sub.split('・')[0] };
}
// 大物: モデル名の先頭一致
function big(id, name, cat, short) {
  const it = sec(id).groups[0].items.find((x) => x.head.startsWith(name));
  if (!it) throw new Error(`model not found: ${name}`);
  return { name: short || it.head, cat, buy: yen(it.packs[0].buy) };
}

const pantsM = [
  staple('omutsu', 'パンパース さらさらケア パンツ', 'Mサイズ', 'パンパース さらさらケア'),
  staple('omutsu', 'パンパース 肌へのいちばん パンツ', 'Mサイズ', 'パンパース 肌へのいちばん'),
  staple('omutsu', 'メリーズ エアスルー パンツ', 'Mサイズ', 'メリーズ エアスルー'),
  staple('omutsu', 'ムーニー ムーニーマン パンツ', 'Mサイズ', 'ムーニーマン'),
  staple('omutsu', 'グーン まっさらさら通気 パンツ', 'Mサイズ', 'グーン まっさらさら通気'),
  staple('omutsu', 'マミーポコ パンツ', 'Mサイズ', 'マミーポコ'),
  staple('omutsu', 'ゲンキ Genki! パンツ', 'Mサイズ', 'ゲンキ'),
];
const pantsL = [
  staple('omutsu', 'パンパース さらさらケア パンツ', 'Lサイズ', 'パンパース さらさらケア'),
  staple('omutsu', 'パンパース 肌へのいちばん パンツ', 'Lサイズ', 'パンパース 肌へのいちばん'),
  staple('omutsu', 'メリーズ エアスルー パンツ', 'Lサイズ', 'メリーズ エアスルー'),
  staple('omutsu', 'ムーニー ムーニーマン パンツ', 'Lサイズ', 'ムーニーマン'),
  staple('omutsu', 'グーン まっさらさら通気 パンツ', 'Lサイズ', 'グーン まっさらさら通気'),
  staple('omutsu', 'マミーポコ パンツ', 'Lサイズ', 'マミーポコ'),
  staple('omutsu', 'ゲンキ Genki! パンツ', 'Lサイズ', 'ゲンキ'),
];
const milk = [
  staple('milk', '明治 ほほえみ', null, '明治 ほほえみ'),
  staple('milk', '森永 はぐくみ', null, '森永 はぐくみ'),
  staple('milk', '森永 E赤ちゃん', null, '森永 E赤ちゃん'),
  staple('milk', '雪印メグミルク ぴゅあ', null, '雪印メグミルク ぴゅあ'),
  staple('milk', 'アイクレオ バランスミルク', null, 'アイクレオ バランスミルク'),
  staple('milk', 'ビーンスターク すこやかM1', null, 'ビーンスターク すこやかM1'),
  staple('milk', '和光堂 レーベンスミルク はいはい', null, '和光堂 はいはい'),
];
const bigs = [
  big('big-stroller', 'コンビ アクビィプラス', 'ベビーカー'),
  big('big-stroller', 'サイベックス リベル', 'ベビーカー'),
  big('big-carrier', 'エルゴベビー オムニ ブリーズ', '抱っこ紐'),
  big('big-carrier', 'ベビービョルン ONE KAI Air', '抱っこ紐'),
  big('big-hilow', 'コンビ ネムリラ Fit AQ', 'ハイローチェア', 'コンビ ネムリラ Fit AQ（手動）'),
  big('big-highchair', 'ストッケ トリップトラップ', 'チェア', 'ストッケ トリップトラップ'),
  big('big-carseat', 'ジョイー アイアーク360°', 'チャイルドシート'),
];
const example = pantsM[2];
const hookEx = pantsL[2]; // 1枚目の例（メリーズ エアスルー L） // 使い方の例（メリーズ エアスルー M）

// ---------- 共通CSS ----------
const CSS = `
:root{--bg:#FBF9F7;--navy:#232F3E;--orange:#FF9F43;--green:#5E7259;--text:#5A4C4C;--line:#EFE7E0;--sub:#8A7C7C}
*{box-sizing:border-box;margin:0;padding:0}
html,body{background:var(--bg)}
body{font-family:'Zen Maru Gothic','M PLUS Rounded 1c',sans-serif;color:var(--text);font-weight:700;-webkit-font-smoothing:antialiased}
.page{position:relative;overflow:hidden;background:var(--bg);display:flex;flex-direction:column}
.brand{display:flex;align-items:center;gap:14px;font-weight:900;color:var(--navy);font-size:34px;letter-spacing:.01em}
.logo{width:52px;height:52px;border-radius:16px;background:var(--navy);display:grid;place-items:center}
.logo svg{width:34px;height:34px}
.asof{font-size:26px;color:var(--sub);font-weight:700}
.top{display:flex;justify-content:space-between;align-items:center}
.pill{display:inline-block;background:var(--orange);color:#fff;font-weight:900;border-radius:999px;padding:8px 26px;font-size:30px}
.pill.navy{background:var(--navy)}
.pill.green{background:var(--green)}
h1,h2{color:var(--navy);font-weight:900;line-height:1.25}
.em{color:var(--orange)}
.rows{display:flex;flex-direction:column;gap:9px}
.row{background:#fff;border:3px solid var(--line);border-radius:26px;display:grid;grid-template-columns:1fr auto;align-items:center;gap:18px;padding:10px 28px}
.row .nm{font-size:34px;font-weight:900;color:var(--navy);line-height:1.2}
.row .ds{font-size:28px;color:var(--sub);margin-top:2px}
.row .ds b{color:var(--green)}
.row .bl{text-align:right;line-height:1}
.row .bl small{display:block;font-size:22px;color:var(--green);font-weight:900;margin-bottom:4px}
.row .bl span{font-size:52px;font-weight:900;color:var(--navy);letter-spacing:-.01em}
.row .bl em{font-style:normal;font-size:30px}
.foot{font-size:24px;color:var(--sub);line-height:1.5}
.foot b{color:var(--text)}
.tag{display:inline-flex;align-items:center;gap:10px}
.swipe{position:absolute;right:56px;bottom:52px;background:var(--navy);color:#fff;border-radius:999px;padding:14px 30px;font-size:30px;font-weight:900}
.dots{position:absolute;inset:0;pointer-events:none;background-image:radial-gradient(#EFE7E0 3px,transparent 3.5px);background-size:44px 44px;opacity:.55}
`;

const LOGO = `<div class="logo"><svg viewBox="0 0 24 24" fill="none"><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="#FF9F43"/></svg></div>`;
const BRAND = `<div class="brand">${LOGO}HonestBaby</div>`;
const NOTE = `楽天・Yahoo!の最安単価×同じ数量で計算（${ASOF}）。価格は変動します。送料別の出品は送料を含みません。Amazonの価格は商品ページでご確認ください。※HonestBabyはAmazonの公式サイトではありません。`;

const NOTE_SHORT = `数字はAmazonで「この金額以下なら買い」のライン＝楽天・Yahoo!の最安単価×同じ数量（${ASOF}）。価格は変動します。※Amazonの公式サイトではありません。`;

// 値札アイコン（図形のみ）
const TAG_SVG = (w, label = '買いライン') => `
<svg width="${w}" viewBox="0 0 420 260" xmlns="http://www.w3.org/2000/svg">
  <path d="M70 20h310a20 20 0 0 1 20 20v180a20 20 0 0 1-20 20H70L10 130Z" fill="#232F3E"/>
  <circle cx="62" cy="130" r="16" fill="#FBF9F7"/>
  <text x="235" y="112" text-anchor="middle" font-family="Zen Maru Gothic" font-weight="900" font-size="42" fill="#FF9F43">${label}</text>
  <text x="235" y="186" text-anchor="middle" font-family="Zen Maru Gothic" font-weight="900" font-size="35" fill="#fff">これ以下なら買い</text>
</svg>`;

function rowsHtml(items, { unit = true } = {}) {
  return items.map((r) => `
    <div class="row">
      <div><div class="nm">${r.name}</div>
        <div class="ds">${r.total}${r.desc ? `（${r.desc}）` : ''}${unit && r.unit ? `　<b>1${r.unit.includes('100g') ? '00g' : '枚'} ${r.unit.split('/')[0]}</b>` : ''}</div></div>
      <div class="bl"><small>買いライン</small><span>${r.buy}</span></div>
    </div>`).join('');
}
function bigRowsHtml(items) {
  return items.map((r) => `
    <div class="row">
      <div><div class="ds" style="margin:0 0 2px">${r.cat}</div><div class="nm">${r.name}</div></div>
      <div class="bl"><small>買いライン</small><span>${r.buy}</span></div>
    </div>`).join('');
}

function doc(w, h, body, extraCss = '') {
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@500;700;900&display=block" rel="stylesheet">
<style>${CSS}.page{width:${w}px;height:${h}px}${extraCss}</style></head><body><div class="page">${body}</div></body></html>`;
}

// ---------- Instagram カルーセル 1080×1350 ----------
const IG = { w: 1080, h: 1350 };
const igPad = 'padding:60px 64px 52px';
function igTable(no, pill, title, lead, rows, { pillClass = '' } = {}) {
  return doc(IG.w, IG.h, `
  <div style="${igPad};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:26px"><span class="pill ${pillClass}">${pill}</span></div>
    <h2 style="font-size:56px;margin-top:16px">${title}</h2>
    <p style="font-size:28px;margin-top:6px">${lead}</p>
    <div class="rows" style="margin-top:20px;flex:1">${rows}</div>
    <p class="foot" style="margin-top:18px">${NOTE}</p>
  </div>
  <div style="position:absolute;right:64px;top:150px;font-size:26px;color:var(--sub)">${no}/7</div>`);
}

const ig = {
  'ig-01-hook': doc(IG.w, IG.h, `
  <div class="dots"></div>
  <div style="position:relative;${igPad};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:80px"><span class="pill navy" style="font-size:34px">Amazonブラックフライデー 11/30〜12/7</span></div>
    <h1 style="font-size:118px;margin-top:40px;letter-spacing:-.02em">その<span class="em">◯%OFF</span>、<br>本当に安い？</h1>
    <p style="font-size:40px;margin-top:40px;line-height:1.6;color:var(--navy)">おむつ・ミルク・ベビーカーが<br><span style="background:linear-gradient(transparent 60%,#FFD9B0 60%)">「いくら以下なら買い」</span>か<br>楽天・Yahoo!の最安値から計算しました</p>
    <div style="margin-top:44px;background:#fff;border:3px solid var(--line);border-radius:28px;padding:22px 30px;display:flex;justify-content:space-between;align-items:center">
      <div><div style="font-size:28px;color:var(--sub)">例）おむつ パンツ Lサイズ</div><div style="font-size:36px;font-weight:900;color:var(--navy)">${hookEx.name} ${hookEx.total}</div></div>
      <div style="text-align:right"><div style="font-size:24px;color:var(--green);font-weight:900">買いライン</div><div style="font-size:56px;font-weight:900;color:var(--navy);line-height:1">${hookEx.buy}</div></div>
    </div>
    <div style="margin-top:auto;display:flex;align-items:flex-end;justify-content:space-between">
      <div>${TAG_SVG(400)}</div>
      <div style="font-size:30px;text-align:right;line-height:1.6;margin-bottom:96px">${ITEM_LABEL}<br>セール中に<b style="color:var(--orange)">保存</b>して見返してね</div>
    </div>
  </div>
  <div class="swipe">スワイプ →</div>`),

  'ig-02-pants-m': igTable(2, 'おむつ パンツ Mサイズ', 'Amazonで<span class="em">この金額以下</span>なら買い',
    '同じ枚数で、楽天・Yahoo!の今日の最安より安いライン', rowsHtml(pantsM)),
  'ig-03-pants-l': igTable(3, 'おむつ パンツ Lサイズ', 'Amazonで<span class="em">この金額以下</span>なら買い',
    '同じ枚数で、楽天・Yahoo!の今日の最安より安いライン', rowsHtml(pantsL)),
  'ig-04-milk': igTable(4, '粉ミルク', 'Amazonで<span class="em">この金額以下</span>なら買い',
    '缶の数が違うときは「100gあたり」で比べてね', rowsHtml(milk), { pillClass: 'green' }),
  'ig-05-big': igTable(5, '人気の大物', 'ベビーカー・抱っこ紐・チェア',
    'Amazonの表示価格がこれ以下なら、楽天・Yahoo!より安い', bigRowsHtml(bigs), { pillClass: 'navy' }),

  'ig-06-howto': doc(IG.w, IG.h, `
  <div style="${igPad};height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">6/7</div></div>
    <div style="margin-top:34px"><span class="pill">使い方</span></div>
    <h2 style="font-size:64px;margin-top:18px">Amazonで見た値段と<br><span class="em">比べるだけ</span></h2>
    <div style="display:flex;flex-direction:column;gap:22px;margin-top:40px">
      ${[
        ['1', 'Amazonで商品を見る', '同じ商品・同じサイズ・同じ枚数（缶数）か確認'],
        ['2', '早見表の「買いライン」を見る', `例：メリーズ エアスルー M ${example.total}（${example.desc}）は <b style="color:var(--navy)">${example.buy}</b>`],
        ['3', 'これ以下なら買い／上ならスルー', `枚数が違うなら1枚あたりで：<br>Amazonの値段 ÷ 枚数 が <b style="color:var(--navy)">${example.unit.split('/')[0]}</b> 以下なら買い`],
      ].map(([n, t, s]) => `
      <div style="display:grid;grid-template-columns:96px 1fr;gap:24px;align-items:center;background:#fff;border:3px solid var(--line);border-radius:28px;padding:26px 30px">
        <div style="width:96px;height:96px;border-radius:50%;background:var(--navy);color:#fff;display:grid;place-items:center;font-size:52px;font-weight:900">${n}</div>
        <div><div style="font-size:40px;font-weight:900;color:var(--navy)">${t}</div><div style="font-size:30px;margin-top:8px;line-height:1.45">${s}</div></div>
      </div>`).join('')}
    </div>
    <div style="margin-top:auto;background:#FFF1E2;border-radius:28px;padding:26px 32px;font-size:30px;line-height:1.55;color:var(--navy)">
      「◯%OFF」は参考価格からの値引き。<br>割引率が大きくても、楽天・Yahoo!の方が安いことがあります。
    </div>
  </div>`),

  'ig-07-cta': doc(IG.w, IG.h, `
  <div class="dots"></div>
  <div style="position:relative;${igPad};height:100%;display:flex;flex-direction:column;align-items:center;text-align:center">
    <div class="top" style="width:100%">${BRAND}<div class="asof">7/7</div></div>
    <div style="margin-top:110px">${TAG_SVG(520)}</div>
    <h2 style="font-size:76px;margin-top:40px">全品目は<br><span class="em">「買いライン早見表」</span>で</h2>
    <div style="display:flex;flex-direction:column;gap:14px;margin-top:44px;font-size:36px;color:var(--navy)">
      <div>✓ おむつ・ミルク・大物 ${ITEM_LABEL}</div>
      <div>✓ 楽天・Yahoo!の最安値から毎日計算</div>
      <div>✓ サイズ・キーワードで絞り込める</div>
    </div>
    <div style="margin-top:auto;background:var(--navy);color:#fff;border-radius:999px;padding:30px 60px;font-size:44px;font-weight:900">プロフィールのリンクから ↗</div>
    <p style="font-size:28px;margin-top:22px;color:var(--sub)">honestbaby-care.com/sale/amazon</p>
  </div>`),
};

// ---------- Instagram ストーリーズ 1080×1920（上下の安全域とリンクスタンプ余白を空ける） ----------
const ST = { w: 1080, h: 1920 };
const STICKER = (h = 330) => `
  <div style="height:${h}px;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;gap:14px">
    <div style="font-size:34px;font-weight:900;color:var(--navy)">↓ 早見表はここから</div>
  </div>`;
function story(body) {
  return doc(ST.w, ST.h, `<div class="dots"></div>
  <div style="position:relative;padding:230px 64px 0;height:100%;display:flex;flex-direction:column">${body}</div>`);
}
const st = {
  'st-01-hook': story(`
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:60px"><span class="pill navy" style="font-size:34px">Amazonブラックフライデー 11/30〜12/7</span></div>
    <h1 style="font-size:116px;margin-top:40px;letter-spacing:-.02em">その<span class="em">◯%OFF</span>、<br>本当に安い？</h1>
    <p style="font-size:42px;margin-top:40px;line-height:1.6;color:var(--navy)">おむつ・ミルク・ベビーカーの<br>「この金額以下なら買い」を<br>${ITEM_LABEL}まとめました</p>
    <div style="margin-top:50px">${TAG_SVG(420)}</div>
    <div style="margin-top:auto;margin-bottom:300px">${STICKER()}</div>`),
  'st-02-pants-l': story(`
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:30px"><span class="pill">おむつ パンツ Lサイズ</span></div>
    <h2 style="font-size:60px;margin-top:16px">Amazonで<span class="em">この金額以下</span>なら買い</h2>
    <div class="rows" style="margin-top:26px">${rowsHtml(pantsL.slice(0, 6))}</div>
    <p class="foot" style="margin-top:14px">楽天・Yahoo!の最安単価×同じ枚数で計算（${ASOF}）。価格は変動します。</p>
    <div style="margin-top:auto;margin-bottom:300px">${STICKER(160)}</div>`),
  'st-03-big': story(`
    <div class="top">${BRAND}<div class="asof">${ASOF}</div></div>
    <div style="margin-top:30px"><span class="pill navy">人気の大物</span></div>
    <h2 style="font-size:60px;margin-top:16px">Amazonで<span class="em">この金額以下</span>なら買い</h2>
    <div class="rows" style="margin-top:26px">${bigRowsHtml(bigs.slice(0, 6))}</div>
    <p class="foot" style="margin-top:14px">楽天・Yahoo!の最安値から計算（${ASOF}）。価格は変動します。</p>
    <div style="margin-top:auto;margin-bottom:300px">${STICKER(160)}</div>`),
};

// ---------- X 1600×900 ----------
const X = { w: 1600, h: 900 };
const xCss = `.row{padding:8px 24px;border-radius:20px;border-width:2px}.row .nm{font-size:28px}.row .ds{font-size:24px;margin-top:0}.row .bl span{font-size:42px}.row .bl small{display:none}.rows{gap:9px}`;
function xTwo(title, left, right, extra = '') {
  return doc(X.w, X.h, `
  <div style="padding:44px 56px 36px;height:100%;display:flex;flex-direction:column">
    <div class="top">${BRAND}<div class="asof">${ASOF}｜Amazonブラックフライデー</div></div>
    <h2 style="font-size:52px;margin-top:18px">${title}</h2>
    <div style="display:grid;grid-template-columns:1fr 1fr;gap:28px;margin-top:20px;flex:1">
      <div>${left}</div><div>${right}</div>
    </div>
    <p class="foot" style="margin-top:10px;font-size:22px">${NOTE_SHORT}${extra}</p>
  </div>`, xCss);
}
const x = {
  'x-01-hook': doc(X.w, X.h, `
  <div class="dots"></div>
  <div style="position:relative;padding:56px 72px;height:100%;display:grid;grid-template-columns:1.15fr .85fr;gap:40px;align-items:center">
    <div>
      ${BRAND}
      <div style="margin-top:44px"><span class="pill navy" style="font-size:30px">Amazonブラックフライデー 11/30〜12/7</span></div>
      <h1 style="font-size:96px;margin-top:30px;letter-spacing:-.02em">その<span class="em">◯%OFF</span>、<br>本当に安い？</h1>
      <p style="font-size:36px;margin-top:30px;line-height:1.55;color:var(--navy)">おむつ・ミルク・ベビーカーの<br>「この金額以下なら買い」を${ITEM_LABEL}</p>
      <p style="font-size:24px;margin-top:22px;color:var(--sub)">楽天・Yahoo!の最安値から毎日計算｜${ASOF}</p>
    </div>
    <div style="display:flex;flex-direction:column;gap:16px">
      <div style="text-align:center">${TAG_SVG(420)}</div>
      <div class="rows">${rowsHtml([pantsL[2], pantsL[0], milk[0]].map((r, i) => ({ ...r, name: r.name + (i < 2 ? ' L' : '') })), { unit: false })}</div>
    </div>
  </div>`, xCss),
  'x-02-pants': xTwo('おむつパンツ　Amazonで<span class="em">この金額以下</span>なら買い',
    `<div style="margin-bottom:12px"><span class="pill" style="font-size:26px">Mサイズ</span></div><div class="rows">${rowsHtml(pantsM.slice(0, 5), { unit: false })}</div>`,
    `<div style="margin-bottom:12px"><span class="pill" style="font-size:26px">Lサイズ</span></div><div class="rows">${rowsHtml(pantsL.slice(0, 5), { unit: false })}</div>`),
  'x-03-milk-big': xTwo('粉ミルク・大物　Amazonで<span class="em">この金額以下</span>なら買い',
    `<div style="margin-bottom:12px"><span class="pill green" style="font-size:26px">粉ミルク</span></div><div class="rows">${rowsHtml(milk.slice(0, 5), { unit: false })}</div>`,
    `<div style="margin-bottom:12px"><span class="pill navy" style="font-size:26px">人気の大物</span></div><div class="rows">${bigRowsHtml(bigs.slice(0, 5))}</div>`),
};

// ---------- 書き出し・撮影 ----------
(async () => {
  const htmlDir = path.join(DIR, 'html');
  const outDir = path.join(DIR, 'out');
  fs.mkdirSync(htmlDir, { recursive: true });
  fs.mkdirSync(outDir, { recursive: true });
  const jobs = [
    ...Object.entries(ig).map(([k, v]) => [k, v, IG]),
    ...Object.entries(st).map(([k, v]) => [k, v, ST]),
    ...Object.entries(x).map(([k, v]) => [k, v, X]),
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
    // はみ出し検出（中身がページ高さを超えていないか）
    const overflow = await page.evaluate(() => {
      const p = document.querySelector('.page');
      return [...p.querySelectorAll('*')].some((el) => el.getBoundingClientRect().bottom > p.clientHeight + 1 && !el.closest('.dots'));
    });
    await page.screenshot({ path: path.join(outDir, `${name}.png`), clip: { x: 0, y: 0, width: size.w, height: size.h } });
    console.log(`${name}.png ${size.w}x${size.h}${overflow ? '  ⚠ はみ出しあり' : ''}`);
    await page.close();
  }
  await browser.close();
  console.log(`使用データ: ${data.fetchedAt}（${ASOF}・${ITEM_COUNT}品目）`);
})();
