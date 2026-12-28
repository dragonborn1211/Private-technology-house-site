import MarkdownIt from 'markdown-it';
import { createHash, createPublicKey, verify } from 'node:crypto';

export const site = 'https://privatechouse.ru';
export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const fields = {
  id: 64, slug: 80, title: 110, description: 240, body: 100000,
  category: 50, publishedAt: 10, updatedAt: 10, seoTitle: 70, seoDescription: 170,
  canonical: 150, status: 12, version: 0, locale: 2, sources: 20, related: 12,
};

export const basePath = locale => locale === 'en' ? '/en/blog/' : '/blog/';
export const articlePath = a => basePath(a.locale) + a.slug;
export const today = () => new Date().toISOString().slice(0, 10);

function cleanString(value, limit, multiline = false) {
  return typeof value === 'string' && value.length && value.length <= limit && value.trim() === value &&
    !(multiline ? /[\x00-\x08\x0b-\x1f]/ : /[<>\x00-\x1f]/).test(value);
}
function cleanURL(href) {
  if (!cleanString(href, 2048) || /[\\\s]|%(?:2f|5c|00|0d|0a)/i.test(href)) return false;
  if (/^#[a-z0-9-]+$/.test(href)) return true;
  if (!/^(?:https:\/\/[^/]|\/(?!\/))/i.test(href)) return false;
  try {
    const url = new URL(href, site);
    if (url.protocol !== 'https:' || url.username || url.password) return false;
    return url.origin !== site || (!url.search && (url.pathname === '/' ||
      /^\/(?:en\/)?(?:[a-z0-9-]+(?:\/[a-z0-9-]+)*\/?)?$/.test(url.pathname)));
  } catch { return false; }
}

export function validate(article) {
  if (!article || typeof article !== 'object' || Object.keys(article).length !== Object.keys(fields).length) {
    throw new Error('Invalid article fields');
  }
  for (const [field, limit] of Object.entries(fields)) {
    const value = article[field];
    const valid = field === 'version' ? Number.isSafeInteger(value) && value >= 1 :
      ['sources', 'related'].includes(field) ? Array.isArray(value) && value.length && value.length <= limit :
        cleanString(value, limit, field === 'body');
    if (!valid) throw new Error('Invalid field: ' + field);
  }
  if (!slugPattern.test(article.id) || !slugPattern.test(article.slug) || article.slug === 'index' ||
      !['ru', 'en'].includes(article.locale) || article.canonical !== site + articlePath(article) ||
      !['draft', 'published'].includes(article.status)) throw new Error('Invalid identity, canonical or status');
  for (const value of [article.publishedAt, article.updatedAt]) {
    const d = new Date(value);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(+d) ||
        d.toISOString().slice(0, 10) !== value) throw new Error('Invalid article date');
  }
  if (article.updatedAt < article.publishedAt) throw new Error('Invalid article chronology');
  for (const item of article.sources) {
    if (!item || Object.keys(item).length !== 2 || !cleanString(item.title, 220) ||
        !cleanURL(item.url) || !item.url.startsWith('https://')) throw new Error('Invalid source');
  }
  if (new Set(article.sources.map(x => x.url)).size !== article.sources.length ||
      new Set(article.related).size !== article.related.length ||
      article.related.some(u => !cleanURL(u) || !u.startsWith(article.locale === 'en' ? '/en/' : '/') ||
        (article.locale === 'ru' && u.startsWith('/en/')) || u.includes('#') || u.endsWith('/'))) {
    throw new Error('Invalid related pages or repeated sources');
  }
  return article;
}

// Same field order as the owner adapter. Nothing supplied by the packet chooses the trust key.
export function revision(article) {
  validate(article);
  const ordered = Object.fromEntries(Object.keys(fields).map(key => [key, article[key]]));
  ordered.sources = article.sources.map(({ title, url }) => ({ title, url }));
  return createHash('sha256').update(JSON.stringify(ordered)).digest('hex');
}
export function approvalBytes(article) {
  return Buffer.from('PTH-BLOG-PUBLISH-V2\nprivatechouse.ru\n' + revision(article) + '\n', 'utf8');
}
export function verifyPackage(packet, publicPem) {
  if (!packet || Object.keys(packet).length !== 5 || packet.schema !== 'pth.blog.v2' ||
      packet.destination !== 'privatechouse.ru' || !publicPem || typeof packet.signature !== 'string' ||
      !/^[A-Za-z0-9_-]{86}$/.test(packet.signature)) throw new Error('Missing publication approval');
  const article = validate(packet.article);
  const key = createPublicKey(publicPem);
  if (article.status !== 'published' || article.updatedAt > today() || packet.approvedRevision !== revision(article) ||
      key.asymmetricKeyType !== 'ed25519' || !verify(null, approvalBytes(article), key, Buffer.from(packet.signature, 'base64url'))) {
    throw new Error('Invalid publication approval');
  }
  return article;
}

const md = new MarkdownIt({ html: false, linkify: false, maxNesting: 16 });
md.renderer.rules.image = (tokens, index) => md.utils.escapeHtml(tokens[index].content);
md.validateLink = cleanURL;
md.renderer.rules.table_open = (tokens, index, options, env) =>
  '<div class="blog-table" role="region" aria-label="' + env.label + ' ' + (++env.table) + '" tabindex="0"><table>\n';
md.renderer.rules.table_close = () => '</table></div>\n';

export const escape = md.utils.escapeHtml;
export function renderMarkdown(body, locale = 'ru') {
  const tokens = md.parse(body, {});
  const toc = [];
  let section = 0;
  let subsection = 0;
  for (let i = 0; i < tokens.length; i++) {
    const token = tokens[i];
    if (token.type !== 'heading_open') continue;
    if (token.level !== 0 || !['h2', 'h3'].includes(token.tag) ||
        (token.tag === 'h3' && !section)) throw new Error('Use top-level H2 and subordinate H3 in Markdown');
    const id = token.tag === 'h2' ? 'section-' + (++section) : 'section-' + section + '-' + (++subsection);
    if (token.tag === 'h2') {
      subsection = 0;
      toc.push({ id, title: tokens[i + 1].children.map(child => child.content).join('') });
    }
    token.attrSet('id', id);
  }
  for (const token of tokens) for (const child of token.children || []) {
    if (child.type === 'link_open' && !cleanURL(child.attrGet('href'))) throw new Error('Invalid article link');
  }
  const words = body.match(/[\p{L}\p{N}]+/gu)?.length ?? 0;
  return { html: md.renderer.render(tokens, md.options, { table: 0, label: locale === 'en' ? 'Table' : 'Таблица' }), toc, minutes: Math.max(1, Math.ceil(words / 180)) };
}
