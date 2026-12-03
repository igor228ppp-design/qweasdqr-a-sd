/* =========================================================
   ЧЕРТЁЖКА — main.js
   ========================================================= */
(function () {
  'use strict';

  var doc = document;
  var $ = function (s, c) { return (c || doc).querySelector(s); };
  var $$ = function (s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  var raf = window.requestAnimationFrame.bind(window);

  function on(el, ev, fn, opt) { if (el) el.addEventListener(ev, fn, opt || false); }
  function safe(fn) { try { fn(); } catch (e) { if (window.console) console.error(e); } }
  function money(n) { return Math.round(n).toLocaleString('ru-RU') + '\u00A0₽'; }
  function plural(n, f) {
    var a = n % 10, b = n % 100;
    if (a === 1 && b !== 11) return f[0];
    if (a >= 2 && a <= 4 && (b < 10 || b >= 20)) return f[1];
    return f[2];
  }

  /* общий обработчик скролла */
  var scrollHandlers = [], ticking = false;
  function onScroll(fn) { scrollHandlers.push(fn); }
  function runScroll() { ticking = false; for (var i = 0; i < scrollHandlers.length; i++) safe(scrollHandlers[i]); }
  window.addEventListener('scroll', function () {
    if (!ticking) { ticking = true; raf(runScroll); }
  }, { passive: true });
  runScroll();

  /* ---------- шапка, прогресс, активный пункт меню ---------- */
  safe(function () {
    var header = $('#header');
    var progress = $('.progress');
    var progressNum = $('#progressNum');
    var sections = $$('main section[id]');
    var navLinks = $$('.nav a[data-nav]');

    onScroll(function () {
      var y = window.scrollY || window.pageYOffset;
      header.classList.toggle('is-scrolled', y > 24);

      var max = doc.documentElement.scrollHeight - window.innerHeight;
      var p = max > 0 ? Math.min(1, Math.max(0, y / max)) : 0;
      progress.style.setProperty('--p', p.toFixed(4));
      progress.classList.toggle('is-on', y > window.innerHeight * 0.6);
      progressNum.textContent = ('0' + Math.round(p * 100)).slice(-2);

      var line = window.innerHeight * 0.38, current = '';
      sections.forEach(function (s) {
        var r = s.getBoundingClientRect();
        if (r.top <= line && r.bottom > line) current = s.id;
      });
      navLinks.forEach(function (a) {
        a.classList.toggle('is-active', a.getAttribute('href') === '#' + current);
      });
    });
  });

  /* ---------- мобильное меню ---------- */
  safe(function () {
    var burger = $('.burger'), menu = $('#menu'), header = $('#header');
    if (!burger || !menu) return;

    function closeMenu() {
      if (!menu.classList.contains('is-open')) return;
      menu.classList.remove('is-open');
      burger.classList.remove('is-open');
      burger.setAttribute('aria-expanded', 'false');
      burger.setAttribute('aria-label', 'Открыть меню');
      header.classList.remove('is-menu');
      doc.body.style.overflow = '';
      setTimeout(function () { if (!menu.classList.contains('is-open')) menu.hidden = true; }, 650);
    }
    function openMenu() {
      menu.hidden = false;
      void menu.offsetWidth;
      menu.classList.add('is-open');
      burger.classList.add('is-open');
      burger.setAttribute('aria-expanded', 'true');
      burger.setAttribute('aria-label', 'Закрыть меню');
      header.classList.add('is-menu');
      doc.body.style.overflow = 'hidden';
    }
    on(burger, 'click', function () {
      if (menu.classList.contains('is-open')) closeMenu(); else openMenu();
    });
    $$('a', menu).forEach(function (a) { on(a, 'click', closeMenu); });
    on(doc, 'keydown', function (e) { if (e.key === 'Escape') closeMenu(); });
  });

  /* ---------- появление при скролле ---------- */
  safe(function () {
    var items = $$('[data-reveal], .hl').filter(function (el) { return !el.closest('.hero__title'); });
    if (!('IntersectionObserver' in window) || reduce) {
      items.forEach(function (el) { el.classList.add('is-in'); });
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -3% 0px', threshold: 0.02 });
    items.forEach(function (el) { io.observe(el); });
  });

  /* ---------- счётчики ---------- */
  function countUp(el) {
    if (reduce) return;
    var target = parseFloat(el.getAttribute('data-count'));
    var dec = parseInt(el.getAttribute('data-decimals') || '0', 10);
    var dur = 1500, t0 = null;
    function frame(t) {
      if (t0 === null) t0 = t;
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = (target * e).toFixed(dec).replace('.', ',');
      if (p < 1) raf(frame);
    }
    raf(frame);
  }
  safe(function () {
    var counters = $$('[data-count]');
    if (!('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          countUp(en.target);
          var g = en.target.closest('.gauge');
          if (g) g.classList.add('is-in');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.4 });
    counters.forEach(function (el) { io.observe(el); });
  });

  /* ---------- сравнение «чертёж ↔ сайт» в первом экране ---------- */
  safe(function () {
    var stage = $('[data-compare]');
    if (!stage) return;
    var view = $('.stage__view', stage);
    var final = $('.mock--final', stage);
    var range = $('.stage__range', stage);
    var handle = $('.stage__handle', stage);
    var BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';

    // чертёж — копия готового макета в режиме «синьки»
    var wire = final.cloneNode(true);
    wire.className = 'mock mock--wire';
    wire.removeAttribute('id');
    wire.setAttribute('aria-hidden', 'true');
    $$('img', wire).forEach(function (img) { img.src = BLANK; img.alt = ''; });
    view.insertBefore(wire, handle);

    function setPos(v) { stage.style.setProperty('--pos', v + '%'); }
    // На узких экранах макет не сжимаем целиком (текст становится нечитаемым),
    // а показываем правую часть с фото и кадрируем по ширине экрана.
    function fit() {
      var w = view.clientWidth;
      var nw = w < 560 ? 980 : 1440;
      var s = w / nw;
      stage.style.setProperty('--s', s.toFixed(4));
      stage.style.setProperty('--tx', (-(1440 - nw) * s).toFixed(2) + 'px');
    }
    fit();
    window.addEventListener('resize', fit);

    var touched = false;
    on(range, 'input', function () { touched = true; setPos(range.value); });
    on(range, 'pointerdown', function () { touched = true; });

    // короткая демонстрация: ползунок сам отправляется от чертежа к сайту
    if (!reduce) {
      var started = false;
      var demo = function () {
        if (started || touched) return;
        started = true;
        var t0 = null, dur = 2600;
        var from = 88, to = 46;
        function frame(t) {
          if (touched) return;
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / dur);
          var e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
          var v = from + (to - from) * e;
          range.value = v;
          setPos(v.toFixed(2));
          if (p < 1) raf(frame);
        }
        raf(frame);
      };
      if ('IntersectionObserver' in window) {
        var io = new IntersectionObserver(function (entries) {
          entries.forEach(function (en) {
            if (en.isIntersecting) { setTimeout(demo, 1700); io.disconnect(); }
          });
        }, { threshold: 0.3 });
        io.observe(stage);
      } else {
        setTimeout(demo, 1700);
      }
    }
  });

  /* ---------- масштаб мини-сайтов кейсов ---------- */
  safe(function () {
    var minis = $$('.mini');
    function fit() {
      minis.forEach(function (m) {
        var w = m.clientWidth;
        // на телефоне показываем макет целиком, без обрезки правой части
        m.style.setProperty('--s', (w / 1200).toFixed(4));
      });
    }
    fit();
    window.addEventListener('resize', fit);
    if ('ResizeObserver' in window) {
      var ro = new ResizeObserver(fit);
      minis.forEach(function (m) { ro.observe(m); });
    }
  });

  /* ---------- аккордеоны (услуги, вопросы) ---------- */
  function accordion(rootSel, itemSel, headSel, panelSel) {
    var root = $(rootSel);
    if (!root) return;
    var items = $$(itemSel, root);
    items.forEach(function (item) {
      var h0 = $(headSel, item);
      if (h0 && h0.getAttribute('aria-expanded') === 'true') item.classList.add('is-open');
      var btn = $(headSel, item), panel = $(panelSel, item);
      on(btn, 'click', function () {
        var willOpen = btn.getAttribute('aria-expanded') !== 'true';
        items.forEach(function (other) {
          var ob = $(headSel, other), op = $(panelSel, other);
          var open = other === item && willOpen;
          ob.setAttribute('aria-expanded', open ? 'true' : 'false');
          other.classList.toggle('is-open', open);
          if (open) op.removeAttribute('inert'); else op.setAttribute('inert', '');
        });
      });
    });
  }
  safe(function () { accordion('.svc-list', '.svc', '.svc__head', '.svc__panel'); });
  safe(function () { accordion('.faq__list', '.qa', '.qa__q', '.qa__a'); });

  /* ---------- модальное окно кейса ---------- */
  var CASES = {
    sever: {
      title: 'СЕВЕР',
      type: 'Обжарка кофе · интернет-магазин',
      year: '2025',
      order: 'Интернет-магазин',
      task: 'Старый сайт на конструкторе не справлялся: медленный, без подписки и с непонятной структурой. Нужно было сделать магазин, который продаёт зерно и регулярную подписку.',
      work: [
        'Собрали семантику и структуру: 40+ посадочных по сортам и способам заваривания',
        'Сделали дизайн-систему и адаптивную версию',
        'Разработали каталог с фильтрами, подписку и личный кабинет',
        'Интегрировали 1С, оплату и доставку',
        'Настроили SEO и сквозную аналитику'
      ],
      metrics: [['Заказов за 3 месяца', '+186%'], ['Конверсия в покупку', '3,2%'], ['Загрузка страницы', '1,4 с']],
      stack: ['Next.js', 'TypeScript', 'PostgreSQL', '1С', 'ЮKassa', 'Figma'],
      term: '10 недель'
    },
    factura: {
      title: 'ФАКТУРА',
      type: 'Мебельная фабрика · сайт услуг',
      year: '2025',
      order: 'Сайт услуг',
      task: 'Фабрика делала кухни на заказ, но сайт был витриной без заявок: каталог в PDF, форма обратной связи без CRM, реклама сливалась в пустоту.',
      work: [
        'Провели интервью, собрали структуру и написали тексты',
        'Сняли фото готовых проектов и оформили портфолио',
        'Сделали квиз-расчёт стоимости и интеграцию с amoCRM',
        'Сверстали быстрый адаптивный сайт на Astro',
        'Настроили рекламу и аналитику по заявкам'
      ],
      metrics: [['Заявок в месяц', '+74%'], ['Стоимость лида', '−38%'], ['Срок запуска', '45 дней']],
      stack: ['Astro', 'amoCRM', 'Квиз', 'Фотосъёмка', 'Директ'],
      term: '6 недель'
    },
    m4: {
      title: 'М4 ТЕХНОПАРК',
      type: 'Промышленное оборудование · B2B-каталог',
      year: '2024',
      order: 'Корпоративный сайт',
      task: 'Поставщик промышленного оборудования терял заявки: каталог из 12 000 позиций жил в таблицах, а сайт не индексировался и не отвечал на конкретные запросы инженеров.',
      work: [
        'Собрали семантику и спроектировали структуру каталога',
        'Сделали быстрый поиск и фильтры по характеристикам',
        'Интегрировали каталог с 1С: цены, остатки, артикулы',
        'Добавили запрос коммерческого предложения в один клик',
        'Провели техническую SEO-оптимизацию'
      ],
      metrics: [['Позиций в каталоге', '12 400'], ['Заявок в месяц из SEO', '430'], ['В ТОП-3 по запросам', '180']],
      stack: ['Next.js', 'PostgreSQL', '1С', 'Elastic', 'SEO'],
      term: '12 недель'
    },
    potok: {
      title: 'ПОТОК',
      type: 'Финтех-сервис · лендинг продукта',
      year: '2025',
      order: 'Лендинг',
      task: 'Сервису для бизнеса нужен был лендинг, который объясняет продукт за минуту и ведёт к регистрации. Старый вариант грузился 5 секунд и терял половину трафика.',
      work: [
        'Сформулировали оффер и структуру вместе с продуктом',
        'Сделали интерактивный прототип и дизайн',
        'Сверстали на Next.js с анимациями без потери скорости',
        'Провели серию A/B-тестов первого экрана',
        'Настроили аналитику воронки'
      ],
      metrics: [['Конверсия в регистрацию', '×2,3'], ['Отказов на первом экране', '−41%'], ['Срок запуска', '14 дней']],
      stack: ['Next.js', 'GSAP', 'A/B-тесты', 'Figma'],
      term: '2 недели'
    }
  };

  safe(function () {
    var modal = $('#caseModal');
    if (!modal) return;
    var body = $('#modalBody');
    var panel = $('.modal__panel', modal);
    var closeBtn = $('.modal__close', modal);
    var lastFocus = null;

    function caseHTML(c) {
      var ico = '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>';
      return '<span class="modal__kicker">' + c.type + ' · ' + c.year + '</span>' +
        '<h2 class="modal__title" id="modalTitle">' + c.title + '</h2>' +
        '<p class="modal__task">' + c.task + '</p>' +
        '<div class="modal__cols"><div><h4>Что сделали</h4><ul class="modal__work">' +
        c.work.map(function (w) { return '<li>' + w + '</li>'; }).join('') +
        '</ul></div><div><h4>Результат</h4><dl class="modal__metrics">' +
        c.metrics.map(function (m) { return '<div><dt>' + m[0] + '</dt><dd>' + m[1] + '</dd></div>'; }).join('') +
        '</dl></div></div>' +
        '<div class="modal__foot"><ul class="modal__stack">' +
        c.stack.map(function (s) { return '<li>' + s + '</li>'; }).join('') +
        '</ul><span class="modal__term">Срок: ' + c.term + '</span></div>' +
        '<div style="margin-top:26px"><a class="btn btn--ink" href="#contact" data-modal-order="' + c.order + '">Хочу похожий проект ' + ico + '</a></div>';
    }

    function openCase(key) {
      var c = CASES[key];
      if (!c) return;
      body.innerHTML = caseHTML(c);
      modal.hidden = false;
      doc.body.style.overflow = 'hidden';
      lastFocus = doc.activeElement;
      panel.scrollTop = 0;
      closeBtn.focus();
    }
    function closeCase() {
      if (modal.hidden) return;
      modal.hidden = true;
      doc.body.style.overflow = '';
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }

    $$('.case').forEach(function (el) {
      on(el, 'click', function () { openCase(el.getAttribute('data-case')); });
      on(el, 'keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openCase(el.getAttribute('data-case')); }
      });
    });
    $$('[data-close]', modal).forEach(function (el) { on(el, 'click', closeCase); });
    on(body, 'click', function (e) {
      var link = e.target.closest('[data-modal-order]');
      if (!link) return;
      var select = $('#form select[name="type"]');
      if (select) select.value = link.getAttribute('data-modal-order');
      closeCase();
    });
    on(doc, 'keydown', function (e) {
      if (modal.hidden) return;
      if (e.key === 'Escape') { closeCase(); return; }
      if (e.key === 'Tab') {
        var f = $$('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])', panel);
        if (!f.length) return;
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
  });

  /* ---------- процесс: линейка и текущий этап ---------- */
  safe(function () {
    var wrap = $('.steps-wrap');
    var steps = $$('.step');
    var num = $('#procNum'), name = $('#procName');
    if (!wrap || !steps.length) return;
    var current = steps[0];

    onScroll(function () {
      var r = wrap.getBoundingClientRect();
      var line = window.innerHeight * 0.55;
      var p = (line - r.top) / r.height;
      wrap.style.setProperty('--p', Math.max(0, Math.min(1, p)).toFixed(4));

      var active = steps[0];
      steps.forEach(function (s) { if (s.getBoundingClientRect().top < line) active = s; });
      if (active !== current) {
        current = active;
        steps.forEach(function (s) { s.classList.toggle('is-active', s === active); });
        num.textContent = active.getAttribute('data-step');
        name.textContent = active.getAttribute('data-name');
      }
    });
  });

  /* ---------- калькулятор сметы ---------- */
  safe(function () {
    var form = $('#calc');
    if (!form) return;
    var TYPES = {
      landing: { name: 'Лендинг', base: 90000, included: 5, unit: 9000, unitName: 'блоков', one: 'блок', label: 'Количество блоков', max: 12, weeks: 2, form: 'Лендинг' },
      service: { name: 'Сайт услуг', base: 180000, included: 6, unit: 14000, unitName: 'страниц', one: 'страница', label: 'Количество уникальных страниц', max: 30, weeks: 4, form: 'Сайт услуг' },
      corp: { name: 'Корпоративный сайт', base: 300000, included: 12, unit: 16000, unitName: 'страниц', one: 'страница', label: 'Количество уникальных страниц', max: 40, weeks: 7, form: 'Корпоративный сайт' },
      shop: { name: 'Интернет-магазин', base: 450000, included: 15, unit: 18000, unitName: 'страниц', one: 'страница', label: 'Количество уникальных страниц', max: 40, weeks: 10, form: 'Интернет-магазин' }
    };
    var OPTS = {
      copy: { name: 'Копирайтинг', price: 25000, days: 3 },
      seo: { name: 'SEO-база', price: 40000, days: 4 },
      crm: { name: 'Интеграция с CRM', price: 30000, days: 3 },
      pay: { name: 'Онлайн-оплата', price: 25000, days: 3 },
      cabinet: { name: 'Личный кабинет', price: 90000, days: 10 },
      motion: { name: 'Анимации и интерактив', price: 35000, days: 5 },
      photo: { name: 'Фотосъёмка', price: 45000, days: 5 }
    };

    var count = $('#calcCount'), countOut = $('#calcCountOut');
    var countLabel = $('#calcCountLabel'), hint = $('#calcHint');
    var lines = $('#sheetLines'), totalEl = $('#sheetTotal'), termEl = $('#sheetTerm'), titleEl = $('#sheetTitle');
    var rush = $('#calcRush');
    var state = { lines: [], total: 0, term: '' };

    function currentType() { return TYPES[form.elements.type.value] || TYPES.landing; }

    function render() {
      var t = currentType();
      var n = parseInt(count.value, 10);
      var extra = Math.max(0, n - t.included);
      var items = [{ label: 'Базовый пакет: ' + t.name, sum: t.base }];
      var total = t.base, days = t.weeks * 5 + extra * 1.2;

      if (extra > 0) {
        var sum = extra * t.unit;
        items.push({ label: 'Доп. ' + t.unitName + ': ' + extra + ' × ' + money(t.unit), sum: sum });
        total += sum;
      }
      $$('input[name="opt"]:checked', form).forEach(function (inp) {
        var o = OPTS[inp.value];
        if (!o) return;
        items.push({ label: o.name, sum: o.price });
        total += o.price;
        days += o.days;
      });
      if (rush.checked) {
        var fee = Math.round(total * 0.3);
        items.push({ label: 'Срочность +30%', sum: fee });
        total += fee;
        days = days * 0.7;
      }

      lines.innerHTML = items.map(function (it) {
        return '<li><span>' + it.label + '</span><span>' + money(it.sum) + '</span></li>';
      }).join('');
      totalEl.textContent = money(total);
      var weeks = Math.max(1, Math.round(days / 5));
      termEl.textContent = '~' + weeks + ' ' + plural(weeks, ['неделя', 'недели', 'недель']);
      titleEl.textContent = t.name;

      state.lines = items; state.total = total; state.term = termEl.textContent;
    }

    function syncRange() {
      var t = currentType();
      count.max = t.max;
      if (parseInt(count.value, 10) > t.max) count.value = t.max;
      countLabel.textContent = t.label;
      countOut.textContent = count.value;
      hint.textContent = 'В базовую стоимость входит до ' + t.included + ' ' +
        plural(t.included, [t.one, t.one + 'а', t.one + 'ов']).replace('страницаа', 'страниц').replace('блока', 'блоков');
      var p = (count.value - count.min) / (count.max - count.min) * 100;
      count.style.setProperty('--fill', p + '%');
    }

    on(form, 'change', function (e) {
      if (e.target && e.target.name === 'type') { count.value = currentType().included; syncRange(); }
      render();
    });
    on(count, 'input', function () { syncRange(); render(); });
    syncRange();
    render();

    // отправка сметы в форму заявки
    on($('#sheetSend'), 'click', function () {
      var t = currentType();
      var f = $('#form');
      if (!f) return;
      f.elements.type.value = t.form;
      var b = state.total;
      f.elements.budget.value = b < 150000 ? 'До 150 000 ₽' : b < 300000 ? '150 000 – 300 000 ₽' : b < 600000 ? '300 000 – 600 000 ₽' : 'От 600 000 ₽';
      f.elements.message.value = 'Расчёт с сайта: ' + t.name + '.\n' +
        state.lines.map(function (l) { return '— ' + l.label + ': ' + money(l.sum); }).join('\n') +
        '\nИтого: ' + money(state.total) + ', срок ' + state.term + '.';
      var contact = $('#contact');
      if (contact) contact.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
      setTimeout(function () { f.elements.name.focus({ preventScroll: true }); }, 600);
    });
  });

  /* ---------- кнопки «заказать» подставляют тип проекта ---------- */
  safe(function () {
    $$('[data-order]').forEach(function (link) {
      on(link, 'click', function () {
        var select = $('#form select[name="type"]');
        if (select) select.value = link.getAttribute('data-order');
      });
    });
  });

  /* ---------- форма заявки ---------- */
  safe(function () {
    var form = $('#form'), success = $('#formSuccess');
    if (!form) return;

    // простая маска телефона: +7 (999) 123-45-67, вводятся только цифры
    var phone = form.elements.contact;
    function maskPhone(v) {
      var d = v.replace(/[^\d+]/g, '');
      if (d.charAt(0) === '+') d = d.slice(1);
      if (d.charAt(0) === '8') d = '7' + d.slice(1);
      if (d.charAt(0) !== '7' && v.trim()) d = '7' + d;
      d = d.slice(0, 11);
      if (!d) return '';
      var out = '+7';
      if (d.length > 1) out += ' (' + d.slice(1, 4);
      if (d.length >= 5) out += ') ' + d.slice(4, 7);
      if (d.length >= 8) out += '-' + d.slice(7, 9);
      if (d.length >= 10) out += '-' + d.slice(9, 11);
      return out;
    }
    on(phone, 'input', function () {
      var v = phone.value;
      // если ввели не цифры и не «+» — считаем это ником, маску не трогаем
      if (/[^\d\s()+\-]/.test(v)) return;
      var pos = v.length === 0;
      phone.value = pos ? '' : maskPhone(v);
    });

    on(form, 'input', function (e) {
      if (e.target && e.target.classList) e.target.classList.remove('is-error');
    });

    on(form, 'submit', function (e) {
      e.preventDefault();
      var name = form.elements.name, contact = form.elements.contact, agree = form.elements.agree;
      var ok = true, first = null;
      [name, contact].forEach(function (f) {
        var bad = !f.value.trim();
        f.classList.toggle('is-error', bad);
        if (bad) { ok = false; first = first || f; }
      });
      if (!agree.checked) { ok = false; first = first || agree; }
      if (!ok) { if (first) first.focus(); return; }

      var type = form.elements.type.value, budget = form.elements.budget.value, message = form.elements.message.value.trim();
      $('#formSummary').textContent = name.value.trim() + ', спасибо! Мы получили заявку: ' + type.toLowerCase() + ', бюджет ' + budget + '.';
      var text = 'Заявка с сайта ЧЕРТЁЖКА\nИмя: ' + name.value.trim() + '\nКонтакт: ' + contact.value.trim() +
        '\nПроект: ' + type + '\nБюджет: ' + budget + (message ? '\nО проекте: ' + message : '');
      $('#formTg').href = 'https://t.me/share/url?url=' + encodeURIComponent(location.href.split('#')[0]) + '&text=' + encodeURIComponent(text);
      form.hidden = true;
      success.hidden = false;
      success.scrollIntoView({ block: 'nearest' });
    });

    on($('#formAgain'), 'click', function () {
      form.reset();
      success.hidden = true;
      form.hidden = false;
      form.elements.name.focus();
    });
  });

  /* ---------- кастомный курсор ---------- */
  if (fine && !reduce) safe(function () {
    var cursor = $('.cursor');
    if (!cursor) return;
    var label = $('span', cursor);
    var x = 0, y = 0, tx = 0, ty = 0, active = false, running = false;

    function loop() {
      x += (tx - x) * 0.22;
      y += (ty - y) * 0.22;
      cursor.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)';
      if (active || Math.abs(tx - x) > 0.5 || Math.abs(ty - y) > 0.5) raf(loop); else running = false;
    }
    on(doc, 'mousemove', function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!active) { active = true; x = tx; y = ty; cursor.classList.add('is-on'); }
      if (!running) { running = true; raf(loop); }
    });
    on(doc.documentElement, 'mouseleave', function () { active = false; cursor.classList.remove('is-on'); });
    $$('[data-cursor]').forEach(function (el) {
      on(el, 'mouseenter', function () {
        label.setAttribute('data-label', el.getAttribute('data-cursor'));
        cursor.classList.add('is-label');
      });
      on(el, 'mouseleave', function () { cursor.classList.remove('is-label'); });
    });
  });

  /* ---------- магнитные кнопки ---------- */
  if (fine && !reduce) safe(function () {
    $$('[data-magnet]').forEach(function (el) {
      on(el, 'mousemove', function (e) {
        var r = el.getBoundingClientRect();
        var dx = (e.clientX - r.left - r.width / 2) * 0.22;
        var dy = (e.clientY - r.top - r.height / 2) * 0.35;
        el.style.transform = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px)';
      });
      on(el, 'mouseleave', function () { el.style.transform = ''; });
    });
  });
})();
