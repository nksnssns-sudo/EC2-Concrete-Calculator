const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const http = require('node:http');
const { chromium } = require('playwright');
const { defaults } = require('../src/core');

async function run() {
  const out = process.env.EC2_SCREENSHOTS || await fs.mkdtemp(path.join(os.tmpdir(), 'ec2-browser-'));
  await fs.mkdir(out,{recursive:true});
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM || '/usr/bin/chromium', args:['--no-sandbox']});
  const files = ['/index.html','/style.css','/src/core.js','/src/drawing.js','/src/report.js','/src/ui.js'];
  const server = http.createServer(async (req,res) => {
    if (!files.includes(req.url)) { res.writeHead(404).end(); return; }
    const ext = path.extname(req.url);
    const types = {'.html':'text/html','.css':'text/css','.js':'text/javascript'};
    res.writeHead(200,{'Content-Type':types[ext]+'; charset=utf-8'});
    res.end(await fs.readFile('.'+req.url));
  });
  await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
  const origin = 'http://127.0.0.1:'+server.address().port;
  try {
    const context = await browser.newContext({acceptDownloads:true, viewport:{width:1150,height:850}});
    await context.route('**/*', route => route.request().url().startsWith(origin+'/') ? route.continue() : route.abort());
    const page = await context.newPage();
    const errors = [];
    context.on('page', tab => tab.on('pageerror', error => errors.push(error.message)));
    page.on('pageerror', error => errors.push(error.message));
    await page.goto(origin+'/index.html');
    const fixture = {...structuredClone(defaults), edges:['free'], freeModel:true, sameStress:true, simple:true,
      partial:true, spanAreaProxy:true, noShearSteel:true, useBlockZ:true, Mspan:32.55,V:32.55,N:0,
      dTop:210,dMin:211,zBottom:201.62408681331092,leff:4000};
    async function importData(input) {
      await page.locator('#load').setInputFiles({name:'input.json',mimeType:'application/json',
        buffer:Buffer.from(JSON.stringify({version:1,input}))});
      await page.waitForFunction(()=>document.querySelector('#message').textContent.includes('Dane wczytane'));
      await page.getByRole('button',{name:'Oblicz',exact:true}).click();
      await page.locator('#results h2').waitFor();
    }
    await importData(fixture);
    assert.match(await page.locator('#summary').innerText(),/360/);
    await page.locator('#results').screenshot({path:path.join(out,'free-edge.png')});
    const popupEvent = page.waitForEvent('popup');
    await page.locator('#details').click();
    const popup = await popupEvent;
    await popup.locator('math').first().waitFor();
    assert.match(await popup.locator('main').innerText(),/l_b,rqd/);
    const toc = popup.getByRole('link',{name:'3 Krawędź swobodna'});
    await toc.click();
    assert.ok(await popup.locator('#r3').isVisible());
    const downloaded = async id => {
      const promise=page.waitForEvent('download');
      await page.locator('#'+id).click();
      const item=await promise;
      assert.equal(await item.failure(),null);
      return fs.readFile(await item.path());
    };
    assert.match((await downloaded('html')).toString(),/<math/);
    assert.match((await downloaded('svg')).toString(),/xmlns="http:\/\/www.w3.org\/2000\/svg"/);
    const png=await downloaded('png');
    assert.equal(png.subarray(1,4).toString(),'PNG');
    assert.equal(png.readUInt32BE(16),1080);
    assert.ok(png.readUInt32BE(20)>2000);
    const json=JSON.parse(await downloaded('save'));
    assert.equal(json.input.Mspan,32.55);
    assert.equal(json.input.T,null);
    assert.equal(json.input.N,0);
    await importData({...json.input,edges:['support']});
    assert.match(await page.locator('#summary').innerText(),/120/);
    assert.match(await popup.locator('main').innerText(),/4 Podpora skrajna/);
    await page.locator('#results').screenshot({path:path.join(out,'supported-edge.png')});
    await page.setViewportSize({width:390,height:844});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth));
    await page.getByLabel('Grubość h [mm]').fill('30');
    assert.equal(await page.locator('#results').isVisible(),false);
    assert.match(await popup.locator('body').innerText(),/Oblicz ponownie/);
    await page.getByRole('button',{name:'Oblicz',exact:true}).click();
    assert.match(await page.locator('#message').innerText(),/otulin/);
    assert.deepEqual(errors,[]);
    console.log('Offline Chromium: formularz, raport, JSON, HTML/SVG/PNG, widok mobilny i walidacja przeszły. Zrzuty: '+out);
  } finally { await browser.close(); server.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
