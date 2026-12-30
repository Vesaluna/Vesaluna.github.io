import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ args: ['--no-proxy-server'] });
const root = resolve(import.meta.dirname, '../public');
const origin = 'http://127.0.0.1:8080';
const errors = [];
try {
  for (const width of [1280, 390]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(5000);
    page.on('pageerror', error => errors.push(error.message));
    let fail = false;
    await page.route('**/*', route => {
      const url = new URL(route.request().url());
      if (url.origin !== origin) return route.abort();
      if (fail && url.pathname.endsWith('/search.json')) {
        fail = false;
        return route.fulfill({ status: 503 });
      }
      const file = resolve(root, '.' + decodeURIComponent(url.pathname).replace(/\/$/, '/index.html'));
      assert(file.startsWith(root + '/'));
      return route.fulfill({ path: file });
    });
    for (const prefix of ['/', '/en/', '/it/']) {
      const [post] = JSON.parse(readFileSync(root + prefix + 'search.json'));
      await page.goto(origin + prefix);
      await page.locator('#main-container').waitFor();
      fail = true;
      await page.locator('#site-nav a[href^="' + prefix + 'search/"]').click();
      const retry = page.locator('.site-search-status button');
      await retry.waitFor();
      await page.locator('#site-search-input').fill(post.title);
      await retry.click();
      const result = page.locator('.site-search-results a').first();
      assert.equal(await result.textContent(), post.title);
      await result.click();
      assert.equal(page.url(), origin + post.url);
      await page.locator('#main-container').waitFor();
      const alternate = page.locator('.language-switcher a').first();
      const target = await alternate.evaluate(a => a.href);
      await alternate.click();
      await page.waitForURL(target);
      await page.locator('#main-container').waitFor();
      assert(await page.locator('.language-switcher a').evaluateAll(
        (links, source) => links.some(a => a.href === source), origin + post.url));
      console.log(width, prefix, 'search, retry, article and translation OK');
    }
    await page.goto(origin + '/works/');
    const visibleCards = page.locator('[data-media-target]:visible');
    await page.locator('.media-stats summary').click();
    assert(await page.locator('[data-stat-year="2026"]').isVisible());
    assert.equal(await page.locator('[data-media-type="backlog"]:visible').count(), 0);
    await page.locator('[data-media-filter="game"]').click();
    await page.locator('[data-game-status="GamePerfect"]').click();
    assert(await visibleCards.count() > 0);
    assert(await visibleCards.evaluateAll(cards => cards.every(c => c.dataset.mediaStatus === 'GamePerfect')));
    await page.locator('button[data-media-year="2025"]').click();
    await page.locator('[data-media-filter="backlog"]').click();
    assert(await visibleCards.count() > 0);
    assert(await visibleCards.evaluateAll(cards => cards.every(c =>
      c.dataset.mediaStatus === 'GameUnstarted' && c.closest('section').dataset.mediaYear === '2025')));
    await visibleCards.first().click();
    await page.locator('dialog[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('dialog[open]').waitFor({ state: 'hidden' });
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
