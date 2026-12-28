// Isolate all generated artifacts, signing keys, metadata and site files from the actual checkout.
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign, createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { approvalBytes, renderMarkdown, revision, verifyPackage } from './blog-content.mjs';
import { approved, articleLinks, blogEntries, blogRoutes, ledgerName, readJson, root } from './blog.mjs';
import { prepareBuild, publish, rollback } from './blog-publish.mjs';
import { routes } from './routes.mjs';

const tmp = mkdtempSync(path.join(tmpdir(), 'pth-pilot-')), copy = path.join(tmp, 'checkout');
const external = process.argv[2];
const { privateKey, publicKey } = generateKeyPairSync('ed25519');
const packetFor = article => ({
  schema: 'pth.blog.v2', destination: 'privatechouse.ru', article, approvedRevision: revision(article),
  signature: sign(null, approvalBytes(article), privateKey).toString('base64url'),
});
const sample = {
  id: 'test-pilot', slug: 'test-pilot', title: 'Проверка формы', description: 'Синтетическая статья для проверки.',
  body: '## Шаги\n\nРаздел для теста со [ссылкой](/services).\n\n## Таблица\n\n| A | B |\n| - | - |\n| 1 | 2 |\n\n## Итоги\n\nУсловия.',
  category: 'Тест', publishedAt: '2026-01-02', updatedAt: '2026-01-02', seoTitle: 'Проверка формы | PTH',
  seoDescription: 'Локальная проверка публикации синтетической статьи.', canonical: 'https://privatechouse.ru/blog/test-pilot/',
  status: 'published', version: 1, locale: 'ru', sources: [{ title: 'Пример', url: 'https://privatechouse.ru/services' }],
  related: ['/solutions/site-leads', '/work/tg-crm', '/bitrix24'],
};
const packet = external ? readJson(path.join(external, 'approval-2.json')) : packetFor(sample);
const updated = external ? readJson(path.join(external, 'approval-3.json')) :
  packetFor({ ...sample, version: 2, title: 'Изменённый заголовок', updatedAt: '2026-01-03' });
const state = path.join(tmp, 'private');
process.env.PTH_BLOG_STATE = state;
const key = external ? path.join(external, 'owner.pem') : path.join(tmp, 'public.pem');
const send = material => {
  const file = path.join(tmp, 'inbox.json');
  writeFileSync(file, JSON.stringify(material));
  return publish(file, copy);
};
const contents = file => readFileSync(path.join(copy, file), 'utf8');
const fingerprint = () => {
  const hash = createHash('sha256');
  const files = ['sitemap.xml', '404.html', ...routes(blogEntries(copy), copy).map(a => a.file),
    ...approved(copy).map(a => 'tools/blog-approved/' + ledgerName(a))];
  for (const file of files.sort()) hash.update(file).update(contents(file));
  return hash.digest('hex');
};

function stableRelease() {
  const expected = fingerprint();
  for (let run = 1; run <= 2; run++) {
    execFileSync(process.execPath, ['tools/bump.mjs'], { cwd: copy, stdio: 'pipe' });
    assert.equal(fingerprint(), expected, 'Active release changed on rebuild ' + run);
  }
  const entries = blogEntries(copy);
  for (const {file, locale} of [...routes(entries, copy), {file:'404.html', locale:'ru'}]) {
    const active = entries.some(entry => entry.locale === locale);
    const en = locale === 'en';
    const { document } = parseHTML(contents(file));
    const menus = document.querySelectorAll('.nav, .menu-nav, .foot-nav .foot-ln:first-child');
    assert.equal(menus.length, 4, file);
    for (const nav of menus) {
      const links = nav.querySelectorAll('a[href="/blog/"],a[href="/en/blog/"]');
      assert.equal(links.length, active ? 1 : 0, 'Wrong article link count in ' + file);
      if (!active) continue;
      const item = links[0];
      assert.equal(item.getAttribute('href'), en ? '/en/blog/' : '/blog/', file);
      assert.equal(item.textContent, en ? 'Articles' : 'Статьи', file);
      assert.equal(item.previousElementSibling.textContent, en ? 'How we work' : 'Как работаем', file);
      assert.equal(item.hasAttribute('data-menu-link'), nav.classList.contains('menu-nav'), file);
    }
  }
}

try {
  mkdirSync(state);
  mkdirSync(copy);
  prepareBuild(root, copy);
  // Start without any actual approved copies, even if the development branch already has them.
  rmSync(path.join(copy, 'tools/blog-approved'), { recursive: true, force: true });
  execFileSync(process.execPath, ['tools/bump.mjs'], { cwd: copy, stdio: 'pipe' });
  assert.deepEqual(blogRoutes(copy), []);
  assert(!contents('sitemap.xml').includes('/blog/'));
  assert(!contents('index.html').includes('href="/blog/"'));
  const empty = fingerprint();
  delete process.env.PTH_BLOG_PUBLIC_KEY;
  assert.throws(() => send(packet), /PTH_BLOG_PUBLIC_KEY/);
  if (!external) writeFileSync(key, publicKey.export({ type: 'spki', format: 'pem' }));
  process.env.PTH_BLOG_PUBLIC_KEY = key;
  for (const bad of [{ ...packet, signature: '' }, { ...packet, destination: 'telegram' },
    { ...packet, approvedRevision: '0'.repeat(64) }, { ...packet, article: { ...packet.article, title: 'Подмена' } },
    { ...packet, article: { ...packet.article, status: 'draft' } }, { ...packet, article: { ...packet.article, status: 'deferred' } },
    { ...packet, article: { ...packet.article, status: 'rejected' } }, { ...packet, article: { ...packet.article, slug: '../index' } }]) {
    assert.throws(() => send(bad));
  }
  if (!external) {
    for (const bad of [{ ...sample, status: 'draft' }, { ...sample, updatedAt: '2099-01-01' },
      { ...sample, publishedAt: '2099-01-01', updatedAt: '2099-01-01' }]) {
      assert.throws(() => send(packetFor(bad)), /approval/);
    }
    assert.throws(() => packetFor({ ...sample, sources: [{ title: 'Bad', url: 'javascript:alert(1)' }] }));
    assert.throws(() => packetFor({ ...sample, locale: 'xx' }));
    assert.throws(() => packetFor({ ...sample, seoTitle: '</title><script>1</script>' }));
    assert.throws(() => send(packetFor({ ...sample, related: ['/not-public'] })));
  }
  const unsafe = renderMarkdown('## Раздел\n\n<script>alert(1)</script>\n\n![img](/assets/og.jpg) [bad](javascript:alert%281%29) [unsafe](//outside.test/x)');
  assert(!/<script|<img|href=/.test(unsafe.html));
  assert.throws(() => renderMarkdown('# Extra H1'), /H2/);
  assert.throws(() => renderMarkdown('### Before H2'), /H2/);
  assert.equal(fingerprint(), empty);
  const first = send(packet);
  assert.equal(first.status, 'accepted');
  stableRelease();
  const initial = fingerprint(), route = new URL(packet.article.canonical).pathname;
  assert(readJson(path.join(state, first.transaction, 'manifest.json')).urls.includes(packet.article.canonical));
  assert.deepEqual(blogRoutes(copy), ['/blog/', route]);
  assert.equal(approved(copy).length, 1);
  assert.equal(articleLinks(copy)[0].url, route);
  const doc = parseHTML(contents(route.slice(1) + 'index.html')).document;
  assert.equal(doc.querySelectorAll('h1').length, 1);
  assert.equal(doc.querySelector('link[rel=canonical]').getAttribute('href'), packet.article.canonical);
  assert.equal(doc.querySelector('meta[property="og:type"]').content, 'article');
  assert.equal(doc.querySelector('meta[name=description]').content, packet.article.seoDescription);
  const ld = JSON.parse(doc.querySelector('script[type="application/ld+json"]').textContent)['@graph'][0];
  assert.equal(ld['@type'], 'BlogPosting');
  assert.equal(ld.headline, packet.article.title);
  assert.equal(ld.mainEntityOfPage, packet.article.canonical);
  assert(!doc.querySelector('main img, meta[name=robots], link[hreflang]'));
  assert(contents('sitemap.xml').includes('<loc>' + packet.article.canonical + '</loc>'));
  assert(contents('index.html').includes('href="/blog/"'));
  assert.equal(send(packet).status, 'unchanged');
  assert.equal(fingerprint(), initial);
  if (!external) {
    assert.throws(() => send(packetFor({ ...sample, title: 'Подмена' })), /conflict/);
    assert.throws(() => send(packetFor({ ...sample, id: 'new-id' })), /Duplicate/);
    assert.throws(() => verifyPackage(packetFor(sample), generateKeyPairSync('ed25519').publicKey.export({ type: 'spki', format: 'pem' })));
  }
  const bump = path.join(copy, 'tools/bump.mjs'), original = readFileSync(bump);
  writeFileSync(bump, 'throw new Error("Injected build failure");');
  assert.throws(() => send(updated), /build_failed/);
  writeFileSync(bump, original);
  assert.equal(fingerprint(), initial);
  const second = send(updated);
  assert.equal(second.status, 'accepted');
  assert.throws(() => send(packet), /conflict/);
  assert.notEqual(fingerprint(), initial);
  if (!external) {
    const en = { ...sample, locale: 'en', title: 'Form checks', description: 'Practice article.',
      body: '## Test\n\nCheck delivery.', category: 'Tests', seoTitle: 'Test form | PTH', seoDescription: 'Form test.',
      canonical: 'https://privatechouse.ru/en/blog/test-pilot/', related: ['/en/bitrix24'] };
    const alt = send(packetFor(en));
    assert.equal(blogEntries(copy).length, 4);
    stableRelease();
    for (const entry of blogEntries(copy)) {
      const page = parseHTML(contents(entry.url.slice(1) + 'index.html')).document;
      assert.equal(page.documentElement.lang, entry.locale);
      assert.equal(page.querySelectorAll('link[hreflang]').length, 3);
      assert(page.querySelector('link[href="https://privatechouse.ru' + entry.alternate + '"]'));
      assert(page.querySelector('a[data-lang][href="' + entry.alternate + '"]'));
    }
    rollback(alt.transaction, copy);
    assert(!existsSync(path.join(copy, 'en/blog/index.html')));
  }
  assert.equal(rollback(second.transaction, copy).status, 'rolled_back');
  assert.equal(fingerprint(), initial);
  assert.throws(() => send(updated), /conflict/);
  assert.equal(rollback(first.transaction, copy).status, 'rolled_back');
  assert(!readJson(path.join(state, first.transaction, 'rollback-urls.json')).includes(packet.article.canonical));
  assert.equal(fingerprint(), empty);
  assert(!existsSync(path.join(copy, 'blog/index.html')));
  assert(!readFileSync(path.join(state, 'events.jsonl'), 'utf8').includes(packet.article.title));
  console.log((external ? 'Hermes owner receipts' : 'Synthetic owner receipts') +
    ': approval, isolation, replay, rejection, SEO, staged failure, reapproval and full rollback OK');
} finally { rmSync(tmp, { recursive: true, force: true }); }
