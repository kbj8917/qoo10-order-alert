// 랭킹형 썸네일 렌더: node tools/render_thumb.js <data.json> <out.png> [product.png] [swatch.jpg]
const { chromium } = require('playwright');
const fs = require('fs'), path = require('path');
const toData = f => f ? `data:image/${path.extname(f).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(f).toString('base64')}` : '';
(async () => {
  const [json, out, product, swatch] = process.argv.slice(2);
  const D = JSON.parse(fs.readFileSync(json, 'utf8'));
  if (product) D.product_photo = toData(product);
  if (swatch) D.swatch_photo = toData(swatch);
  const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 1000, height: 1000 } });
  await p.goto('file://' + path.resolve(__dirname, 'thumb_ranking.html'), { waitUntil: 'networkidle' });
  await p.evaluate(d => window.render(d), D);
  await p.evaluate(() => document.fonts.ready); await p.waitForTimeout(600);
  await (await p.$('#cv')).screenshot({ path: out });
  await b.close();
})();
