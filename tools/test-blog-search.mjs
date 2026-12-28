// Search and navigation in the real password-protected preview. No publishing or external traffic.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { chromium, webkit } from 'playwright';
import { root } from './blog.mjs';

const catalog = '/__blog-preview/';
const related = ['/work/tg-crm', '/bitrix24', '/solutions/site-leads'];
const topic = 'Сайты';
const articles = Array.from({ length: 18 }, (_, index) => {
  const num = String(index + 1).padStart(2, '0');
  const slug = 'qa-search-' + num;
  const title = index === 0 ? 'Проверяем CRM' : index === 17 ?
    'Как проверить путь заказа от первого касания до звонка менеджера, если покупатель меняет способ связи' :
    'Пример ' + num;
  const question = ['Как начать?', 'Как подключить AI?', 'Что такое n8n?'][index] || 'Что проверить?';
  const term = ['', '', '', '', 'Vaultwarden', 'Счётчик', 'СРМ', 'ИИ', 'н8н', 'либречат', 'волтварден'][index];
  return {
    id: slug, slug, locale: 'ru', version: 1, status: 'draft',
    category: index < 3 ? 'Серверы' : index < 6 ? 'Приложения' : topic,
    title, description: index === 3 ? 'Пример чата LibreChat.' : 'Тестовый ответ ' + num + '.',
    body: '## ' + question + '\n\n' + (index === 6 ? 'Заказ' : 'Клиент') + ' ' + num + '. ' + (term || 'Проверка') + '.',
    publishedAt: '2026-01-01', updatedAt: '2026-01-01', seoTitle: title.slice(0, 60),
    seoDescription: 'Локальная проверка ' + num + '.', canonical: 'https://privatechouse.ru/blog/' + slug + '/',
    sources: [{ title: 'Пример источника', url: 'https://privatechouse.ru/services' }], related,
  };
});
const href = a => catalog + a.slug + '/';
const all = articles.map(href).sort();
const sites = articles.filter(a => a.category === topic);
const matches = sites.filter(a => a.body.includes('Клиент')).map(href).sort();
const query = 'кЛиЕнТ';
const secret = randomBytes(32).toString('hex');

async function access(origin) {
  const auth = password => ({ headers: { Authorization: 'Basic ' + Buffer.from('pth:' + password).toString('base64') } });
  for (const url of [catalog, all[0]]) {
    for (const options of [{}, auth('incorrect')]) {
      const denied = await fetch(origin + url, options);
      assert.equal(denied.status, 401);
      assert(!(await denied.text()).includes(articles[0].title));
    }
    const ok = await fetch(origin + url, auth(secret));
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get('x-robots-tag'), /noindex/);
    assert.match(ok.headers.get('cache-control'), /private, no-store/);
    assert.equal(ok.headers.get('referrer-policy'), 'no-referrer');
    assert.match(ok.headers.get('content-security-policy'), /frame-ancestors 'none'/);
    assert(!(await ok.text()).includes(secret));
  }
  assert.equal((await fetch(origin + catalog + 'missing/', auth(secret))).status, 404);
  assert.equal((await fetch(origin + '/blog/' + articles[0].slug + '/')).status, 404);
  for (const url of ['/sitemap.xml', '/blog/']) {
    const body = await (await fetch(origin + url)).text();
    assert(!body.includes(catalog) && !body.includes(articles[0].slug), 'Draft in public ' + url);
  }
  console.log('Private preview authentication, response headers, draft isolation OK');
}

async function layout(page) {
  await page.evaluate(() => document.fonts.ready);
  const over = await page.evaluate(() => {
    const result = [];
    if (document.documentElement.scrollWidth > innerWidth + 1) result.push('document');
    for (const node of document.querySelectorAll('main h1, main h2, main p, .blog-card, .blog-end a, .blog-related a, .blog-search input')) {
      const rect = node.getBoundingClientRect();
      if (rect.width && (rect.left < -1 || rect.right > innerWidth + 1 || node.scrollWidth > node.clientWidth + 1 && node.clientWidth)) {
        result.push(node.tagName + '.' + node.className);
      }
    }
    return result;
  });
  assert.deepEqual(over, [], 'Horizontal overflow');
  assert.equal(await page.locator('link[rel=canonical], main img, script[src*="consent.js"]').count(), 0);
  assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
}

async function scenario(browser, origin, width, motion, js) {
  const label = [browser.browserType().name(), width, js ? motion : 'no-js'].join('/');
  const context = await browser.newContext({
    viewport: { width, height: width === 1440 ? 900 : width === 768 ? 1024 : width === 390 ? 844 : 740 },
    hasTouch: width < 760, reducedMotion: motion, javaScriptEnabled: js, serviceWorkers: 'block',
    httpCredentials: { username: 'pth', password: secret, origin },
  });
  const errors = [];
  try {
    await context.route('**/*', route => {
      if (new URL(route.request().url()).origin === origin) return route.continue();
      errors.push('External request blocked');
      return route.abort();
    });
    const page = await context.newPage();
    page.setDefaultTimeout(7500);
    page.on('pageerror', e => errors.push(e.message));
    page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
    page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + new URL(r.url()).pathname); });
    const list = origin + catalog;
    const search = page.locator('.blog-search input[type="search"]');
    const cards = page.locator('.blog-card:visible a');
    const back = page.locator('.blog-end [data-back]');
    const filter = page.locator('[data-topic="' + topic + '"]');
    const empty = page.locator('.blog-empty button');
    const expectResults = async (wanted, note) => {
      const actual = () => cards.evaluateAll(links => links.map(a => a.getAttribute('href')).sort());
      const until = Date.now() + 2500;
      let got = await actual();
      while (JSON.stringify(got) !== JSON.stringify(wanted) && Date.now() < until) {
        await page.waitForTimeout(50);
        got = await actual();
      }
      assert.deepEqual(got, wanted, label + ': ' + note);
      assert.equal(page.url(), list, 'Local filtering must keep a clean address');
    };
    const checkArticle = async article => {
      await page.waitForURL(origin + href(article));
      await layout(page);
      assert.equal(await page.locator('h1').innerText(), article.title);
      assert.equal(await back.getAttribute('href'), catalog);
      assert(await page.locator('.blog-sources a[href="https://privatechouse.ru/services"]').isVisible());
      for (const url of related) {
        const link = page.locator('.blog-related a[href="' + url + '"]');
        assert(await link.isVisible(), 'Missing related link ' + url);
        assert(await link.locator('.arrow').isVisible(), 'Missing arrow ' + url);
      }
    };

    const response = await page.goto(list);
    assert.equal(response.status(), 200);
    await layout(page);
    await expectResults(all, 'all articles');
    if (!js) {
      const target = articles.at(-1);
      await page.locator('.blog-card a[href="' + href(target) + '"]').click();
      await checkArticle(target);
      await back.click();
      await page.waitForURL(list);
      await expectResults(all, 'ordinary links without JavaScript');
    } else {
      await search.waitFor();
      assert(await page.getByRole('searchbox', { name: /.+/ }).isVisible(), 'Unnamed search field');
      assert.deepEqual(await page.locator('[data-topic]').evaluateAll(nodes => nodes.map(n => n.dataset.topic).sort()),
        ['', 'Сайты', 'Серверы', 'Приложения'].sort());
      const lookup = [
        [['CrM', 'срм', 'ЦРМ'], [0, 6]], [['AI', 'ии'], [1, 7]], [['N8N', 'Н8н'], [2, 8]],
        [['LibreChat', 'ЛИБРЕЧАТ', 'лайбрчат'], [3, 9]], [['Vaultwarden', 'Волтварден'], [4, 10]],
        [['счётчик', 'СЧЕТЧИК'], [5]],
      ];
      for (const [terms, ids] of lookup) for (const term of terms) {
        await search.fill(term);
        await expectResults(ids.map(id => href(articles[id])).sort(), term);
      }
      await filter.focus();
      await page.keyboard.press('Enter');
      await expectResults([], 'intersection is empty');
      assert(await empty.isVisible());
      await empty.click();
      await expectResults(all, 'reset from empty results');
      assert.equal(await search.inputValue(), '');
      assert.equal(await page.locator('[data-topic=""]').getAttribute('aria-pressed'), 'true');
      await filter.click();
      await expectResults(sites.map(href).sort(), 'category only');
      await search.fill(query);
      await expectResults(matches, 'topic and body');
      await page.locator('.blog-reset').click();
      await expectResults(all, 'explicit reset');
      assert.equal(await search.inputValue(), '');
      assert.equal(await filter.getAttribute('aria-pressed'), 'false');

      // A shared query is consumed once. Navigating away must not forward the search term.
      await page.goto(list + '?' + new URLSearchParams({ q: query, topic: 'sites' }));
      await expectResults(matches, 'incoming filter and search');
      const target = articles.at(-1);
      const link = page.locator('.blog-card a[href="' + href(target) + '"]');
      for (const action of ['browser', 'link']) {
        await page.evaluate(() => document.fonts.ready);
        await link.evaluate(a => {
          a.scrollIntoView({ block: 'center', behavior: 'instant' });
          a.focus({ preventScroll: true });
        });
        const y = await page.evaluate(() => scrollY);
        assert(y > 100, 'The fixture must exercise non-zero scroll');
        await page.keyboard.press('Enter');
        await checkArticle(target);
        assert.match(await back.innerText(), /К результатам поиска/);
        if (action === 'browser') await page.goBack();
        else await back.click();
        await page.waitForURL(list);
        await expectResults(matches, 'restored by ' + action);
        assert.equal(await search.inputValue(), query);
        assert.equal(await filter.getAttribute('aria-pressed'), 'true');
        await page.evaluate(() => document.fonts.ready);
        await page.waitForFunction(y => Math.abs(scrollY - y) <= 2, y);
        await layout(page);
      }
      const fresh = await context.newPage();
      await fresh.goto(list);
      assert.equal(await fresh.locator('.blog-card:visible').count(), articles.length, 'Search leaked to another tab');
      await fresh.close();
    }
    assert.deepEqual(errors, [], label);
    console.log(label, 'OK');
  } catch (e) {
    throw new Error(label + ': ' + e.message + (errors.length ? ' ' + errors.join(', ') : ''), { cause: e });
  } finally {
    await context.close();
  }
}

const drafts = mkdtempSync(path.join(tmpdir(), 'pth-blog-search-'));
let server;
try {
  for (const a of articles) writeFileSync(path.join(drafts, a.slug + '.json'), JSON.stringify(a));
  const socket = createServer().listen(0, '127.0.0.1');
  await once(socket, 'listening');
  const port = socket.address().port;
  await new Promise(resolve => socket.close(resolve));
  const origin = 'http://127.0.0.1:' + port;
  server = spawn(process.execPath, ['tools/serve.mjs', String(port)], {
    cwd: root, stdio: ['ignore', 'pipe', 'inherit'],
    env: { ...process.env, PTH_BLOG_DRAFT: drafts, PTH_BLOG_PREVIEW_PASSWORD: secret },
  });
  await Promise.race([
    once(server.stdout, 'data'),
    once(server, 'exit').then(() => { throw new Error('Local preview failed to start'); }),
  ]);
  await access(origin);
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const width of [1440, 390]) {
        await scenario(browser, origin, width, 'reduce', false);
        for (const motion of ['no-preference', 'reduce']) await scenario(browser, origin, width, motion, true);
      }
      if (engine === chromium) for (const width of [320, 768]) await scenario(browser, origin, width, 'reduce', true);
    } finally {
      await browser.close();
    }
  }
} finally {
  if (server?.pid && server.exitCode === null) {
    const exit = once(server, 'exit');
    server.kill();
    await exit;
  }
  rmSync(drafts, { recursive: true, force: true });
}
