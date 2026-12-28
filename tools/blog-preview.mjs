import path from 'node:path';
import { readdirSync, realpathSync, statSync } from 'node:fs';
import { timingSafeEqual } from 'node:crypto';
import { readDraft, renderPage, root } from './blog.mjs';
import { versions } from './bump.mjs';

export function previewHandler(file, password) {
  const rel = path.relative(realpathSync(root), realpathSync(file));
  if (!path.isAbsolute(file) || (!path.isAbsolute(rel) && rel.split(path.sep)[0] !== '..') || !password || password.length < 24) {
    throw new Error('Preview requires a private absolute draft path and password of at least 24 characters');
  }
  const expected = Buffer.from('Basic ' + Buffer.from('pth:' + password).toString('base64'));
  return (req, res, route) => {
    const headers = {
      'X-Robots-Tag': 'noindex, nofollow, noarchive',
      'Cache-Control': 'private, no-store', 'Referrer-Policy': 'no-referrer',
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
    };
    const seen = Buffer.from(req.headers.authorization || '');
    if (expected.length !== seen.length || !timingSafeEqual(expected, seen)) {
      res.writeHead(401, { ...headers, 'WWW-Authenticate': 'Basic realm="PTH draft preview"' }).end('Authentication required');
      return;
    }
    try {
      const drafts = statSync(file).isDirectory() ?
        readdirSync(file).filter(name => name.endsWith('.json')).map(name => readDraft(path.join(file, name))) : [readDraft(file)];
      if (!drafts.length || new Set(drafts.map(d => d.locale)).size !== 1 ||
          new Set(drafts.map(d => d.slug)).size !== drafts.length) throw new Error('Invalid draft directory');
      const article = drafts.find(draft => route === '__blog-preview/' + draft.slug + '/');
      if (route !== '__blog-preview/' && !article) {
        res.writeHead(404, headers).end('Draft not found');
        return;
      }
      const html = renderPage(versions()['blog.css'], drafts, article, true);
      res.writeHead(200, headers).end(html);
    } catch {
      res.writeHead(422, headers).end('Draft validation failed');
    }
  };
}
