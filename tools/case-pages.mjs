// Содержимое открытой панели и прямой страницы берём из одного документа.
// Строим EN из уже переведённого каталога. Текст в <template> не публикуем.
import { parseHTML } from 'linkedom';

const text = (node) => node.textContent.replace(/\s+/g, ' ').trim();

export function casePages(catalogHtml, lang) {
  const { document } = parseHTML(catalogHtml);
  if (!['ru', 'en'].includes(lang) || document.documentElement.lang !== lang) throw Error('Wrong case catalogue locale');
  for (const hidden of document.querySelectorAll('template')) hidden.remove();
  const prefix = lang === 'en' ? '/en/' : '/';
  const articles = [...document.querySelectorAll('[data-cp-body] .cp-art[data-case]')];
  const cards = [...document.querySelectorAll('.obj-grid .obj a[data-cp-open]')];
  const ids = new Set();
  const pages = cards.map((link) => {
    const card = link.closest('.obj');
    const id = card.id;
    const slug = id.slice(5);
    const path = prefix + 'work/' + slug;
    const matches = articles.filter(a => a.dataset.case === id);
    if (!/^case-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || ids.has(id) || matches.length !== 1 || link.getAttribute('href') !== path) {
      throw Error('Missing, duplicate or unlinked case: ' + path);
    }
    ids.add(id);
    const article = matches[0].cloneNode(true);
    const heading = article.querySelector('.cp-h');
    const h1 = slug === 'resonara'
      ? (lang === 'en' ? 'Game website for ' : 'Сайт игры ') + text(heading)
      : text(heading);
    const description = text(card.querySelector('.obj-d'));
    heading.remove(); // Общий шаблон уже выводит H1.
    article.removeAttribute('aria-labelledby');
    article.classList.add('case-document');
    // Вне диалога h3 становится h2, h4 — h3.
    for (const old of article.querySelectorAll('h3,h4')) {
      const current = document.createElement(old.localName === 'h3' ? 'h2' : 'h3');
      for (const {name, value} of old.attributes) current.setAttribute(name, value);
      current.append(...old.childNodes);
      old.replaceWith(current);
    }
    for (const el of article.querySelectorAll('[href],[src],[srcset]')) {
      for (const key of ['href','src','srcset']) {
        const val = el.getAttribute(key);
        if (!val) continue;
        el.setAttribute(key, val.split(/,\s+/).map(item =>
          /^(?:[a-z][a-z0-9+.-]*:|\/|#)/i.test(item) ? item : '/' + item
        ).join(', '));
      }
    }
    // В самостоятельном кейсе схема или кадр проекта стоят рядом с описанием.
    // На телефоне схема идёт после вводного абзаца, перед историей работы.
    const diagram = article.querySelector(':scope > .cp-win');
    const shot = article.querySelector(':scope > .cp-shot');
    if (diagram || shot) {
      const intro = document.createElement('div');
      intro.className = 'case-overview';
      intro.append(article.querySelector('.cp-k'), article.querySelector('.cp-lead'), diagram || shot,
        article.querySelector(diagram ? '.cp-story' : '.cp-go'));
      article.prepend(intro);
    }
    for (const image of article.querySelectorAll('.cp-shot > img[srcset]')) {
      image.setAttribute('sizes', image.parentElement === shot
        ? '(max-width: 980px) 90vw, (max-width: 1440px) 43vw, 620px'
        : '(max-width: 980px) 90vw, (max-width: 1440px) 57vw, 820px');
    }
    for (const image of article.querySelectorAll('.cp-feat img[srcset]')) {
      image.setAttribute('sizes', '(max-width: 760px) 90vw, (max-width: 980px) 36vw, (max-width: 1440px) 29vw, 400px');
    }
    // Вместо пустого холста без JS показываем ту же последовательность в тексте.
    for (const diagram of article.querySelectorAll('.cp-win[aria-label]')) {
      const fallback = document.createElement('noscript');
      const note = document.createElement('p');
      note.className = 'cp-note';
      note.textContent = diagram.getAttribute('aria-label');
      fallback.append(note);
      diagram.after(fallback);
    }
    const back = document.createElement('a');
    back.className = 'sv-go';
    back.setAttribute('href', prefix + 'cases');
    back.textContent = lang === 'en' ? '← All work' : '← Все работы';
    const actions = document.createElement('div');
    actions.className = 'case-end sv-mod glass fr';
    actions.append(...article.querySelectorAll(':scope > .cp-cta, :scope > .cp-svc'));
    const links = document.createElement('p');
    links.className = 'cp-svc';
    links.append(back);
    actions.append(links);
    article.append(actions);
    const title = h1 + (lang === 'en' ? ' — Work' : ' — Работы') + ' | Private Technology House';
    return { slug, path, title, description, h1, body: article.outerHTML };
  });
  if (!pages.length || pages.length !== articles.length) throw Error('Unmatched or missing case cards');
  return pages;
}
