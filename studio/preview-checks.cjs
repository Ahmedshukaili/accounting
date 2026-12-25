// Run against a rebuilt, locally served studio.html fixture with playwright-core
// installed. Never visit the host, fetch prices or send a real quotation.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const origin = 'http://127.0.0.1:8777';

async function check(context, product, expected, viewport, lang) {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize(viewport);
  await page.goto(`${origin}/woodwork/studio.html?product=${product}`);
  const inspector = page.locator('.ks-work:visible .inspector17');
  const tab = name => inspector.locator(`[data-id="${name}"]`).click();
  const canvas = page.locator(product === 'closet' ? '#cabinet' : '#sk4');
  if (await page.locator('html').getAttribute('lang') !== lang) await page.click('#language7');
  await page.waitForSelector('.studio17 .rail17:visible');
  const fits = await page.evaluate(() =>
    ['#atelier','#top7','.ks-work:not([hidden]) .inspector17'].every(s=>{
      const el=document.querySelector(s);
      return el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1;
    }));
  assert.ok(fits, `Workspace overflow on ${product} (${viewport.width})`);
  await tab('paint');
  if (product === 'closet') await inspector.locator('[data-color="#21493e"]').click();
  else await inspector.locator('.schemes17 button').first().click();
  await page.waitForFunction(id=>document.querySelector(id).innerHTML.includes('rgb(33,73,62)'),
    product==='closet'?'#cabinet':'#sk4');
  await tab('tune');
  const option = {closet:'front', kitchen:'splash', 'interior-door':'glass', 'exterior-door':'side'}[product];
  await inspector.locator(`[data-opt="${option}"]`).selectOption('1');
  await tab('sheet');
  const title = `Sample <${product}> & studio`;
  await inspector.locator('[data-opt=project]').fill(title);
  await page.locator('.rail17 .zoom17 button').last().click();
  const before = await canvas.getAttribute('viewBox');
  assert.notEqual(before,'0 0 640 434');
  await inspector.locator('.bottom17 button').first().click();
  await page.waitForSelector('#sheet15[open]');
  assert.equal(await page.locator('#sheet15 .paper17').count(),expected+1);
  assert.equal(await page.locator('#sheet15 h2').first().textContent(),title);
  assert.equal(await page.locator('#sheet15 svg').first().getAttribute('viewBox'),'0 0 640 434');
  assert.equal(await page.locator('#sheet15 [data-unit], #sheet15 [data-bay]').count(),0);
  const pdf = await page.pdf({preferCSSPageSize:true,printBackground:true});
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  assert.equal(pages,expected+1,`PDF length for ${product}`);
  await page.locator('#sheet15 .actions17 button').last().click();
  assert.equal(await canvas.getAttribute('viewBox'),before);
  await inspector.locator('.primary17').click();
  await page.waitForURL(`${origin}/woodwork/calculators/${product}.php?studio=1`);
  const data = await page.evaluate(key => JSON.parse(sessionStorage.getItem(key)),`ks4-${product}`);
  assert.equal(data.options16.project,title);
  assert.equal(data.options16.paint,'#21493e');
  assert.equal(data.options16[option],1);
  assert.equal(data.views.length,expected);
  assert.ok(data.views.every(([label,image])=>label && image.startsWith('/9j/') && image.length>5000));
  assert.ok(Buffer.byteLength(data.summary)<=5900);
  assert.deepEqual(errors,[]);
  console.log(`${product}, ${lang}, ${viewport.width}px: ${pages} print pages and ${data.views.length} calculator views`);
  await page.close();
}

(async () => {
  const browser = await chromium.launch({executablePath: process.env.CHROME || '/usr/local/bin/google-chrome'});
  try {
    const context = await browser.newContext();
    await context.route('**/*',route=>{
      const url = new URL(route.request().url());
      if(url.origin!==origin)return route.abort();
      if(url.pathname.includes('/calculators/'))return route.fulfill({contentType:'text/html',body:'local calculator stub'});
      if(url.pathname.endsWith('studio_prices.php'))return route.fulfill({json:{success:false}});
      return route.continue();
    });
    for(const [k,count] of Object.entries({closet:2,kitchen:3,'interior-door':1,'exterior-door':1})) {
      await check(context,k,count,{width:1366,height:768},'ar');
      await check(context,k,count,{width:390,height:844},'en');
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
