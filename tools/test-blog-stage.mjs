// Isolated acceptance test. Only disposable articles, paths and keys are used here.
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { parseHTML } from 'linkedom';
import { prepareBuild } from './blog-publish.mjs';
import { approvalBytes, revision } from './blog-content.mjs';
import { ledger, root as project } from './blog.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'pth-closed-'));
const root = mkdtempSync(path.join(tmpdir(), 'pth-closed-site-'));
const { publicKey, privateKey } = generateKeyPairSync('ed25519');
const article = {
  id: 'closed-test', slug: 'closed-test', locale: 'ru', version: 1, status: 'published',
  title: 'Закрытая сборка', description: 'Проверяем сборку.', category: 'Тест',
  canonical: 'https://privatechouse.ru/blog/closed-test/', publishedAt: '2020-04-04', updatedAt: '2020-04-04',
  body: '## Результат\n\nТолько локальная проверка.', related: ['/automation'],
  sources: [{ title: 'Ссылка', url: 'https://example.org/' }],
  seoTitle: 'Закрытая проверка | PTH', seoDescription: 'Проверка передачи синтетического материала.',
};
const packet = a => ({
  destination: 'privatechouse.ru', schema: 'pth.blog.v2', article: a, approvedRevision: revision(a),
  signature: sign(null, approvalBytes(a), privateKey).toString('base64url'),
});
const key = path.join(dir, 'key.pem');
function withoutCover(html, selector = 'main') {
  const content = parseHTML(html).document.querySelector(selector);
  assert.ok(content?.textContent.includes(article.title), 'Expected the test article');
  assert.equal(content.querySelector('img,picture,svg image'), null, 'Social cover leaked into the blog');
}
try {
  // Never verify production signatures with the disposable test key.
  prepareBuild(project, root, true);
  rmSync(path.join(root, ledger), { recursive: true, force: true });
  const { bundle, stage } = await import(pathToFileURL(path.join(root, 'tools/blog-stage.mjs')));
  const { renderPage } = await import(pathToFileURL(path.join(root, 'tools/blog.mjs')));
  writeFileSync(key, publicKey.export({ type: 'spki', format: 'pem' }));
  process.env.PTH_BLOG_PUBLIC_KEY = key;
  const first = packet(article);
  const input = {
    article: { ...article, status: 'draft' }, mode: 'pilot', slot: 'Стенд', cover: '/9j/2Q==',
    posts: Object.fromEntries(['telegram', 'max', 'vk'].map(c => [c,
      'Пример <test> & проверка\nЧитать полностью на сайте\n' + article.canonical +
      '?utm_source=' + c + '&utm_medium=social&utm_campaign=pth_expertise_2020_04&utm_content=closed_test_note_v1']))
  };
  const attachment = bundle(input);
  assert.equal(attachment.digest, first.approvedRevision);
  assert.match(attachment.html, /&lt;test&gt;/);
  assert.doesNotMatch(attachment.html, /href="https?:|<script/);
  const doc = parseHTML(attachment.html).document;
  const images = doc.querySelectorAll('img');
  assert.equal(images.length, 1);
  assert.ok(images[0].closest('#post-telegram details:not([open]) figure'));
  assert.equal(doc.querySelector('#review img'), null);
  assert.ok(attachment.html.indexOf('<img') > attachment.html.indexOf('</article>'));
  for (const [platform, text] of Object.entries(input.posts)) {
    const section = doc.querySelector('#post-' + platform);
    assert.equal(section.querySelector('p').textContent, text);
    assert.equal(section.querySelector('a.post-read[href="#article"]').textContent, 'Читать полностью на сайте');
    assert.equal(section.querySelector('a.post-url[href="#article"]').textContent, text.split('\n').at(-1));
  }
  assert.equal(images[0].getAttribute('src'), 'data:image/jpeg;base64,' + input.cover);
  withoutCover(attachment.html, 'main article');
  withoutCover(renderPage('preview', [input.article], input.article, true));
  for (const vk of [input.posts.max, input.posts.vk.slice(0, -1), '']) {
    assert.throws(() => bundle({ ...input, posts: { ...input.posts, vk } }), /invalid_post/);
  }
  assert.throws(() => stage(first, root, '-'), /private_path/);
  assert.throws(() => stage(first, dir, '..'), /private_path/);
  assert.throws(() => stage({ ...first, article: { ...article, title: 'Edited' } }, dir, '-'));
  assert.throws(() => stage(packet({ ...article, updatedAt: '2099-01-01' }), dir, '-'));
  assert.deepEqual(readdirSync(dir), ['key.pem']);
  const receipt = stage(first, dir, '-');
  const file = name => path.join(dir, receipt.release, name);
  assert.deepEqual(stage(first, dir, '-'), receipt);
  const review = readFileSync(file('review.html'), 'utf8');
  withoutCover(review);
  withoutCover(readFileSync(file('blog/index.html'), 'utf8'));
  withoutCover(readFileSync(file('blog/' + article.slug + '/index.html'), 'utf8'));
  assert.match(review, /noindex/);
  assert.doesNotMatch(review, /<script|<iframe|href="(?!#)/);
  assert.ok(JSON.parse(readFileSync(file('changes.json'))).urls.includes(article.canonical));
  assert.throws(() => stage(first, dir, receipt.release), /revision_conflict/);
  const original = readFileSync(file('receipt.json'));
  delete receipt.files['sitemap.xml'];
  writeFileSync(file('receipt.json'), JSON.stringify(receipt));
  assert.throws(() => stage(first, dir, '-'), /invalid_receipt/);
  writeFileSync(file('receipt.json'), original);
  writeFileSync(file('review.html'), 'corrupt');
  assert.throws(() => stage(first, dir, '-'), /damaged_release/);
  assert.throws(() => stage(packet({ ...article, version: 2 }), dir, receipt.release), /damaged_release/);
  assert.equal(readdirSync(dir).length, 2);
  console.log('PASS private staging, signed identity, duplicate, stale replay, changes, cache integrity, cleanup');
} finally {
  rmSync(dir, { recursive: true, force: true });
  rmSync(root, { recursive: true, force: true });
}
