// Use version-entry.py to generate studio18.html from the local studio.html fixture.
// Run against this locally served fixture with playwright-core
// installed. Never visit the host, fetch prices or send a real quotation.
const assert = require('node:assert/strict');
const { chromium } = require('playwright-core');
const origin = 'http://127.0.0.1:8777';
const entry = `${origin}/woodwork/studio18.html`;

async function interactionChecks(context) {
  const page=await context.newPage();
  page.setDefaultTimeout(6000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.goto(entry);
  for(const width of [390,768,1024,1366]){
    await page.setViewportSize({width,height:844});
    assert.ok(await page.isVisible('#brand14'),`Missing version at ${width}`);
    assert.match(await page.textContent('#brand14'),/18/);
  }
  const inspector=page.locator('.ks-work:visible .inspector17');
  const go=async tab=>inspector.locator(`[data-id=${tab}]`).click();
  const product=async i=>page.locator('#products button').nth(i).click();
  await page.locator('#cabinet [data-bay]').nth(1).click();
  assert.equal(await inspector.getAttribute('data-tab'),'layout');
  assert.equal(await page.inputValue('#bay'),'1');
  await go('size');
  await page.fill('#w','40');
  assert.ok(await inspector.locator('.primary17').isDisabled());
  await page.fill('#w','320');
  await page.locator('#w').blur();
  assert.ok(await inspector.locator('.primary17').isEnabled());
  await page.locator('.history17 button').first().click();
  assert.equal(await page.inputValue('#w'),'240');
  await page.locator('.history17 button').last().click();
  await product(1);
  const width=page.locator('#controls4 [name=w]');
  await width.fill('300');await width.blur();
  await page.locator('.history17 button').first().click();
  assert.equal(await width.inputValue(),'360');
  await page.locator('#sk4 [data-unit]').nth(1).click();
  assert.equal(await inspector.getAttribute('data-tab'),'layout');
  assert.equal(await page.evaluate(()=>Editor8.pos),1);
  await go('paint');
  await page.locator('.schemes17 button').first().click();
  await page.locator('.history17 button').first().click();
  assert.equal(await page.evaluate(()=>ksOther.custom16.paint),undefined);
  await page.locator('.history17 button').last().click();
  assert.equal(await page.evaluate(()=>ksOther.custom16.paint),'#21493e');
  await page.locator('#top7 .control17').click();
  await page.fill('#projects8 input','Oasis');
  await page.click('#projects8 form button');
  await page.click('#projects8 .projHead button');
  await page.locator('.schemes17 button').last().click();
  await page.locator('#top7 .control17').click();
  page.once('dialog',dlg=>dlg.accept());
  await Promise.all([page.waitForEvent('load'),page.locator('#slots8 button').first().click()]);
  assert.equal(await page.evaluate(()=>ksOther.custom16.paint),'#21493e');
  await product(2);
  await go('paint');
  await product(3);
  await go('tune');
  await product(2);
  assert.equal(await inspector.getAttribute('data-tab'),'paint');
  assert.ok(await page.locator('.carveCards').isVisible());
  await product(0);
  assert.equal(await page.inputValue('#w'),'320');
  assert.ok(await page.locator('.rail17').isVisible(),'View controls lost after switching products');
  assert.deepEqual(errors,[]);
  console.log('Passed: native selection, size validation, undo/redo, saved design restore and product switching');
  await page.close();
}

async function check(context, product, expected, viewport, lang) {
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.setViewportSize(viewport);
  await page.goto(`${entry}?product=${product}`);
  assert.equal(await page.locator('script[src*="?v=18-"],link[href*="?v=18-"]').count(),8);
  assert.match(await page.title(),/18/);
  const inspector = page.locator('.ks-work:visible .inspector17');
  const tab = async name => {
    await inspector.locator(`[data-id="${name}"]`).click();
    assert.deepEqual(errors,[]);
    assert.equal(await inspector.getAttribute('data-tab'),name);
  };
  const canvas = page.locator(product === 'closet' ? '#cabinet' : '#sk4');
  if (await page.locator('html').getAttribute('lang') !== lang) await page.click('#language7');
  await page.waitForSelector('.studio17 .rail17:visible');
  assert.ok(await page.isVisible('#brand14'));
  const fits = await page.evaluate(() =>
    ['#atelier','#top7','.ks-work:not([hidden]) .inspector17'].every(s=>{
      const el=document.querySelector(s);
      return el.scrollWidth <= el.clientWidth+1 && el.scrollHeight <= el.clientHeight+1;
    }));
  assert.ok(fits, `Workspace overflow on ${product} (${viewport.width})`);
  const bounds=await inspector.locator('.primary17').boundingBox();
  assert.ok(bounds.y+bounds.height<=viewport.height,`Calculator off-screen: ${product}`);
  if(product.endsWith('door'))assert.ok(await inspector.locator('[data-id=layout]').isHidden());
  await page.locator('.bar17 > button[aria-label]:not(:has(span))').click();
  assert.ok((await canvas.boundingBox()).width>viewport.width*.9,`Focus not full width: ${product}`);
  await page.keyboard.press('Escape');
  await tab('paint');
  assert.ok(await inspector.locator('[data-fold="paint"]').isVisible(),'Paint section hidden');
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
  const schedules=await page.locator('#sheet15 .table18').count();
  assert.ok(schedules>=1);
  const total=expected+schedules+1;
  assert.equal(await page.locator('#sheet15 .paper17').count(),total);
  const missing=await page.evaluate(()=>{
    const drawn=new Set([...document.querySelectorAll('#sheet15 .balloons18 text')].map(el=>el.textContent));
    const listed=[...document.querySelectorAll('#sheet15 .table18:not(.plan18) td:first-child')].map(el=>el.textContent);
    return {drawn:[...drawn].filter(code=>!listed.includes(code)),listed:listed.filter(code=>!drawn.has(code)&&!code.startsWith('T'))};
  });
  assert.deepEqual(missing,{drawn:[],listed:[]},`Unlinked part codes: ${product}`);
  assert.equal(await page.locator('#sheet15 h2').first().textContent(),title);
  const fitsViewBox=await page.locator('#sheet15 .paper17>svg').evaluateAll(svgs=>svgs.every(svg=>{
    const v=svg.viewBox.baseVal,b=svg.getBBox();
    return b.x>=v.x-1&&b.y>=v.y-1&&b.x+b.width<=v.x+v.width+1&&b.y+b.height<=v.y+v.height+1;
  }));
  assert.ok(fitsViewBox,`Drawing cropped: ${product}`);
  assert.equal(await page.locator('#sheet15 [data-unit], #sheet15 [data-bay]').count(),0);
  const pdf = await page.pdf({preferCSSPageSize:true,printBackground:true});
  const pages = pdf.toString('latin1').match(/\/Type\s*\/Page\b/g)?.length;
  assert.equal(pages,total,`PDF length for ${product}`);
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
  const stored=await page.evaluate(()=>[localStorage,sessionStorage].flatMap(store=>Object.values(store)));
  // Skip image data, where any short word can occur by chance.
  for(const text of stored)assert.doesNotMatch(text.replace(/"[A-Za-z0-9+/=]{200,}"/g,'""'),/\bOMR\b|ر\.ع|price|estimate|"total/i);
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
      if(/price|estimate/.test(url.pathname))throw new Error('Customer page requested a price: '+url.pathname);
      return route.continue();
    });
    await interactionChecks(context);
    for(const [k,count] of Object.entries({closet:2,kitchen:3,'interior-door':2,'exterior-door':2})) {
      await check(context,k,count,{width:1366,height:768},'ar');
      await check(context,k,count,{width:390,height:844},'en');
    }
  } finally {
    await browser.close();
  }
})().catch(error=>{console.error(error);process.exitCode=1});
