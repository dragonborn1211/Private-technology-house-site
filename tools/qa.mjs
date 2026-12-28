// QA-прогон сайта (TASK-qa.md, раздел 7). Владелец запускает после любых правок, вместе с check.mjs:
//   node tools/qa.mjs                 — всё: ссылки, матрица (Chromium + WebKit), производительность главной
//   node tools/qa.mjs links matrix    — только выбранные части (links, matrix, interact, fonts, perf)
//   QA_PAGES=index.html,cases.html node tools/qa.mjs matrix   — только эти страницы
// Нужны браузеры Playwright: npx playwright install chromium webkit
// Что проверяет:
// - ссылки: все внутренние адреса со всех страниц отвечают 200, якоря существуют на целевой странице (хеши фильтров —
//   свои), внешние — только известного вида (t.me, wa.me, max.ru, tel:, сайты работ), у target=_blank есть noopener,
//   черновики сообщений — на языке страницы;
// - матрица: каждая страница × 1440 / 390 × RU / EN × первый заход / reduced motion в Chromium, 1440 / 390 RU в WebKit:
//   ошибки и предупреждения консоли, неудачные запросы, все секции собраны, горизонтальная прокрутка, кнопки и текст за
//   краем окна, зоны нажатия меньше 44 px на телефоне (с невидимым расширением ::before), текст мельче 11 px (11 px —
//   сведения: 12 px на решении владельца), контраст мелкого текста ниже 4.5:1 (кроме декоративного aria-hidden), кириллица
//   в EN;
// - шрифты: каждый символ, который сайт набирает своими шрифтами (DOM, псевдоэлементы, холсты, строки scenes.js, черновики),
//   есть в cmap файла, которым он набран (unicode-range из site.css; подмножества — tools/subset-fonts.py);
// - производительность главной (Chromium, первый заход, CPU ×1 и ×4): долгие задачи за вступление, когда читается H1,
//   CLS, LCP, кадры при прокрутке (p50 / p95 / > 50 мс), работа главного потока на кадр в покое.
// Итог — таблица в консоль и tools/ref/qa/summary.json; код выхода 1, если нарушен бюджет или есть ошибка.
import {PAGES} from './routes.mjs';
import { chromium, webkit } from 'playwright';
import { spawn } from 'node:child_process';
import fsMod, { mkdirSync, writeFileSync } from 'node:fs';
import zlibMod from 'node:zlib';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '..');
const OUT = path.join(root, 'tools', 'ref', 'qa');
mkdirSync(OUT, { recursive: true });
const PARTS = process.argv.slice(2).filter((a) => !a.startsWith('-'));
const want = (p) => !PARTS.length || PARTS.includes(p);
const ENGINE_PAGES = PAGES.map(p=>p+'.html');
const ALL_PAGES = (process.env.QA_PAGES ? process.env.QA_PAGES.split(',') : [...ENGINE_PAGES, 'privacy.html', '404']);
const BUDGET = {
  introLongTasksDesktop: 3, introLongTasksX4: 8, h1Desktop: 2500, h1X4: 3500, cls: 0.05,
  scrollP95Desktop: 20, scrollP95X4: 34, idleDesktop: 4, idleX4: 13,
};
// Chromium с видеокартой (по умолчанию headless рисует программно — SwiftShader, и кадры частиц с ним в разы дольше)
const GPU = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--enable-gpu', '--ignore-gpu-blocklist'];

const port = 8180 + Math.floor(Math.random() * 60), BASE = `http://localhost:${port}/`;
const srv = spawn(process.execPath, [path.join(here, 'serve.mjs'), String(port)], { stdio: 'pipe' });
await new Promise((r) => srv.stdout.once('data', r));
const summary = { date: new Date().toISOString(), links: [], matrix: [], perf: [], fails: [], notes: [] };
const fail = (where, what) => { summary.fails.push(`${where}: ${what}`); };
const urlOf = (pg, lang) => BASE + (pg === '404' ? 'nope/a/b/c.html' + (lang === 'en' ? '?lang=en' : '') :
  (lang === 'en' ? 'en/' : '') + (pg === 'index.html' ? '' : pg.replace(/\.html$/, '')));

// ---------------------------------------------------------------- ссылки
async function links() {
  console.log('\nссылки');
  const browser = await chromium.launch();
  const html = {}, status = {};
  async function get(u) {
    if (!(u in status)) { const r = await fetch(u); status[u] = r.status; html[u] = r.headers.get('content-type')?.includes('html') ? await r.text() : ''; }
    return status[u];
  }
  const ids = (h) => new Set([...h.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  // хеши фильтров: в каталоге — #f-<категория> (на работах фильтра нет, TASK-works: #sites / #automation / #ai — метки групп)
  const FILTER = { 'automations.html': /^f-[a-z]+$/ };
  const EXT = [/^https:\/\/t\.me\/dragonborne0(\?text=.+)?$/, /^https:\/\/wa\.me\/79090243995(\?text=.+)?$/, /^https:\/\/max\.ru\/u\/[A-Za-z0-9_-]{20,}$/, /^tel:\+79090243995$/, /^mailto:hello@privatechouse\.ru$/, /^https:\/\/resonara\.ru\/$/, /^https:\/\/useantares\.com\/$/];
  const bad = [], seen = new Set();
  let n = 0;
  for (const pg of ALL_PAGES) for (const lang of (pg === 'privacy.html' ? ['ru'] : ['ru', 'en'])) {
    const page = await browser.newPage();
    const u0 = urlOf(pg, lang);
    await page.goto(u0); await page.waitForTimeout(600);
    const items = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('a[href]').forEach((a) => out.push({ k: 'a', href: a.href, raw: a.getAttribute('href'), blank: a.target === '_blank', rel: a.rel, text: (a.textContent.trim() || a.getAttribute('aria-label') || '').slice(0, 40) }));
      document.querySelectorAll('link[href]').forEach((l) => { if (!/canonical|alternate/.test(l.rel)) out.push({ k: 'link', href: l.href, raw: l.getAttribute('href') }); });
      document.querySelectorAll('script[src], img[src], iframe[data-src]').forEach((e) => out.push({ k: e.tagName.toLowerCase(), href: e.src || new URL(e.dataset.src, location.href).href, raw: e.getAttribute('src') || e.dataset.src }));
      document.querySelectorAll('[srcset]').forEach((e) => e.getAttribute('srcset').split(',').forEach((s) => { const u = s.trim().split(/\s+/)[0]; if (u) out.push({ k: 'srcset', href: new URL(u, location.href).href, raw: u }); }));
      document.querySelectorAll('template').forEach((t) => t.content.querySelectorAll('a[href]').forEach((a) => out.push({ k: 'a', href: new URL(a.getAttribute('href'), location.href).href, raw: a.getAttribute('href'), blank: a.target === '_blank', rel: a.rel, tpl: 1 })));
      // ссылки на эту же страницу (#main, ?lang=ru на 404) проверяются по ней самой
      out.forEach((o) => { try { const u = new URL(o.href); if (u.origin === location.origin && u.pathname === location.pathname) { o.self = 1; o.ok = !u.hash || u.hash.length < 2 || !!document.getElementById(decodeURIComponent(u.hash.slice(1))); } } catch (e) {} });
      return out;
    });
    for (const it of items) {
      n++;
      const where = `${pg}${lang === 'en' ? '?en' : ''}`;
      let u; try { u = new URL(it.href); } catch (e) { bad.push(`${where}: плохой адрес ${it.raw}`); continue; }
      if (it.self) { if (!it.ok) bad.push(`${where}: якорь ${it.raw} — нет такого id на странице`); continue; }
      if (u.origin === new URL(BASE).origin) {
        const file = u.origin + u.pathname;
        const key = file + u.hash;
        if (seen.has(key + where)) continue; seen.add(key + where);
        const st = await get(file);
        if (st !== 200) bad.push(`${where}: ${it.k} ${it.raw} → ${st}`);
        if (u.hash.length > 1 && st === 200) {
          // адреса страниц — без .html (/cases — это cases.html, как на GitHub Pages)
          const id = decodeURIComponent(u.hash.slice(1)), name = (u.pathname.split('/').pop() || 'index').replace(/\.html$/, '') + '.html';
          if (!ids(html[file]).has(id) && !(FILTER[name] && FILTER[name].test(id))) bad.push(`${where}: якорь ${it.raw} — нет id «${id}» на ${name}`);
        }
      } else if (/^(https?|tel|mailto):/.test(u.protocol)) {
        const href = it.href;
        if (!EXT.some((re) => re.test(href))) bad.push(`${where}: незнакомая внешняя ссылка ${href.slice(0, 80)}`);
        if (it.blank && !/noopener/.test(it.rel)) bad.push(`${where}: target=_blank без noopener — ${href.slice(0, 60)}`);
        const m = href.match(/[?&]text=([^&]+)/);
        if (m) {
          const t = decodeURIComponent(m[1]);
          if (lang === 'en' && /[а-яё]/i.test(t)) bad.push(`${where}: черновик по-русски в EN — «${t.slice(0, 50)}» (${it.text})`);
          if (lang === 'ru' && !/[а-яё]/i.test(t)) bad.push(`${where}: черновик не по-русски — «${t.slice(0, 50)}» (${it.text})`);
        }
      }
    }
    await page.close();
  }
  await browser.close();
  summary.links = { checked: n, bad };
  if (bad.length) { bad.forEach((b) => fail('ссылки', b)); console.log(`  ✗ ${bad.length} из ${n}:\n    ` + bad.slice(0, 40).join('\n    ')); }
  else console.log(`  ✓ ${n} ссылок и ресурсов: внутренние 200, якоря на месте, внешние известного вида, черновики на языке страницы`);
}

// ---------------------------------------------------------------- матрица
// Проверки на странице после сборки всех секций (в браузере)
function pageChecks(opts) {
  const { mob, en } = opts, W = innerWidth, res = { edge: [], tap: [], small: [], small11: [], contrast: [], cyr: [], notDone: [], docOver: 0 };
  const vis = (el) => { for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const cs = getComputedStyle(e); if (cs.display === 'none' || cs.visibility === 'hidden' || e.inert || e.hidden) return false; } return true; };
  const skip = (el) => el.closest('template, .an, .wf, .site-view, [data-menu]:not(.on), [data-topbar]:not(.on), .cm-pop[hidden], [aria-hidden="true"] canvas');
  const label = (el) => (el.textContent.trim() || el.getAttribute('aria-label') || el.tagName).replace(/\s+/g, ' ').slice(0, 30);
  res.docOver = document.documentElement.scrollWidth - W;
  document.querySelectorAll('[data-sec]').forEach((s) => { if (!s.closest('[hidden]') && !s.classList.contains('s-done')) res.notDone.push(s.dataset.sec); });
  // за краем окна: кнопки, ссылки, заголовки, абзацы, пункты (ленты с прокруткой вбок — свои)
  document.querySelectorAll('a, button, h1, h2, h3, h4, p, li, summary, .btn, .ck').forEach((el) => {
    if (skip(el) || !vis(el)) return;
    const sx = el.closest('.sv-paths, .cx, .fl'); if (sx && /auto|scroll/.test(getComputedStyle(sx).overflowX)) return;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    if (r.right > W + 1 || r.left < -1) res.edge.push(`«${label(el)}» ${Math.round(r.left)}..${Math.round(r.right)}`);
  });
  // зоны нажатия на телефоне: ссылки внутри строки текста — исключение (WCAG 2.5.8)
  if (mob) document.querySelectorAll('a[href], button, summary, [role="button"], input, select, textarea').forEach((el) => {
    if (skip(el) || !vis(el)) return;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) return;
    const cs = getComputedStyle(el);
    if (cs.display === 'inline') { const p = el.parentElement, txt = [...p.childNodes].some((n) => n !== el && n.nodeType === 3 && n.textContent.trim()); if (txt) return; }
    // зона больше видимой рамки: ::after ссылки-карточки растянут на всю карточку
    if (el.matches('a.card-link')) { const c = el.closest('.obj, .glass'); if (c && c.getBoundingClientRect().height >= 44) return; }
    // невидимое расширение зоны ::before (слой «зоны нажатия» в site.css) — зона больше рамки элемента
    let tw = r.width, th = r.height; const pb = getComputedStyle(el, '::before');
    if (pb.content !== 'none' && pb.position === 'absolute') { tw = Math.max(tw, parseFloat(pb.width) || 0); th = Math.max(th, parseFloat(pb.height) || 0); }
    if (th < 43.5 || tw < 43.5) res.tap.push(`«${label(el)}» ${Math.round(tw)}×${Math.round(th)}`);
  });
  // текст: размер и контраст (фон — первый непрозрачный предок, полупрозрачные слои смешиваются с фоном страницы)
  const parse = (c) => { const m = c.match(/rgba?\(([^)]+)\)/); if (!m) return null; const v = m[1].split(/[ ,/]+/).filter(Boolean).map(Number); return [v[0], v[1], v[2], v.length > 3 ? v[3] : 1]; };
  const lum = (c) => { const f = (x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e && e.nodeType === 1; e = e.parentElement) { const c = parse(getComputedStyle(e).backgroundColor); if (c && c[3] > 0) { layers.push(c); if (c[3] >= 1) break; } }
    let base = [10, 18, 26];
    for (let i = layers.length - 1; i >= 0; i--) { const c = layers[i]; base = [0, 1, 2].map((k) => c[k] * c[3] + base[k] * (1 - c[3])); }
    return base;
  };
  const seenEl = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let t; (t = tw.nextNode());) {
    if (!t.textContent.trim()) continue;
    const el = t.parentElement; if (!el || seenEl.has(el)) continue; seenEl.add(el);
    // декоративное (aria-hidden: разделители крошек, подписи внутри рисунков, адресная строка превью) — не текст страницы
    if (el.closest('script, style, template, noscript, .an, .wf, [aria-hidden="true"], [data-menu]:not(.on), [data-topbar]:not(.on), .cm-pop[hidden], .ck[hidden]') || !vis(el)) continue;
    const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
    const cs = getComputedStyle(el), fs = parseFloat(cs.fontSize), txt = t.textContent.trim().replace(/\s+/g, ' ').slice(0, 30);
    // мельче 11 px — ошибка; ровно 11 px — моноширинные подписи сайта (кикеры, крошки, RU / EN): 12 px — на решение
    // владельца (TASK-qa.md, отчёт), пока в сводке как сведения
    if (fs < 10.95) res.small.push(`«${txt}» ${fs}px`); else if (fs < 11.95) res.small11.push(`«${txt}» ${fs}px`);
    const fg = parse(cs.color), bold = parseInt(cs.fontWeight, 10) >= 700, large = fs >= 24 || (bold && fs >= 18.66);
    if (fg && fg[3] > 0 && !large && cs.webkitTextFillColor !== 'rgba(0, 0, 0, 0)' && !/text/.test(cs.backgroundClip + cs.webkitBackgroundClip)) {
      let o = 1; for (let e = el; e && e.nodeType === 1; e = e.parentElement) o *= parseFloat(getComputedStyle(e).opacity);
      // Test the full range of opaque gradient stops, not the transparent layer below a selected tab.
      const stops = /^linear-gradient/.test(cs.backgroundImage) ? [...cs.backgroundImage.matchAll(/rgb\([^)]+\)/g)].map(m=>parse(m[0])).filter(Boolean) : [];
      const backgrounds = stops.length>=2 ? stops.slice(1).flatMap((to,i)=>Array.from({length:51},(_,j)=>to.map((v,k)=>stops[i][k]+(v-stops[i][k])*j/50))) : [bgOf(el)];
      const cr=Math.min(...backgrounds.map(bg=>{
        const a=fg[3]*o, L1=lum([0,1,2].map(k=>fg[k]*a+bg[k]*(1-a))), L2=lum(bg);
        return (Math.max(L1,L2)+0.05)/(Math.min(L1,L2)+0.05);
      }));
      if (cr < 4.5 && o > 0.5) res.contrast.push(`«${txt}» ${cr.toFixed(2)}:1 (${fs}px)`);
    }
  }
  if (en) {
    const re = /[А-Яа-яЁё]/;
    const tw2 = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    for (let t; (t = tw2.nextNode());) { if (re.test(t.textContent) && !t.parentElement.closest('script, style, [lang="ru"]')) res.cyr.push(t.textContent.trim().slice(0, 40)); }
    document.querySelectorAll('[aria-label], [title], [alt], [placeholder]').forEach((e) => ['aria-label', 'title', 'alt', 'placeholder'].forEach((a) => { const v = e.getAttribute(a); if (v && re.test(v) && !e.closest('[lang="ru"]')) res.cyr.push(`${a}=${v.slice(0, 40)}`); }));
    if (re.test(document.title)) res.cyr.push('title: ' + document.title);
    const md = document.querySelector('meta[name="description"]'); if (md && re.test(md.content)) res.cyr.push('description');
  }
  return res;
}

async function runOne(browserType, b, cfg) {
  const { pg, w, h, lang, mode } = cfg, mob = w < 760;
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: mob ? 3 : 1, isMobile: mob && browserType !== 'firefox', hasTouch: mob, reducedMotion: mode === 'rm' ? 'reduce' : 'no-preference' });
  await ctx.addInitScript(() => { try { localStorage.setItem('pt-consent', 'no'); } catch (e) {} });
  const page = await ctx.newPage();
  const cons = [], net = [];
  // 404 — сам документ со статусом 404 (так и задумано), его «Failed to load resource» не ошибка
  page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !(pg === '404' && /status of 404/.test(m.text()) && /\/nope\//.test(m.location().url || ''))) cons.push(`${m.type()}: ${m.text().slice(0, 140)}`); });
  page.on('pageerror', (e) => cons.push('pageerror: ' + e.message.slice(0, 140)));
  page.on('response', (r) => { if (r.status() >= 400 && !(pg === '404' && r.url().includes('/nope/'))) net.push(`${r.status()} ${r.url().replace(BASE, '/')}`); });
  page.on('requestfailed', (r) => { if (!/resonara|useantares/.test(r.url())) net.push(`failed ${r.url().replace(BASE, '/')}: ${r.failure() && r.failure().errorText}`); });
  await page.goto(urlOf(pg, lang), { waitUntil: 'load' });
  await page.waitForTimeout(mode === 'rm' ? 600 : 3600);
  // вниз до конца ступенями: секции собираются по прокрутке
  const visit = async () => {
  const H = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < H; y += Math.round(h * 0.8)) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(mode === 'rm' ? 80 : 900); }
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
  await page.waitForTimeout(mode === 'rm' ? 300 : 2000);
  };
  await visit();
  // Both panels load on demand. Check each while it is actually open.
  const r = await page.evaluate(pageChecks, { mob, en: lang === 'en' });
  if(pg==='services.html'){
    const once=page.locator('[aria-controls="service-once"]');
    await once.evaluate(e=>e.scrollIntoView({block:'center',behavior:'instant'}));
    await once.click();
    await visit();
    const other=await page.evaluate(pageChecks,{mob,en:lang==='en'});
    for(const k of Object.keys(r)) r[k]=Array.isArray(r[k])?[...new Set([...r[k],...other[k]])]:Math.max(r[k],other[k]);
  }
  await ctx.close();
  return { ...cfg, browser: browserType, cons, net, ...r };
}

async function matrix() {
  console.log('\nматрица');
  const runs = [];
  // QA_MODES=rm — только reduced motion (быстро: раскладка та же), QA_BROWSERS=chromium — без WebKit
  const MODES = (process.env.QA_MODES || 'full,rm').split(','), BRS = (process.env.QA_BROWSERS || 'chromium,webkit').split(',');
  if (BRS.includes('chromium')) for (const pg of ALL_PAGES) for (const w of [1440, 390]) for (const lang of (pg === 'privacy.html' ? ['ru'] : ['ru', 'en'])) for (const mode of MODES) runs.push({ bt: 'chromium', pg, w, h: w < 760 ? 844 : 900, lang, mode });
  if (BRS.includes('webkit')) for (const pg of ALL_PAGES) for (const w of [1440, 390]) for (const lang of (pg==='privacy.html'?['ru']:['ru','en'])) for (const mode of MODES) runs.push({ bt: 'webkit', pg, w, h: w < 760 ? 844 : 900, lang, mode });
  const B = { chromium: BRS.includes('chromium') ? await chromium.launch({ args: GPU }) : null, webkit: BRS.includes('webkit') ? await webkit.launch() : null };
  const res = [], CONC = +(process.env.QA_CONC || 3);
  let k = 0;
  await Promise.all(Array.from({ length: CONC }, async () => {
    while (k < runs.length) {
      const cfg = runs[k++];
      try { res.push(await runOne(cfg.bt, B[cfg.bt], cfg)); }
      catch (e) { res.push({ ...cfg, browser: cfg.bt, err: e.message.slice(0, 200) }); }
    }
  }));
  if (B.chromium) await B.chromium.close(); if (B.webkit) await B.webkit.close();
  const rows = [];
  for (const r of res.sort((a, b) => (a.pg + a.w + a.lang + a.mode + a.browser).localeCompare(b.pg + b.w + b.lang + b.mode + b.browser))) {
    const tag = `${r.pg} · ${r.w} · ${r.lang} · ${r.mode} · ${r.browser}`;
    const probs = [];
    if (r.err) probs.push('сбой прогона: ' + r.err);
    else {
      if (r.cons.length) probs.push('консоль: ' + [...new Set(r.cons)].slice(0, 4).join(' | '));
      if (r.net.length) probs.push('сеть: ' + [...new Set(r.net)].slice(0, 4).join(' | '));
      if (r.notDone.length) probs.push('не собраны: ' + r.notDone.join(','));
      if (r.docOver > 1) probs.push(`прокрутка вбок ${r.docOver}px`);
      if (r.edge.length) probs.push('за краем: ' + r.edge.slice(0, 4).join(', '));
      if (r.tap.length) probs.push(`нажатие < 44: ${r.tap.length} — ` + r.tap.slice(0, 6).join(', '));
      if (r.small.length) probs.push(`текст < 11px: ${r.small.length} — ` + [...new Set(r.small)].slice(0, 5).join(', '));
      if (r.contrast.length) probs.push(`контраст < 4.5: ${r.contrast.length} — ` + [...new Set(r.contrast)].slice(0, 5).join(', '));
      if (r.cyr.length) probs.push('кириллица в EN: ' + r.cyr.slice(0, 4).join(' | '));
    }
    rows.push({ tag, ok: !probs.length, probs, detail: r.err ? null : { cons: r.cons, net: r.net, notDone: r.notDone, edge: r.edge, tap: r.tap, small: r.small, small11: r.small11, contrast: r.contrast, cyr: r.cyr } });
    probs.forEach((p) => fail(tag, p));
  }
  summary.matrix = rows;
  const okN = rows.filter((r) => r.ok).length;
  console.log(`  ${okN} из ${rows.length} без замечаний`);
  rows.filter((r) => !r.ok).forEach((r) => console.log(`  ✗ ${r.tag}\n      ` + r.probs.join('\n      ')));
}

// ---------------------------------------------------------------- производительность
async function perfRun(rate, pg = '') {
  const home = !pg;
  const b = await chromium.launch({ args: GPU });
  const ctx = await b.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.addInitScript(() => {
    try { localStorage.setItem('pt-consent', 'no'); } catch (e) {}
    window.__qa = { lt: [], cls: 0, lcp: 0, h1: 0, fr: [], rec: false };
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => window.__qa.lt.push([Math.round(e.startTime), Math.round(e.duration)]))).observe({ type: 'longtask', buffered: true }); } catch (e) {}
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (!e.hadRecentInput) window.__qa.cls += e.value; })).observe({ type: 'layout-shift', buffered: true }); } catch (e) {}
    try { new PerformanceObserver((l) => l.getEntries().forEach((e) => { window.__qa.lcp = Math.round(e.startTime); })).observe({ type: 'largest-contentful-paint', buffered: true }); } catch (e) {}
    let prev = 0;
    const f = (t) => {
      const q = window.__qa;
      if (!q.h1) { const h = document.querySelector('h1 .ptx, h1.ptx'); if (h && parseFloat(getComputedStyle(h).opacity) > 0.9) q.h1 = Math.round(t); }
      if (q.rec && prev) q.fr.push([Math.round(t), t - prev]);
      prev = t; requestAnimationFrame(f);
    };
    requestAnimationFrame(f);
    // когда включился облегчённый режим: бюджет p95 при CPU ×4 — по кадрам после него (TASK-qa.md, 4.1)
    document.addEventListener('DOMContentLoaded', () => {
      const r = document.getElementById('pt-site'); if (!r) return;
      const chk = () => { if (!window.__qa.liteAt && r.classList.contains('pt-lite')) window.__qa.liteAt = Math.round(performance.now()); };
      chk(); new MutationObserver(chk).observe(r, { attributes: true, attributeFilter: ['class'] });
    });
  });
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  await cdp.send('Performance.enable');
  await page.goto(BASE + pg);
  await page.waitForTimeout(rate > 1 ? 6000 : 4000);
  const intro = await page.evaluate(() => ({ lt: window.__qa.lt.filter((x) => x[0] < 4000 * (window.__rate || 1)), h1: window.__qa.h1, lite: document.getElementById('pt-site').classList.contains('pt-lite') }));
  // прокрутка колесом до конца
  await page.mouse.move(720, 450);
  await page.evaluate(() => { window.__qa.fr = []; window.__qa.rec = true; });
  const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  for (let y = 0; y < H + 200; y += 100) { await page.mouse.wheel(0, 100); await page.waitForTimeout(60); }
  await page.waitForTimeout(2500);
  const { fr, liteAt } = await page.evaluate(() => { window.__qa.rec = false; return { fr: window.__qa.fr, liteAt: window.__qa.liteAt || 0 }; });
  // покой: 10 с без действий, потом 3 с трассы — время главного потока на кадр. Курсор — у левого края, ни над чем
  // (над карточкой схемы чаще идут импульсы — это уже не покой). Два места: первый экран (посетитель открыл сайт и читает)
  // и середина страницы
  await page.mouse.move(5, 450);
  const idleAt = async (frac) => {
    if (!home) return { med: 0, p90: 0, n: 0 };
    await page.evaluate((f) => window.scrollTo({ top: (document.documentElement.scrollHeight - innerHeight) * f, behavior: 'instant' }), frac);
    await page.waitForTimeout(10000);
    const chunks = [], onData = (e) => chunks.push(...e.value); cdp.on('Tracing.dataCollected', onData);
    const tdone = new Promise((r) => cdp.once('Tracing.tracingComplete', r));
    await cdp.send('Tracing.start', { categories: 'toplevel,cc,devtools.timeline,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame', transferMode: 'ReportEvents' });
    await page.waitForTimeout(3000);
    await cdp.send('Tracing.end'); await tdone; cdp.off('Tracing.dataCollected', onData);
    const thr = chunks.find((e) => e.name === 'thread_name' && e.args.name === 'CrRendererMain');
    const mev = chunks.filter((e) => thr && e.pid === thr.pid && e.tid === thr.tid);
    // границы кадров — ProxyMain::BeginMainFrame; задачи — только верхнего уровня (RunTask и вложенный в него
    // ThreadControllerImpl::RunTask — одна и та же задача)
    const bmf = mev.filter((e) => e.name === 'ProxyMain::BeginMainFrame').map((e) => e.ts).sort((x, y) => x - y);
    const all = mev.filter((e) => e.ph === 'X' && e.dur && (e.name === 'RunTask' || e.name === 'ThreadControllerImpl::RunTask')).sort((x, y) => x.ts - y.ts || y.dur - x.dur);
    const tasks = []; let endT = -1;
    for (const t of all) if (t.ts >= endT) { tasks.push(t); endT = t.ts + t.dur; }
    // кадр — задача главного потока, внутри которой BeginMainFrame (rAF движка и сцен, стили, раскладка, отрисовка)
    const per = [];
    for (const ts of bmf) { const t = tasks.find((x) => x.ts <= ts && x.ts + x.dur >= ts); if (t) per.push(t.dur / 1000); }
    per.sort((x, y) => x - y);
    return { med: per.length ? per[per.length >> 1] : 0, p90: per.length ? per[Math.floor(per.length * 0.9)] : 0, n: per.length };
  };
  const idleTop = await idleAt(0), idleMid = await idleAt(0.4);
  const idleMed = Math.max(idleTop.med, idleMid.med), idleP90 = Math.max(idleTop.p90, idleMid.p90);
  const q = await page.evaluate(() => ({ cls: window.__qa.cls, lcp: window.__qa.lcp, lite: document.getElementById('pt-site').classList.contains('pt-lite') }));
  await b.close();
  const pcOf = (arr, p) => { const a = [...arr].sort((x, y) => x - y); return a.length ? a[Math.min(a.length - 1, Math.floor(a.length * p))] : 0; };
  const so = fr.map((x) => x[1]), pc = (p) => pcOf(so, p);
  const aft = liteAt ? fr.filter((x) => x[0] >= liteAt).map((x) => x[1]) : [];
  return { rate, introLongTasks: intro.lt.filter((x) => x[1] > 50).length, h1: intro.h1, cls: +q.cls.toFixed(4), lcp: q.lcp, page: pg || 'index', frames: so.length, p50: +pc(0.5).toFixed(1), p95: +pc(0.95).toFixed(1), p95lite: aft.length >= 30 ? +pcOf(aft, 0.95).toFixed(1) : null, liteAt, over50: so.filter((x) => x > 50).length, idleRaw: +idleMed.toFixed(2), idleP90: +idleP90.toFixed(2), idleTop: +idleTop.med.toFixed(2), idleMid: +idleMid.med.toFixed(2), idleFrames: idleTop.n + idleMid.n, lite: q.lite, liteIntro: intro.lite };
}
async function perf() {
  console.log('\nпроизводительность (Chromium, первый заход): главная — вступление, прокрутка, покой; услуги и каталог — прокрутка');
  for (const pg of ['', 'services.html', 'automations.html']) for (const rate of [1, 4]) {
    const r = await perfRun(rate, pg), x4 = rate > 1, home = !pg;
    summary.perf.push(r);
    const lim = { lt: x4 ? BUDGET.introLongTasksX4 : BUDGET.introLongTasksDesktop, h1: x4 ? BUDGET.h1X4 : BUDGET.h1Desktop, p95: x4 ? BUDGET.scrollP95X4 : BUDGET.scrollP95Desktop, idle: x4 ? BUDGET.idleX4 : BUDGET.idleDesktop };
    // при CPU ×4 бюджет прокрутки — после включения облегчённого режима (если он включился)
    const p95 = x4 && r.p95lite != null ? r.p95lite : r.p95;
    const tag = `${home ? 'главная' : pg} · CPU ×${rate}`, bad = [];
    if (home && r.introLongTasks > lim.lt) bad.push(`долгих задач за вступление ${r.introLongTasks} > ${lim.lt}`);
    if (!r.h1 || r.h1 > lim.h1) bad.push(`H1 читается на ${r.h1} мс > ${lim.h1}`);
    if (r.cls > BUDGET.cls) bad.push(`CLS ${r.cls} > ${BUDGET.cls}`);
    if (p95 > lim.p95) bad.push(`p95 кадра при прокрутке ${p95} мс > ${lim.p95}`);
    if (home && r.idleRaw > lim.idle) bad.push(`покой: медиана работы главного потока ${r.idleRaw} мс на кадр > ${lim.idle}`);
    bad.forEach((x) => fail(tag, x));
    console.log(`  ${bad.length ? '✗' : '✓'} ${tag}: H1 ${r.h1} мс, ${home ? `долгих задач ${r.introLongTasks}, ` : ''}CLS ${r.cls}, LCP ${r.lcp} мс, кадры p50 ${r.p50} / p95 ${r.p95}${r.p95lite != null ? ` (после облегчённого режима ${r.p95lite})` : ''} мс, > 50 мс: ${r.over50} из ${r.frames}${home ? `, покой: медиана ${r.idleRaw} (первый экран ${r.idleTop}, середина ${r.idleMid}) / p90 ${r.idleP90} мс на кадр` : ''}${r.lite ? ', облегчённый режим' : ''}${bad.length ? '\n      ' + bad.join('\n      ') : ''}`);
  }
}

// ---------------------------------------------------------------- шрифты (TASK-qa-decisions.md, 2)
// Подмножества шрифтов урезаны по диапазонам (tools/subset-fonts.py). Здесь — каждый символ, который сайт набирает своими
// шрифтами, есть в cmap того файла, которым он набран: начертание — по вычисленному стилю (семейство, жирность, курсив,
// text-transform), файл — по unicode-range из site.css. Тексты: все текстовые узлы и ::before / ::after всех страниц RU и EN
// на 1440 и 390 (в том числе скрытые: меню, список каналов, вопросы), плашка cookie, подписи «Кодекса», всё, что сцены рисуют
// на холстах (fillText), и все строки scenes.js (демо-сайты и схемы, RU и EN — и те, что за прогон не выпали), черновики
// сообщений. Символа нет и в исходном файле (tools/fonts-src: → ↗ ↻ ⇄ ✓ ₽) — он и раньше шёл запасной гарнитурой, это
// сведения; есть в исходном, но не в подмножестве — ошибка: добавить диапазон в subset-fonts.py и unicode-range.
function woff2Cmap(file) {
  const buf = fsMod.readFileSync(file);
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('не woff2: ' + file);
  const numTables = buf.readUInt16BE(12);
  const TAGS = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp', 'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix', 'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf', 'Silf', 'Glat', 'Gloc', 'Feat', 'Sill'];
  let p = 48;
  const b128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const x = buf[p++]; v = v * 128 + (x & 0x7f); if (!(x & 0x80)) return v; } throw new Error('UIntBase128'); };
  let off = 0, cm = null;
  for (let i = 0; i < numTables; i++) {
    const fl = buf[p++]; let tag = TAGS[fl & 0x3f];
    if ((fl & 0x3f) === 0x3f) { tag = buf.toString('latin1', p, p + 4); p += 4; }
    const orig = b128(), ver = fl >> 6, tr = (tag === 'glyf' || tag === 'loca') ? ver === 0 : ver !== 0;
    const len = tr ? b128() : orig;
    if (tag === 'cmap') cm = [off, orig];
    off += len;
  }
  const data = zlibMod.brotliDecompressSync(buf.subarray(p, p + buf.readUInt32BE(20)));
  const c = data.subarray(cm[0], cm[0] + cm[1]), set = new Set();
  const n = c.readUInt16BE(2);
  let best = null;
  for (let i = 0; i < n; i++) {
    const pid = c.readUInt16BE(4 + i * 8), eid = c.readUInt16BE(6 + i * 8), o = c.readUInt32BE(8 + i * 8), f = c.readUInt16BE(o);
    const score = f === 12 ? 2 : (f === 4 && ((pid === 3 && eid === 1) || pid === 0)) ? 1 : 0;
    if (score && (!best || score > best[0])) best = [score, o, f];
  }
  if (!best) return set;
  const [, o, f] = best;
  if (f === 12) {
    const ng = c.readUInt32BE(o + 12);
    for (let i = 0; i < ng; i++) { const s = c.readUInt32BE(o + 16 + i * 12), e = c.readUInt32BE(o + 20 + i * 12), g = c.readUInt32BE(o + 24 + i * 12); for (let ch = s; ch <= e; ch++) if (g + ch - s) set.add(ch); }
  } else {
    const sc = c.readUInt16BE(o + 6) / 2, ends = o + 14, starts = ends + sc * 2 + 2, deltas = starts + sc * 2, ros = deltas + sc * 2;
    for (let i = 0; i < sc; i++) {
      const e = c.readUInt16BE(ends + i * 2), s = c.readUInt16BE(starts + i * 2), d = c.readInt16BE(deltas + i * 2), ro = c.readUInt16BE(ros + i * 2);
      for (let ch = s; ch <= e && ch !== 0xffff; ch++) {
        let g;
        if (!ro) g = (ch + d) & 0xffff;
        else { const gi = c.readUInt16BE(ros + i * 2 + ro + (ch - s) * 2); g = gi ? (gi + d) & 0xffff : 0; }
        if (g) set.add(ch);
      }
    }
  }
  return set;
}
async function fonts() {
  console.log('\nшрифты: каждый символ сайта — в cmap своего файла');
  const css = fsMod.readFileSync(path.join(root, 'assets', 'site.css'), 'utf8');
  const faces = [...css.matchAll(/@font-face\{([^}]*)\}/g)].map((m) => m[1]).filter((b) => /url\(fonts\//.test(b)).map((b) => ({
    fam: /font-family:'([^']+)'/.exec(b)[1], st: /font-style:(\w+)/.exec(b)[1], w: +/font-weight:(\d+)/.exec(b)[1],
    file: /url\(fonts\/([^)]+)\)/.exec(b)[1],
    ur: /unicode-range:([^;}]+)/.exec(b)[1].split(',').map((r) => r.trim().replace('U+', '').split('-').map((x) => parseInt(x, 16))).map(([a, z]) => [a, z == null ? a : z]),
  }));
  const cmNew = {}, cmSrc = {};
  for (const f of faces) {
    cmNew[f.file] = woff2Cmap(path.join(root, 'assets', 'fonts', f.file));
    const src = path.join(root, 'tools', 'fonts-src', f.file);
    cmSrc[f.file] = fsMod.existsSync(src) ? woff2Cmap(src) : cmNew[f.file];
  }
  const FAMS = [...new Set(faces.map((f) => f.fam))];
  // начертание, которое выберет браузер: ближайшая жирность (CSS: для 400–500 сначала вверх до 500, ниже 400 — вниз)
  const pick = (fam, st, w) => {
    const ws = [...new Set(faces.filter((f) => f.fam === fam).map((f) => f.w))].sort((a, b) => a - b);
    const sts = faces.filter((f) => f.fam === fam).map((f) => f.st);
    const s = sts.includes(st) ? st : sts[0];
    let bw = ws.includes(w) ? w : null;
    if (bw == null) {
      if (w >= 400 && w <= 500) bw = ws.find((x) => x > w && x <= 500) || ws.filter((x) => x < w).pop() || ws.find((x) => x > 500);
      else if (w < 400) bw = ws.filter((x) => x < w).pop() || ws.find((x) => x > w);
      else bw = ws.find((x) => x > w) || ws.filter((x) => x < w).pop();
    }
    return { fam, st: s, w: bw };
  };
  const runs = new Map(), add = (fam, st, w, text, src) => { const k = `${fam}|${st}|${w}`; if (!runs.has(k)) runs.set(k, new Map()); const m = runs.get(k); for (const ch of text) { const cp = ch.codePointAt(0); if (cp >= 0x20 && !m.has(cp)) m.set(cp, src); } };
  const b = await chromium.launch();
  const plan = [];
  for (const pg of ALL_PAGES) for (const lang of ['ru', 'en']) for (const w of [1440, 390]) if (!(pg === 'privacy.html' && lang === 'en')) plan.push([pg, lang, w]);
  for (const [pg, lang, w] of plan) {
    const ctx = await b.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 760, hasTouch: w < 760 });
    await ctx.addInitScript(() => {
      window.__ft = [];
      const P = CanvasRenderingContext2D.prototype;
      for (const m of ['fillText', 'strokeText']) { const o = P[m]; P[m] = function (t, ...a) { try { window.__ft.push([this.font, String(t)]); } catch (e) { /* */ } return o.call(this, t, ...a); }; }
    });
    const page = await ctx.newPage();
    const u = urlOf(pg, lang);
    await page.goto(u + (u.includes('?') ? '&' : '?') + 'intro=instant'); await page.waitForTimeout(1200);
    const H = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 600) { await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), y); await page.waitForTimeout(250); }
    await page.waitForTimeout(600);
    const r = await page.evaluate((FAMS) => {
      const out = [];
      const famOf = (cs) => cs.fontFamily.split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).find((x) => FAMS.includes(x)) || null;
      const tr = (cs, t) => cs.textTransform === 'uppercase' ? t.toUpperCase() : cs.textTransform === 'lowercase' ? t.toLowerCase() : t;
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      let n;
      while ((n = tw.nextNode())) {
        const el = n.parentElement; if (!el || el.closest('script,style,noscript,template')) continue;
        if (!n.nodeValue.trim()) continue;
        const cs = getComputedStyle(el), fam = famOf(cs); if (fam) out.push([fam, cs.fontStyle, +cs.fontWeight, tr(cs, n.nodeValue), 'текст']);
      }
      for (const el of document.querySelectorAll('body *')) for (const ps of ['::before', '::after']) {
        const cs = getComputedStyle(el, ps), c = cs.content; if (!c || c === 'none' || c === 'normal' || c === '""') continue;
        const t = /attr\(/.test(c) ? c.replace(/attr\(([^)]+)\)/g, (_, a) => el.getAttribute(a.trim()) || '').replace(/"/g, '') : c.replace(/^"|"$/g, '');
        const fam = famOf(cs); if (fam && t.trim()) out.push([fam, cs.fontStyle, +cs.fontWeight, tr(cs, t), 'псевдоэлемент']);
      }
      // скрытые шаблоны (цены, кейсы) — тем же стилем, что их будущее место: основной текст
      const tpl = [...document.querySelectorAll('template')].map((t) => t.content.textContent).join(' ');
      const drafts = [...document.querySelectorAll('[data-tg],[data-wa]')].map((a) => (window.PTI18N ? window.PTI18N.t(a.getAttribute('data-tg') || a.getAttribute('data-wa') || '') : ''));
      return { out, ft: window.__ft, tpl, drafts };
    }, FAMS);
    const where = `${pg} ${lang} ${w}`;
    r.out.forEach(([fam, st, wt, t, k]) => { const f = pick(fam, st, wt); add(f.fam, f.st, f.w, t, `${k}: ${where}`); });
    for (const [font, t] of r.ft) {
      const m = /^(italic|normal|oblique)?\s*(\d{3})?\s*([\d.]+)px\s+(.+)$/.exec(font); if (!m) continue;
      const fam = m[4].split(',').map((x) => x.trim().replace(/^["']|["']$/g, '')).find((x) => FAMS.includes(x)); if (!fam) continue;
      const f = pick(fam, m[1] || 'normal', +(m[2] || 400)); add(f.fam, f.st, f.w, t, `холст: ${where}`);
    }
    if (r.tpl.trim()) for (const wt of [300, 400, 500, 600]) add('Manrope', 'normal', wt, r.tpl, `шаблон: ${where}`);
    // черновики сообщений уходят в мессенджер и его шрифтом набираются — проверяем, что и на сайте они бы набрались
    r.drafts.forEach((t) => add('Manrope', 'normal', 400, t, `черновик: ${where}`));
    await ctx.close();
  }
  // все строки scenes.js (демо-сайты и схемы), RU и EN, во всех шрифтах холстов
  {
    const srcJs = fsMod.readFileSync(path.join(root, 'assets', 'scenes.js'), 'utf8');
    const lits = [...srcJs.matchAll(/'((?:[^'\\\n]|\\.)*)'/g)].map((m) => m[1]).filter((s) => /[A-Za-zА-Яа-яЁё0-9]/.test(s) && s.length < 160);
    const ctx = await b.newContext(); const page = await ctx.newPage();
    await page.goto(urlOf('index.html', 'en') + '?intro=instant'); await page.waitForTimeout(400);
    const en = await page.evaluate((L) => L.map((s) => (window.PTI18N ? window.PTI18N.t(s) : s)), lits);
    await ctx.close();
    for (const s of new Set([...lits, ...en])) for (const [fam, st, w] of [['Manrope', 'normal', 300], ['Manrope', 'normal', 500], ['Manrope', 'normal', 600], ['JetBrains Mono', 'normal', 500]]) { add(fam, st, w, s, 'строка scenes.js'); add(fam, st, w, s.toUpperCase(), 'строка scenes.js'); }
  }
  await b.close();
  const miss = [], old = new Map(); let total = 0;
  for (const [k, m] of runs) {
    const [fam, st, w] = k.split('|');
    const cand = faces.filter((f) => f.fam === fam && f.st === st && f.w === +w);
    for (const [cp, src] of m) {
      total++;
      const f = cand.find((x) => x.ur.some(([a, z]) => cp >= a && cp <= z));
      if (f && cmNew[f.file].has(cp)) continue;
      const inSrc = cand.some((x) => cmSrc[x.file].has(cp));
      const s = `U+${cp.toString(16).toUpperCase().padStart(4, '0')} «${String.fromCodePoint(cp)}» ${fam} ${w}${st === 'italic' ? ' italic' : ''}`;
      if (inSrc) miss.push(`${s} — ${f ? 'нет в подмножестве ' + f.file : 'вне unicode-range'} (${src})`);
      else old.set(String.fromCodePoint(cp), (old.get(String.fromCodePoint(cp)) || new Set()).add(`${fam} ${w}`));
    }
  }
  summary.fonts = { faces: faces.length, chars: total, miss, fallback: [...old.keys()] };
  miss.forEach((x) => fail('шрифты', x));
  if (old.size) summary.notes.push(`шрифты: ${[...old.keys()].join(' ')} — нет и в исходных файлах шрифтов, набираются запасной гарнитурой, как и раньше`);
  console.log(`  ${miss.length ? '✗' : '✓'} ${runs.size} начертаний, ${total} пар «начертание — символ»: ${miss.length ? `${miss.length} мимо своего файла\n      ` + miss.slice(0, 12).join('\n      ') : 'каждый символ — в cmap своего файла'}`);
}

// ---------------------------------------------------------------- сценарии (инвентарь TASK-qa.md, раздел 2)
// Только то, чего нет в check.mjs, — в Chromium и WebKit (Safari, встроенный браузер Telegram на iPhone)
async function open(b, url, o = {}) {
  const w = o.w || 1440, mob = w < 760;
  const ctx = await b.newContext({ viewport: { width: w, height: o.h || (mob ? 844 : 900) }, deviceScaleFactor: mob ? 3 : 1, isMobile: mob, hasTouch: mob, reducedMotion: o.rm ? 'reduce' : 'no-preference' });
  if (o.consent !== false) await ctx.addInitScript(() => { try { localStorage.setItem('pt-consent', 'no'); } catch (e) {} });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('pageerror: ' + e.message.slice(0, 120)));
  page.on('console', (m) => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 120)); });
  await page.goto(BASE + url);
  return { ctx, page, errs };
}
const SCEN = {
  // RU / EN на лету: тексты, подписи, черовики, плашка cookie; прежний ?lang=en и канонические пути /en/
  async lang(b, width) {
    const bad = [], { ctx, page, errs } = await open(b, 'index.html', { consent: false, w: width });
    await page.waitForTimeout(4800);
    if (width < 760) {
      await page.click('[data-sec="hero"] [data-menu-open]');
      await page.click('[data-menu] [data-lang="en"]');
    } else await page.click('[data-sec="hero"] [data-lang="en"]');
    await page.waitForTimeout(4200);
    const r = await page.evaluate(() => {
      const re = /[А-Яа-яЁё]/, out = [];
      const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      for (let t; (t = tw.nextNode());) if (re.test(t.textContent) && !t.parentElement.closest('script, style, template, [lang="ru"]')) out.push(t.textContent.trim().slice(0, 30));
      document.querySelectorAll('[aria-label], [title], [alt]').forEach((e) => ['aria-label', 'title', 'alt'].forEach((a) => { const v = e.getAttribute(a); if (v && re.test(v) && !e.closest('[lang="ru"], template')) out.push(a + ': ' + v.slice(0, 30)); }));
      const drafts = [...document.querySelectorAll('a[href*="?text="]')].map((a) => decodeURIComponent(a.href.split('?text=')[1])).filter((t) => re.test(t));
      const ck = document.querySelector('.ck'); return { lang: document.documentElement.lang, cyr: out, drafts, ck: ck && !ck.hidden ? re.test(ck.textContent) : null, url: location.pathname + location.search };
    });
    if (r.lang !== 'en' || r.url !== '/en/') bad.push(`язык ${r.lang}, адрес ${r.url}`);
    if (r.cyr.length) bad.push('кириллица после переключения: ' + r.cyr.slice(0, 4).join(' | '));
    if (r.drafts.length) bad.push('черновики по-русски: ' + r.drafts.slice(0, 2).join(' | '));
    if (r.ck) bad.push('плашка cookie по-русски');
    // переход по пункту меню сохраняет язык
    const w = page.viewportSize().width;
    if (w >= 1200) { await Promise.all([page.waitForNavigation(), page.click('[data-sec="hero"] .nav a[href="/en/cases"]')]); }
    else {
      if (!await page.locator('[data-menu].on').count()) await page.click('[data-sec="hero"] [data-menu-open]');
      await Promise.all([page.waitForNavigation(), page.click('[data-menu] .menu-nav a[href="/en/cases"]')]);
    }
    await page.waitForTimeout(600);
    const u = page.url(), hl = await page.evaluate(() => document.documentElement.lang);
    if (u !== BASE + 'en/cases' || hl !== 'en') bad.push('переход из EN: ' + u + ' ' + hl);
    await page.goto(BASE + 'services?lang=en&utm_source=qa#sites');
    await page.waitForURL(BASE + 'en/services?utm_source=qa#sites');
    if (await page.getAttribute('html','lang') !== 'en') bad.push('старый ?lang=en не открыл EN');
    bad.push(...errs); await ctx.close(); return bad;
  },
  // «Обсудить проект»: клавиатура, Esc и фокус, клик мимо, второй клик, aria-expanded; в липкой шапке — так же
  async channels(b, w) {
    const bad = [], { ctx, page, errs } = await open(b, 'services.html?intro=instant', { w });
    await page.waitForTimeout(700);
    const st = (sel) => page.evaluate((sel) => { const c = document.querySelector(sel), p = c.querySelector('.cm-pop'), btn = c.querySelector('.cm-btn'), r = p.getBoundingClientRect(); return { open: !p.hidden, exp: btn.getAttribute('aria-expanded'), focusIn: p.contains(document.activeElement), focusBtn: document.activeElement === btn, inView: p.hidden || (r.left >= 0 && r.right <= innerWidth + 0.5) }; }, sel);
    const H = '[data-sec="hero"] .cm';
    await page.focus(H + ' .cm-btn'); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
    let s = await st(H); if (!s.open || s.exp !== 'true' || !s.inView) bad.push(`Enter: ${JSON.stringify(s)}`);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    s = await st(H); if (s.open || s.exp !== 'false' || !s.focusBtn) bad.push(`Esc: ${JSON.stringify(s)}`);
    await page.click(H + ' .cm-btn'); await page.waitForTimeout(200); await page.mouse.click(5, 300); await page.waitForTimeout(200);
    s = await st(H); if (s.open) bad.push('клик мимо не закрыл');
    await page.click(H + ' .cm-btn'); await page.waitForTimeout(150); await page.click(H + ' .cm-btn'); await page.waitForTimeout(200);
    s = await st(H); if (s.open) bad.push('второй клик не закрыл');
    // липкая шапка: вниз, потом немного вверх
    await page.evaluate(() => window.scrollTo({ top: 2600, behavior: 'instant' })); await page.waitForTimeout(250);
    await page.evaluate(() => window.scrollTo({ top: 2400, behavior: 'instant' })); await page.waitForTimeout(500);
    const T = '[data-topbar] .cm';
    await page.click(T + ' .cm-btn'); await page.waitForTimeout(250);
    s = await st(T); if (!s.open || !s.inView) bad.push(`липкая шапка: ${JSON.stringify(s)}`);
    bad.push(...errs); await ctx.close(); return bad;
  },
  // «к содержанию» — первый Tab; меню телефона: закрытое не фокусируется, открытое держит фокус, Esc закрывает
  async focus(b) {
    const bad = [], { ctx, page, errs } = await open(b, 'cases.html?intro=instant', { w: 390 });
    await page.waitForTimeout(700);
    // Safari по умолчанию водит Tab только по кнопкам и полям (ссылки — с Option+Tab) — клавиатурные проверки в Chromium,
    // в WebKit — только запертая страница под меню
    const wk = b.browserType().name() === 'webkit';
    if (wk) {
      summary.notes.push('WebKit: Tab по умолчанию пропускает ссылки (настройка Safari) — порядок фокуса и ловушка меню проверены в Chromium');
      await page.click('[data-sec="hero"] [data-menu-open]'); await page.waitForTimeout(450);
      const lk = await page.evaluate(() => document.documentElement.classList.contains('pt-lock') && getComputedStyle(document.documentElement).overflow === 'hidden' && document.querySelector('[data-menu]').classList.contains('on'));
      if (!lk) bad.push('меню не открылось или страница под ним не заперта');
      await page.keyboard.press('Escape'); await page.waitForTimeout(350);
      if (await page.evaluate(() => document.querySelector('[data-menu]').classList.contains('on'))) bad.push('Esc не закрыл меню');
      bad.push(...errs); await ctx.close(); return bad;
    }
    await page.keyboard.press('Tab');
    let a = await page.evaluate(() => document.activeElement.className);
    if (!/\bskip\b/.test(a)) bad.push(`первый Tab — «${a}», а не «к содержанию»`);
    await page.keyboard.press('Enter'); await page.waitForTimeout(900);
    a = await page.evaluate(() => document.activeElement.id);
    if (a !== 'main') bad.push(`«к содержанию» → фокус на «${a}»`);
    for (let i = 0; i < 25; i++) { await page.keyboard.press('Tab'); if (await page.evaluate(() => !!document.activeElement.closest('[data-menu]'))) { bad.push('фокус зашёл в закрытое меню'); break; } }
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(200);
    await page.click('[data-sec="hero"] [data-menu-open]'); await page.waitForTimeout(450);
    for (let i = 0; i < 30; i++) { await page.keyboard.press('Tab'); if (!(await page.evaluate(() => !!document.activeElement.closest('[data-menu]')))) { bad.push(`фокус ушёл из открытого меню на ${i + 1}-м Tab`); break; } }
    // колесо (мобильный WebKit колеса не знает — там страницу держит html.pt-lock с overflow: hidden)
    const y0 = await page.evaluate(() => scrollY);
    try { await page.mouse.wheel(0, 600); await page.waitForTimeout(300); if ((await page.evaluate(() => scrollY)) !== y0) bad.push('страница под меню прокрутилась'); }
    catch (e) { const lk = await page.evaluate(() => document.documentElement.classList.contains('pt-lock') && getComputedStyle(document.documentElement).overflow === 'hidden'); if (!lk) bad.push('страница под меню не заперта (pt-lock / overflow)'); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(350);
    if (await page.evaluate(() => document.querySelector('[data-menu]').classList.contains('on'))) bad.push('Esc не закрыл меню');
    bad.push(...errs); await ctx.close(); return bad;
  },
  // якоря на странице: цель не под шапкой и вспыхивает; «Назад» возвращает; прямой заход по ссылке с хешем
  async anchors(b, w) {
    const bad = [];
    for (const pg of ['services', 'process', '']) {
      const { ctx, page, errs } = await open(b, pg, { w });
      await page.waitForTimeout(4200);
      await page.evaluate(() => { window.__fl = 0; new MutationObserver((ms) => ms.forEach((m) => { if (/pt-arrive/.test(m.target.className && m.target.className.baseVal === undefined ? m.target.className : '')) window.__fl++; })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['class'] }); });
      const links = await page.evaluate(() => [...document.querySelectorAll('#pt-site .sec a[href^="#"]:not([data-faq-open])')].filter((a) => !/^#(main|top)$/.test(a.getAttribute('href')) && a.getClientRects().length && getComputedStyle(a).visibility !== 'hidden').map((a) => a.getAttribute('href')));
      if (!links.length) bad.push(`/${pg}: отсутствуют видимые якорные ссылки`);
      for (const href of [...new Set(links)]) {
        await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' })); await page.waitForTimeout(300);
        const before = await page.evaluate(() => window.__fl);
        const el = page.locator(`#pt-site .sec a[href="${href}"]:visible`).first();
        await el.scrollIntoViewIfNeeded(); const y0 = await page.evaluate(() => scrollY);
        await el.click(); await page.waitForTimeout(2600);
        // верх цели — её первый заголовок (у секции сверху свой отступ, он может уйти под шапку), пустая метка — её секция
        const r = await page.evaluate((h) => { const t = document.getElementById(h.slice(1)); const sec = t.closest('[data-sec]'), ar = (t.children.length || t.textContent.trim()) ? t : sec; const hd = ar.matches('h1, h2, h3, h4') ? ar : ar.querySelector('h1, h2, h3, h4, .gh-w, .sv-t') || ar; const rr = hd.getBoundingClientRect(), tb = document.querySelector('[data-topbar]'); const top = tb && tb.classList.contains('on') ? tb.getBoundingClientRect().bottom : 0; return { top: Math.round(rr.top), bar: Math.round(top), hash: location.hash, fl: window.__fl, vh: innerHeight }; }, href);
        if (r.top < r.bar - 2 || r.top > r.vh * 0.6) bad.push(`${pg} ${href}: цель на ${r.top} (шапка ${r.bar})`);
        if (pg === 'services') {
          const panel = await page.locator(href).evaluate((t) => t.closest('#service-monthly, #service-once')?.id);
          if (panel && (!await page.locator('#' + panel).isVisible() ||
              !await page.locator(`[data-service-switch] [aria-controls="${panel}"][aria-pressed="true"]`).isVisible()))
            bad.push(`${pg} ${href}: не выбран раздел ${panel}`);
        }
        if (r.fl === before) bad.push(`${pg} ${href}: цель не вспыхнула`);
        if (r.hash !== href) bad.push(`${pg} ${href}: в адресе ${r.hash}`);
        await page.goBack(); await page.waitForTimeout(1200);
        const yb = await page.evaluate(() => scrollY);
        if (Math.abs(yb - y0) > 80) bad.push(`${pg} ${href}: «Назад» → ${Math.round(yb)}, было ${Math.round(y0)}`);
      }
      bad.push(...errs.map((e) => pg + ': ' + e)); await ctx.close();
    }
    // прямой заход по ссылке с хешем: модуль собран и не под шапкой
    const { ctx, page, errs } = await open(b, 'services#automation', { w });
    await page.waitForTimeout(3800);
    const r = await page.evaluate(() => { const t = document.getElementById('automation'); return { top: Math.round(t.getBoundingClientRect().top), done: t.closest('[data-sec]').classList.contains('s-done') }; });
    if (!r.done || r.top < 40 || r.top > 300) bad.push(`прямой заход services#automation: ${JSON.stringify(r)}`);
    bad.push(...errs); await ctx.close();
    return bad;
  },
  // фильтр каталога: хеш, прямой заход, быстрые клики подряд — карточки не налезают (на работах фильтра нет, TASK-works)
  async filters(b, w) {
    const bad = [];
    for (const [pg, direct, want] of [['automations', '#f-reports', 'reports']]) {
      const { ctx, page, errs } = await open(b, pg + direct, { w });
      await page.waitForTimeout(4500);
      let pressed = await page.evaluate(() => (document.querySelector('.fl-b[aria-pressed="true"]') || {}).dataset?.filter);
      if (pressed !== want) bad.push(`${pg}${direct}: нажата «${pressed}»`);
      const checkCards = async (filter, ids) => {
        const shown = await page.locator('.obj-grid .obj[data-cat]:visible').evaluateAll((els) => els.map((el) => el.id).sort());
        const hash = new URL(page.url()).hash;
        if (hash !== (filter ? '#f-' + filter : '') || !await page.locator(`.fl-b[data-filter="${filter}"][aria-pressed="true"]`).isVisible() ||
            JSON.stringify(shown) !== JSON.stringify(ids.sort()))
          bad.push(`${pg} ${filter || 'Все'}: хеш «${hash}», видны ${shown.join(', ')}`);
      };
      await checkCards('reports', ['b24-report', 'seo-report', 'price-monitor']);
      const btns = page.locator('.fl-b:visible'), n = await btns.count();
      if (n !== 6) bad.push(`${pg}: кнопок фильтра ${n} вместо 6`);
      for (let k = 0; k < n * 2; k++) await btns.nth(k % n).click({ delay: 0 });
      await page.waitForTimeout(1300);
      const r = await page.evaluate(() => {
        const cards = [...document.querySelectorAll('.obj-grid .obj')].filter((c) => !c.hidden && c.getClientRects().length).map((c) => c.getBoundingClientRect());
        let over = 0; for (let i = 0; i < cards.length; i++) for (let j = i + 1; j < cards.length; j++) { const a = cards[i], c = cards[j]; if (a.left < c.right - 2 && c.left < a.right - 2 && a.top < c.bottom - 2 && c.top < a.bottom - 2) over++; }
        const grid = document.querySelector('.obj-grid').getBoundingClientRect(), low = Math.max(...cards.map((c) => c.bottom));
        return { over, hash: location.hash, cut: low > grid.bottom + 2, pressed: (document.querySelector('.fl-b[aria-pressed="true"]') || {}).dataset?.filter };
      });
      if (r.over) bad.push(`${pg}: после быстрых кликов карточки налезают (${r.over})`);
      if (r.cut) bad.push(`${pg}: сетка ниже карточек обрезана`);
      await checkCards('ai', ['voice-task', 'reviews', 'seo-report', 'catalog', 'avito-bot']);
      await page.locator('.fl-b[data-filter=""]').click();
      await page.waitForTimeout(1300);
      await checkCards('', ['site-leads', 'voice-task', 'reviews', 'b24-report', 'seo-report', 'catalog', 'avito-bot', 'price-monitor']);
      if ((r.pressed || '') !== (r.hash.replace(/^#(f-)?/, '') || '')) bad.push(`${pg}: нажата «${r.pressed}», хеш «${r.hash}»`);
      bad.push(...errs.map((e) => pg + ': ' + e)); await ctx.close();
    }
    return bad;
  },
  // «Ещё N» на телефоне: раскрывает, фокус остаётся на кнопке, «Свернуть» возвращает
  async more(b) {
    const bad = [], { ctx, page, errs } = await open(b, 'services?intro=instant', { w: 390 });
    await page.waitForTimeout(700);
    for (const panel of ['service-monthly', 'service-once']) {
      const toggle = page.locator(`[data-service-switch] [aria-controls="${panel}"]`);
      if (panel === 'service-once') { await toggle.click(); await page.waitForTimeout(700); }
      const buttons = page.locator(`#${panel} .sv-more:visible`);
      const n = await buttons.count();
      if (await toggle.getAttribute('aria-pressed') !== 'true' || n !== 4 || await page.locator('.sv-more:visible').count() !== n)
        bad.push(`${panel}: ожидалось 4 активных списка, видно ${n}`);
      for (let i = 0; i < n; i++) {
        const btn = buttons.nth(i);
        await btn.scrollIntoViewIfNeeded(); await btn.focus();
        for (const expanded of [true, false]) {
          await page.keyboard.press('Enter'); await page.waitForTimeout(500);
          const r = await btn.evaluate((b) => {
            const id = b.getAttribute('aria-controls'), list = document.getElementById(id);
            const rows = [...list.children].filter((li) => li.getClientRects().length && getComputedStyle(li).visibility !== 'hidden');
            return { id, exp: b.getAttribute('aria-expanded'), focus: document.activeElement === b, rows: rows.length, all: list.children.length };
          });
          if (r.exp !== String(expanded) || !r.focus || r.all <= 2 || r.rows !== (expanded ? r.all : 2))
            bad.push(`${panel} ${expanded ? '«Ещё»' : '«Свернуть»'}: ${JSON.stringify(r)}`);
        }
      }
    }
    bad.push(...errs); await ctx.close(); return bad;
  },
  // клавиатура и свой скроллбар
  async scroll(b) {
    const bad = [], { ctx, page, errs } = await open(b, 'services?intro=instant');
    await page.waitForTimeout(700); await page.mouse.click(5, 450);
    const y = () => page.evaluate(() => Math.round(scrollY));
    const H = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    for (const [key, test] of [['PageDown', (a, c) => c - a > 500], ['Space', (a, c) => c - a > 500], ['ArrowDown', (a, c) => c > a], ['End', (a, c) => c > H - 5], ['Home', (a, c) => c < 5]]) {
      const a = await y(); await page.keyboard.press(key); await page.waitForTimeout(900); const c = await y();
      if (!test(a, c)) bad.push(`${key}: ${a} → ${c}`);
    }
    await page.mouse.wheel(0, 400); await page.waitForTimeout(900);
    const sb = await page.evaluate(() => { const t = document.querySelector('[data-sbar-thumb]').getBoundingClientRect(), bar = document.querySelector('[data-sbar]'); return { on: bar.classList.contains('on'), x: t.left + t.width / 2, y: t.top + t.height / 2, bot: t.bottom }; });
    if (!sb.on) bad.push('свой скроллбар не появился при прокрутке');
    else {
      const a = await y(); await page.mouse.move(sb.x, sb.y); await page.mouse.down(); await page.mouse.move(sb.x, sb.y + 120, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(300);
      const c = await y(); if (c - a < 300) bad.push(`перетаскивание ползунка: ${a} → ${c}`);
      const s2 = await page.evaluate(() => { const t = document.querySelector('[data-sbar-thumb]').getBoundingClientRect(); return { x: t.left + t.width / 2, bot: t.bottom }; });
      const d = await y(); await page.mouse.click(s2.x, Math.min(880, s2.bot + 60)); await page.waitForTimeout(1300);
      const e = await y(); if (e - d < 400) bad.push(`клик по дорожке: ${d} → ${e}`);
    }
    bad.push(...errs); await ctx.close(); return bad;
  },
  // Быстрая прокрутка до конца и обратно: видимые секции собраны не позже 1.8 с. Секции собираются по очереди в одном
  // темпе (~0.78 с): если на экране сразу две несобранные (контакт и подвал), вторая готова к ~1.5 с. Ускорять очередь
  // владелец отказался («соседние блоки собирались вразнобой») — порог на две сборки; ≤ 1 с — на решение владельца
  async fast(b) {
    const bad = [], { ctx, page, errs } = await open(b, '');
    await page.waitForTimeout(4200);
    for (const to of ['bottom', 'mid', 'top']) {
      await page.evaluate((to) => window.scrollTo({ top: to === 'bottom' ? document.documentElement.scrollHeight : to === 'mid' ? document.documentElement.scrollHeight * 0.45 : 0, behavior: 'instant' }), to);
      await page.waitForTimeout(1800);
      const nd = await page.evaluate(() => [...document.querySelectorAll('[data-sec]')].filter((s) => { const r = s.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight && !s.classList.contains('s-done'); }).map((s) => s.dataset.sec));
      if (nd.length) bad.push(`${to}: через 1.8 с не собраны ${nd.join(', ')}`);
    }
    bad.push(...errs); await ctx.close(); return bad;
  },
  // жизненный цикл: скрытая вкладка, «назад» из кэша, обновление и переход посреди сборки, ресайз посреди сборки
  async life(b) {
    const bad = [];
    { // скрытая вкладка — кадры не идут
      const { ctx, page, errs } = await open(b, '?intro=instant');
      await page.waitForTimeout(800);
      await page.evaluate(() => { window.__raf = 0; const f = () => { window.__raf++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
      const other = await ctx.newPage(); await other.goto(BASE + 'privacy'); await other.bringToFront(); await page.waitForTimeout(300);
      const vis = await page.evaluate(() => document.visibilityState);
      const a = await page.evaluate(() => window.__raf); await page.waitForTimeout(1000); const c = await page.evaluate(() => window.__raf);
      if (vis === 'hidden' && c - a > 3) bad.push(`скрытая вкладка: ${c - a} кадров за 1 с`);
      // headless не прячет вкладку; кадры на скрытой вкладке браузер и так не даёт, таймеров-циклов в коде нет
      if (vis !== 'hidden') summary.notes.push('скрытая вкладка: в headless не скрывается — проверено по коду (rAF, setInterval только у печати статуса)');
      bad.push(...errs); await ctx.close();
    }
    { // «назад» из кэша: страница оживает
      const { ctx, page, errs } = await open(b, '?intro=instant');
      await page.waitForTimeout(1200);
      await page.evaluate(() => { window.__bf = 'x'; addEventListener('pageshow', (e) => { window.__ps = e.persisted; }); });
      await Promise.all([page.waitForNavigation(), page.evaluate(() => { location.href = 'privacy'; })]); await page.waitForTimeout(600);
      await page.goBack(); await page.waitForTimeout(1200);
      const r = await page.evaluate(() => new Promise((ok) => { const c0 = document.querySelector('[data-pt-canvas]'); let n = 0; const f = () => { if (++n < 20) requestAnimationFrame(f); else ok({ bf: window.__bf, ps: window.__ps, alive: !!c0 }); }; requestAnimationFrame(f); }));
      // Playwright запускает Chromium с --disable-back-forward-cache, и даже без него управляемый браузер bfcache не
      // даёт (BackForwardCacheDisabledForDelegate) — только сведения; блокеров (unload / beforeunload) проверяет check.mjs
      if (!r.alive || (r.bf === 'x' && r.ps !== true)) bad.push(`«Назад»: ${JSON.stringify(r)}`);
      if (r.bf !== 'x') summary.notes.push('«назад» из кэша (bfcache): в управляемом браузере недоступен — проверить в Chrome вручную (DevTools → Application → Back/forward cache)');
      bad.push(...errs); await ctx.close();
    }
    { // обновление и переход посреди сборки, ресайз посреди сборки
      const { ctx, page, errs } = await open(b, '');
      await page.waitForTimeout(1000); await page.reload(); await page.waitForTimeout(1200);
      await page.setViewportSize({ width: 1024, height: 768 }); await page.waitForTimeout(4000);
      const r = await page.evaluate(() => ({ hero: document.querySelector('[data-sec="hero"]').classList.contains('s-done'), over: document.documentElement.scrollWidth - innerWidth }));
      if (!r.hero || r.over > 1) bad.push(`обновление и ресайз посреди сборки: ${JSON.stringify(r)}`);
      await page.waitForTimeout(200); await page.reload(); await page.waitForTimeout(900);
      await Promise.all([page.waitForNavigation(), page.evaluate(() => { location.href = 'services'; })]); await page.waitForTimeout(4200);
      const s = await page.evaluate(() => document.querySelector('[data-sec="hero"]').classList.contains('s-done'));
      if (!s) bad.push('переход посреди сборки: услуги не собрались');
      bad.push(...errs); await ctx.close();
    }
    return bad;
  },
};
async function interact() {
  console.log('\nсценарии (инвентарь)');
  const plan = [['lang', [1440,390]], ['channels', [1440, 390, 320]], ['focus', [390]], ['anchors', [1440, 390]], ['filters', [1440, 390]], ['more', [390]], ['scroll', [1440]], ['fast', [1440]], ['life', [1440]]];
  const only = process.env.QA_SCEN ? process.env.QA_SCEN.split(',') : null;
  summary.inventory = [];
  for (const [bn, bt] of [['chromium', chromium], ['webkit', webkit]]) {
    if (process.env.QA_BROWSERS && !process.env.QA_BROWSERS.split(',').includes(bn)) continue;
    const b = await bt.launch(bn === 'chromium' ? { args: GPU } : {});
    for (const [name, widths] of plan) {
      if (only && !only.includes(name)) continue;
      for (const w of widths) {
        let bad; try { bad = await SCEN[name](b, w); } catch (e) { bad = ['сбой: ' + e.message.split('\n')[0].slice(0, 160)]; }
        const tag = `${name} · ${w} · ${bn}`;
        summary.inventory.push({ tag, ok: !bad.length, bad });
        bad.forEach((x) => fail(tag, x));
        console.log(`  ${bad.length ? '✗' : '✓'} ${tag}${bad.length ? '\n      ' + bad.join('\n      ') : ''}`);
      }
    }
    await b.close();
  }
}

try {
  if (want('links')) await links();
  if (want('matrix')) await matrix();
  if (want('interact')) await interact();
  if (want('fonts')) await fonts();
  if (want('perf')) await perf();
} finally { srv.kill(); }
summary.notes = [...new Set(summary.notes)];
writeFileSync(path.join(OUT, 'summary.json'), JSON.stringify(summary, null, 2));
if (summary.notes.length) console.log('\nсведения (не ошибки):\n  ' + summary.notes.join('\n  '));
console.log(`\nитог: ${summary.fails.length ? `✗ замечаний ${summary.fails.length}` : '✓ без замечаний'} — tools/ref/qa/summary.json`);
process.exit(summary.fails.length ? 1 : 0);
