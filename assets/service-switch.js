(function () {
  'use strict';

  var control = document.querySelector('[data-service-switch]');
  if (!control) return;

  var buttons = Array.from(control.querySelectorAll('button'));
  var panels = buttons.map(function (button) { return document.getElementById(button.getAttribute('aria-controls')); });
  var motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  var active;

  function select(index, animate) {
    if (active === index) return;
    active = index;
    panels.forEach(function (panel, i) {
      panel.hidden = i !== index;
      buttons[i].setAttribute('aria-pressed', String(i === index));
    });
    if (animate && !motion.matches && panels[index].animate) {
      panels[index].animate([{ opacity: 0.3 }, { opacity: 1 }], {
        duration: 300, easing: 'ease-out'
      });
    }
  }

  function panelFor(hash) {
    var id;
    try { id = decodeURIComponent(hash.slice(1)); } catch (error) { return -1; }
    var target = document.getElementById(id);
    return target ? panels.findIndex(function (panel) { return panel.contains(target); }) : -1;
  }

  function syncHash() {
    var index = panelFor(location.hash);
    select(index < 0 ? 0 : index, false);
  }

  buttons.forEach(function (button, index) {
    button.addEventListener('click', function () {
      if (active === index) return;
      var anchor = index === 0 ? '#subscription' : '#projects';
      history.pushState(null, '', anchor);
      select(index, true);
    });
  });
  document.addEventListener('click', function (event) {
    var link = event.target.closest('a[href*="#"]');
    if (!link || link.target || link.origin !== location.origin ||
      link.pathname.replace(/\.html$/, '') !== location.pathname.replace(/\.html$/, '') ||
      link.search !== location.search || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    var index = panelFor(link.hash);
    if (index >= 0) select(index, false);
  }, true);
  window.addEventListener('popstate', syncHash);
  window.addEventListener('hashchange', function () {
    var index = panelFor(location.hash);
    if (index >= 0) select(index, false);
  });

  syncHash();
  control.hidden = false;
})();
