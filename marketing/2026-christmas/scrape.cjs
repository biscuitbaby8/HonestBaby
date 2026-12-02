// 本番のクリスマス特設ページ（/christmas）からおもちゃの最安・12月の値動きを読み取り data.json に保存する
// 使い方: node scrape.cjs <出力先.json>
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  const res = await p.goto('https://honestbaby-care.com/christmas', { waitUntil: 'load', timeout: 60000 });
  if (!res || res.status() !== 200) throw new Error(`HTTP ${res && res.status()}`);
  await p.waitForTimeout(4000);
  const data = await p.evaluate(() => {
    const t = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    const items = [...document.querySelectorAll('[data-gift-item]')].map((a) => {
      const tags = [...a.querySelectorAll('span.rounded-full')].map(t);
      const boxes = a.querySelectorAll('.grid.grid-cols-2 > div');
      const priceBox = boxes[0], trendBox = boxes[1];
      const ps = trendBox ? [...trendBox.querySelectorAll('p')].map(t) : [];
      return {
        name: t(a.querySelector('h3')),
        brand: t(a.querySelector('h3 + p')),
        why: t(a.querySelector('h3 + p + p')),
        ages: a.dataset.ages.split(' '),
        themes: a.dataset.themes.split(' '),
        gender: a.dataset.gender,
        tags,
        price: Number(a.dataset.price) || null,
        mall: priceBox ? t(priceBox.querySelectorAll('p')[2]) : '',
        trend: ps.length >= 3 ? ps[1] : null,
        trendNote: ps.length >= 3 ? ps[2] : null,
        safety: t(a.querySelector('p.rounded-lg')).replace(/^安全メモ：/, ''),
      };
    });
    return { fetchedAt: new Date().toISOString(), updated: t([...document.querySelectorAll('p')].find((x) => x.textContent.includes('価格の更新'))), items };
  });
  fs.writeFileSync(process.argv[2] || 'data.json', JSON.stringify(data, null, 1));
  const tr = {};
  data.items.forEach((i) => (tr[i.trend || 'なし'] = (tr[i.trend || 'なし'] || 0) + 1));
  console.log(`${data.items.length}品目 / 価格あり ${data.items.filter((i) => i.price).length} / 12月の値動き`, tr, data.updated);
  await b.close();
})();
