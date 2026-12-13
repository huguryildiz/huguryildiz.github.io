// Browser checks use the same local build as Lighthouse. No production writes.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const puppeteer = require('puppeteer-core');
const origin = 'http://127.0.0.1:4321';

async function audit() {
  const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH, pipe: true });
  try {
    // Grant clipboard access through CDP; overridePermissions leaves writeText denied
    const cdp = await browser.target().createCDPSession();
    await cdp.send('Browser.grantPermissions', { origin, permissions: ['clipboardReadWrite', 'clipboardSanitizedWrite'] });
    const page = await browser.defaultBrowserContext().newPage();
    const errors = [];
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', msg => {
      if (msg.type() === 'error' && msg.location().url?.startsWith(origin)) errors.push(msg.text());
    });
    page.on('response', response => {
      if (response.url().startsWith(origin) && response.status() >= 400) errors.push(response.url());
    });
    const urls = [...fs.readFileSync('dist/sitemap.xml', 'utf8').matchAll(/<loc>https:\/\/huguryildiz\.com(\/[^<]*?)<\/loc>/g)]
      .map(m => m[1]).filter(path => path.endsWith('/'));
    assert(urls.includes('/') && urls.includes('/publications/'));
    for (const width of [390, 1440]) {
      await page.setViewport({ width, height: 844 });
      for (const path of [...urls, '/404.html']) {
        await page.goto(origin + path, { waitUntil: 'load' });
        if (path.startsWith('/talks/')) {
          // Standalone slide pages have no site layout or theme toggle: check overflow only
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          assert(overflow <= 1, path + ' overflows at ' + width);
          continue;
        }
        for (let i = 0; i < 2; i++) {
          await page.click('#themeToggle');
          const layout = await page.evaluate(() => ({
            theme: document.documentElement.dataset.theme,
            overflow: document.documentElement.scrollWidth - innerWidth
          }));
          assert.equal(layout.theme, i ? 'dark' : 'light', path);
          assert(layout.overflow <= 1, path + ' overflows at ' + width);
        }
        if (path === '/') {
          await page.focus('.more-profiles summary');
          await page.keyboard.press('Enter');
          assert(await page.$('.more-profiles[open]'));
          // Activate the link in the DOM; the arrival animation can cover it for a pointer click
          await page.$eval('a[href="#home-selected"]', a => a.click());
          await page.waitForFunction(() => location.hash === '#home-selected', { timeout: 5000 });
        }
        if (path === '/publications/') {
          await page.focus('#typeSeg [data-type="journal"]');
          await page.keyboard.press('Enter');
          assert(await page.$('#typeSeg [data-type="journal"][aria-pressed="true"]'));
          const copy = '.pub[data-type="journal"] button[data-bib]';
          await page.focus(copy);
          await page.keyboard.press('Enter');
          await page.waitForFunction(s => document.querySelector(s).textContent === 'Copied', {}, copy);
          assert.equal(await page.evaluate(() => navigator.clipboard.readText()),
            await page.$eval(copy, b => b.dataset.bib));
          await page.click('#resetBtn');
        }
      }
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
audit().catch(error => { console.error(error); process.exitCode = 1; });
