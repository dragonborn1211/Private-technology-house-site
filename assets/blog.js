// Static links remain complete without JS. Search terms never become public URLs or analytics parameters.
(() => {
  const page = document.querySelector('main.blog');
  if (!page) return;
  // На страницах для чтения нет WebGL-движка. Общий след запускается только от мыши.
  function cursorTrail(root) {
    if (!root || !window.PTSmoke || root.querySelector('[data-pt-smoke]')) return;
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let smoke, frame = 0, last = 0;
    function resize() {
      smoke.resize(innerWidth, innerHeight);
    }
    function clear() {
      if (!smoke) return;
      cancelAnimationFrame(frame);
      frame = 0;
      smoke.leave();
      smoke.clear();
    }
    function draw(now) {
      const dt = Math.max(0, Math.min(0.05, (now - last) / 1000));
      last = now;
      frame = smoke.draw(dt, dt * 60, innerWidth < 760) ? requestAnimationFrame(draw) : 0;
    }
    function move(event) {
      if (event.pointerType !== 'mouse' || reduced.matches || document.hidden) return;
      if (!smoke) {
        const canvas = document.createElement('canvas');
        canvas.style.visibility = 'hidden';
        canvas.setAttribute('data-pt-smoke', '');
        canvas.setAttribute('aria-hidden', 'true');
        smoke = window.PTSmoke(canvas);
        if (!smoke) return;
        resize();
        root.prepend(canvas);
        window.addEventListener('resize', resize);
        document.addEventListener('visibilitychange', clear);
        reduced.addEventListener('change', clear);
      }
      smoke.move(event);
      if (frame) return;
      last = performance.now();
      frame = requestAnimationFrame(draw);
    }
    window.addEventListener('pointermove', move, { passive:true });
    window.addEventListener('pointerout', e => { if (!e.relatedTarget) smoke?.leave(); });
  }
  cursorTrail(page.closest('#pt-site'));
  const list = page.querySelector('.blog-list');
  const back = page.querySelector('.blog-end [data-back]');
  const locale = document.documentElement.lang;
  const catalog = list ? location.pathname : back?.pathname;
  const key = 'pth.blog:' + locale + ':' + catalog;
  function read() {
    try { return JSON.parse(sessionStorage.getItem(key)) || {}; } catch { return {}; }
  }
  function save(value) {
    try { sessionStorage.setItem(key, JSON.stringify(value)); } catch {}
  }
  const params = new URLSearchParams(location.search);
  const incoming = new URLSearchParams(params);
  const fromQuery = params.has('q') || params.has('topic');
  if (fromQuery || params.has('y')) {
    for (const p of ['topic', 'q', 'y']) params.delete(p);
    history.replaceState(history.state, '', location.pathname + (params.size ? '?' + params : '') + location.hash);
  }
  if (!list) {
    if (!back) return;
    const record = read();
    if (record.article !== location.pathname) return;
    if (record.q || record.topic) {
      back.querySelector('span').textContent = locale === 'ru' ? 'К результатам поиска' : 'Back to results';
    }
    document.addEventListener('click', event => {
      const target = event.target.closest('a');
      if (target?.origin === location.origin && target.pathname === catalog) save({ ...record, returning: true });
    });
    return;
  }
  const input = page.querySelector('.blog-search input');
  const filters = [...page.querySelectorAll('[data-topic]')];
  const count = page.querySelector('.blog-count');
  const reset = page.querySelector('.blog-reset');
  const empty = page.querySelector('.blog-empty');
  const cards = [...list.children];
  const aliases = { integrations:'интеграции', automation:'автоматизация', ai:'ai для бизнеса',
    servers:'серверы', sites:'сайты', apps:'приложения' };
  const clean = value => value.toLowerCase().replaceAll('ё', 'е')
    .replace(/срм|црм/g, 'crm').replace(/н8н/g, 'n8n')
    .replace(/либречат|лайбрчат/g, 'librechat').replace(/волтварден/g, 'vaultwarden')
    .replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/(^| )ии(?= |$)/g, '$1ai');
  const corpus = cards.map(card => clean(card.dataset.index));
  const form = new Intl.PluralRules(locale);
  const noun = locale === 'ru' ? { one:'статья', few:'статьи', other:'статей' } : { one:'article', other:'articles' };
  let topic = '';

  function apply() {
    for (const button of filters) button.setAttribute('aria-pressed', String(button.dataset.topic === topic));
    const words = clean(input.value).split(' ');
    let total = 0;
    cards.forEach((card, i) => {
      card.hidden = Boolean((topic && card.dataset.category !== topic) || !words.every(w => corpus[i].includes(w)));
      if (!card.hidden) total++;
    });
    count.textContent = total + ' ' + (noun[form.select(total)] || noun.other);
    reset.hidden = !topic && !input.value;
    list.hidden = !total;
    empty.hidden = total > 0;
  }
  function clear() {
    topic = input.value = '';
    apply();
    input.focus({ preventScroll: true });
  }
  function remember(article) {
    const value = { topic, q: input.value, y: Math.round(scrollY), article };
    history.replaceState({ ...history.state, blog: value }, '');
    if (article) save(value);
  }
  for (const button of filters) button.addEventListener('click', () => {
    topic = button.dataset.topic;
    apply();
  });
  input.addEventListener('input', apply);
  reset.addEventListener('click', clear);
  empty.querySelector('button').addEventListener('click', clear);
  list.addEventListener('click', event => {
    const link = event.target.closest('a');
    if (link) remember(link.pathname);
  });
  const previous = read();
  const initial = fromQuery ? Object.fromEntries(incoming) :
    history.state?.blog || (previous.returning ? previous : {});
  if (previous.returning) save({});
  input.value = String(initial.q || '').slice(0, input.maxLength);
  const filter = clean(String(initial.topic || ''));
  topic = filters.find(b => {
    const name = clean(b.dataset.topic);
    return name === filter || name === aliases[filter] || (filter === 'ai' && name.startsWith('ai '));
  })?.dataset.topic || '';
  apply();
  const y = Number(initial.y);
  if (fromQuery || previous.returning) {
    history.replaceState({ ...history.state, blog: { q:input.value, topic, y } }, '');
  }
  if (Number.isFinite(y) && y > 0 && !location.hash) {
    document.fonts.ready.then(() => requestAnimationFrame(() => scrollTo({ top:y, behavior:'instant' })));
  }
})();
