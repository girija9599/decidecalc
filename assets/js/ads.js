/* ============================================================
   DecideCalc — manual banner ads
   Auto ads owns the existing page loader. This manager only creates
   labelled, non-sticky units in the three configured placements.
   ============================================================ */
(function () {
  'use strict';
  const DC = window.DC = window.DC || {};

  DC.ads = {
    enabled: true,
    client: 'ca-pub-3027138458482943',
    slots: {
      top: '6083846863',
      content: '9641258971',
      footer: '7015095632'
    }
  };

  const excluded = ['/404', '/contact', '/privacy', '/terms', '/cookie-policy'];
  let initialized = false;

  function createUnit(key) {
    const slot = DC.ads.slots[key];
    if (!DC.ads.enabled || !/^\d+$/.test(slot || '')) return null;

    const box = document.createElement('div');
    box.className = 'dc-manual-ad';
    box.dataset.placement = key;
    box.setAttribute('aria-label', 'Advertisements');
    const label = document.createElement('span');
    label.className = 'dc-manual-ad-label';
    label.textContent = 'Advertisements';
    const unit = document.createElement('ins');
    unit.className = 'adsbygoogle';
    unit.style.display = 'block';
    unit.setAttribute('data-ad-client', DC.ads.client);
    unit.setAttribute('data-ad-slot', slot);
    unit.setAttribute('data-ad-format', 'auto');
    unit.setAttribute('data-full-width-responsive', 'true');
    box.append(label, unit);

    new MutationObserver(function () {
      if (unit.getAttribute('data-ad-status') === 'unfilled') {
        box.hidden = true;
      }
    }).observe(unit, { attributes: true, attributeFilter: ['data-ad-status'] });
    return box;
  }

  function appendBeforeFooter() {
    const footer = document.querySelector('.site-footer');
    if (!footer) return null;
    const box = createUnit('footer');
    if (box) {
      box.classList.add('container');
      footer.before(box);
    }
    return box;
  }

  function insertAfter(anchor, key) {
    if (!anchor || !anchor.parentNode) return null;
    const box = createUnit(key);
    if (box) anchor.after(box);
    return box;
  }

  function insertBefore(anchor, key) {
    if (!anchor || !anchor.parentNode) return null;
    const box = createUnit(key);
    if (box) anchor.before(box);
    return box;
  }

  function suppressLegacySlots() {
    document.querySelectorAll('.ad-slot').forEach(function (slot) {
      slot.hidden = true;
      slot.style.setProperty('display', 'none', 'important');
      const module = slot.closest('.ad-module');
      if (module) module.hidden = true;
    });
  }

  function init() {
    suppressLegacySlots();
    if (initialized) return;
    initialized = true;
    const path = window.location.pathname.replace(/\/$/, '').replace(/\.html$/, '') || '/';
    if (excluded.indexOf(path) !== -1 || path.indexOf('/_tool-template') !== -1) return;
    if (!document.querySelector('script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) return;
    const main = document.querySelector('main');
    if (!main && path !== '/') return;

    const footer = appendBeforeFooter();
    let top = null, content = null;
    if (path === '/') {
      top = insertAfter(document.querySelector('.hero'), 'top');
      top && top.classList.add('container');
      content = insertAfter(document.querySelector('#tools'), 'content');
      content && content.classList.add('container');
    } else if (path.indexOf('/calculators/') === 0) {
      top = insertAfter(main.querySelector('.calc-layout') || main.querySelector('.calc-shell'), 'top');
      const faq = Array.from(main.querySelectorAll('section')).find(function (section) {
        return /Frequently asked questions/i.test(section.querySelector('h2')?.textContent || '');
      });
      content = insertBefore(faq, 'content');
    } else if (path.indexOf('/blog/') === 0 && main.querySelector('.article-content')) {
      const article = main.querySelector('.article-content');
      top = insertAfter(article.querySelector('p'), 'top');
      const headings = article.querySelectorAll('h2');
      if (headings.length >= 3) content = insertBefore(headings[Math.floor(headings.length / 2)], 'content');
    } else {
      const list = main.querySelector('#toolsGrid, #hubTools, #blogGrid, .grid');
      if (list) content = insertAfter(list, 'content');
      else content = insertBefore(main.lastElementChild, 'content');
    }

    // Do not pack banners tightly on short pages or near form controls.
    if (content) {
      const y = content.getBoundingClientRect().top + window.scrollY;
      const topY = top && top.getBoundingClientRect().top + window.scrollY;
      const footY = footer && footer.getBoundingClientRect().top + window.scrollY;
      if ((topY != null && y - topY < 620) || (footY != null && footY - y < 620)) {
        content.remove();
        content = null;
      }
    }
    [top, content, footer].forEach(function (box) {
      if (!box || !box.isConnected) return;
      try { (window.adsbygoogle = window.adsbygoogle || []).push({}); }
      catch (e) { box.hidden = true; }
    });
  }

  DC.initAds = init;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
