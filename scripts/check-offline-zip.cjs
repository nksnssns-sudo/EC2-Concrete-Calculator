const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const http = require('node:http');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { chromium } = require('playwright');

async function main() {
  const archive = path.resolve(process.argv[2] || '');
  assert.ok(process.argv[2], 'Usage: node scripts/check-offline-zip.cjs <candidate.zip>');
  execFileSync('unzip', ['-t', archive], { stdio: 'ignore' });
  const tempRoot = await fs.mkdtemp(path.join(os.tmpdir(), 'ec2-offline-check-'));
  let server, browser;
  try {
    execFileSync('unzip', ['-q', archive, '-d', tempRoot]);
    const bundle = (await fs.readdir(tempRoot, { withFileTypes: true })).find(entry => entry.isDirectory());
    assert.ok(bundle, 'ZIP must contain a single extracted application directory');
    const root = path.join(tempRoot, bundle.name);
    for (const file of ['index.html', 'style.css', 'src/core.js', 'src/reverse-load.js', 'src/deflection.js',
      'src/deflection-adapter.js', 'src/drawing.js', 'src/report.js', 'src/template.js', 'src/ui.js']) {
      await fs.access(path.join(root, file));
    }
    server = http.createServer(async (req, res) => {
      const requestPath = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
      const target = path.resolve(root, '.' + requestPath);
      if (!target.startsWith(root + path.sep) && target !== root) { res.writeHead(403).end(); return; }
      try {
        const content = await fs.readFile(target);
        const type = path.extname(target) === '.css' ? 'text/css' : path.extname(target) === '.js' ? 'text/javascript' : 'text/html';
        res.writeHead(200, { 'Content-Type': type + '; charset=utf-8' }).end(content);
      } catch { res.writeHead(404).end(); }
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    let executablePath = process.env.CHROMIUM;
    if (!executablePath) for (const candidate of ['/usr/bin/chromium', '/usr/bin/chromium-browser']) {
      try { await fs.access(candidate); executablePath = candidate; break; } catch {}
    }
    browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--no-sandbox'] });
    const context = await browser.newContext();
    const origin = 'http://127.0.0.1:' + server.address().port;
    const external = [];
    await context.route('**/*', route => route.request().url().startsWith(origin + '/')
      ? route.continue() : (external.push(route.request().url()), route.abort()));
    const page = await context.newPage();
    await page.goto(origin + '/index.html');
    assert.equal(await page.evaluate(() => typeof globalThis.EC2?.calculate), 'function', 'SGN core must load offline');
    assert.equal(await page.evaluate(() => typeof globalThis.EC2Deflection?.calculateDeflection), 'function', 'Stage B engine must load offline');
    assert.equal(await page.locator('#interactive-diagram svg').count(), 1, 'interactive SVG template must load offline');
    await page.getByRole('button', { name: 'Oblicz', exact: true }).click();
    assert.equal(await page.locator('#results').isVisible(), true, 'default calculation must run from the offline ZIP');
    assert.deepEqual(external, [], 'offline launch must make no external requests');
    console.log('Offline ZIP verified: complete module set, interactive SVG, calculation and zero external requests.');
    await context.close();
  } finally {
    if (browser) await browser.close();
    if (server) await new Promise(resolve => server.close(resolve));
    await fs.rm(tempRoot, { recursive: true, force: true });
  }
}

main().catch(error => { console.error(error); process.exitCode = 1; });
