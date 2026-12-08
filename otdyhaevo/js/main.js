/* =========================================================
   Отдыхаево — main.js
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }

  /* ---------- шапка: прозрачная на первом экране, плотная дальше ---------- */
  (function () {
    var header = $('#header');
    var hero = $('.hero');
    if (!header || !hero) return;
    var ticking = false;
    function update() {
      ticking = false;
      var limit = hero.offsetHeight - header.offsetHeight - 24;
      header.classList.toggle('is-solid', window.scrollY > limit);
    }
    on(window, 'scroll', function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    update();
  })();

  /* ---------- мобильное меню ---------- */
  (function () {
    var burger = $('.burger'), sheet = $('#sheet'), header = $('#header');
    if (!burger || !sheet) return;
    function close() {
      if (!sheet.classList.contains('is-open')) return;
      sheet.classList.remove('is-open');
      burger.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      doc.body.style.overflow = '';
      setTimeout(function () { if (!sheet.classList.contains('is-open')) sheet.hidden = true; }, 600);
    }
    function open() {
      sheet.hidden = false;
      void sheet.offsetWidth;
      sheet.classList.add('is-open');
      burger.classList.add('is-open');
      burger.setAttribute('aria-expanded', 'true');
      if (header) header.classList.add('is-solid');
      doc.body.style.overflow = 'hidden';
    }
    on(burger, 'click', function () {
      if (sheet.classList.contains('is-open')) close(); else open();
    });
    $$('a', sheet).forEach(function (a) { on(a, 'click', close); });
    on(doc, 'keydown', function (e) { if (e.key === 'Escape') close(); });
    on(window, 'resize', function () { if (window.innerWidth > 1100) close(); });
  })();

  /* ---------- появление блоков ---------- */
  (function () {
    var items = $$('[data-reveal]');
    if (!items.length) return;
    if (!('IntersectionObserver' in window) || reduce) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  })();

  /* ---------- бегущая строка: клонируем содержимое для бесшовности ---------- */
  (function () {
    var row = $('#tickerRow');
    if (!row) return;
    var inner = row.innerHTML;
    row.innerHTML = inner + inner + inner;
  })();

  /* ---------- галерея: лайтбокс ---------- */
  (function () {
    var box = $('#lightbox'), img = $('#lightboxImg'), closeBtn = $('.lightbox__close', box || doc);
    if (!box || !img) return;
    var lastFocus = null;

    function openLightbox(src, alt) {
      lastFocus = doc.activeElement;
      img.src = src;
      img.alt = alt || '';
      box.hidden = false;
      doc.body.style.overflow = 'hidden';
      if (closeBtn) closeBtn.focus();
    }
    function closeLightbox() {
      if (box.hidden) return;
      box.hidden = true;
      img.src = '';
      doc.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    $$('.gal figure').forEach(function (fig) {
      var picture = $('img', fig);
      if (!picture) return;
      fig.addEventListener('click', function () { openLightbox(picture.src, picture.alt); });
      fig.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(picture.src, picture.alt); }
      });
      fig.setAttribute('tabindex', '0');
      fig.setAttribute('role', 'button');
      fig.setAttribute('aria-label', 'Открыть фото: ' + (picture.alt || ''));
    });
    on(closeBtn, 'click', closeLightbox);
    on(box, 'click', function (e) { if (e.target === box) closeLightbox(); });
    on(doc, 'keydown', function (e) { if (e.key === 'Escape') closeLightbox(); });
  })();

  /* ---------- маска телефона ---------- */
  (function () {
    var input = $('#form input[name="phone"]');
    if (!input) return;
    function mask(value) {
      var d = value.replace(/\D/g, '');
      if (!d) return '';
      if (d[0] === '8') d = '7' + d.slice(1);
      if (d[0] !== '7') d = '7' + d;
      d = d.slice(0, 11);
      var out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 5) out += ') ' + d.slice(4, 7);
      if (d.length >= 8) out += '-' + d.slice(7, 9);
      if (d.length >= 10) out += '-' + d.slice(9, 11);
      return out;
    }
    on(input, 'input', function () { input.value = mask(input.value); });
  })();

  /* ---------- форма заявки ---------- */
  (function () {
    var form = $('#form'), ok = $('#formOk'), summary = $('#formSummary'), tg = $('#formTg');
    if (!form) return;

    on(form, 'input', function (e) {
      if (e.target && e.target.classList) e.target.classList.remove('is-error');
    });

    on(form, 'submit', function (e) {
      e.preventDefault();
      var name = form.elements.name, phone = form.elements.phone;
      var bad = false, first = null;
      [name, phone].forEach(function (f) {
        var empty = !f.value.trim() || (f === phone && f.value.replace(/\D/g, '').length < 11);
        f.classList.toggle('is-error', empty);
        if (empty) { bad = true; first = first || f; }
      });
      if (bad) { if (first) first.focus(); return; }

      var guests = form.elements.guests.value;
      var reason = form.elements.reason.value;
      var comment = form.elements.comment.value.trim();
      var from = form.elements.from.value, to = form.elements.to.value;

      summary.textContent = name.value.trim() + ', заявка собрана: ' + reason.toLowerCase() + ', ' + guests + ' гостей' +
        (from ? ', заезд ' + from : '') + (to ? ', выезд ' + to : '') + '.';

      var text = 'Заявка с сайта «Отдыхаево»\n' +
        'Имя: ' + name.value.trim() + '\n' +
        'Телефон: ' + phone.value.trim() + '\n' +
        'Гостей: ' + guests + '\n' +
        'Повод: ' + reason +
        (from ? '\nЗаезд: ' + from : '') +
        (to ? '\nВыезд: ' + to : '') +
        (comment ? '\nКомментарий: ' + comment : '');
      if (tg) tg.href = 'https://t.me/share/url?url=' + encodeURIComponent(location.href.split('#')[0]) + '&text=' + encodeURIComponent(text);

      form.hidden = true;
      ok.hidden = false;
      ok.scrollIntoView({ block: 'nearest' });
    });

    on($('#formAgain'), 'click', function () {
      form.reset();
      ok.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  })();

  /* ---------- плавный скролл по якорям с учётом шапки ---------- */
  (function () {
    if (reduce) return;
    $$('a[href^="#"]').forEach(function (a) {
      on(a, 'click', function (e) {
        var id = a.getAttribute('href');
        if (!id || id === '#') return;
        var target = doc.querySelector(id);
        if (!target) return;
        e.preventDefault();
        var top = target.getBoundingClientRect().top + window.scrollY - 64;
        window.scrollTo({ top: top, behavior: 'smooth' });
        history.replaceState(null, '', id);
      });
    });
  })();
})();
