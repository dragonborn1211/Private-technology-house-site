// Isolated acceptance test. Only disposable articles, paths and keys are used here.
import assert from 'node:assert/strict';
import { generateKeyPairSync, sign } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { stage } from './blog-stage.mjs';
import { approvalBytes, revision } from './blog-content.mjs';
import { root } from './blog.mjs';

const dir = mkdtempSync(path.join(tmpdir(), 'pth-closed-'));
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
try {
  writeFileSync(key, publicKey.export({ type: 'spki', format: 'pem' }));
  process.env.PTH_BLOG_PUBLIC_KEY = key;
  const first = packet(article);
  assert.throws(() => stage(first, root, '-'), /private_path/);
  assert.throws(() => stage(first, dir, '..'), /private_path/);
  assert.throws(() => stage({ ...first, article: { ...article, title: 'Edited' } }, dir, '-'));
  assert.throws(() => stage(packet({ ...article, updatedAt: '2099-01-01' }), dir, '-'));
  assert.deepEqual(readdirSync(dir), ['key.pem']);
  const receipt = stage(first, dir, '-');
  const file = name => path.join(dir, receipt.release, name);
  assert.deepEqual(stage(first, dir, '-'), receipt);
  const review = readFileSync(file('review.html'), 'utf8');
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
}
