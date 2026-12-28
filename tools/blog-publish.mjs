// An inbox package is never copied into the checkout. Only a verified revision and a validated build may replace files.
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import { appendFileSync, copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmdirSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { articlePath, revision, site, verifyPackage } from './blog-content.mjs';
import { approved, blogEntries, ledger, ledgerName, readJson, root, trustKey } from './blog.mjs';
import { fileOf, routes } from './routes.mjs';
import { changedUrls } from './indexnow.mjs';

const hash = data => data == null ? null : createHash('sha256').update(data).digest('hex');
const read = file => existsSync(file) ? readFileSync(file) : null;
function outside(a, b) {
  const rel = path.relative(realpathSync(a), realpathSync(b));
  return rel.split(path.sep)[0] === '..' || path.isAbsolute(rel);
}
const fail = code => { throw Object.assign(new Error(code), { code }); };
const validFile = name => /^(?:(?:en\/)?(?:(?:work|solutions)\/)?[\w-]+\.html|(?:en\/)?blog\/(?:[a-z0-9-]+|[a-z0-9-]+\/index)\.html|sitemap\.xml|tools\/blog-approved\/[a-z0-9-]+\.(?:ru|en)\.json)$/.test(name);

function copyTree(from, to, select, prefix = '') {
  for (const entry of readdirSync(path.join(from, prefix), { withFileTypes: true })) {
    const name = prefix + entry.name;
    if (!select(name, entry.isDirectory())) continue;
    if (entry.isSymbolicLink()) fail('symlink_in_build_tree');
    if (entry.isDirectory()) copyTree(from, to, select, name + '/');
    else if (entry.isFile()) {
      mkdirSync(path.dirname(path.join(to, name)), { recursive: true });
      copyFileSync(path.join(from, name), path.join(to, name));
    }
  }
}

export function prepareBuild(from, to, assets = false) {
  copyTree(from, to, (name, dir) => dir ?
    /^(?:en|work|solutions|blog|tools|tools\/blog-approved|(?:en\/)?blog\/[a-z0-9-]+|en\/(?:work|solutions|blog)|assets)$/.test(name) ||
      (assets && name.startsWith('assets/')) :
    validFile(name) || /^(?:tools\/[^/]+\.(?:mjs|json)|assets\/[^/]+\.(?:js|css)|robots\.txt|favicon\.\w+|apple-touch-icon\.png|package\.json|\.nojekyll)$/.test(name) ||
      (assets && name.startsWith('assets/')));
  symlinkSync(realpathSync(path.join(from, 'node_modules')), path.join(to, 'node_modules'), 'junction');
}

function checkBuild(directory) {
  const entries = blogEntries(directory);
  const known = routes(entries, directory);
  const map = new Map(known.map(route => [route.url, route.file]));
  const xml = readFileSync(path.join(directory, 'sitemap.xml'), 'utf8');
  const locations = Array.from(xml.matchAll(/<loc>(.*?)<\/loc>/g), m => m[1]);
  if (locations.length !== map.size || known.some(page => !locations.includes(site + page.url))) fail('sitemap_mismatch');
  const docs = new Map();
  function doc(url) {
    if (!map.has(url)) fail('unpublished_target');
    if (!docs.has(url)) {
      const file = path.join(directory, map.get(url));
      const d = parseHTML(readFileSync(file, 'utf8')).document;
      if (d.querySelectorAll('h1').length !== 1 || d.querySelector('link[rel=canonical]')?.getAttribute('href') !== site + url ||
          /noindex/i.test(d.querySelector('meta[name=robots]')?.content || '')) fail('invalid_page');
      docs.set(url, d);
    }
    return docs.get(url);
  }
  for (const { url } of entries) {
    const d = doc(url);
    if (!d.querySelector('script[type="application/ld+json"]')) fail('missing_metadata');
    for (const link of d.querySelectorAll('a[href]')) {
      const target = new URL(link.getAttribute('href'), site + url);
      if (target.origin !== site) continue;
      const page = doc(target.pathname);
      if (target.hash && !page.getElementById(decodeURIComponent(target.hash.slice(1))) &&
          !page.querySelector('[data-filter="' + target.hash.slice(1).replace(/[^a-z0-9-]/g, '') + '"]')) fail('unknown_anchor');
    }
  }
  for (const article of approved(directory)) {
    const url = articlePath(article);
    if (doc(url).querySelector('h1').textContent !== article.title) fail('wrong_article');
    for (const back of article.related) {
      const linked = [...doc(back).querySelectorAll('a[href]')].some(a =>
        new URL(a.getAttribute('href'), site + back).pathname === url);
      if (!linked) fail('missing_backlink');
    }
  }
  // The 404 page participates in the shared menus, but must never appear in the XML sitemap.
  return ['404.html', ...known.map(r => r.file)];
}

// The scratch copy has no Git history. Keep older dates when the original document
// is unchanged, and let the signed publication dates win on all blog URLs.
function keepDates(directory, temp) {
  const file = 'sitemap.xml';
  const entries = /<loc>([^<]+)<\/loc>\s*<lastmod>(\d{4}-\d{2}-\d{2})<\/lastmod>/g;
  const old = new Map(Array.from(readFileSync(path.join(directory, file), 'utf8').matchAll(entries), m => [m[1], m[2]]));
  const staged = path.join(temp, file);
  const xml = readFileSync(staged, 'utf8').replace(entries, (match, canonical, date) => {
    const url = new URL(canonical).pathname;
    if (!old.has(canonical) || url.includes('/blog/')) return match;
    const name = fileOf(url);
    if (!validFile(name)) fail('invalid_sitemap_path');
    const source = read(path.join(directory, name));
    const body = readFileSync(path.join(temp, name), 'utf8');
    return source && source.toString('utf8').replace(/\r\n/g, '\n') === body.replace(/\r\n/g, '\n') ?
      match.replace(date, old.get(canonical)) : match;
  });
  write(staged, xml);
}

function write(file, data) {
  if (data === null) {
    if (existsSync(file)) unlinkSync(file);
    return;
  }
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  writeFileSync(temp, data, { flag: 'wx', mode: 0o600 });
  renameSync(temp, file);
}

function swap(directory, entries) {
  const done = [];
  try {
    for (const { file, before, after } of entries) {
      if (!validFile(file)) fail('unexpected_build_output');
      const target = path.join(directory, file);
      if (hash(read(target)) !== hash(before)) fail('checkout_changed');
      mkdirSync(path.dirname(target), { recursive: true });
      if (outside(directory, path.dirname(target)) || (existsSync(target) && lstatSync(target).isSymbolicLink())) fail('invalid_output_path');
      write(target, after);
      done.push({ target, before });
    }
  } catch (error) {
    for (const { target, before } of done.reverse()) write(target, before);
    throw error;
  }
}

function journal(dir, event) {
  appendFileSync(path.join(dir, 'events.jsonl'), JSON.stringify({ at: new Date().toISOString(), ...event }) + '\n', { mode: 0o600 });
}

function withLock(directory, run) {
  const state = process.env.PTH_BLOG_STATE;
  if (!state || !path.isAbsolute(state) || !existsSync(state) || !outside(directory, state)) fail('private_state_required');
  const lock = path.join(state, '.import-lock');
  mkdirSync(lock);
  const context = {};
  try {
    const result = run(state, context);
    journal(state, { ...context, ...result });
    return result;
  } catch (error) {
    journal(state, { ...context, status: 'failed', reason: error.code || 'invalid_package' });
    throw error;
  } finally { rmdirSync(lock); }
}

export function publish(file, directory = root) {
  return withLock(directory, (state, context) => {
    if (!path.isAbsolute(file) || !outside(directory, file)) fail('private_inbox_required');
    const packet = readJson(file);
    if (typeof packet?.article?.id === 'string' && /^[a-z0-9-]{1,64}$/.test(packet.article.id) && Number.isSafeInteger(packet.article.version)) {
      Object.assign(context, { id: packet.article.id, version: packet.article.version });
    }
    const article = verifyPackage(packet, trustKey(directory));
    const { id, locale, version } = article;
    Object.assign(context, { id, locale, version });
    const name = ledgerName(article), target = ledger + '/' + name;
    const previous = approved(directory).find(a => ledgerName(a) === name);
    if (previous?.version === version && revision(previous) === revision(article)) return { status: 'unchanged' };
    const watermark = path.join(state, name + '.version');
    if ((previous && (previous.slug !== article.slug || previous.publishedAt !== article.publishedAt ||
        previous.updatedAt > article.updatedAt || previous.version >= version)) ||
        (existsSync(watermark) && Number(readFileSync(watermark)) >= version)) fail('revision_conflict');
    const temp = mkdtempSync(path.join(tmpdir(), 'pth-blog-stage-'));
    try {
      prepareBuild(directory, temp);
      write(path.join(temp, target), Buffer.from(JSON.stringify(packet, null, 2) + '\n'));
      approved(temp);
      try {
        execFileSync(process.execPath, ['tools/bump.mjs'], { cwd: temp, stdio: 'pipe', timeout: 120000 });
      } catch { fail('build_failed'); }
      const paths = checkBuild(temp);
      keepDates(directory, temp);
      const changes = [target, ...paths, 'sitemap.xml'].map(name => ({
        file: name, before: read(path.join(directory, name)), after: read(path.join(temp, name))
      })).filter(row => hash(row.before) !== hash(row.after));
      const transaction = randomUUID();
      const checkpoint = path.join(state, transaction);
      mkdirSync(checkpoint, { mode: 0o700 });
      const manifest = changes.map(({ file, before, after }, i) => {
        if (before) write(path.join(checkpoint, String(i)), before);
        return { file, before: hash(before), after: hash(after) };
      });
      const urls = changedUrls(readFileSync(path.join(temp, 'sitemap.xml'), 'utf8'), changes.map(row => row.file));
      write(path.join(checkpoint, 'manifest.json'), JSON.stringify({ ...context, manifest, urls }));
      swap(directory, changes);
      try {
        write(watermark, String(version));
      } catch (error) {
        swap(directory, changes.map(({ file, before, after }) => ({ file, before: after, after: before })));
        throw error;
      }
      return { status: 'accepted', transaction, changed: changes.length };
    } finally { rmSync(temp, { recursive: true, force: true }); }
  });
}

export function rollback(transaction, directory = root) {
  return withLock(directory, (state, context) => {
    if (!/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/.test(transaction)) fail('invalid_checkpoint');
    const checkpoint = path.join(state, transaction);
    const receipt = path.join(checkpoint, 'manifest.json');
    const { id, version, locale, manifest } = readJson(receipt);
    Object.assign(context, { id, version, locale });
    const changes = manifest.map(({ file, before, after }, i) => {
      if (!validFile(file)) fail('unexpected_backup_path');
      const current = read(path.join(directory, file)), old = read(path.join(checkpoint, String(i)));
      if (![before, after].includes(hash(current)) || hash(old) !== before) fail('rollback_mismatch');
      return { file, before: current, after: old };
    });
    const touched = changes.filter(c => hash(c.before) !== hash(c.after));
    if (!touched.length) fail('already_rolled_back');
    swap(directory, touched);
    const urls = changedUrls(readFileSync(path.join(directory, 'sitemap.xml'), 'utf8'), touched.map(c => c.file));
    write(path.join(checkpoint, 'rollback-urls.json'), JSON.stringify(urls));
    return { status: 'rolled_back', transaction, changed: changes.length };
  });
}
