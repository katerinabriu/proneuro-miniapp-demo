'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const Core = require('../js/core.js');
const Data = require('../js/data.js');

function memoryStorage() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

test('тарифы: 420, 1 690 и 167 000 ₽ за 5, 20 и 2 000 долларов', () => {
  assert.deepEqual(Core.TIERS.map((t) => [t.id, t.rub, t.usd, t.level]), [
    ['base', 420, 5, 1], ['plus', 1690, 20, 2], ['business', 167000, 2000, 3]
  ]);
});

test('гость платит гостевую цену за каждое мероприятие', () => {
  const s = Core.emptyState();
  for (const e of Data.events) {
    const p = Core.priceFor(e, s);
    assert.equal(p.isMember, false);
    assert.equal(p.price, e.guest);
  }
});

test('подписчик любого тарифа платит цену резидента, и она ниже гостевой', () => {
  for (const t of Core.TIERS) {
    const s = Core.subscribe(Core.emptyState(), t.id);
    for (const e of Data.events) {
      const p = Core.priceFor(e, s);
      assert.equal(p.isMember, true);
      assert.equal(p.price, e.member);
      assert.ok(e.member < e.guest, e.id);
    }
  }
});

test('доступ к материалам зависит от уровня тарифа', () => {
  const guest = Core.emptyState();
  const base = Core.subscribe(guest, 'base');
  const plus = Core.subscribe(guest, 'plus');
  const open = (s) => Data.knowledge.filter((k) => Core.canAccess(k.level, s)).length;
  const total = Data.knowledge.length;
  assert.ok(open(guest) > 0 && open(guest) < open(base));
  assert.ok(open(base) < open(plus));
  assert.equal(open(plus), total);
});

test('бизнес-раздел и размещение в маркете открыты только на тарифе «Бизнес»', () => {
  const guest = Core.emptyState();
  for (const id of ['base', 'plus']) {
    const s = Core.subscribe(guest, id);
    assert.equal(Core.canAccess(Data.BUSINESS_LEVEL, s), false);
    assert.equal(Core.addRequest(s, 'invest', Data.BUSINESS_LEVEL).requests.length, 0);
  }
  const biz = Core.subscribe(guest, 'business');
  assert.equal(Core.canAccess(Data.BUSINESS_LEVEL, biz), true);
  const sent = Core.addRequest(biz, 'invest', Data.BUSINESS_LEVEL);
  assert.deepEqual(sent.requests, ['invest']);
  assert.equal(Core.addRequest(sent, 'invest', Data.BUSINESS_LEVEL).requests.length, 1);
});

test('в кластер нельзя вступить без расширенного тарифа', () => {
  const base = Core.subscribe(Core.emptyState(), 'base');
  assert.equal(Core.toggleGroup(base, 'science', Data.GROUP_LEVEL).joined.length, 0);
  const plus = Core.subscribe(base, 'plus');
  const joined = Core.toggleGroup(plus, 'science', Data.GROUP_LEVEL);
  assert.deepEqual(joined.joined, ['science']);
  assert.equal(Core.toggleGroup(joined, 'science', Data.GROUP_LEVEL).joined.length, 0);
});

test('билет покупается один раз и по цене на момент покупки', () => {
  const e = Data.events[0];
  let s = Core.buyTicket(Core.emptyState(), e);
  assert.equal(s.tickets.length, 1);
  assert.equal(s.tickets[0].paid, e.guest);
  s = Core.buyTicket(s, e);
  assert.equal(s.tickets.length, 1);
  const m = Core.buyTicket(Core.subscribe(Core.emptyState(), 'base'), e);
  assert.equal(m.tickets[0].paid, e.member);
});

test('состояние сохраняется, читается обратно и сбрасывается', () => {
  const store = memoryStorage();
  let s = Core.subscribe(Core.emptyState(), 'plus');
  s = Core.buyTicket(s, Data.events[1]);
  s = Core.buyProduct(s, Data.products[0]);
  Core.save(store, s);
  assert.deepEqual(Core.load(store), s);
  Core.save(store, Core.emptyState());
  assert.equal(Core.levelOf(Core.load(store)), 0);
  store.setItem(Core.STORAGE_KEY, '{сломано');
  assert.deepEqual(Core.load(store), Core.emptyState());
});

test('суммы пишутся с пробелами между разрядами', () => {
  assert.equal(Core.formatRub(420), '420\u00A0₽');
  assert.equal(Core.formatRub(1690), '1\u00A0690\u00A0₽');
  assert.equal(Core.formatRub(167000), '167\u00A0000\u00A0₽');
});

test('поиск находит по названию, автору, формату и рубрике, без учёта регистра и «ё»', () => {
  const ids = (q) => Core.search(Data.knowledge, q).map((k) => k.id);
  assert.equal(ids('').length, Data.knowledge.length);
  assert.deepEqual(ids('долголетие'), ['longevity-air']);
  assert.deepEqual(ids('СААКЯН'), ['two-modes']);
  assert.deepEqual(ids('журнал'), ['neuroscope']);
  assert.deepEqual(ids('учеными'), ['neuroscope']);          // в тексте «учёными»
  assert.deepEqual(ids('мышление').sort(), ['energy', 'two-modes']);   // название рубрики
  assert.deepEqual(ids('мозга режима'), ['two-modes']);      // все слова сразу
  assert.deepEqual(ids('такогословатутнет'), []);
});

test('каждый материал лежит в существующей рубрике, пустых рубрик нет', () => {
  const known = Data.sections.map((s) => s.id);
  for (const k of Data.knowledge) assert.ok(known.includes(k.section), k.id);
  for (const s of Data.sections) assert.ok(Data.knowledge.some((k) => k.section === s.id), s.id);
});

test('комментарий сохраняется у материала; пустой и к закрытому материалу — нет', () => {
  const guest = Core.emptyState();
  const open = Data.knowledge.find((k) => k.level === 0);
  const closed = Data.knowledge.find((k) => k.level === 2);
  let s = Core.addComment(guest, open.id, '  Спасибо,\n очень   полезно  ', 'Катя', open.level, '2026-12-20T10:00:00Z');
  assert.deepEqual(Core.commentsFor(s, open.id), [{ text: 'Спасибо, очень полезно', author: 'Катя', at: '2026-12-20T10:00:00Z' }]);
  assert.equal(Core.addComment(s, open.id, '   ', 'Катя', open.level).comments[open.id].length, 1);
  assert.equal(Core.commentsFor(Core.addComment(guest, closed.id, 'текст', 'Катя', closed.level), closed.id).length, 0);
  assert.equal(Core.addComment(guest, open.id, 'я'.repeat(900), '', open.level).comments[open.id][0].text.length, 500);
  const store = memoryStorage();
  Core.save(store, s);
  assert.deepEqual(Core.load(store).comments, s.comments);
});

test('у каждого материала базы знаний есть файл картинки', () => {
  const fs = require('node:fs');
  const path = require('node:path');
  for (const k of Data.knowledge) {
    const file = path.join(__dirname, '..', k.image);
    assert.ok(fs.existsSync(file) && fs.statSync(file).size > 10000, k.image);
  }
});
