// Private hand-off only. This entry point has no credentials, network or deploy command.
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readdirSync,
  realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseHTML } from 'linkedom';
import { articlePath, basePath, escape, revision, validate, verifyPackage } from './blog-content.mjs';
import { approved, blogEntries, ledger, ledgerName, readJson, renderPage, root, trustKey } from './blog.mjs';
import { prepareBuild, publish } from './blog-publish.mjs';
import { fileOf, routes } from './routes.mjs';
import { changedUrls } from './indexnow.mjs';

const hash = data => createHash('sha256').update(data).digest('hex');
const digest = /^[a-f0-9]{64}$/;
function requireValue(value, code) {
  if (!value) throw Object.assign(new Error(code), { code });
}

function offline(document, article) {
  // Extract the actual reader. A bot attachment never executes the site's scripts, loads
  // analytics, requests remote fonts or follows a link to a not-yet-published article.
  const reader = document.querySelector('main article');
  requireValue(reader && !reader.querySelector('script,form,iframe,img,object,embed'), 'invalid_reader');
  const ru = article.locale === 'ru';
  const links = [];
  for (const a of reader.querySelectorAll('a[href]')) {
    const url = a.getAttribute('href');
    if (url.startsWith('#')) continue;
    if (a.closest('.blog-sources')) {
      const address = document.createElement('span');
      address.textContent = url;
      a.append(address);
    } else links.push([a.textContent, url]);
    a.removeAttribute('href');
  }
  const pages = [...document.querySelectorAll('main .blog-related a[href]')]
    .map(a => [a.textContent.trim(), a.getAttribute('href')]);
  const list = (title, items) => items.length ? `<h2 class="mono">${title}</h2><ul>${items.map(([name, url]) =>
    `<li>${escape(name)}<span>${escape(url)}</span></li>`).join('')}</ul>` : '';
  // Copy the column labels for narrow attachment viewers. Unlabelled tables keep their scrollbar.
  for (const table of reader.querySelectorAll('table')) {
    const labels = [...table.querySelectorAll('th')].map(th => th.textContent.trim());
    if (!labels.length || !labels.every(Boolean)) continue;
    for (const row of table.querySelectorAll('tbody tr')) {
      [...row.querySelectorAll('td')].forEach((cell, i) => cell.setAttribute('data-column', labels[i]));
    }
    table.classList.add('labelled');
  }
  // Only the reader needs to travel with the attachment. Leave out cursor images, scripts
  // and external paths. The original font subsets are embedded with their licences.
  const asset = name => readFileSync(path.join(root, 'assets', name), 'utf8').replace(/\r\n/g, '\n');
  const styles = asset('site.css').split('\n')
    .filter(line => /^(?:@font-face|body|\.pt|\.pt \*|\.pt a|\.wrap|\.mono|\.it|\.lead)\{/.test(line))
    .join('\n').replace(/url\((fonts\/[a-z\d-]+\.woff2)\)/g, (_, font) =>
      'url(data:font/woff2;base64,' + readFileSync(path.join(root, 'assets', font)).toString('base64') + ')');
  const licenses = ['manrope', 'jetbrains-mono'].map(name => asset('fonts/OFL-' + name + '.txt')).join('\n');
  return `<!doctype html><html lang="${article.locale}"><head><meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; base-uri 'none'; form-action 'none'">
<meta name="robots" content="noindex,nofollow,noarchive"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escape(article.title)}</title><style>/* ${licenses} */
${styles}
${asset('blog.css')}
.blog-column{padding-block:24px}.pt .blog-column{max-width:1280px;margin:auto}
.blog-column>.mono{overflow-wrap:anywhere;text-wrap:balance}
.blog-column .blog-prose a:not([href]){text-decoration:none;color:inherit}
.blog-sources,.review-info{display:grid;gap:14px;min-width:0;overflow-wrap:anywhere}
.blog-sources a:not([href]){text-decoration:none;color:#eef3f6}
.review-info{margin-top:32px;padding-top:24px;border-top:1px solid rgba(188,211,222,.2)}
.review-info ul{margin:0;padding:0;list-style:none}
.review-info li+li{margin-top:12px}
.blog-sources span,.review-info span{display:block;color:#a7bac7;font-size:15px;line-height:1.55}
.review-info h2,.review-info p{margin:0}
.review-info h2:not(:first-child){margin-top:12px}
@media(max-width:1039px){.blog-toc a{display:block;padding-block:6px}}
@media(max-width:610px){
  .blog-table .labelled,.labelled tbody,.labelled tr,.labelled td{display:block;min-width:0}
  .labelled thead{display:none}
  .blog-prose .labelled td{border:none;text-align:left!important;overflow-wrap:break-word}
  .labelled td:before{display:block;content:attr(data-column);font-size:14px;color:#8ed8f8}
  .labelled tr+tr{border-top:1px solid rgba(188,211,222,.3)}
}
</style></head>
<body><main id="pt-site" class="pt blog"><div class="wrap"><div class="blog-column">
<p class="mono">PTH · ${ru ? 'Закрытый просмотр' : 'Private review'} · v${article.version} · ${escape(article.category)}</p>
${reader.outerHTML}
<aside class="review-info">
${list(ru ? 'Ссылки в тексте' : 'Links in the article', links)}
${list(ru ? 'Связанные страницы' : 'Related pages', pages)}
<h2 class="mono">${ru ? 'Данные для поиска' : 'Search metadata'}</h2>
<p>${escape(article.seoTitle)}</p><p>${escape(article.seoDescription)}</p><span>${escape(article.canonical)}</span>
</aside></div></div></main></body></html>`;
}

function preview(article) {
  validate(article);
  requireValue(article.status === 'draft', 'expected_draft');
  const pages = new Set(routes().map(r => r.url));
  requireValue(article.related.every(url => pages.has(url)), 'invalid_related');
  const { document } = parseHTML(renderPage('preview', [article], article, true));
  return { digest: revision({ ...article, status: 'published' }), html: offline(document, article) };
}

// Standalone attachment for a single editorial decision. It contains the exact final
// channel strings. Link to the embedded reader until the real page is available.
export function bundle({ article, posts, slot, mode, cover }) {
  const view = preview(article);
  const channels = { telegram: 'Telegram', max: 'MAX', vk: 'VK' };
  const names = Object.keys(channels);
  requireValue(article.locale === 'ru' && ['pilot', 'public'].includes(mode) &&
    typeof slot === 'string' && slot.length <= 160 &&
    typeof cover === 'string' && /^\/9j\/[a-zA-Z0-9+/]+=*$/.test(cover) &&
    Buffer.from(cover, 'base64').subarray(-2).toString('hex') === 'ffd9' &&
    Object.keys(posts).length === names.length, 'invalid_bundle');
  const route = 'https://privatechouse.ru' + articlePath(article);
  const label = 'Читать полностью на сайте';
  const media = `<details class="post-cover"><summary>Обложка для Telegram и MAX</summary>
    <figure><img alt="Обложка анонса" src="data:image/jpeg;base64,${cover}"></figure></details>`;
  const cards = names.map(name => {
    const message = posts[name];
    const query = new URLSearchParams({
      utm_source: name, utm_medium: 'social',
      utm_campaign: 'pth_expertise_' + article.publishedAt.slice(0, 7).replace('-', '_'),
      utm_content: article.slug.replaceAll('-', '_') + '_note_v' + article.version
    });
    const target = route + '?' + query;
    requireValue(typeof message === 'string' && message.length <= 8000 &&
      message.split(label).length === 2 && message.includes('\n' + label + '\n' + target) &&
      message.match(/https?:\/\/[^\s]+/g)?.join(' ') === target, 'invalid_post');
    const [before, after] = message.split(label + '\n' + target);
    const link = `<a class="post-read" href="#article">${label}</a>\n` +
      `<a class="post-url" href="#article">${escape(target)}</a>`;
    return `<section class="post" id="post-${name}"><h2>${channels[name]}</h2>` +
      `<p>${escape(before)}${link}${escape(after)}</p>` +
      (name === 'telegram' ? media : '') + '<a href="#review">К началу ↑</a></section>';
  }).join('');
  const nav = names.map(n => `<a href="#post-${n}">${channels[n]}</a>`).join('');
  const scope = mode === 'pilot' ? 'Закрытый пилот · без публикации' : 'Публичный выпуск';
  const header = `<section id="review"><b>${scope}</b><p>${escape(slot)}</p>
    <nav><a href="#article">Статья</a>${nav}</nav>
    <div>До публикации ссылки в анонсах открывают статью в этом файле.</div></section>`;
  const css = `#review,.post{margin:28px 0;padding:24px 0;border-block:1px solid #bcd3de40;overflow-wrap:anywhere}
    #review b,.post h2{color:#9fe5d1}#review nav{display:flex;flex-wrap:wrap;gap:12px 24px}
    #review a,.post a,.post-cover summary{color:#8ed8f8;cursor:pointer}
    .post-cover{margin:24px 0}.post-cover figure{margin:14px 0}.post-cover img{width:min(100%,650px);height:auto}
    .post .post-read{text-decoration:underline;text-underline-offset:.18em;font-weight:600}
    .post .post-url,#review div{font-size:15px;color:#bcd3de}#review div{margin-top:14px;line-height:1.55}
    #review p,.post p{white-space:pre-wrap;max-width:70ch;font-size:18px;line-height:1.55;margin:16px 0}`;
  const html = view.html
    .replace("font-src data:;", "font-src data:; img-src data:;")
    .replace('</style>', () => css + '</style>')
    .replace('<article>', () => header + '<article id="article">')
    .replace('</aside></div></div></main>', () => '</aside>' + cards + '</div></div></main>');
  const result = parseHTML(html).document;
  requireValue(result.querySelector('#post-telegram .post-cover img') && result.querySelector('article#article') &&
    names.every(n => result.querySelector('#post-' + n + ' p')?.textContent === posts[n]), 'missing_content');
  return { digest: view.digest, html };
}

function copy(source, destination) {
  mkdirSync(path.dirname(destination), { recursive: true, mode: 0o700 });
  copyFileSync(source, destination);
}

function safeFile(dir, name) {
  const file = path.join(dir, name);
  requireValue(!name.includes('\\') && !name.split('/').includes('..') &&
    lstatSync(file).isFile() && realpathSync(file).startsWith(realpathSync(dir) + path.sep), 'invalid_file');
  return file;
}

function checkRelease(base, id) {
  requireValue(digest.test(id), 'invalid_release');
  const dir = path.join(base, id);
  requireValue(lstatSync(dir).isDirectory(), 'invalid_directory');
  const result = readJson(safeFile(dir, 'receipt.json'));
  requireValue(result.release === id && digest.test(result.digest) &&
    (result.parent === '-' || digest.test(result.parent)) &&
    hash(result.parent + ':' + result.digest) === id, 'invalid_receipt');
  const signed = approved(dir);
  const article = signed.find(a => revision(a) === result.digest);
  requireValue(article && articlePath(article) === result.url, 'invalid_receipt');
  const expected = ['404.html', ...routes(blogEntries(dir), dir).map(r => r.file), 'sitemap.xml',
    ...signed.map(a => ledger + '/' + ledgerName(a)), 'review.html', 'changes.json'];
  requireValue(expected.length === Object.keys(result.files).length &&
    expected.every(name => Object.hasOwn(result.files, name)), 'invalid_receipt');
  for (const [file, value] of Object.entries(result.files)) {
    requireValue(hash(readFileSync(safeFile(dir, file))) === value, 'damaged_release');
  }
  // Verify signed page metadata, but never regenerate an older parent's attachment
  // with the current checkout's fonts and styles.
  inspect(dir, article, false);
  return result;
}

function restoreLedger(base, parent, checkout) {
  if (parent === '-') return;
  const receipt = checkRelease(base, parent);
  const known = approved(checkout);
  for (const name of Object.keys(receipt.files)) {
    if (!name.startsWith(ledger + '/')) continue;
    const source = safeFile(path.join(base, parent), name);
    const article = verifyPackage(readJson(source), trustKey());
    requireValue(name === ledger + '/' + ledgerName(article), 'wrong_ledger');
    const old = known.find(a => ledgerName(a) === ledgerName(article));
    if (old) {
      requireValue(old.slug === article.slug && old.publishedAt === article.publishedAt &&
        (old.version < article.version || revision(old) === revision(article)), 'base_conflict');
    }
    copy(source, path.join(checkout, name));
  }
  return receipt.files;
}

function inspect(checkout, article, render = true) {
  const url = articlePath(article);
  const doc = u => parseHTML(readFileSync(safeFile(checkout, fileOf(u)), 'utf8')).document;
  const page = doc(url);
  const posting = [...page.querySelectorAll('script[type="application/ld+json"]')]
    .flatMap(el => JSON.parse(el.textContent)['@graph'] || []).filter(el => el['@type'] === 'BlogPosting');
  requireValue(posting.length === 1 && posting[0].headline === article.title &&
    posting[0].url === article.canonical && page.title === article.seoTitle &&
    page.querySelector('meta[name=description]')?.content === article.seoDescription &&
    page.querySelector('meta[property="og:url"]')?.content === article.canonical, 'metadata_mismatch');
  const links = [...doc(basePath(article.locale)).querySelectorAll('main a[href]')];
  requireValue(links.filter(a => a.getAttribute('href') === url).length === 1, 'catalog_mismatch');
  if (render) return offline(page, article);
}

// A complete, immutable set of HTML, sitemap and signed ledger files. The release pointer
// belongs to the publisher's SQLite transaction. Partial directories are never selected.
export function stage(packet, state, parent) {
  requireValue(path.isAbsolute(state) && lstatSync(state).isDirectory(), 'private_path');
  const base = realpathSync(state), siteRoot = realpathSync(root);
  requireValue(base !== siteRoot && !base.startsWith(siteRoot + path.sep) &&
    !siteRoot.startsWith(base + path.sep) && (parent === '-' || digest.test(parent)), 'private_path');
  const article = verifyPackage(packet, trustKey());
  const release = hash(parent + ':' + packet.approvedRevision);
  const output = path.join(base, release);
  if (existsSync(output)) {
    const receipt = checkRelease(base, release);
    if (parent !== '-') checkRelease(base, parent);
    requireValue(hash(inspect(output, article)) === receipt.files['review.html'], 'damaged_release');
    return receipt;
  }
  const temp = mkdtempSync(path.join(base, '.prepare-'));
  const checkout = path.join(temp, 'copy'), result = path.join(temp, 'ready');
  const previous = process.env.PTH_BLOG_STATE;
  try {
    mkdirSync(checkout); mkdirSync(result);
    prepareBuild(root, checkout);
    const previousFiles = restoreLedger(base, parent, checkout);
    const input = path.join(temp, 'package.json');
    writeFileSync(input, JSON.stringify(packet), { mode: 0o600 });
    process.env.PTH_BLOG_STATE = path.join(temp, 'journal');
    mkdirSync(process.env.PTH_BLOG_STATE);
    const imported = publish(input, checkout);
    requireValue(imported.status === 'accepted', 'revision_conflict');
    const html = inspect(checkout, article);
    const files = {};
    const manifest = readJson(path.join(process.env.PTH_BLOG_STATE, imported.transaction, 'manifest.json'));
    for (const file of ['404.html', ...routes(blogEntries(checkout), checkout).map(r => r.file), 'sitemap.xml',
      ...readdirSync(path.join(checkout, ledger)).filter(f => f.endsWith('.json')).map(f => ledger + '/' + f)]) {
      const source = safeFile(checkout, file);
      files[file] = hash(readFileSync(source));
      copy(source, path.join(result, file));
    }
    // Keep the current site's templates. Diff against the preceding complete build.
    const delta = previousFiles ? Object.entries(files).filter(([f, after]) => previousFiles[f] !== after)
      .map(([file, after]) => ({ file, before: previousFiles[file] ?? null, after })) : manifest.manifest;
    const urls = changedUrls(readFileSync(path.join(result, 'sitemap.xml'), 'utf8'), delta.map(x => x.file));
    const changes = JSON.stringify({ id: article.id, locale: article.locale, version: article.version, urls, files: delta });
    writeFileSync(path.join(result, 'changes.json'), changes, { mode: 0o600 });
    files['changes.json'] = hash(changes);
    writeFileSync(path.join(result, 'review.html'), html, { mode: 0o600 });
    files['review.html'] = hash(html);
    const receipt = { release, parent, digest: packet.approvedRevision, url: articlePath(article), files };
    writeFileSync(path.join(result, 'receipt.json'), JSON.stringify(receipt), { mode: 0o600 });
    renameSync(result, output);
    return receipt;
  } finally {
    if (previous === undefined) delete process.env.PTH_BLOG_STATE;
    else process.env.PTH_BLOG_STATE = previous;
    rmSync(temp, { recursive: true, force: true });
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try {
    const [mode, state, parent] = process.argv.slice(2);
    const [major, minor] = process.versions.node.split('.').map(Number);
    requireValue(major > 20 || major === 20 && minor >= 19, 'unsupported_node');
    const raw = readFileSync(0);
    requireValue(raw.length <= (mode === 'bundle' ? 3500000 : 256000), 'too_large');
    const data = JSON.parse(raw.toString('utf8'));
    if (mode === 'check') {
      const { createPublicKey } = await import('node:crypto');
      requireValue(createPublicKey(trustKey()).asymmetricKeyType === 'ed25519', 'invalid_key');
      console.log(JSON.stringify({ mode: 'private-review', pages: routes(blogEntries()).length }));
    } else if (mode === 'verify') {
      requireValue(path.isAbsolute(state) && lstatSync(state).isDirectory(), 'private_path');
      const r = checkRelease(realpathSync(state), parent);
      console.log(JSON.stringify({ release: r.release, digest: r.digest, review: r.files['review.html'] }));
    } else if (mode === 'preview') console.log(JSON.stringify(preview(data)));
    else if (mode === 'bundle') console.log(JSON.stringify(bundle(data)));
    else {
      requireValue(mode === 'stage', 'unknown_mode');
      const r = stage(data, state, parent);
      console.log(JSON.stringify({ release: r.release, digest: r.digest, url: r.url, review: r.files['review.html'] }));
    }
  } catch (error) {
    const codes = ['unsupported_node', 'revision_conflict', 'base_conflict', 'build_failed', 'unpublished_target', 'invalid_related',
      'metadata_mismatch', 'catalog_mismatch', 'damaged_release', 'invalid_receipt', 'private_path'];
    console.error(codes.includes(error.code) ? error.code : 'invalid_article_or_build');
    process.exitCode = 1;
  }
}
