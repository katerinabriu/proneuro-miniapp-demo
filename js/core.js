/* Логика демо: тарифы, цены, доступ, состояние. Без обращения к странице,
   поэтому этот файл проверяется отдельно от браузера (tests/core.test.js). */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.PNCore = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  var STORAGE_KEY = 'proneuro-demo-v1';

  var TIERS = [
    {
      id: 'base', level: 1, name: 'Базовый', rub: 420, usd: 5,
      lead: 'Чтобы ходить на мероприятия по цене резидента.',
      perks: [
        'Цены резидента на все мероприятия',
        'Статьи и конспекты в базе знаний'
      ]
    },
    {
      id: 'plus', level: 2, name: 'Расширенный', rub: 1690, usd: 20,
      lead: 'Чтобы учиться по записям и работать в кластерах.',
      perks: [
        'Всё, что есть в базовом',
        'Записи эфиров и закрытых встреч',
        'Вступление в кластеры и клубы'
      ]
    },
    {
      id: 'business', level: 3, name: 'Бизнес', rub: 167000, usd: 2000,
      lead: 'Чтобы развивать свой продукт вместе с сообществом.',
      perks: [
        'Всё, что есть в расширенном',
        'Свои товары и услуги в маркете',
        'Доступ к инвестициям и грантам',
        'Поддержка и подключение к бизнес-направлению'
      ]
    }
  ];

  function tierById(id) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].id === id) return TIERS[i];
    return null;
  }

  function tierByLevel(level) {
    for (var i = 0; i < TIERS.length; i++) if (TIERS[i].level === level) return TIERS[i];
    return null;
  }

  function emptyState() {
    return { tier: null, tickets: [], orders: [], joined: [], requests: [], comments: {}, seq: 0 };
  }

  function clone(state) {
    return JSON.parse(JSON.stringify(state));
  }

  function levelOf(state) {
    var t = state && state.tier ? tierById(state.tier) : null;
    return t ? t.level : 0;
  }

  function canAccess(requiredLevel, state) {
    return levelOf(state) >= (requiredLevel || 0);
  }

  /* Цена мероприятия: гость платит guest, подписчик любого тарифа — member. */
  function priceFor(event, state) {
    var member = levelOf(state) >= 1;
    return {
      isMember: member,
      price: member ? event.member : event.guest,
      guest: event.guest,
      member: event.member
    };
  }

  function formatRub(n) {
    if (n === 0) return 'Бесплатно';
    var s = String(Math.round(n));
    var out = '';
    for (var i = 0; i < s.length; i++) {
      if (i > 0 && (s.length - i) % 3 === 0) out += '\u00A0';
      out += s.charAt(i);
    }
    return out + '\u00A0₽';
  }

  function code(prefix, seq, id) {
    var h = 7;
    var src = id + ':' + seq;
    for (var i = 0; i < src.length; i++) h = (h * 31 + src.charCodeAt(i)) % 1000000;
    var tail = ('000000' + h).slice(-6);
    return prefix + '-' + tail;
  }

  function subscribe(state, tierId) {
    if (!tierById(tierId)) throw new Error('Неизвестный тариф: ' + tierId);
    var next = clone(state);
    next.tier = tierId;
    return next;
  }

  function hasTicket(state, eventId) {
    return state.tickets.some(function (t) { return t.eventId === eventId; });
  }

  function buyTicket(state, event) {
    if (hasTicket(state, event.id)) return state;
    var next = clone(state);
    next.seq += 1;
    next.tickets.push({
      eventId: event.id,
      code: code('PN', next.seq, event.id),
      paid: priceFor(event, state).price
    });
    return next;
  }

  function buyProduct(state, product) {
    var next = clone(state);
    next.seq += 1;
    next.orders.push({
      productId: product.id,
      code: code('ORD', next.seq, product.id),
      paid: product.price
    });
    return next;
  }

  function isJoined(state, groupId) {
    return state.joined.indexOf(groupId) !== -1;
  }

  function toggleGroup(state, groupId, requiredLevel) {
    if (!isJoined(state, groupId) && !canAccess(requiredLevel, state)) return state;
    var next = clone(state);
    var i = next.joined.indexOf(groupId);
    if (i === -1) next.joined.push(groupId); else next.joined.splice(i, 1);
    return next;
  }

  function hasRequest(state, kind) {
    return state.requests.indexOf(kind) !== -1;
  }

  function addRequest(state, kind, requiredLevel) {
    if (!canAccess(requiredLevel, state) || hasRequest(state, kind)) return state;
    var next = clone(state);
    next.requests.push(kind);
    return next;
  }

  function commentsFor(state, id) {
    return (state.comments && state.comments[id]) || [];
  }

  /* Комментировать может тот, кому материал открыт. Пустой текст не сохраняется. */
  function addComment(state, id, text, author, requiredLevel, at) {
    var clean = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
    if (!clean || !canAccess(requiredLevel, state)) return state;
    var next = clone(state);
    if (!next.comments[id]) next.comments[id] = [];
    next.comments[id].push({ text: clean, author: author || 'Вы', at: at || '' });
    return next;
  }

  function plain(s) {
    return String(s).toLowerCase().replace(/ё/g, 'е');
  }

  /* Поиск по базе знаний: каждое слово запроса должно встретиться в названии,
     авторе, формате, рубрике или тексте материала. */
  function search(list, query) {
    var words = plain(query || '').split(/\s+/).filter(Boolean);
    if (!words.length) return list.slice();
    return list.filter(function (k) {
      var hay = plain([k.title, k.author, k.type, k.sectionTitle || '', (k.text || []).join(' ')].join(' '));
      return words.every(function (w) { return hay.indexOf(w) !== -1; });
    });
  }

  function normalize(raw) {
    var base = emptyState();
    if (!raw || typeof raw !== 'object') return base;
    if (tierById(raw.tier)) base.tier = raw.tier;
    ['tickets', 'orders', 'joined', 'requests'].forEach(function (k) {
      if (Array.isArray(raw[k])) base[k] = raw[k];
    });
    if (raw.comments && typeof raw.comments === 'object' && !Array.isArray(raw.comments)) base.comments = raw.comments;
    if (typeof raw.seq === 'number') base.seq = raw.seq;
    return base;
  }

  function load(storage) {
    try {
      return normalize(JSON.parse(storage.getItem(STORAGE_KEY)));
    } catch (e) {
      return emptyState();
    }
  }

  function save(storage, state) {
    try { storage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* хранилище недоступно */ }
  }

  return {
    STORAGE_KEY: STORAGE_KEY,
    TIERS: TIERS,
    tierById: tierById,
    tierByLevel: tierByLevel,
    emptyState: emptyState,
    levelOf: levelOf,
    canAccess: canAccess,
    priceFor: priceFor,
    formatRub: formatRub,
    subscribe: subscribe,
    hasTicket: hasTicket,
    buyTicket: buyTicket,
    buyProduct: buyProduct,
    isJoined: isJoined,
    toggleGroup: toggleGroup,
    hasRequest: hasRequest,
    addRequest: addRequest,
    commentsFor: commentsFor,
    addComment: addComment,
    search: search,
    load: load,
    save: save
  };
});
