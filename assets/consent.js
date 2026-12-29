// Метрика и GA4 через GTM загружаются только после «Принять». Раньше согласие 'yes' относилось только
// к Метрике, поэтому запрашиваем его заново. Отказ 'no' сохраняется. Если localStorage недоступен,
// выбор действует до конца просмотра этой страницы. Плашка — после сборки первого
// экрана (pt:secdone первого экрана или 4 с, что раньше), не поверх вступления; reduced motion и страница без движка
// (privacy.html) — сразу. «Настройки cookie» в политике ([data-ck-open], без JS скрыта) открывают её снова. Метрика грузится тоже
// после первого экрана и в простое браузера: вебвизор не пишет самую тяжёлую часть анимации, кадры вступления не отнимаются.
// Цели — только при загруженной Метрике: tg (ссылка в Telegram), max (Max), wa (WhatsApp), phone (звонок), filter (кнопка фильтра), replay (↻),
// lang_en (переход на EN). И две сводные (просьба владельца: видеть, сколько нажали на каждую кнопку, какой формат и сколько
// по итогу переходов): cta — любая кнопка и ссылка сайта, lead — клик по каналу связи, без подтверждения отправки обращения. Их параметры
// — деревом для отчёта «Параметры визитов»: cta — «Нажатия» → формат → кнопка → «блок · страница»; lead — «Обращения» → канал →
// формат → «кнопка · страница». Формат — разово / подписка / после запуска / кейс / общий: по блоку или модулю, где кнопка, а у
// ссылки на другую страницу — по её адресу. В Метрике цели cta и lead заводятся «JavaScript-событием» с этими идентификаторами.
// Подключается последним на всех страницах.
(function () {
  var YM_ID = 113667313;
  var GTM_ID = 'GTM-N4CHVTBR';
  var KEY = 'pt-consent', ACCEPTED = 'yes-v2';
  var de = document.documentElement, I = window.PTI18N, box = null, started = false, ready = false, wait = [];
  // У несуществующего адреса и закрытого предпросмотра в пути могут быть произвольные данные.
  var canonical = document.querySelector('link[rel="canonical"]');
  var PAGE_PATH = canonical ? new URL(canonical.href).pathname : '/404';
  var PAGE = PAGE_PATH.replace(/^\/en\//, '/').replace(/\/$/, '').split('/').pop() || 'index';
  if (!YM_ID && !GTM_ID) return;
  var saved = get(), allowed = saved === ACCEPTED;
  function get() { try { return localStorage.getItem(KEY); } catch (e) { return null; } }
  function put(v) { try { localStorage.setItem(KEY, v); } catch (e) { /* хранилище запрещено — спросим на следующей странице */ } }

  // «Настройки cookie» (в политике, раздел 6) — без скрипта не нужна, там вместо неё фраза в <noscript>
  Array.prototype.forEach.call(document.querySelectorAll('.foot-ckw, .pv-ck'), function (el) { el.hidden = false; });

  // первый экран собран
  function whenReady(fn) { if (ready) fn(); else wait.push(fn); }
  function fire() { if (ready) return; ready = true; var w = wait; wait = []; w.forEach(function (fn) { fn(); }); }
  var hero = document.querySelector('[data-sec="hero"]');
  var rm = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  if (!hero || rm || hero.classList.contains('s-done')) fire();
  else {
    window.addEventListener('pt:secdone', function (e) { if (e.detail === hero) fire(); });
    setTimeout(fire, 4000);
  }

  // текст плашки — на языке страницы; русский оригинал узла (__ru) i18n.js вернёт при обратном переключении
  function translate(el) {
    if (!I || I.lang !== 'en') return;
    var tw = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), n;
    while ((n = tw.nextNode())) {
      var v = n.nodeValue, k = v.replace(/\s+/g, ' ').trim(), t = k && I.t(k);
      if (t && t !== k) { n.__ru = v; n.nodeValue = (/^\s/.test(v) ? ' ' : '') + t + (/\s$/.test(v) ? ' ' : ''); }
    }
  }
  function open() {
    if (box) return;
    var pl = document.querySelector('.foot-req a'), href = pl ? pl.getAttribute('href') : '/privacy';
    box = document.createElement('div');
    box.className = 'ck'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Cookie');
    // на телефоне — короткий текст (.ck-s, site.css): полный занимал три строки и пятую часть экрана (TASK-polish-2.md, 4)
    box.innerHTML = '<p class="ck-l">Сайт использует cookie, Яндекс Метрику и Google Analytics, чтобы понимать, какие страницы полезны. Подробнее — в <a href="' + href + '">политике конфиденциальности</a>.</p>' +
      '<p class="ck-s">Cookie, Яндекс Метрика и Google Analytics. <a href="' + href + '">Подробнее</a></p>' +
      '<div class="ck-b"><button type="button" class="y">Принять</button><button type="button" class="n">Отклонить</button></div>';
    translate(box);
    box.querySelector('.y').addEventListener('click', accept);
    box.querySelector('.n').addEventListener('click', decline);
    document.body.appendChild(box);
    de.classList.add('ck-open');
  }
  function close() {
    if (!box) return;
    var b = box; box = null; de.classList.remove('ck-open');
    b.classList.add('ck-out'); setTimeout(function () { if (b.parentNode) b.parentNode.removeChild(b); }, 300);
  }
  function accept() { allowed = true; put(ACCEPTED); close(); whenReady(loadAnalytics); }
  function decline() {
    var was = allowed || get() === 'yes';
    allowed = false; pend = [];
    put('no'); close();
    if (was) {
      window['ga-disable-G-X8628L9LKZ'] = true;
      clearAnalytics();
      location.reload();
    }
  }
  function clearAnalytics() {
    var host = location.hostname, root = host.replace(/^www\./, ''), exp = '=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    document.cookie.split(';').forEach(function (c) {
      var n = c.split('=')[0].trim();
      if (!/^(_ym|_ga(?:_|$)|_gid$|_gat(?:_|$))/.test(n)) return;
      document.cookie = n + exp; document.cookie = n + exp + '; domain=' + host; document.cookie = n + exp + '; domain=.' + root;
    });
    try { for (var i = localStorage.length - 1; i >= 0; i--) { var k = localStorage.key(i); if (/^_ym/.test(k)) localStorage.removeItem(k); } } catch (e) { /* нет хранилища */ }
  }
  // код счётчика — из настроек Метрики («Код счётчика»), без <noscript>-пикселя: он считал бы без согласия
  function showYandexQuality() {
    var footer = document.querySelector('.foot-req');
    if (!footer) return;
    var site = 'https://privatechouse.ru';
    var link = document.createElement('a');
    link.href = 'https://webmaster.yandex.ru/siteinfo/?site=' + site;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.style.cssText = 'display:inline-block;vertical-align:middle;margin:4px 0 4px 12px';
    var badge = new Image(88, 31);
    badge.alt = de.lang === 'en' ? 'Yandex Site Quality Index' : 'Индекс качества сайта по версии Яндекса';
    badge.style.cssText = 'display:block;border-radius:8px';
    badge.loading = 'lazy';
    badge.referrerPolicy = 'no-referrer';
    badge.onerror = function () { link.remove(); };
    link.appendChild(badge);
    footer.appendChild(link);
    badge.src = 'https://yandex.ru/cycounter?' + site + '&theme=light&lang=' + (de.lang === 'en' ? 'en' : 'ru');
  }

  // Включённый в контейнере автоматический учёт исходящих переходов берёт полный href.
  // Оставляем только домен мессенджера, без адресата, телефона и текста сообщения.
  function protectContactLinks() {
    var layer = window.dataLayer, push = layer.push;
    layer.push = function () {
      for (var i = 0; i < arguments.length; i++) {
        var item = arguments[i];
        if (!item || item.event !== 'gtm.linkClick') continue;
        var a = item['gtm.element'];
        if (a && channelOf(a)) {
          item['gtm.elementUrl'] = a.protocol === 'https:' ? a.origin + '/' : a.protocol;
          item['gtm.elementText'] = channelOf(a)[1];
        }
      }
      return push.apply(this, arguments);
    };
  }
  function loadGtm() {
    // Вне рабочего домена, на 404 и в предпросмотрах просмотры не считаем.
    if (!GTM_ID || !canonical || location.origin !== 'https://privatechouse.ru') return;
    window.dataLayer = window.dataLayer || [];
    window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'granted', ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied'
    });
    window.gtag('set', { allow_google_signals: false, allow_ad_personalization_signals: false });
    // Поток и автоматические page_view настроены в GTM. Повторный config дублировал бы просмотры.
    window.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    var script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtm.js?id=' + GTM_ID;
    script.onload = protectContactLinks;
    document.head.appendChild(script);
  }
  function loadAnalytics() {
    if (started || !allowed) return;
    if (PAGE === 'calculator' && location.origin !== 'https://privatechouse.ru') return;
    started = true;
    // Запоминаем вкладку входа после согласия, до возможного переключения в ожидании init.
    calcEvent('open', calcMode());
    if (YM_ID) showYandexQuality();
    var go = function () {
      if (!allowed) return;
      loadGtm();
      if (!YM_ID) return;
      (function (m, e, t, r, i, k, a) {
        m[i] = m[i] || function () { (m[i].a = m[i].a || []).push(arguments); }; m[i].l = 1 * new Date();
        for (var j = 0; j < document.scripts.length; j++) { if (document.scripts[j].src === r) return; }
        k = e.createElement(t); a = e.getElementsByTagName(t)[0]; k.async = 1; k.src = r; a.parentNode.insertBefore(k, a);
      })(window, document, 'script', 'https://mc.yandex.ru/metrika/tag.js', 'ym');
      // Внешние ссылки могут включать телефон, имя и текст черновика. Передаём только тип канала.
      window.ym(YM_ID, 'init', { clickmap: PAGE !== 'calculator', trackLinks: false, accurateTrackBounce: true, webvisor: PAGE !== 'calculator' });
      initialized = true;
      var p = pend; pend = []; p.forEach(function (g) { sendMeasurement(g[0], g[1]); });
    };
    if (window.requestIdleCallback) window.requestIdleCallback(go, { timeout: 3000 }); else setTimeout(go, 200);
  }
  // цель до кода счётчика (он ставится в простое) — в очередь, после init; до «Принять» — никуда
  var pend = [], initialized = false;
  function sendMeasurement(id, params) {
    if (id === 'params') { window.ym(YM_ID, 'params', params); return; }
    window.ym(YM_ID, 'reachGoal', id, params);
    if (id.indexOf('calc_') === 0 && location.origin === 'https://privatechouse.ru' && typeof window.gtag === 'function') {
      var ctx = params.context;
      window.gtag('event', id, {
        send_to: 'G-X8628L9LKZ', calc_mode: ctx.mode, service: ctx.service,
        page_path: ctx.page, page_language: ctx.language, source_block: ctx.block, service_format: ctx.format
      });
    }
  }
  // Открытие страницы и первое изменение данных в каждом сценарии. Значения и результат остаются в браузере.
  var calcServices = { automation: 'automation', integration: 'bitrix24', ai: 'ai', support: 'care', servers: 'servers' };
  var calcChoices = {
    support: { key: 'owner', values: ['self','developer','colleague','contractor','none'] },
    servers: { key: 'task', values: ['backup','recovery','move','setup'] }
  };
  var calcSeen = {};
  function calcMode() {
    var app = PAGE === 'calculator' && document.querySelector('[data-calc]:not([hidden])');
    return app ? app.dataset.calc : '';
  }
  function calcContext(mode, block, withChoice) {
    var context = { mode: mode, service: calcServices[mode], format: mode === 'servers' ? 'разово' : 'подписка', block: block };
    var choice = calcChoices[mode];
    if (withChoice && choice) {
      var selected = document.querySelector('[data-calc="' + mode + '"] [data-' + choice.key + '][aria-pressed="true"]');
      var value = selected && selected.dataset[choice.key];
      if (choice.values.indexOf(value) !== -1) context[choice.key] = value;
    }
    return context;
  }
  function calcEvent(action, mode, source) {
    if (!allowed || !Object.prototype.hasOwnProperty.call(calcServices, mode)) return;
    var once = action + '_' + mode;
    if (action === 'open' || action === 'use') {
      if (calcSeen[once]) return;
      calcSeen[once] = true;
    }
    var context = calcContext(mode, action === 'entry' ? source : 'calculator', /^(use|copy|contact)$/.test(action));
    if (action === 'contact') context.channel = source;
    goal('calc_' + action, { context: context });
  }
  window.addEventListener('pt:calculator', function (e) {
    var d = e.detail;
    if (!allowed || !YM_ID || !d || d.mode !== calcMode()) return;
    // Задачу могли выбрать до расчёта. Отмечаем первый ввод минут отдельно от цели calc_use.
    if (d.action === 'use' && d.mode === 'servers' && d.serverTime === true && !calcSeen.serverTime &&
        calcContext('servers', 'calculator', true).task === 'backup') {
      calcSeen.serverTime = true;
      measure('params', { calc_server_time: 'edited' });
    }
    if (/^(mode|use|copy)$/.test(d.action)) { calcEvent(d.action, d.mode); return; }
    // Только явный выбор из списка, без ввода пользователя и без повторных достижений calc_use.
    var choice = calcChoices[d.mode];
    if (!choice || choice.key !== d.action) return;
    var value = calcContext(d.mode, 'calculator', true)[choice.key];
    if (!value || value !== d[choice.key]) return;
    var params = {};
    params['calc_' + choice.key] = value;
    measure('params', params);
  });
  function measure(id, params) {
    if (initialized) sendMeasurement(id, params);
    else pend.push([id, params]);
  }
  function goal(id, params) {
    if (!allowed || !YM_ID) return;
    params = params || {};
    params.context = params.context || {};
    params.context.page = PAGE_PATH;
    if (PAGE === 'calculator' || id === 'calc_entry') {
      params.context.page = (de.lang === 'en' ? '/en' : '') + PAGE_PATH.replace(/^\/en\//, '/');
    }
    params.context.language = de.lang === 'en' ? 'en' : 'ru';
    measure(id, params);
  }
  // формат услуги — по модулю / блоку (страница услуг, «Как работаем», главная) или по адресу ссылки
  var FMT = { sites: 'разово', apps: 'разово', servers: 'разово', projects: 'разово', 'p-sites': 'разово', 'p-servers': 'разово',
    care: 'подписка', automation: 'подписка', integrations: 'подписка', ai: 'подписка', subscription: 'подписка', subs: 'подписка', 'sub-how': 'подписка', 'p-care': 'подписка', 'p-automation': 'подписка', templates: 'подписка',
    after: 'после запуска', objects: 'кейс', cases: 'кейс', 'cases-auto': 'кейс', 'cases-servers': 'кейс', 'cases-app': 'кейс', works: 'кейс' };
  function fmtOf(el, href) {
    for (var n = el; n && n !== document.body; n = n.parentElement) {
      var k = n.id && FMT[n.id] ? n.id : n.getAttribute && n.getAttribute('data-sec');
      if (k && FMT[k]) return FMT[k];
    }
    var m = /(?:^|\/)(services|process)(?:\.html)?#([\w-]+)/.exec(href || '') || /^#([\w-]+)/.exec(href || '');
    var id = m ? m[m.length - 1] : '';
    if (FMT[id]) return FMT[id];
    if (de.dataset.detail === 'work' || /\/work\//.test(href)) return 'кейс';
    if (de.dataset.detail === 'solution' || /\/solutions\//.test(href)) return 'подписка';
    if (/automations?(\.html)?([#?]|$)/.test(href || '')) return 'подписка';
    if (/cases(\.html)?([#?]|$)/.test(href || '')) return 'кейс';
    // страницы услуг (TASK-seo-2): ссылка на них или кнопка на них самих — формат направления
    var sp = /(?:^|\/)(sites|apps|servers|care|bitrix24|ai|telegram-mini-app|ai-call-analysis|website-fixes)(?:\.html)?([#?]|$)/.exec(href || '') || /\/(sites|apps|servers|care|automation|automations|bitrix24|ai|telegram-mini-app|ai-call-analysis|website-fixes)(?:\.html)?$/.exec(location.pathname);
    if (sp) return /^(sites|apps|servers|telegram-mini-app|website-fixes)$/.test(sp[1]) ? 'разово' : 'подписка';
    return 'общий';
  }
  var SERVICE = /^(sites|apps|servers|care|automation|automations|bitrix24|ai|telegram-mini-app|ai-call-analysis|website-fixes)$/.test(PAGE) ? PAGE : '';
  function nameOf(el) {
    // карточка-ссылка — по её заголовку (иначе в имя попадали подписи рисунка и описание)
    var h = el.querySelector && el.querySelector('h2, h3, h4, .obj-h, .svc-h');
    var t = el.getAttribute('aria-label') || (h ? h.textContent : el.textContent) || '';
    t = t.replace(/\s+/g, ' ').trim();
    if (/[@]|(?:\d[\s()+-]*){7}|https?:\/\//i.test(t)) return el.tagName.toLowerCase();
    return (t.length > 60 ? t.slice(0, 59) + '…' : t) || el.tagName.toLowerCase();
  }
  function channelOf(el) {
    if (el.protocol === 'tel:') return ['phone', 'звонок'];
    if (el.protocol === 'mailto:') return ['mail', 'почта'];
    if (el.hostname === 'max.ru') return ['max', 'MAX'];
    if (el.hostname === 'wa.me') return ['wa', 'WhatsApp'];
    if (el.hostname === 't.me' && el.pathname === '/dragonborne0') return ['tg', 'Telegram'];
    return null;
  }
  function track(el, place) {
    var href = el.getAttribute('href') || '', channel = channelOf(el);
    var btn = channel ? channel[1] : nameOf(el), fmt = fmtOf(el, href);
    var serviceBlock = el.closest('#sites, #apps, #servers, #care, #automation, #integrations, #ai');
    var service = serviceBlock ? serviceBlock.id : SERVICE;
    var context = { service: service, format: fmt, block: place };
    var entry = el.dataset.calcEntry || (el.dataset.calcNav ? 'support' : '');
    var inside = el.closest('[data-calc]');
    var mode = entry || (inside || channel ? calcMode() : '');
    if (Object.prototype.hasOwnProperty.call(calcServices, mode)) {
      if (entry) {
        place = el.dataset.calcNav || (el.closest('[data-case]') ? 'case' : 'hero');
        calcEvent('entry', mode, place);
      } else if (inside) {
        place = 'calculator';
        if (channel && el.hasAttribute('data-calc-contact')) calcEvent('contact', mode, channel[0]);
      }
      context = calcContext(mode, place, !entry);
      fmt = context.format;
    }
    var p1 = {}, p2 = {}, p3 = {};
    p3[btn] = place + ' · ' + PAGE; p2[fmt] = p3; p1['Нажатия'] = p2;
    var activeCase = el.closest('[data-case]') || (el.closest('[data-cp-foot]') && document.querySelector('[data-case]:not([hidden])'));
    if (activeCase) context.case = activeCase.dataset.case.replace(/^case-/, '');
    if (channel) context.channel = channel[0];
    p1.context = context;
    goal('cta', p1);
    if (channel) {
      var q1 = {}, q2 = {}, q3 = {};
      q3[fmt] = btn + ' · ' + PAGE; q2[channel[1]] = q3; q1['Обращения'] = q2; q1.context = context;
      goal('lead', q1);
      goal(channel[0], { place: place, context: context });
    } else if (el.origin === location.origin && el.pathname !== location.pathname) {
      var target = /^\/(?:en\/)?(sites|apps|servers|care|automation|bitrix24|ai|telegram-mini-app|ai-call-analysis|website-fixes)(?:\.html)?$/.exec(el.pathname);
      if (target) goal('service_click', { target: target[1], context: context });
    }
  }

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    if (t.closest('[data-ck-open]')) { e.preventDefault(); open(); return; }
    if (!allowed || !YM_ID || t.closest('.ck')) return;
    // любая кнопка и ссылка — цель cta, обращение — ещё и lead (track)
    var el = t.closest('a[href], button, summary, [role="button"]');
    if (el && (!el.closest('[data-calc]') || el.matches('a[href]:not(.calc-mini)'))) {
      var section = el.closest('[data-sec]');
      var place = section ? section.dataset.sec : el.closest('[data-topbar]') ? 'topbar' : el.closest('[data-menu]') ? 'menu' : el.closest('[data-pult]') ? 'пульт' : PAGE;
      track(el, place);
    }
    var f = t.closest('[data-filter]');
    if (f) { goal('filter', { page: PAGE, value: f.getAttribute('data-filter') || 'all' }); return; }
    if (t.closest('[data-pt-replay]')) goal('replay');
  }, true);
  window.addEventListener('pt:lang', function () { if (window.PTI18N && window.PTI18N.lang === 'en') goal('lang_en'); });
  // панель разбора работы (assets/cases.js) открыла кейс — цель case_open, slug без «case-» (только после «Принять»: goal сам
  // проверяет); нажатие на призыв в панели — обычная цель tg
  window.addEventListener('pt:case', function (e) {
    var card = document.getElementById('case-' + e.detail);
    if (card && card.querySelector('[data-cp-open]')) goal('case_open', { 'case': e.detail });
  });
  // панель «Частые вопросы» (faq.js): page — где открыли (или откуда пришли по ссылке «Вопросы» в подвале)
  // по ссылке из подвала другой страницы панель открывается раньше, чем Метрика успевает загрузиться (первый экран при переходе
  // к #faq не собирается) — цель ждёт загрузки
  window.addEventListener('pt:faq', function (e) {
    var source = /^(index|services|automations|automation|bitrix24|sites|apps|care|servers|ai|cases|process|privacy|blog)$/.test(e.detail) ? e.detail : 'other';
    goal('faq_open', { page: source });
  });

  // Отзыв из другой вкладки и возврат из кэша «Назад».
  function syncChoice() {
    var choice = get();
    if (choice === 'no') {
      if (allowed) decline(); else close();
    } else if (choice === ACCEPTED && !allowed) {
      allowed = true; close(); whenReady(loadAnalytics);
    }
  }
  window.addEventListener('storage', function (e) { if (e.key === KEY) syncChoice(); });
  window.addEventListener('pageshow', function (e) { if (e.persisted) syncChoice(); });
  if (allowed) whenReady(loadAnalytics);
  else if (saved === 'no') clearAnalytics();
  else whenReady(function () { if (!allowed && get() !== 'no') open(); });
})();
