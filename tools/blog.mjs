import { existsSync, lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { parseHTML } from 'linkedom';
import { articlePath, basePath, escape, renderMarkdown, site, validate, verifyPackage } from './blog-content.mjs';
import { fileOf, legacyArticles } from './public-url.mjs';
import { buildEn } from './build-en.mjs';

export const root = fileURLToPath(new URL('../', import.meta.url));
export const ledger = 'tools/blog-approved';
export const ledgerName = a => a.id + '.' + a.locale + '.json';
const studio = 'Private Technology House';
const text = {
  ru: { blog: 'Блог', home: 'Главная', article: 'Статья', toc: 'Содержание', related: 'Также по теме',
    description: 'Практические материалы PTH о сайтах, приложениях, интеграциях и автоматизации бизнеса.',
    sources: 'Источники', back: 'Вернуться в блог', updated: 'Обновлено',
    work: ['Кейс', 'Кейсы'], service: ['Услуга', 'Услуги'], solution: ['Решение', 'Решения'],
    intro: 'Объясняем, как работают технологии в бизнесе.', search: 'Поиск по блогу', read: 'Читать', topics: 'Рубрики',
    all: 'Все', reset: 'Сбросить', nothing: 'Статей не нашлось', showAll: 'Показать все статьи',
    tryAgain: 'Попробуйте другой запрос или выберите все рубрики.',
    crumbs: 'Навигационная цепочка', more: 'Продолжить чтение', minutes: 'мин. чтения', preview: 'Предпросмотр черновика' },
  en: { blog: 'Blog', home: 'Home', article: 'Article', toc: 'Contents', related: 'More on this topic',
    description: 'Practical guides from PTH on websites, apps, integrations and business automation.',
    sources: 'Sources', back: 'Back to the blog', updated: 'Updated',
    work: ['Case study', 'Case studies'], service: ['Service', 'Services'], solution: ['Solution', 'Solutions'],
    intro: 'How technology works in business, explained in plain language.', search: 'Search the blog', read: 'Read', topics: 'Topics',
    all: 'All', reset: 'Reset', nothing: 'No articles found', showAll: 'Show all articles',
    tryAgain: 'Try a different search or select all topics.',
    crumbs: 'Breadcrumbs', more: 'Keep reading', minutes: 'min read', preview: 'Draft preview' },
};

export function trustKey(directory = root) {
  const file = process.env.PTH_BLOG_PUBLIC_KEY;
  const rel = file && path.isAbsolute(file) ? path.relative(realpathSync(directory), realpathSync(file)) : '';
  if (!path.isAbsolute(rel) && rel.split(path.sep)[0] !== '..') {
    throw new Error('Missing external PTH_BLOG_PUBLIC_KEY');
  }
  return readFileSync(file);
}

export function approved(directory = root) {
  const folder = path.join(directory, ledger);
  if (!existsSync(folder)) return [];
  const files = readdirSync(folder).filter(file => file.endsWith('.json'));
  if (!files.length) return [];
  const key = trustKey(directory);
  const articles = files.map(file => {
    const article = verifyPackage(readJson(path.join(folder, file)), key);
    if (file !== ledgerName(article)) throw new Error('Article ID or locale does not match ledger filename');
    return article;
  });
  for (const field of ['canonical', 'seoTitle', 'seoDescription', 'body']) {
    if (new Set(articles.map(a => a[field])).size !== articles.length) throw new Error('Duplicate article ' + field);
  }
  return articles.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt) || a.slug.localeCompare(b.slug));
}

function entries(articles) {
  const result = [];
  for (const locale of ['ru', 'en']) {
    const list = articles.filter(a => a.locale === locale);
    if (!list.length) continue;
    const siblings = articles.filter(a => a.locale !== locale);
    result.push({ url: basePath(locale), locale, alternate: siblings.length ? basePath(siblings[0].locale) : null,
      lastmod: list.map(a => a.updatedAt).sort().at(-1) });
    for (const article of list) {
      const match = siblings.find(b => b.id === article.id);
      result.push({ url: articlePath(article), locale, alternate: match ? articlePath(match) : null, lastmod: article.updatedAt });
    }
  }
  return result;
}
export const blogEntries = (directory = root) => entries(approved(directory));
export const blogRoutes = (directory = root) => blogEntries(directory).map(a => a.url);
export const articleLinks = (directory = root) => approved(directory).map(a =>
  ({ url: articlePath(a), locale: a.locale, title: a.title, related: a.related }));

function languageLinks(document, locale, current, other) {
  const routes = { [locale]: current, [locale === 'en' ? 'ru' : 'en']: other };
  const labels = { ru: 'Русский', en: 'English' };
  const links = ['ru', 'en'].map(lang =>
    '<a href="' + routes[lang] + '" hreflang="' + lang + '" lang="' + lang + '" data-lang="' + lang +
    '" aria-label="' + labels[lang] + '"' + (lang === locale ? ' aria-current="true"' : '') + '>' + lang.toUpperCase() + '</a>').join('');
  for (const target of document.querySelectorAll('.hdr-act, .foot-tel, .menu-cta')) {
    target.insertAdjacentHTML('afterbegin', '<div class="lang fr" data-cur="' + locale +
      '" role="group" aria-label="' + (locale === 'ru' ? 'Язык сайта' : 'Site language') +
      '"><span class="lang-thumb" aria-hidden="true"></span>' + links + '</div>');
  }
  for (const lang of ['ru', 'en', 'x-default']) {
    document.head.insertAdjacentHTML('beforeend', '<link rel="alternate" hreflang="' + lang + '" href="' +
      site + routes[lang === 'x-default' ? 'ru' : lang] + '">');
  }
  document.head.insertAdjacentHTML('beforeend', '<meta property="og:locale:alternate" content="' +
    (locale === 'ru' ? 'en_US' : 'ru_RU') + '">');
}

function metadata(document, meta) {
  const { article: a, locale, canonical: url } = meta;
  const t = text[locale], prefix = locale === 'en' ? '/en/' : '/';
  const studioRef = { '@id': site + '/#org' };
  const page = { '@type': a ? 'BlogPosting' : 'Blog', '@id': url + (a ? '#article' : '#blog'),
    url, mainEntityOfPage: url, inLanguage: locale, description: meta.description,
    publisher: studioRef, isPartOf: { '@id': site + '/#website' } };
  if (a) {
    Object.assign(page, { headline: a.title, datePublished: a.publishedAt, dateModified: a.updatedAt,
      articleSection: a.category, citation: a.sources.map(s => s.url) });
    document.head.insertAdjacentHTML('beforeend', '<meta property="article:published_time" content="' + a.publishedAt +
      '"><meta property="article:modified_time" content="' + a.updatedAt + '">');
  } else page.name = meta.title;
  const trail = [[t.home, site + prefix], [t.blog, site + basePath(locale)]];
  if (a) trail.push([a.title, url]);
  const data = { '@context': 'https://schema.org', '@graph': [page,
    { '@type': 'Organization', ...studioRef, name: studio, url: site + '/' },
    { '@type': 'WebSite', '@id': site + '/#website', url: site + '/', name: studio, publisher: studioRef },
    { '@type': 'BreadcrumbList', '@id': url + '#breadcrumbs',
      itemListElement: trail.map(([name, item], i) => ({ '@type': 'ListItem', name, item, position: i + 1 })) }] };
  document.head.insertAdjacentHTML('beforeend', '<script type="application/ld+json">' +
    JSON.stringify(data).replace(/</g, '\\u003c') + '</script>');
}

function page(version, main, meta) {
  const { locale, preview, article, directory } = meta;
  const file = path.join(directory, 'privacy.html');
  let shell = readFileSync(file, 'utf8').replace(/\r\n/g, '\n').replace(/<!-- страница для чтения[^]*?-->/, '');
  if (locale === 'en') shell = buildEn('services', shell, readFileSync(path.join(directory, 'assets/i18n.js'), 'utf8'));
  const { document } = parseHTML(shell);
  const oldMain = document.querySelector('main');
  oldMain.className = 'wrap blog sec';
  oldMain.setAttribute('data-sec', 'hero');
  oldMain.innerHTML = main;
  const root = document.querySelector('#pt-site');
  root.className = 'pt pt-boot';
  document.querySelector('[data-top]').insertAdjacentHTML('beforebegin',
    '<canvas data-pt-smoke aria-hidden="true"></canvas><canvas data-pt-canvas aria-hidden="true"></canvas>');
  root.insertAdjacentHTML('beforeend', '<div class="lang-beam" data-lang-beam aria-hidden="true"></div>' +
    '<div class="scan-beam" data-scan-beam aria-hidden="true"></div>');
  // Only measure the introduction word by word. Reveal the reading column and
  // dynamic search results as units, including articles restored from history.
  for (const block of oldMain.querySelectorAll('.blog-trail,.blog-head h1,.blog-head .lead')) block.setAttribute('data-blk', '');
  for (const block of oldMain.querySelectorAll('.blog-search,.blog-toolbar,.blog-card,.blog-empty,.blog-prose,.blog-toc,.blog-sources,.blog-related-posts,.blog-related,.blog-end')) {
    block.setAttribute('data-pt-skip', '');
    block.classList.add('ptx');
  }
  const footer = root.querySelector('footer');
  footer.classList.add('sec');
  footer.setAttribute('data-sec', 'foot');
  footer.setAttribute('data-pt-burst', 'pop');
  // linkedom serializes title contents as raw text.
  document.title = escape(meta.title);
  const set = (selector, value) => document.querySelector(selector).setAttribute('content', value);
  set('meta[name=description]', meta.description);
  set('meta[property="og:title"]', meta.title);
  set('meta[property="og:description"]', meta.description);
  set('meta[property="og:type"]', article ? 'article' : 'website');
  set('meta[name="twitter:card"]', 'summary');
  for (const element of document.querySelectorAll('meta[property^="og:image"],meta[property="og:locale:alternate"],head script,link[rel=alternate]')) element.remove();
  for (const element of document.querySelectorAll('[href],[src]')) {
    for (const attr of ['href', 'src']) {
      const url = element.getAttribute(attr);
      if (url && !/^(?:[a-z]+:|\/|#)/i.test(url)) element.setAttribute(attr, '/' + url.replace(/^\.\//, ''));
    }
  }
  const canonical = document.querySelector('link[rel=canonical]');
  if (preview) {
    canonical.remove();
    document.querySelector('meta[property="og:url"]').remove();
    document.querySelector('script[src^="/assets/consent.js"]')?.remove();
    document.head.insertAdjacentHTML('beforeend', '<meta name="robots" content="noindex,nofollow,noarchive"><meta name="referrer" content="no-referrer">');
  } else {
    canonical.setAttribute('href', meta.canonical);
    set('meta[property="og:url"]', meta.canonical);
    metadata(document, meta);
    if (meta.alternate) languageLinks(document, locale, meta.canonical.slice(site.length), meta.alternate);
  }
  document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="/assets/blog.css?v=' + version + '">');
  for (const name of ['blog.js', 'engine.js']) {
    const js = readFileSync(path.join(directory, 'assets', name), 'utf8').replace(/\r\n/g, '\n');
    const hash = createHash('sha256').update(js).digest('hex').slice(0, 8);
    document.head.insertAdjacentHTML('beforeend', '<script defer src="/assets/' + name + '?v=' + hash + '"></script>');
  }
  document.head.insertAdjacentHTML('beforeend', '<noscript><style>.pt-boot .sec > *,.pt-boot .sec .wrap > *{opacity:1!important;animation:none!important}</style></noscript>');
  if (!article) document.head.insertAdjacentHTML('beforeend', '<noscript><style>.blog-search,.blog-toolbar{display:none!important}</style></noscript>');
  for (const nav of document.querySelectorAll('.nav, .menu-nav, .foot-nav .foot-ln:first-child')) {
    for (const old of nav.querySelectorAll('a[href="/blog/"],a[href="/en/blog/"]')) old.remove();
    const item = document.createElement('a');
    item.setAttribute('href', preview ? '/__blog-preview/' : basePath(locale));
    item.setAttribute('aria-current', article ? 'location' : 'page');
    if (nav.classList.contains('menu-nav')) item.setAttribute('data-menu-link', '');
    item.textContent = text[locale].blog;
    const process = nav.querySelector('a[href="/process"],a[href="/en/process"]');
    if (!process) throw new Error('Article menu anchor missing');
    process.after(item);
  }
  return '<!doctype html>\n' + document.documentElement.outerHTML + '\n';
}

const arrow = '<svg class="arrow" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15"/><path d="M14 6.5 19.5 12 14 17.5"/></svg>';

function facts(a, minutes, card = false) {
  const t = text[a.locale];
  const format = new Intl.DateTimeFormat(a.locale === 'ru' ? 'ru-RU' : 'en-US', { dateStyle: 'medium', timeZone: 'UTC' });
  const date = d => '<time datetime="' + d + '">' + format.format(new Date(d)) + '</time>';
  const changed = !card && a.updatedAt !== a.publishedAt ? '<span>' + t.updated + ' ' + date(a.updatedAt) + '</span>' : '';
  return '<span class="blog-meta">' + (a.status === 'draft' ? '' : date(a.publishedAt) + changed) +
    '<span>' + minutes + ' ' + t.minutes + '</span></span>';
}

function pageName(url, directory) {
  const file = path.join(directory, url.slice(1) + '.html');
  if (!existsSync(file)) return url;
  const { document } = parseHTML(readFileSync(file, 'utf8'));
  const service = [...document.querySelectorAll('.sm-pop a[href]')].find(a =>
    new URL(a.getAttribute('href'), site + url).pathname === url && !a.getAttribute('href').includes('#'));
  const title = service?.querySelector('span') || document.querySelector('h1');
  return title?.textContent.trim().replace(/\s+/g,' ') || url;
}

function heading(title) {
  const last = title.lastIndexOf(' ');
  return escape(title.slice(0, last + 1)) + '<span class="it">' + escape(title.slice(last + 1)) + '</span>';
}

function resources(article, directory, siblings, catalog) {
  const t = text[article.locale];
  const references = article.sources.map(s => '<a href="' + escape(s.url) + '">' + escape(s.title) + '</a>').join('');
  const sources = '<aside class="blog-sources"><h2 class="mono">' + t.sources + '</h2>' + references + '</aside>';
  const groups = { work: [], service: [], solution: [] };
  for (const url of article.related) {
    const type = url.includes('/work/') ? 'work' : url.includes('/solutions/') ? 'solution' : 'service';
    groups[type].push('<a href="' + escape(url) + '"><span>' + escape(pageName(url, directory)) + '</span>' + arrow + '</a>');
  }
  const pages = Object.entries(groups).filter(([, items]) => items.length).map(([type, items]) =>
    '<div><h2 class="mono">' + t[type][items.length > 1 ? 1 : 0] + '</h2>' + items.join('') + '</div>');
  const related = siblings.filter(a => a.id !== article.id &&
    (a.category === article.category || a.related.some(u => article.related.includes(u)))).slice(0, 3);
  const links = related.map(a => '<li><a href="' + readerLink(catalog, a) + '">' + escape(a.title) + '</a></li>');
  const more = links.length ? '<aside class="blog-related-posts"><h2>' + t.related + '</h2><ul>' + links.join('') + '</ul></aside>' : '';
  return { sources, relatedPages: '<aside class="blog-related">' + pages.join('') + '</aside>' + more };
}

const readerLink = (catalog, a) => catalog === '/__blog-preview/' ? catalog + a.slug + '/' : articlePath(a);

function catalogue(list, catalog, t) {
  const palette = ['#8ED8F8','#9FE5D1','#B7A6F2','#9CB6FA'];
  const byTopic = new Map();
  const topicKey = a => a.category.toLowerCase().replaceAll('ё', 'е').replace(/\s+/g, ' ');
  for (const a of list) if (!byTopic.has(topicKey(a))) byTopic.set(topicKey(a), a.category);
  const groups = [...byTopic.values()];
  const filters = ['', ...groups].map(group =>
    '<button type="button" class="fl-b" aria-pressed="' + !group + '" data-topic="' + escape(group) +
    '"><span>' + escape(group || t.all) + '</span></button>').join('');
  const cards = list.map(a => {
    const { html, minutes } = renderMarkdown(a.body, a.locale);
    // Index visible words only. No raw HTML, Markdown markup or destination URLs in the index.
    const prose = parseHTML('<article>' + html + '</article>').document.querySelector('article').textContent;
    const words = [a.title, a.description, a.category, a.seoTitle, a.seoDescription, prose].join(' ').match(/[\p{L}\p{N}]+/gu) || [];
    const index = [...new Set(words)].join(' ');
    const group = byTopic.get(topicKey(a));
    const color = palette[groups.indexOf(group) % palette.length];
    return `<li class="glass fr blog-card" data-category="${escape(group)}" data-index="${escape(index)}">
      <div class="blog-label"><span class="blog-topic" style="--topic:${color}">${escape(a.category)}</span>${facts(a, minutes, true)}</div>
      <h2><a href="${readerLink(catalog, a)}">${escape(a.title)}</a></h2>
      <p>${escape(a.description)}</p><div class="blog-more mono" aria-hidden="true">${t.read} ${arrow}</div></li>`;
  }).join('');
  return `<header class="blog-head blog-intro"><div><h1>${t.blog} <span class="it">PTH</span></h1>
    <p class="lead">${t.intro}</p></div>
    <label class="blog-search"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="10.5" cy="10.5" r="7"/><path d="m16 16 6 6"/></svg>
    <input type="search" autocomplete="off" placeholder="${t.search}" aria-label="${t.search}" maxlength="96"></label></header>
    <div class="blog-toolbar"><div class="blog-topics" role="group" aria-label="${t.topics}">${filters}</div>
    <div class="blog-results"><span class="blog-count" role="status"></span><button type="button" class="blog-reset" hidden>${t.reset}</button></div></div>
    <ul class="blog-list">${cards}</ul>
    <div class="glass blog-empty" hidden><h2>${t.nothing}</h2><p class="lead">${t.tryAgain}</p><button class="btn btn-g" type="button">${t.showAll}</button></div>`;
}

export function renderPage(version, articles, article, preview = false, locale = article?.locale || articles[0]?.locale || 'ru', directory = root) {
  const t = text[locale], prefix = locale === 'en' ? '/en/' : '/';
  const list = articles.filter(a => a.locale === locale);
  const url = article ? articlePath(article) : basePath(locale);
  const catalog = preview ? '/__blog-preview/' : basePath(locale);
  const crumbs = `<div class="blog-trail"><nav class="mono crumbs" aria-label="${t.crumbs}"><a href="${prefix}">${t.home}</a>
    <i aria-hidden="true">/</i>${article ? '<a href="' + catalog + '">' + t.blog + '</a><i aria-hidden="true">/</i><span aria-current="page">' + escape(article.category) + '</span>' :
      '<span aria-current="page">' + t.blog + '</span>'}</nav>${preview ? '<span class="blog-note">' + t.preview + '</span>' : ''}</div>`;
  const meta = { preview, article, locale, directory, canonical: site + url, alternate: entries(articles).find(x => x.url === url)?.alternate };
  if (article) {
    const { html, toc, minutes } = renderMarkdown(article.body, locale);
    const { sources, relatedPages } = resources(article, directory, list, catalog);
    const contents = toc.length >= 3 ? `<nav class="blog-toc" aria-label="${t.toc}"><h2>${t.toc}</h2><ol>${toc.map(item =>
      `<li><a href="#${item.id}">${escape(item.title)}</a></li>`).join('')}</ol></nav>` : '';
    return page(version, `<div class="blog-column">${crumbs}
      <article><header class="blog-head"><h1>${heading(article.title)}</h1>${facts(article, minutes)}
      <p class="lead">${escape(article.description)}</p></header>
      ${contents}<div class="blog-prose">${html}</div>${sources}</article>${relatedPages}
      <nav class="blog-end" aria-label="${t.more}"><a href="${catalog}" data-back class="lnk">${arrow}<span>${t.back}</span></a></nav>
      </div>`, { ...meta, title: article.seoTitle, description: article.seoDescription });
  }
  if (!list.length) throw new Error('Empty blog lists must not be published');
  return page(version, crumbs + catalogue(list, catalog, t), { ...meta, title: t.blog + ' | ' + studio, description: t.description });
}

function write(file, value) {
  if (existsSync(file) && readFileSync(file, 'utf8').replace(/\r\n/g, '\n') === value) return;
  mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + process.pid + '.tmp';
  writeFileSync(temp, value, { flag: 'wx' });
  renameSync(temp, file);
}

export function blogPages(version, directory = root) {
  const articles = approved(directory);
  return new Map(entries(articles).map(({ url, locale }) => [fileOf(url),
    renderPage(version, articles, articles.find(a => articlePath(a) === url), false, locale, directory)]));
}

// GitHub Pages serves static files. Preserve campaign parameters and in-page anchors.
export function legacyPages(pages) {
  const aliases = new Map();
  for (const [file, url] of legacyArticles) {
    if (!pages.has(fileOf(url))) continue;
    aliases.set(file, `<!doctype html>
<html lang="ru"><head><meta charset="utf-8">
<title>Статья переехала · PTH</title>
<meta name="robots" content="noindex,follow">
<link rel="canonical" href="${site}${url}">
<script>location.replace('${url}' + location.search + location.hash)</script>
<noscript><meta http-equiv="refresh" content="0;url=${url}"></noscript>
</head><body><a href="${url}">Открыть статью</a></body></html>
`);
  }
  return aliases;
}

export function buildBlog(version, directory = root) {
  const articles = blogPages(version, directory);
  const pages = new Map([...articles, ...legacyPages(articles)]);
  for (const [file, html] of pages) write(path.join(directory, file), html);
  for (const base of ['blog', 'en/blog']) {
    const folder = path.join(directory, base);
    if (!existsSync(folder)) continue;
    for (const entry of readdirSync(folder, { withFileTypes: true })) {
      const file = base + '/' + entry.name + (entry.isDirectory() ? '/index.html' : '');
      const full = path.join(directory, file);
      if (!file.endsWith('.html')) continue;
      if (pages.has(file) || !existsSync(full)) continue;
      if (!legacyArticles.has(file) && !readFileSync(full, 'utf8').includes('/assets/blog.css?v=')) throw new Error('Unexpected non-generated blog page');
      unlinkSync(full);
    }
  }
}

export function readJson(file) {
  const info = lstatSync(file);
  if (!info.isFile() || info.size > 256000) throw new Error('Expected a JSON file up to 256 KB');
  const data = readFileSync(file);
  if (data.length > 256000) throw new Error('Package exceeds 256 KB');
  try { return JSON.parse(data.toString('utf8')); } catch { throw new Error('Invalid article JSON'); }
}

export function readDraft(file) {
  const draft = validate(readJson(file));
  if (draft.status !== 'draft') throw new Error('Preview expects a draft');
  renderMarkdown(draft.body, draft.locale);
  return draft;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [command, file] = process.argv.slice(2);
  if (!file || !['validate', 'import', 'rollback'].includes(command)) throw new Error('Usage: node tools/blog.mjs validate|import FILE or rollback TRANSACTION');
  if (command === 'validate') console.log(readDraft(file).canonical);
  else {
    // The publisher imports this module. Finish module evaluation before loading it.
    import('./blog-publish.mjs').then(({ publish, rollback }) => {
      console.log(JSON.stringify(command === 'import' ? publish(file) : rollback(file)));
    }).catch(error => {
      console.error('Blog operation failed:', error.code || 'invalid_package_or_build');
      process.exitCode = 1;
    });
  }
}
