// Локальный просмотр сайта: node tools/serve.mjs [порт] → http://localhost:8080
// Отдаёт страницы корня и assets/ — ровно то, что уходит на хостинг, — без служебных каталогов. На несуществующий
// адрес (в том числе вложенный: /cases/abc) — 404.html со статусом 404, как GitHub Pages. Страница и без расширения:
// /services — это services.html (как GitHub Pages; ссылки на сайте — без .html). Английские страницы (TASK-seo) — в en/: /en/ —
// en/index.html, /en/services — en/services.html; /en без косой — переадресация на /en/, как у GitHub Pages.
// Как на хостинге: текст (HTML, CSS, JS, SVG) сжат gzip — иначе локальный Lighthouse на медленной сети считает в три раза
// больше байт; Cache-Control: no-cache (перепроверка при каждом заходе), а не no-store — с no-store браузер не кладёт
// страницу в кэш «Назад» (bfcache).
import { readFileSync } from 'node:fs';
import { legacyArticles } from './public-url.mjs';
import { fileOf, SITE } from './routes.mjs';
import { createServer } from 'node:http';
import { gzipSync } from 'node:zlib';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const port = +process.argv[2] || 8080;
const preview = process.env.PTH_BLOG_DRAFT
  ? (await import('./blog-preview.mjs')).previewHandler(process.env.PTH_BLOG_DRAFT, process.env.PTH_BLOG_PREVIEW_PASSWORD)
  : null;
const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.ico': 'image/x-icon', '.xml': 'application/xml; charset=utf-8', '.txt': 'text/plain; charset=utf-8' };

const publicFiles=new Set(['404.html','robots.txt','sitemap.xml','favicon.svg','favicon.ico','apple-touch-icon.png','go/tg-story/index.html']);
for(const [,url] of readFileSync(path.join(root,'sitemap.xml'),'utf8').matchAll(/<loc>([^<]+)<\/loc>/g)){
  if(url.startsWith(SITE+'/'))publicFiles.add(fileOf(new URL(url).pathname));
}
for (const [file, url] of legacyArticles) if (publicFiles.has(fileOf(url))) publicFiles.add(file);
createServer(async (req, res) => {
  // кривая кодировка адреса (%zz) — 404, а не падение: исключение в async-обработчике роняло весь сервер, и проверки дальше
  // получали ERR_CONNECTION_REFUSED
  let rel = '';
  try { rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html'; } catch { rel = '..'; }
  if (preview && rel.startsWith('__blog-preview/')) { preview(req, res, rel); return; }
  if (/^(?:en|go\/tg-story|(?:en\/)?blog(?:\/[a-z0-9-]+)?)$/.test(rel) && publicFiles.has(rel+'/index.html')) {
    res.writeHead(301, {Location:'/'+rel+'/'+new URL(req.url,'http://x').search}).end(); return;
  }
  if (rel.endsWith('/')) rel += 'index.html';
  if (/^(?:en\/)?(?:(?:work|solutions|blog)\/)?[\w-]+$/.test(rel)) rel += '.html';
  const file=path.resolve(root,rel);
  const allowed=publicFiles.has(rel) || /^(?:yandex_[a-f0-9]+\.html|[a-zA-Z0-9]{32}\.txt)$/.test(rel) ||
    /^assets\/(?:[\w-]+\/)*[\w.-]+\.(?:js|css|svg|jpe?g|png|woff2|webp|ico)$/.test(rel);
  try {
    if (!allowed) throw new Error('not allowed');
    send(200, await readFile(file), path.extname(file));
  } catch {
    send(404, await readFile(path.join(root, '404.html')).catch(() => Buffer.from('not found')), '.html');
  }
  function send(code, body, ext) {
    const h = { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache', Vary: 'Accept-Encoding' };
    if (/\.(html|css|js|svg|xml|txt)$/.test(ext) && /\bgzip\b/.test(req.headers['accept-encoding'] || '')) { body = gzipSync(body); h['Content-Encoding'] = 'gzip'; }
    res.writeHead(code, h).end(body);
  }
}).on('clientError', (e, sock) => sock.destroy()).listen(port, preview ? '127.0.0.1' : undefined, () => console.log(`http://localhost:${port}`));
