/* =========================================================
   СТАРТ — автошкола: main.js
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }

  /* ---------- шапка: тень при скролле ---------- */
  (function () {
    var header = $('#header');
    if (!header) return;
    var ticking = false;
    function update() {
      ticking = false;
      header.classList.toggle('is-scrolled', window.scrollY > 8);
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
    var row = $('#stripRow');
    if (!row) return;
    var inner = row.innerHTML;
    row.innerHTML = inner + inner + inner;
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
    var form = $('#form'), ok = $('#formOk'), summary = $('#formSummary'), wa = $('#formWa');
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

      var cat = form.elements.cat.value, shift = form.elements.shift.value, comment = form.elements.comment.value.trim();

      summary.textContent = name.value.trim() + ', заявка собрана: ' + cat + ', ' + shift.toLowerCase() + '.';

      var text = 'Заявка с сайта автошколы «Старт»\n' +
        'Имя: ' + name.value.trim() + '\n' +
        'Телефон: ' + phone.value.trim() + '\n' +
        'Категория: ' + cat + '\n' +
        'Форма обучения: ' + shift +
        (comment ? '\nКомментарий: ' + comment : '');
      if (wa) wa.href = 'https://wa.me/79510944747?text=' + encodeURIComponent(text);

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
