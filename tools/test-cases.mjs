// Запуск с локальным tools/serve.mjs после сборки. Боевые каналы недоступны тесту.
import assert from 'node:assert/strict';
import { chromium, webkit } from 'playwright';
import { parseHTML } from 'linkedom';
import { casePages } from './case-pages.mjs';

const origin = new URL(process.argv[2] || 'http://127.0.0.1:8080').origin;
assert(['localhost', '127.0.0.1', '[::1]'].includes(new URL(origin).hostname));
const slugs = ['resonara','antares','istok','call-audit','tg-crm','catalog','agents','seo-report','studio-os','tg-sales','vps-recovery'];
const langs = ['ru', 'en'];
const prefix = lang => lang === 'ru' ? '/' : '/en/';
const text = el => el.textContent.replace(/\s+/g, ' ').trim();

async function staticPages(browser, lang) {
  const base = prefix(lang);
  const html = await fetch(origin + base + 'cases').then(r => r.text());
  const cases = casePages(html, lang);
  const catalog = parseHTML(html).document;
  assert.deepEqual(cases.map(item => item.slug), slugs);
  const page = await browser.newPage({ javaScriptEnabled: false, viewport: { width: 390, height: 844 } });
  await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  try {
    await page.goto(origin + base + 'cases');
    assert.equal(await page.locator('a[data-cp-open]:visible').count(), slugs.length);
    for (const item of cases) {
      const url = origin + item.path;
      const response = await page.goto(url);
      assert.equal(response.status(), 200, url);
      assert.equal(page.url(), url);
      const doc = parseHTML(await response.text()).document;
      const slug = 'case-' + item.slug;
      assert.equal(doc.querySelectorAll('h1').length, 1, url);
      assert.equal(text(doc.querySelector('h1')), item.h1, url);
      assert.equal(doc.querySelector('link[rel=canonical]').href, 'https://privatechouse.ru' + item.path);
      assert.equal(doc.querySelectorAll('[data-case]').length, 1, url);
      const body = doc.querySelector('.case-document');
      assert.equal(body.dataset.case, slug);
      assert.equal(body.querySelectorAll('template, [data-pt-skip]').length, 0);
      assert.equal(doc.querySelector('[data-hidden-cases]'), null);
      for (const paragraph of catalog.querySelectorAll('[data-case="' + slug + '"] p, [data-case="' + slug + '"] li')) {
        assert.ok(text(body).includes(text(paragraph)), 'Missing case text at ' + url);
      }
      const actions = body.querySelector('.case-end.glass.fr');
      assert(actions, 'Missing case actions frame at ' + url);
      assert(actions.querySelector('a[href="' + base + 'cases"]'));
      assert(actions.querySelector('.cp-cta a[href]'));
      assert(await page.locator('.case-document .cp-lead').isVisible(), url);
      if (body.querySelector('canvas')) {
        const label = body.querySelector('.cp-win').getAttribute('aria-label');
        assert((await page.locator('.case-document').innerText()).includes(label), url + ' diagram text');
      }
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 0, url);
      if (lang === 'en') assert(!/[а-яё]/i.test(text(body)), url);
    }
    for (const path of ['work/missing-project','work/ai-gateway']) {
      assert.equal((await fetch(origin + base + path)).status, 404, path);
    }
    console.log(lang, cases.length, 'documents with JS disabled + 404 checks');
  } finally { await page.close(); }
}

async function journey(browser, lang, width, reducedMotion) {
  const base = prefix(lang);
  const name = [browser.browserType().name(), lang, width, reducedMotion].join(' ');
  const ctx = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 960 }, hasTouch: width === 390, reducedMotion });
  const errors = [];
  await ctx.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
  await ctx.addInitScript(() => {
    localStorage.setItem('pt-consent', 'no');
    window.testEvents = [];
    for (const event of ['pt:sleep','pt:wake','pt:shown','pt:case']) {
      window.addEventListener(event, e => {
        const el = Array.isArray(e.detail) ? e.detail[0] : e.detail;
        window.testEvents.push([event, typeof el === 'string' ? el : el?.dataset?.case || el?.classList?.[0]]);
      });
    }
  });
  const page = await ctx.newPage();
  page.setDefaultTimeout(15000);
  page.on('pageerror', e => errors.push(e.message));
  page.on('response', r => { if (r.status() >= 400) errors.push(r.status() + ' ' + r.url()); });
  const sheet = page.locator('[data-cp].is-open .cp-sheet');
  const card = slug => page.locator('#case-' + slug + ' a[data-cp-open]');
  const checkOpen = async slug => {
    await sheet.waitFor({ state: 'visible' });
    await page.waitForURL(origin + base + 'work/' + slug);
    assert.equal(await sheet.getAttribute('aria-labelledby'), 'cp-t-' + slug);
    assert.equal(await sheet.locator('.cp-art:visible').getAttribute('data-case'), 'case-' + slug);
    assert.equal(await sheet.locator('[data-cp-total]').textContent(), String(slugs.length));
    assert((await page.title()).includes((await sheet.locator('.cp-art:visible .cp-h').textContent()).replace(/\s+/g, ' ').trim()));
    assert(await page.evaluate(() => document.documentElement.classList.contains('cp-lock') && document.querySelector('.obj-grid').closest('[inert]') !== null));
    const overflow = await sheet.locator('.cp-body').evaluate(b => b.scrollWidth - b.clientWidth);
    assert(overflow <= 1, name + ' overflow ' + slug + ' ' + overflow);
    const footerOverflow = await sheet.locator('.cp-foot').evaluate(el => el.scrollWidth - el.clientWidth);
    assert(footerOverflow <= 1, name + ' footer overflow ' + slug + ' ' + footerOverflow);
  };
  const checkClosed = async (slug, anchor) => {
    await page.waitForURL(origin + base + 'cases' + anchor);
    await page.waitForFunction(() => !document.documentElement.classList.contains('cp-lock'));
    await page.waitForFunction(slug => document.activeElement?.closest('.obj')?.id === 'case-' + slug, slug);
    assert(!await sheet.isVisible());
  };
  try {
    await page.goto(origin + base + 'cases#automation');
    await page.evaluate(() => document.fonts.ready);
    await page.waitForFunction(() => document.querySelector('#case-call-audit').closest('[data-sec]').classList.contains('s-done'));
    const catalogTitle = await page.title();
    const opener = card('call-audit');
    // У панели и scroll.js есть возможность перехватить событие до этого
    // обработчика. Останавливаем только нативный переход в конце всплытия.
    assert(await opener.evaluate(el => {
      let native = false;
      window.addEventListener('click', event => { native = !event.defaultPrevented; event.preventDefault(); }, { once: true });
      el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
      return native;
    }));
    await opener.focus();
    await page.keyboard.press('Enter');
    await checkOpen('call-audit');
    await page.waitForFunction(() => document.activeElement?.classList.contains('cp-sheet'));
    const startY = await page.evaluate(() => history.state.y);
    await page.waitForFunction(() => testEvents.some(([name, value]) => name === 'pt:shown' && value === 'case-call-audit'));
    await page.keyboard.press('ArrowRight');
    await checkOpen('tg-crm');
    assert.equal(await sheet.locator('.cp-art:visible .cp-svc a').first().evaluate(a => a.pathname), base + 'bitrix24');
    await page.goBack();
    await checkClosed('call-audit', '#automation');
    assert.equal(await page.title(), catalogTitle);
    assert(Math.abs(await page.evaluate(() => scrollY) - startY) <= 1, name + ' scroll');
    await page.goForward();
    await checkOpen('tg-crm');
    await page.keyboard.press('Escape');
    await checkClosed('call-audit', '#automation');
    const events = await page.evaluate(() => testEvents);
    assert.deepEqual(events.filter(([k]) => k === 'pt:case').map(([,v]) => v), ['call-audit','tg-crm','tg-crm']);
    assert(events.some(([k,v]) => k === 'pt:sleep' && v === 'case-call-audit'));
    assert(events.some(([k,v]) => k === 'pt:wake' && v === 'case-call-audit'));
    assert(events.some(([k]) => k === 'pt:shown'));
    if (reducedMotion === 'reduce') {
      for (const slug of slugs) {
        const link = card(slug);
        await link.evaluate(a => a.scrollIntoView({block:'center', behavior:'instant'}));
        if (width === 390) await link.tap(); else await link.click();
        await checkOpen(slug);
        if (width === 390 && slug === 'istok') {
          await page.setViewportSize({width:320,height:844});
          await checkOpen(slug);
          await page.setViewportSize({width,height:844});
        }
        await sheet.locator('button[data-cp-close]').click();
        await checkClosed(slug, '#automation');
      }
    }
    await page.goto(origin + base + 'cases#case-catalog');
    await checkOpen('catalog');
    if (width === 390) {
      await sheet.locator('.cp-bar').evaluate(bar => {
        for (const [event, y] of [['pointerdown',10],['pointermove',170],['pointerup',170]]) {
          bar.dispatchEvent(new PointerEvent(event, { pointerType:'touch', pointerId:23, clientY:y, bubbles:true }));
        }
      });
    } else await page.keyboard.press('Escape');
    await checkClosed('catalog', '');
    await page.goto(origin + base + 'cases#sites');
    await card('resonara').click();
    await checkOpen('resonara');
    await page.reload();
    await page.locator('.case-document[data-case="case-resonara"]').waitFor({state:'visible'});
    assert.equal(await page.locator('[data-cp]').count(), 0);
    await page.locator('.case-document a[href="' + base + 'cases"]').click();
    await page.waitForURL(origin + base + 'cases');
    // Проверяем фактическую отрисовку, а не только наличие canvas в DOM.
    // Во время вступления страницу не прокручиваем: пропуск анимации тоже будит сцену.
    await page.goto(origin + base + 'work/tg-crm?intro=' + (width === 390 ? 'fast' : 'full'));
    await page.waitForFunction(() => {
      const cv = document.querySelector('.case-document canvas[data-flow]');
      if (!cv || !cv.closest('.s-done')) return false;
      const pixels = cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data;
      return pixels.some((channel, i) => i % 4 === 3 && channel > 0);
    }, null, {polling:250, timeout:15000});
    const layout = await page.evaluate(() => {
      const box = selector => document.querySelector(selector).getBoundingClientRect();
      const main = box('main'), header = box('.hero-hdr'), lead = box('.case-document .cp-lead'), diagram = box('.case-document .cp-win');
      return {aligned:Math.abs(main.left-header.left)<1 && Math.abs(main.right-header.right)<1,
        fits:diagram.right<=main.right+1 && diagram.left>=main.left-1,
        sideBySide:diagram.left>=lead.right, stacked:diagram.top>=lead.bottom};
    });
    assert(layout.aligned && layout.fits && (width === 390 ? layout.stacked : layout.sideBySide), name + ' work layout');
    assert.deepEqual(errors, [], name);
    console.log(name, 'passed');
  } catch (error) {
    console.error(name, page.url());
    throw error;
  } finally { await ctx.close(); }
}

for (const type of [chromium, webkit]) {
  const browser = await type.launch();
  try {
    for (const lang of langs) {
      if (type === chromium) await staticPages(browser, lang);
      for (const width of [1440,390]) {
        for (const motion of ['reduce','no-preference']) await journey(browser, lang, width, motion);
      }
    }
  } finally { await browser.close(); }
}
