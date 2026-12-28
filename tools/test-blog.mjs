// An isolated copy uses a loopback-only server, transient credentials and optional private drafts.
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { generateKeyPairSync, randomBytes, sign } from 'node:crypto';
import { mkdtempSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from 'node:net';
import { once } from 'node:events';
import { chromium, webkit } from 'playwright';
import { approvalBytes, revision } from './blog-content.mjs';
import { prepareBuild } from './blog-publish.mjs';
import { readDraft, root, ledgerName } from './blog.mjs';

const tmp = mkdtempSync(path.join(tmpdir(), 'pth-blog-qa-'));
const copy = path.join(tmp, 'checkout'), password = randomBytes(32).toString('hex');
const [draftPath, screenshots = path.join(tmp, 'shots')] = process.argv.slice(2);
const sample = {
  id: 'test-pilot', slug: 'test-pilot', title: 'Проверка формы', description: 'Синтетическая статья для проверки.',
  body: '## Шаги\n\nРаздел для теста со [ссылкой](/services).\n\n## Таблица\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n## Итоги\n\nУсловия.',
  category: 'Тест', publishedAt: '2026-01-02', updatedAt: '2026-01-02', seoTitle: 'Проверка формы | PTH',
  seoDescription: 'Локальная проверка публикации синтетической статьи.', canonical: 'https://privatechouse.ru/blog/test-pilot',
  status: 'draft', version: 1, locale: 'ru', sources: [{ title: 'Пример', url: 'https://privatechouse.ru/services' }],
  related: ['/solutions/site-leads', '/work/tg-crm', '/bitrix24'],
};
const draftFile = draftPath || path.join(tmp, 'draft.json');
if (!draftPath) writeFileSync(draftFile, JSON.stringify(sample));
const drafts = statSync(draftFile).isDirectory() ?
  readdirSync(draftFile).filter(f => f.endsWith('.json')).map(f => readDraft(path.join(draftFile, f))) : [readDraft(draftFile)];
const draft = drafts[0], previewPath = '/__blog-preview/' + draft.slug + '/';
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const key = path.join(tmp, 'test.pem');
writeFileSync(key, publicKey.export({ type: 'spki', format: 'pem' }));
const env = { ...process.env, PTH_BLOG_DRAFT: draftFile, PTH_BLOG_PREVIEW_PASSWORD: password, PTH_BLOG_PUBLIC_KEY: key };
const listener = createServer().listen(0, '127.0.0.1');
await once(listener, 'listening');
const port = listener.address().port;
listener.close();
const base = 'http://127.0.0.1:' + port;
mkdirSync(screenshots, { recursive: true });
mkdirSync(copy);
prepareBuild(root, copy, true);
const approved = path.join(copy, 'tools/blog-approved');
rmSync(approved, { recursive: true, force: true });
mkdirSync(approved);
// Only synthetic content may be put in a test publication ledger. The original drafts stay private.
const synthetic = { ...sample, id: 'browser', slug: 'browser', status: 'published', canonical: 'https://privatechouse.ru/blog/browser' };
const alternate = { ...synthetic, locale: 'en', title: 'Checking a form', description: 'Private test.',
  category: 'Test', seoTitle: 'Testing forms | PTH', seoDescription: 'A practical test for a form.',
  canonical: 'https://privatechouse.ru/en/blog/browser', related: ['/en/bitrix24'],
  body: '## Steps\n\nTest.\n\n## Table\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n## Results\n\nTest only.' };
for (const article of [synthetic, alternate]) {
  const packet = { schema: 'pth.blog.v2', destination: 'privatechouse.ru', article, approvedRevision: revision(article),
    signature: sign(null, approvalBytes(article), privateKey).toString('base64url') };
  writeFileSync(path.join(approved, ledgerName(article)), JSON.stringify(packet));
}
execFileSync(process.execPath, ['tools/bump.mjs'], { cwd: copy, env, stdio: 'pipe' });
const server = spawn(process.execPath, ['tools/serve.mjs', String(port)], { cwd: copy, env, stdio: ['ignore', 'pipe', 'pipe'] });
try {
  await once(server.stdout, 'data');
  assert.equal((await fetch(base + '/blog', { redirect: 'manual' })).headers.get('location'), '/blog/');
  assert.equal((await fetch(base + '/blog/')).status, 200);
  assert.equal((await fetch(base + '/blog/' + draft.slug)).status, 404);
  assert.equal((await fetch(base + previewPath)).status, 401);
  assert.equal((await fetch(base + previewPath, { headers: { Authorization: 'Basic ' + Buffer.from('pth:invalid').toString('base64') } })).status, 401);
  const sitemap = await (await fetch(base + '/sitemap.xml')).text();
  for (const d of drafts) assert(!sitemap.includes(d.canonical));
  for (const engine of [chromium, webkit]) {
    const browser = await engine.launch();
    try {
      for (const [label, width, height] of [['desktop', 1440, 1000], ['tablet', 768, 1024], ['mobile', 390, 844], ['narrow', 320, 740]]) {
        for (const motion of ['no-preference', 'reduce']) {
          if (engine === webkit && [320, 768].includes(width)) continue;
          const context = await browser.newContext({ viewport: { width, height }, reducedMotion: motion,
            httpCredentials: { username: 'pth', password, origin: base } });
          const page = await context.newPage();
          page.setDefaultTimeout(20000);
          await page.addInitScript(() => {
            window.sawBeam = false;
            document.addEventListener('animationstart', e => {
              if (e.target.matches('[data-lang-beam],[data-scan-beam]')) window.sawBeam = true;
            });
          });
          const checkIntro = async () => {
            await page.waitForFunction(() => document.querySelector('#pt-site.pt-on.g-on main.blog.s-done') &&
              document.querySelector('[data-pt-canvas]')?.width >= innerWidth);
            if (motion === 'reduce') assert.equal(await page.evaluate(() => window.sawBeam), false);
            else await page.waitForFunction(() => window.sawBeam);
            await page.waitForFunction(() => getComputedStyle(document.querySelector('main h1')).opacity === '1');
          };
          const errors = [];
          await context.route('**/*', route => {
            if (new URL(route.request().url()).origin === base) return route.continue();
            errors.push('external request');
            return route.abort();
          });
          page.on('pageerror', e => errors.push(e.message));
          page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
          const shot = async name => {
            await page.waitForLoadState('load');
            await page.evaluate(() => document.fonts.ready);
            const layout = await page.evaluate(() => {
              const over = [...document.querySelectorAll('main *')].filter(el => el.getBoundingClientRect().right > innerWidth);
              return { width: document.documentElement.scrollWidth, viewport: innerWidth,
                excess: over.slice(0, 6).map(el => el.tagName + '.' + el.className) };
            });
            assert(layout.width <= layout.viewport, name + ' overflow ' + JSON.stringify(layout));
            if (name !== 'list') {
              const geometry = await page.evaluate(() => {
                const rect = selector => document.querySelector(selector)?.getBoundingClientRect();
                const header = rect('.hero-hdr'), article = rect('main article'), title = rect('main h1');
                const toc = rect('.blog-toc'), prose = rect('.blog-prose');
                const aligned = (a, b) => Math.abs(a.left - b.left) <= 1 && Math.abs(a.right - b.right) <= 1;
                const wide = innerWidth >= 1040;
                return {
                  full: !wide || (aligned(article, header) && aligned(title, header)),
                  columns: (!wide ? aligned(prose, article) : true) && (!toc || (toc.width > 0 && toc.height > 0 &&
                    (wide ? toc.left >= prose.right && toc.top < prose.bottom && toc.bottom > prose.top
                      : aligned(toc, prose) && toc.bottom <= prose.top))),
                };
              });
              assert.deepEqual(geometry, { full: true, columns: true }, name + ' article layout at ' + width);
            }
            if (engine === chromium && motion === 'reduce') {
              await page.screenshot({ path: path.join(screenshots, label + '-' + name + '.png'), animations: 'disabled' });
            }
          };
          const response = await page.goto(base + '/__blog-preview/');
          assert.equal(response.status(), 200);
          assert.equal(response.headers()['cache-control'], 'private, no-store');
          assert.match(response.headers()['x-robots-tag'], /noindex/);
          await checkIntro();
          const list = page.locator('.blog-list');
          assert.equal(await list.locator('li').count(), drafts.length);
          assert.equal(await list.locator('img').count(), 0);
          await shot('list');
          await list.getByRole('link').first().click();
          // A fast DOM commit can precede the stylesheet response on a busy local server.
          await page.waitForLoadState('load');
          assert.equal(new URL(page.url()).pathname, previewPath);
          assert.equal(await page.locator('h1').textContent(), draft.title);
          assert.match(await page.locator('meta[name=robots]').getAttribute('content'), /noindex/);
          assert.equal(await page.locator('link[rel=canonical], main img, script[src*="consent.js"]').count(), 0);
          await checkIntro();
          await shot('article');
          if (await page.locator('.blog-toc').count()) {
            await page.locator('.blog-toc a').first().focus();
            await page.keyboard.press('Enter');
            await page.waitForURL('**/#section-1');
            assert(await page.locator('#section-1').isVisible());
          }
          await page.getByRole('link', { name: 'Вернуться в блог' }).click();
          // Returning to the catalog starts another navigation. Wait for the shared menu script.
          await page.waitForURL(base + '/__blog-preview/', { waitUntil: 'load' });
          await checkIntro();
          assert.equal(new URL(page.url()).pathname, '/__blog-preview/');
          if (width < 1200) {
            await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
            await page.locator('.hero-hdr [data-menu-open]').click();
            assert(await page.getByRole('dialog').isVisible());
            await page.getByRole('button', { name: 'Закрыть меню' }).click();
          }
          for (const d of drafts.slice(1)) {
            await page.goto(base + '/__blog-preview/' + d.slug + '/');
            assert.equal(await page.locator('h1').textContent(), d.title);
            await page.evaluate(() => document.fonts.ready);
            assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
          }
          await page.addInitScript(() => localStorage.setItem('pt-consent', 'no'));
          await page.goto(base + '/blog/');
          await page.locator('.blog-card a').click();
          await shot('published');
          assert(await page.locator('.blog-table').evaluate(el => el.scrollWidth >= el.clientWidth && getComputedStyle(el).overflowX === 'auto'));
          assert(await page.locator('.blog-table :is(th,td)').evaluateAll(cells => cells.every(cell => getComputedStyle(cell).overflowWrap === 'normal')));
          await page.locator('.hero-hdr [data-lang=en]').click();
          await page.waitForURL('**/en/blog/browser');
          assert.equal(await page.locator('h1').textContent(), alternate.title);
          await shot('published-en');
          await page.locator('.hero-hdr [data-lang=ru]').click();
          await page.waitForURL('**/blog/browser');
          await page.locator('main a[href="/solutions/site-leads"]').click();
          await page.waitForURL('**/solutions/site-leads');
          assert(await page.locator('a[href="/blog/browser"]').count());
          const cta = page.locator('.solution-body .btn[data-tg]');
          await cta.waitFor({ state: 'visible' });
          assert.match(await cta.getAttribute('href'), /^https:\/\/t\.me\/.+\?text=/);
          await cta.evaluate(a => a.addEventListener('click', event => {
            event.preventDefault();
            a.dataset.visited = new URL(a.href).searchParams.get('text');
          }, { once: true }));
          await cta.focus();
          await page.keyboard.press('Enter');
          assert.match(await cta.getAttribute('data-visited'), /подключить/i);
          await page.locator('.reading a[href="/blog/browser"]').first().click();
          await page.waitForURL('**/blog/browser');
          assert.equal(await page.locator('h1').textContent(), synthetic.title);
          await checkIntro();
          assert.deepEqual(errors, [], label + ' browser errors');
          await context.close();
          console.log(engine.name(), width, motion, 'OK');
        }
      }
      const staticContext = await browser.newContext({ javaScriptEnabled: false,
        httpCredentials: { username: 'pth', password, origin: base } });
      const staticPage = await staticContext.newPage();
      await staticPage.goto(base + previewPath);
      assert(await staticPage.getByRole('heading', { name: draft.title }).isVisible());
      assert.equal((await staticPage.request.get(base + '/services')).status(), 200);
      await staticContext.close();
    } finally { await browser.close(); }
  }
} finally {
  server.kill();
  if (server.exitCode === null && server.signalCode === null) await once(server, 'exit');
  rmSync(tmp, { recursive: true, force: true });
}
console.log('Draft isolation, list, RU/EN, reduced motion, accessibility and navigation OK');
