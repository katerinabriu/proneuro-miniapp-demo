/* Экраны и переходы. Вся логика цен и доступа — в core.js. */
(function () {
  'use strict';

  var Core = window.PNCore;
  var Data = window.PNData;
  var Art = window.PNArt;

  var main = document.getElementById('main');
  var statusLink = document.getElementById('status');
  var payDialog = document.getElementById('pay');
  var payBody = document.getElementById('pay-body');
  var toastBox = document.getElementById('toast');

  var state = Core.load(window.localStorage);
  var userName = '';
  var pending = null;      // что сейчас оплачивают
  var kbQuery = '';        // что набрано в поиске по базе знаний
  var toastTimer = null;
  var tg = null;

  /* ---------- мелкие помощники ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var rub = Core.formatRub;

  var dateFmt = new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'long', timeZone: 'Europe/Moscow' });
  var dayFmt = new Intl.DateTimeFormat('ru-RU', { weekday: 'short', timeZone: 'Europe/Moscow' });
  var timeFmt = new Intl.DateTimeFormat('ru-RU', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Moscow' });

  function when(iso) {
    var d = new Date(iso);
    return dateFmt.format(d) + ', ' + dayFmt.format(d) + ' · ' + timeFmt.format(d);
  }

  function tierName(level) {
    var t = Core.tierByLevel(level);
    return t ? '«' + t.name + '»' : '';
  }

  function commit(next) {
    state = next;
    Core.save(window.localStorage, state);
  }

  function toast(text) {
    toastBox.textContent = text;
    toastBox.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastBox.classList.remove('is-on'); }, 2600);
  }

  /* ---------- общие куски разметки ---------- */

  function pageHead(title, lead) {
    return '<header class="page-head"><h1>' + esc(title) + '</h1>' +
      (lead ? '<p class="lead">' + esc(lead) + '</p>' : '') + '</header>';
  }

  function backLink(href, label) {
    return '<a class="back" href="' + href + '">' + Art.icons.back + '<span>' + esc(label) + '</span></a>';
  }

  function priceBlock(event) {
    var p = Core.priceFor(event, state);
    if (p.isMember) {
      return '<p class="price-row"><span class="price" data-price="' + p.price + '">' + rub(p.price) + '</span>' +
        '<s class="was"><span class="sr">Цена для гостей: </span>' + rub(p.guest) + '</s>' +
        '<span class="tag tag-cyan">цена резидента</span></p>';
    }
    return '<p class="price-row"><span class="price" data-price="' + p.price + '">' + rub(p.price) + '</span>' +
      '<span class="hint">с подпиской ' + rub(p.member) + '</span></p>';
  }

  function lockNote(level) {
    return '<span class="lock-note">' + Art.icons.lock + '<span>С тарифа ' + tierName(level) + '</span></span>';
  }

  function lockedPanel(text, level) {
    return '<div class="panel panel-locked" data-locked="' + level + '">' + Art.icons.lock +
      '<p>' + esc(text) + '</p>' +
      '<a class="btn btn-primary" href="#/tariffs">Посмотреть тариф ' + tierName(level) + '</a></div>';
  }

  /* ---------- экраны ---------- */

  function viewEvents() {
    var level = Core.levelOf(state);
    var banner = level === 0
      ? '<div class="panel panel-accent"><p><strong>Резиденты платят за билеты меньше.</strong> Подписка стоит от ' + rub(Core.TIERS[0].rub) + ' в месяц.</p>' +
        '<a class="btn btn-primary" href="#/tariffs">Выбрать тариф</a></div>'
      : '<div class="panel panel-ok" data-member-banner>' + Art.icons.check + '<p>Ваш тариф — ' + tierName(level) + '. Билеты продаются вам по цене резидента.</p></div>';

    var cards = Data.events.map(function (e) {
      var bought = Core.hasTicket(state, e.id);
      return '<li><a class="card" href="#/event/' + e.id + '" data-event="' + e.id + '">' + Art.cover(e.art) +
        '<div class="card-body"><p class="eyebrow">' + esc(e.format) + ' · ' + when(e.date) + '</p>' +
        '<h2>' + esc(e.title) + '</h2><p class="card-text">' + esc(e.lead) + '</p>' +
        (bought ? '<p class="price-row"><span class="tag tag-yellow">билет куплен</span></p>' : priceBlock(e)) +
        '</div></a></li>';
    }).join('');

    return pageHead('События', 'Встречи, конференции и замеры в лаборатории.') + banner +
      '<ul class="grid">' + cards + '</ul>';
  }

  function viewEvent(id) {
    var e = Data.byId(Data.events, id);
    if (!e) return viewMissing();
    var bought = Core.hasTicket(state, e.id);
    var p = Core.priceFor(e, state);
    var action = bought
      ? '<a class="btn btn-secondary" href="#/profile">Билет куплен. Открыть в профиле</a>'
      : '<button class="btn btn-primary" type="button" data-action="pay" data-kind="ticket" data-id="' + e.id + '">Купить билет за ' + rub(p.price) + '</button>' +
        (p.isMember ? '' : '<a class="btn btn-ghost" href="#/tariffs">Оформить подписку и платить ' + rub(p.member) + '</a>');

    return backLink('#/', 'События') +
      '<article class="detail">' + Art.cover(e.art) +
      '<div class="detail-body"><p class="eyebrow">' + esc(e.format) + '</p><h1>' + esc(e.title) + '</h1>' +
      '<ul class="facts"><li>' + Art.icons.clock + '<span>' + when(e.date) + ' по Москве</span></li>' +
      '<li>' + Art.icons.pin + '<span>' + esc(e.place) + '</span></li></ul>' +
      e.body.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
      '<div class="buy">' + (bought ? '' : priceBlock(e)) + action + '</div></div></article>';
  }

  function viewCommunity() {
    var canJoin = Core.canAccess(Data.GROUP_LEVEL, state);
    var isBusiness = Core.canAccess(Data.BUSINESS_LEVEL, state);

    var hint = canJoin ? '' :
      '<div class="panel panel-accent"><p>Вступать в кластеры и клубы можно с тарифа ' + tierName(Data.GROUP_LEVEL) + '.</p>' +
      '<a class="btn btn-primary" href="#/tariffs">Выбрать тариф</a></div>';

    var list = Data.groups.map(function (g) {
      var joined = Core.isJoined(state, g.id);
      var action;
      if (joined) {
        action = '<button class="btn btn-secondary btn-small" type="button" data-action="group" data-id="' + g.id + '" aria-pressed="true">Вы участник. Выйти</button>';
      } else if (canJoin) {
        action = '<button class="btn btn-primary btn-small" type="button" data-action="group" data-id="' + g.id + '" aria-pressed="false">Вступить</button>';
      } else {
        action = lockNote(Data.GROUP_LEVEL);
      }
      return '<li class="row"><div class="row-main"><p class="eyebrow">' + esc(g.kind) + '</p><h3>' + esc(g.title) + '</h3>' +
        '<p class="card-text">' + esc(g.text) + (g.lead ? ' Ведёт ' + esc(g.lead) + '.' : '') + '</p></div>' +
        '<div class="row-action">' + action + '</div></li>';
    }).join('');

    var desk;
    if (isBusiness) {
      desk = '<ul class="grid">' + Data.businessDesk.map(function (d) {
        var sent = Core.hasRequest(state, d.id);
        return '<li class="tile" data-desk="' + d.id + '"><h3>' + esc(d.title) + '</h3><p class="card-text">' + esc(d.text) + '</p>' +
          (sent
            ? '<p class="sent">' + Art.icons.check + '<span>Заявка отправлена</span></p>'
            : '<button class="btn btn-primary btn-small" type="button" data-action="request" data-id="' + d.id + '">' + esc(d.action) + '</button>') +
          '</li>';
      }).join('') + '</ul>';
    } else {
      desk = lockedPanel('Инвестиции, гранты и личный куратор доступны на тарифе «Бизнес».', Data.BUSINESS_LEVEL);
    }

    return pageHead('Сообщество', 'Кластеры и клубы, в которых резиденты работают вместе.') + hint +
      '<ul class="rows">' + list + '</ul>' +
      '<section class="block" aria-labelledby="desk-title"><h2 id="desk-title">Бизнес-направление</h2>' + desk + '</section>';
  }

  function viewMarket() {
    var isBusiness = Core.canAccess(Data.BUSINESS_LEVEL, state);
    var cards = Data.products.map(function (p) {
      return '<li><a class="card" href="#/product/' + p.id + '" data-product="' + p.id + '">' + Art.cover(p.art) +
        '<div class="card-body"><p class="eyebrow">' + esc(p.type) + ' · ' + esc(p.author) + '</p>' +
        '<h2>' + esc(p.title) + '</h2><p class="card-text">' + esc(p.lead) + '</p>' +
        '<p class="price-row"><span class="price">' + rub(p.price) + '</span>' +
        '<span class="verified">' + Art.icons.shield + '<span>проверено советом</span></span></p></div></a></li>';
    }).join('');

    var seller;
    if (isBusiness) {
      seller = Core.hasRequest(state, 'listing')
        ? '<div class="panel panel-ok">' + Art.icons.check + '<p>Заявка на размещение отправлена. Совет сообщества посмотрит ваш продукт и ответит.</p></div>'
        : '<div class="panel panel-accent"><p><strong>У вас есть свой продукт?</strong> Расскажите о нём совету сообщества, и после проверки он появится в маркете.</p>' +
          '<button class="btn btn-primary" type="button" data-action="request" data-id="listing">Разместить товар или услугу</button></div>';
    } else {
      seller = '<div class="panel panel-locked" data-locked="3">' + Art.icons.lock +
        '<p>Продавать в маркете могут участники с тарифом «Бизнес».</p>' +
        '<a class="btn btn-secondary" href="#/tariffs">Посмотреть тариф «Бизнес»</a></div>';
    }

    return pageHead('Маркет', 'Товары и услуги, которые создали участники сообщества. Перед публикацией каждую позицию проверяет совет.') +
      '<ul class="grid">' + cards + '</ul>' +
      '<section class="block" aria-labelledby="seller-title"><h2 id="seller-title">Продавцам</h2>' + seller + '</section>';
  }

  function viewProduct(id) {
    var p = Data.byId(Data.products, id);
    if (!p) return viewMissing();
    var count = state.orders.filter(function (o) { return o.productId === p.id; }).length;
    return backLink('#/market', 'Маркет') +
      '<article class="detail">' + Art.cover(p.art) +
      '<div class="detail-body"><p class="eyebrow">' + esc(p.type) + '</p><h1>' + esc(p.title) + '</h1>' +
      '<ul class="facts"><li>' + Art.icons.profile + '<span>Автор: ' + esc(p.author) + '</span></li>' +
      '<li class="fact-ok">' + Art.icons.shield + '<span>Проверено советом сообщества</span></li></ul>' +
      '<p>' + esc(p.lead) + '</p><p>' + esc(p.text) + '</p>' +
      '<div class="buy"><p class="price-row"><span class="price">' + rub(p.price) + '</span></p>' +
      '<button class="btn btn-primary" type="button" data-action="pay" data-kind="product" data-id="' + p.id + '">Купить за ' + rub(p.price) + '</button>' +
      (count ? '<p class="sent">' + Art.icons.check + '<span>Вы уже покупали это. Заказ лежит в профиле.</span></p>' : '') +
      '</div></div></article>';
  }

  /* Картинка материала: обложка, формат, а у видео — кнопка воспроизведения и длительность. */
  function mediaBadges(k, open) {
    return '<span class="badge badge-type">' + esc(k.type) + '</span>' +
      (k.media === 'video' ? '<span class="play' + (open ? '' : ' is-off') + '">' + (open ? Art.icons.play : Art.icons.lock) + '</span>' : '') +
      (k.duration ? '<span class="badge badge-time">' + esc(k.duration) + '</span>' : '');
  }

  function kbCover(k) {
    return k.image
      ? '<img class="cover" src="' + esc(k.image) + '" alt="" width="960" height="542" loading="lazy">'
      : Art.cover(k.art);
  }

  function kbCard(k) {
    var open = Core.canAccess(k.level, state);
    var n = Core.commentsFor(state, k.id).length;
    return '<li><a class="card kb-card' + (open ? '' : ' is-locked') + '" href="#/article/' + k.id + '" data-article="' + k.id + '" data-open="' + (open ? '1' : '0') + '"' +
      (k.media === 'video' ? ' data-video' : '') + '>' +
      '<div class="media">' + kbCover(k) + mediaBadges(k, open) + '</div>' +
      '<div class="card-body"><p class="eyebrow">' + esc(k.author) + '</p><h3>' + esc(k.title) + '</h3>' +
      '<p class="card-text clamp">' + esc(k.text[0]) + '</p>' +
      '<p class="price-row">' + (open ? '<span class="tag tag-cyan">открыто</span>' : lockNote(k.level)) +
      (n ? '<span class="lock-note" data-comment-count="' + n + '">' + Art.icons.comment + '<span>' + n + '<span class="sr"> комментариев</span></span></span>' : '') +
      '</p></div></a></li>';
  }

  function kbResults() {
    if (kbQuery.trim()) {
      var found = Core.search(Data.knowledge, kbQuery);
      return '<p class="found" role="status" data-found="' + found.length + '">' +
        (found.length ? 'Нашлось материалов: ' + found.length : 'Ничего не нашлось. Попробуйте другое слово: тему, автора или формат.') + '</p>' +
        (found.length ? '<ul class="grid">' + found.map(kbCard).join('') + '</ul>' : '');
    }
    return Data.sections.map(function (s) {
      var items = Data.knowledge.filter(function (k) { return k.section === s.id; });
      return '<section class="block kb-section" id="sec-' + s.id + '" aria-labelledby="sec-' + s.id + '-title">' +
        '<h2 id="sec-' + s.id + '-title" tabindex="-1">' + esc(s.title) + '</h2>' +
        '<ul class="grid">' + items.map(kbCard).join('') + '</ul></section>';
    }).join('');
  }

  function viewKnowledge() {
    var toc = Data.sections.map(function (s) {
      var n = Data.knowledge.filter(function (k) { return k.section === s.id; }).length;
      return '<li><button class="toc-item" type="button" data-action="toc" data-id="' + s.id + '">' +
        '<span>' + esc(s.title) + '</span><span class="toc-n">' + n + '</span></button></li>';
    }).join('');
    return pageHead('База знаний', 'Эфиры, статьи и записи встреч. Часть открыта всем, остальное — по подписке.') +
      '<form class="search" role="search" data-search><label class="sr" for="kb-q">Поиск по базе знаний</label>' + Art.icons.search +
      '<input id="kb-q" type="search" name="q" placeholder="Поиск: тема, автор, формат" autocomplete="off" value="' + esc(kbQuery) + '"></form>' +
      '<nav class="toc" id="kb-toc" aria-labelledby="toc-title"' + (kbQuery.trim() ? ' hidden' : '') + '><h2 id="toc-title">Оглавление</h2><ol>' + toc + '</ol></nav>' +
      '<div class="kb-results" id="kb-results">' + kbResults() + '</div>';
  }

  function commentsBlock(k) {
    var list = Core.commentsFor(state, k.id);
    var items = list.map(function (c) {
      return '<li class="comment"><p class="comment-head"><strong>' + esc(c.author) + '</strong>' +
        (c.at ? '<span>' + dateFmt.format(new Date(c.at)) + '</span>' : '') + '</p><p>' + esc(c.text) + '</p></li>';
    }).join('');
    return '<section class="block comments" aria-labelledby="c-title"><h2 id="c-title">Комментарии' + (list.length ? ' · ' + list.length : '') + '</h2>' +
      (items ? '<ul class="comment-list" data-comments>' + items + '</ul>' : '<p class="empty">Пока никто не написал. Начните обсуждение.</p>') +
      '<form class="comment-form" data-comment-form data-id="' + k.id + '"><label for="c-text">Ваш комментарий</label>' +
      '<textarea id="c-text" name="text" rows="3" maxlength="500" required></textarea>' +
      '<button class="btn btn-primary btn-small" type="submit">Отправить</button></form></section>';
  }

  function viewArticle(id) {
    var k = Data.byId(Data.knowledge, id);
    if (!k) return viewMissing();
    var open = Core.canAccess(k.level, state);
    var badges = mediaBadges(k, open);
    var media;
    if (k.media === 'video' && open) {
      media = k.link
        ? '<a class="media media-big" href="' + esc(k.link) + '" target="_blank" rel="noopener" data-video-preview>' + kbCover(k) + badges + '<span class="sr">Смотреть видео</span></a>'
        : '<button class="media media-big" type="button" data-action="demo-video" data-video-preview>' + kbCover(k) + badges + '<span class="sr">Смотреть видео</span></button>';
    } else {
      media = '<div class="media media-big">' + kbCover(k) + badges + '</div>';
    }
    var body = open
      ? '<div data-article-body>' + k.text.map(function (t) { return '<p>' + esc(t) + '</p>'; }).join('') +
        (k.link ? '<a class="btn btn-secondary" href="' + esc(k.link) + '" target="_blank" rel="noopener">' + esc(k.linkText) + '</a>' : '') + '</div>'
      : lockedPanel('Этот материал открывается с тарифа ' + tierName(k.level) + '.', k.level);
    return backLink('#/knowledge', 'База знаний') +
      '<article class="detail">' + media +
      '<div class="detail-body"><p class="eyebrow">' + esc(k.sectionTitle) + ' · ' + esc(k.author) + '</p><h1>' + esc(k.title) + '</h1>' + body + '</div></article>' +
      (open ? commentsBlock(k) : '');
  }

  function viewTariffs() {
    var current = Core.levelOf(state);
    var cards = Core.TIERS.map(function (t) {
      var isCurrent = t.level === current;
      return '<li class="tier' + (isCurrent ? ' is-current' : '') + '" data-tier="' + t.id + '">' +
        '<h2>' + esc(t.name) + '</h2><p class="card-text">' + esc(t.lead) + '</p>' +
        '<p class="tier-price"><span class="price">' + rub(t.rub) + '</span><span class="per"> в месяц</span></p>' +
        '<p class="hint">около $' + t.usd.toLocaleString('ru-RU') + '</p>' +
        '<ul class="perks">' + t.perks.map(function (x) { return '<li>' + Art.icons.check + '<span>' + esc(x) + '</span></li>'; }).join('') + '</ul>' +
        (isCurrent
          ? '<p class="sent">' + Art.icons.check + '<span>Ваш тариф</span></p>'
          : '<button class="btn btn-primary" type="button" data-action="pay" data-kind="tier" data-id="' + t.id + '">' +
            (current ? 'Перейти' : 'Оформить') + ' за ' + rub(t.rub) + '</button>') +
        '</li>';
    }).join('');
    return pageHead('Тарифы', 'Подписка оплачивается раз в месяц.') +
      '<ul class="tiers">' + cards + '</ul>' +
      '<p class="footnote">Цены в рублях посчитаны по курсу Банка России на 19 декабря 2026 года: 83,45 ₽ за доллар.</p>';
  }

  function viewProfile() {
    var level = Core.levelOf(state);
    var tier = Core.tierByLevel(level);
    var name = userName || 'Гость';

    var plan = tier
      ? '<div class="panel panel-ok" data-plan="' + tier.id + '">' + Art.icons.check +
        '<p><strong>Тариф ' + tierName(level) + '</strong>, ' + rub(tier.rub) + ' в месяц.</p>' +
        '<a class="btn btn-secondary" href="#/tariffs">Сменить тариф</a></div>'
      : '<div class="panel panel-accent" data-plan="none"><p><strong>Подписки нет.</strong> Вы смотрите приложение как гость.</p>' +
        '<a class="btn btn-primary" href="#/tariffs">Выбрать тариф</a></div>';

    var tickets = state.tickets.map(function (t) {
      var e = Data.byId(Data.events, t.eventId);
      if (!e) return '';
      return '<li class="ticket" data-ticket="' + e.id + '"><div class="ticket-main"><p class="eyebrow">' + esc(e.format) + '</p><h3>' + esc(e.title) + '</h3>' +
        '<p class="card-text">' + when(e.date) + '<br>' + esc(e.place) + '</p>' +
        '<p class="ticket-code">Билет ' + esc(t.code) + ' · оплачено ' + rub(t.paid) + '</p></div>' + Art.ticketMark(t.code) + '</li>';
    }).join('');

    var orders = state.orders.map(function (o) {
      var p = Data.byId(Data.products, o.productId);
      if (!p) return '';
      return '<li class="row" data-order="' + p.id + '"><div class="row-main"><h3>' + esc(p.title) + '</h3>' +
        '<p class="card-text">Заказ ' + esc(o.code) + ' · ' + rub(o.paid) + '</p></div></li>';
    }).join('');

    var groups = state.joined.map(function (id) {
      var g = Data.byId(Data.groups, id);
      return g ? '<li class="chip">' + esc(g.title) + '</li>' : '';
    }).join('');

    function section(id, title, inner, empty) {
      return '<section class="block" aria-labelledby="' + id + '"><h2 id="' + id + '">' + title + '</h2>' +
        (inner || '<p class="empty">' + empty + '</p>') + '</section>';
    }

    return pageHead('Профиль', '') +
      '<p class="hello"><span class="avatar" aria-hidden="true">' + esc(name.charAt(0).toUpperCase()) + '</span><span>' + esc(name) + '</span></p>' +
      plan +
      section('tickets-title', 'Мои билеты', tickets ? '<ul class="tickets">' + tickets + '</ul>' : '', 'Билетов пока нет. Выберите что-нибудь в <a href="#/">событиях</a>.') +
      section('orders-title', 'Мои покупки', orders ? '<ul class="rows">' + orders + '</ul>' : '', 'Покупок пока нет. Загляните в <a href="#/market">маркет</a>.') +
      section('groups-title', 'Мои кластеры и клубы', groups ? '<ul class="chips">' + groups + '</ul>' : '', 'Вы пока никуда не вступили.') +
      '<section class="block demo" aria-labelledby="demo-title"><h2 id="demo-title">Это демо-версия</h2>' +
      '<p class="card-text">Оплаты ненастоящие: деньги не списываются. Даты мероприятий, часть цен и товары в маркете условные.</p>' +
      '<button class="btn btn-ghost" type="button" data-action="reset">Сбросить демо и снова стать гостем</button></section>';
  }

  function viewMissing() {
    return pageHead('Такой страницы нет', '') + '<a class="btn btn-primary" href="#/">Вернуться к событиям</a>';
  }

  /* ---------- маршруты ---------- */

  var ROUTES = {
    events: { tab: 'events', title: 'События', view: viewEvents },
    event: { tab: 'events', title: 'Мероприятие', view: viewEvent, parent: '#/' },
    community: { tab: 'community', title: 'Сообщество', view: viewCommunity },
    market: { tab: 'market', title: 'Маркет', view: viewMarket },
    product: { tab: 'market', title: 'Товар', view: viewProduct, parent: '#/market' },
    knowledge: { tab: 'knowledge', title: 'База знаний', view: viewKnowledge },
    article: { tab: 'knowledge', title: 'Материал', view: viewArticle, parent: '#/knowledge' },
    profile: { tab: 'profile', title: 'Профиль', view: viewProfile },
    tariffs: { tab: 'profile', title: 'Тарифы', view: viewTariffs, parent: '#/profile' }
  };

  function currentRoute() {
    // Telegram при запуске дописывает в адрес свои данные (#tgWebAppData=…).
    // Адреса экранов приложения всегда начинаются с «#/», всё остальное — главный экран.
    var hash = window.location.hash;
    var parts = (hash.indexOf('#/') === 0 ? hash.slice(2) : '').split('/');
    var name = parts[0] || 'events';
    return { name: name, id: parts[1] || '', def: ROUTES[name] || null };
  }

  function render(moveFocus) {
    var r = currentRoute();
    var def = r.def || { tab: '', title: 'Не найдено', view: viewMissing };
    main.innerHTML = def.view(r.id);
    document.title = def.title + ' — PRO Neuro (демо)';

    var tabs = document.querySelectorAll('.tab');
    for (var i = 0; i < tabs.length; i++) {
      if (tabs[i].getAttribute('data-tab') === def.tab) tabs[i].setAttribute('aria-current', 'page');
      else tabs[i].removeAttribute('aria-current');
    }

    var level = Core.levelOf(state);
    var tier = Core.tierByLevel(level);
    statusLink.textContent = tier ? tier.name : 'Гость';
    statusLink.setAttribute('href', tier ? '#/profile' : '#/tariffs');
    statusLink.setAttribute('aria-label', tier ? 'Ваш тариф: ' + tier.name + '. Открыть профиль' : 'Вы гость. Выбрать тариф');
    statusLink.classList.toggle('is-member', !!tier);

    if (tg && tg.BackButton) {
      if (def.parent) tg.BackButton.show(); else tg.BackButton.hide();
    }

    if (moveFocus) {
      window.scrollTo(0, 0);
      main.focus({ preventScroll: true });
    }
  }

  /* ---------- оплата-заглушка ---------- */

  function describe(kind, id) {
    if (kind === 'tier') {
      var t = Core.tierById(id);
      return t && {
        kind: kind, item: t, title: 'Подписка «' + t.name + '»', note: 'Первый месяц', sum: t.rub,
        done: 'Подписка оформлена',
        doneText: 'Тариф «' + t.name + '» уже действует. Цены на события пересчитаны.',
        next: { href: '#/', label: 'Открыть события' }
      };
    }
    if (kind === 'ticket') {
      var e = Data.byId(Data.events, id);
      return e && {
        kind: kind, item: e, title: e.title, note: when(e.date), sum: Core.priceFor(e, state).price,
        done: 'Билет куплен',
        doneText: 'Он лежит в профиле, в разделе «Мои билеты».',
        next: { href: '#/profile', label: 'Открыть билет' }
      };
    }
    if (kind === 'product') {
      var p = Data.byId(Data.products, id);
      return p && {
        kind: kind, item: p, title: p.title, note: p.author, sum: p.price,
        done: 'Заказ оформлен',
        doneText: 'Автор свяжется с вами. Заказ записан в профиле, в разделе «Мои покупки».',
        next: { href: '#/profile', label: 'Открыть покупки' }
      };
    }
    return null;
  }

  function payView(step) {
    var p = pending;
    if (step === 'done') {
      return '<div class="pay-done" data-pay-step="done"><span class="done-mark">' + Art.icons.check + '</span>' +
        '<h2 id="pay-title">' + esc(p.done) + '</h2><p>' + esc(p.doneText) + '</p>' +
        '<a class="btn btn-primary" href="' + p.next.href + '" data-action="pay-close">' + esc(p.next.label) + '</a>' +
        '<button class="btn btn-ghost" type="button" data-action="pay-close">Готово</button></div>';
    }
    var busy = step === 'busy';
    return '<div data-pay-step="' + step + '"><h2 id="pay-title">Оплата</h2>' +
      '<p class="demo-note" data-demo-note><strong>Это демо.</strong> Деньги не списываются, карта не нужна.</p>' +
      '<dl class="bill"><div><dt>' + esc(p.title) + '</dt><dd>' + esc(p.note) + '</dd></div>' +
      '<div class="bill-sum"><dt>К оплате</dt><dd>' + rub(p.sum) + '</dd></div></dl>' +
      '<button class="btn btn-primary" type="button" data-action="pay-confirm"' + (busy ? ' disabled' : '') + '>' +
      (busy ? 'Проводим оплату…' : 'Оплатить ' + rub(p.sum)) + '</button>' +
      '<button class="btn btn-ghost" type="button" data-action="pay-close"' + (busy ? ' disabled' : '') + '>Отмена</button></div>';
  }

  function openPay(kind, id) {
    pending = describe(kind, id);
    if (!pending) return;
    payBody.innerHTML = payView('confirm');
    payDialog.showModal();
  }

  function confirmPay() {
    if (!pending) return;
    payBody.innerHTML = payView('busy');
    setTimeout(function () {
      if (!pending) return;
      if (pending.kind === 'tier') commit(Core.subscribe(state, pending.item.id));
      if (pending.kind === 'ticket') commit(Core.buyTicket(state, pending.item));
      if (pending.kind === 'product') commit(Core.buyProduct(state, pending.item));
      if (tg && tg.HapticFeedback) tg.HapticFeedback.notificationOccurred('success');
      render(false);
      payBody.innerHTML = payView('done');
      var first = payBody.querySelector('.btn');
      if (first) first.focus();
    }, 700);
  }

  function closePay() {
    pending = null;
    if (payDialog.open) payDialog.close();
  }

  /* ---------- действия ---------- */

  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-action]');
    if (!el) return;
    var action = el.getAttribute('data-action');
    var id = el.getAttribute('data-id');

    if (action === 'pay') openPay(el.getAttribute('data-kind'), id);
    else if (action === 'pay-confirm') confirmPay();
    else if (action === 'pay-close') closePay();
    else if (action === 'group') {
      var was = Core.isJoined(state, id);
      commit(Core.toggleGroup(state, id, Data.GROUP_LEVEL));
      var g = Data.byId(Data.groups, id);
      render(false);
      toast(was ? 'Вы вышли: ' + g.title : 'Вы вступили: ' + g.title);
      var again = main.querySelector('[data-action="group"][data-id="' + id + '"]');
      if (again) again.focus();
    } else if (action === 'request') {
      var level = Data.BUSINESS_LEVEL;
      commit(Core.addRequest(state, id, level));
      render(false);
      toast('Заявка отправлена');
    } else if (action === 'toc') {
      var title = document.getElementById('sec-' + id + '-title');
      if (title) {
        title.scrollIntoView({ block: 'start' });
        title.focus({ preventScroll: true });
      }
    } else if (action === 'demo-video') {
      toast('В демо видео не подключено');
    } else if (action === 'reset') {
      commit(Core.emptyState());
      render(false);
      toast('Демо сброшено. Вы снова гость');
    }
  });

  /* Поиск: обновляем только список, чтобы курсор оставался в поле. */
  document.addEventListener('input', function (ev) {
    if (ev.target.id !== 'kb-q') return;
    kbQuery = ev.target.value;
    var box = document.getElementById('kb-results');
    var toc = document.getElementById('kb-toc');
    if (box) box.innerHTML = kbResults();
    if (toc) toc.hidden = !!kbQuery.trim();
  });

  document.addEventListener('submit', function (ev) {
    var form = ev.target;
    if (form.hasAttribute('data-search')) { ev.preventDefault(); return; }
    if (!form.hasAttribute('data-comment-form')) return;
    ev.preventDefault();
    var id = form.getAttribute('data-id');
    var k = Data.byId(Data.knowledge, id);
    var before = Core.commentsFor(state, id).length;
    commit(Core.addComment(state, id, form.elements.text.value, userName || 'Вы', k.level, new Date().toISOString()));
    if (Core.commentsFor(state, id).length === before) return;
    render(false);
    toast('Комментарий добавлен');
    var field = document.getElementById('c-text');
    if (field) field.focus();
  });

  payDialog.addEventListener('close', function () { pending = null; });
  payDialog.addEventListener('click', function (ev) {
    if (ev.target === payDialog) closePay();
  });

  window.addEventListener('hashchange', function () {
    closePay();
    render(true);
  });

  /* ---------- значки в нижнем меню ---------- */

  var slots = document.querySelectorAll('[data-icon]');
  for (var i = 0; i < slots.length; i++) {
    slots[i].innerHTML = Art.icons[slots[i].getAttribute('data-icon')] || '';
  }

  /* ---------- Telegram ---------- */

  function initTelegram() {
    var app = window.Telegram && window.Telegram.WebApp;
    if (!app || !app.initData) return;   // открыто в обычном браузере
    tg = app;
    tg.ready();
    tg.expand();
    try {
      tg.setHeaderColor('#0c0818');
      tg.setBackgroundColor('#0c0818');
    } catch (e) { /* старая версия Telegram */ }
    var u = tg.initDataUnsafe && tg.initDataUnsafe.user;
    if (u && u.first_name) userName = u.first_name;
    if (tg.BackButton) {
      tg.BackButton.onClick(function () {
        var r = currentRoute();
        window.location.hash = (r.def && r.def.parent) || '#/';
      });
    }
    document.documentElement.classList.add('in-telegram');
    render(false);
  }

  var sdk = document.createElement('script');
  sdk.src = 'https://telegram.org/js/telegram-web-app.js';
  sdk.async = true;
  sdk.onload = initTelegram;
  document.head.appendChild(sdk);

  render(false);
})();
