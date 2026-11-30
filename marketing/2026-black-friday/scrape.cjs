// 本番の買いライン早見表（/sale/amazon）から実データを読み取り data.json に保存する
const { chromium } = require('playwright');
const fs = require('fs');
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage();
  await p.goto('https://honestbaby-care.com/sale/amazon', { waitUntil: 'load', timeout: 60000 });
  await p.waitForTimeout(4000);
  const data = await p.evaluate(() => {
    const t = (el) => (el ? el.textContent.replace(/\s+/g, ' ').trim() : '');
    const out = { fetchedAt: new Date().toISOString(), hero: t(document.querySelector('h1')), sections: [] };
    document.querySelectorAll('[data-bl-section]').forEach((sec) => {
      const s = { id: sec.dataset.blSection, label: t(sec.querySelector('h2')), groups: [] };
      sec.querySelectorAll('[data-bl-group]').forEach((g) => {
        const grp = { title: t(g.querySelector('h3')), items: [] };
        g.querySelectorAll('[data-bl-item]').forEach((it) => {
          const head = t(it.querySelector('p'));
          const sub = t(it.querySelectorAll('p')[1]);
          const packs = [...it.querySelectorAll('.grid')].map((row) => {
            const sp = row.children;
            return { label: t(sp[0]), buy: t(sp[sp.length === 3 ? 1 : 0]).replace(/.*?¥/, '¥'), chance: t(sp[sp.length - 1]) };
          });
          grp.items.push({ head, sub, type: it.dataset.type, size: it.dataset.size, packs });
        });
        s.groups.push(grp);
      });
      out.sections.push(s);
    });
    return out;
  });
  fs.writeFileSync(process.argv[2] || 'data.json', JSON.stringify(data, null, 1));
  console.log(data.hero, data.sections.map((s) => `${s.label}:${s.groups.reduce((a, g) => a + g.items.length, 0)}`).join(' / '));
  await b.close();
})();
