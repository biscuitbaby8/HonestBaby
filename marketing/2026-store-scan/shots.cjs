// 「値札を撮って、ネットの最安と比べる」の実際の画面を本番で撮る（SNS投稿用）。
// 使い方: node shots.cjs  → out/*.png（iPhone 13 の画面・3倍解像度）
const { chromium, devices } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, 'out');
fs.mkdirSync(OUT, { recursive: true });
const BOX = '[data-cta-position="store_scan"]';

(async () => {
  const b = await chromium.launch();
  const ctx = await b.newContext({ ...devices['iPhone 13'] });
  const p = await ctx.newPage();
  await p.goto('https://honestbaby-care.com/', { waitUntil: 'load' });
  await p.waitForTimeout(4000);
  await p.screenshot({ path: path.join(OUT, '01-home.png') });

  // 写真を選ぶ → 読み取り中
  await p.setInputFiles('input[aria-label="写真を選ぶ"]', path.join(__dirname, 'sample.jpg'));
  await p.waitForSelector(`${BOX} >> text=読み取っています`, { timeout: 10000 }).catch(() => {});
  await p.locator(BOX).scrollIntoViewIfNeeded();
  await p.evaluate((sel) => window.scrollTo(0, document.querySelector(sel).getBoundingClientRect().top + window.scrollY - 70), BOX);
  await p.screenshot({ path: path.join(OUT, '02-reading.png') });

  // 結果。写真から読めなかった容量・メーカーを入れて探し直す（実際の使い方と同じ）
  await p.waitForSelector(`${BOX} >> text=値段はAmazonのページで確かめてください`, { timeout: 90000 });
  if (await p.locator(`${BOX} input[placeholder="60g"]`).count() === 0) await p.click(`${BOX} >> text=直す`);
  await p.fill(`${BOX} input[placeholder="60g"]`, '60g');
  await p.fill(`${BOX} input[placeholder="エジソンママ"]`, 'エジソンママ');
  await p.click(`${BOX} >> text=この内容で探し直す`);
  await p.waitForSelector(`${BOX} >> text=値段はAmazonのページで確かめてください`, { timeout: 90000 });
  await p.waitForTimeout(800);
  const top = async (sel) => p.evaluate((s) => document.querySelector(s).getBoundingClientRect().top + window.scrollY, sel);
  // 商品名・切り替え・判定が画面の上に来るように（ヘッダーの下から）
  await p.evaluate((y) => window.scrollTo(0, y - 190), await top('[role=switch]'));
  await p.screenshot({ path: path.join(OUT, '03-result.png') });

  // まとめ買いも含める
  await p.click('[role=switch]');
  await p.waitForSelector(`${BOX} >> text=/\\d+個で¥/`, { timeout: 90000 }).catch(() => {});
  await p.waitForTimeout(800);
  const sw = await top('[role=switch]');
  await p.evaluate((y) => window.scrollTo(0, y - 190), sw);
  await p.screenshot({ path: path.join(OUT, '04-bulk.png') });

  // 結果全体（縦長1枚）
  await p.locator(BOX).screenshot({ path: path.join(OUT, '05-result-full.png') });
  console.log(await p.locator(BOX).innerText());
  await b.close();
})();
