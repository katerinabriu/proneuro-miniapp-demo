'use strict';
/* Проходит в браузере весь демо-сценарий: гость → подписка → билет → маркет → бизнес → сброс. */
const assert = require('node:assert/strict');
const { start } = require('./browser.js');
const Data = require('../js/data.js');
const Core = require('../js/core.js');

const digits = (s) => Number(String(s).replace(/[^\d]/g, ''));

async function prices(page) {
  return page.$$eval('[data-event] [data-price]', (els) => els.map((e) => Number(e.getAttribute('data-price'))));
}

async function pay(page, buttonSelector) {
  await page.click(buttonSelector);
  await page.waitForSelector('#pay[open] [data-pay-step="confirm"]');
  const note = await page.textContent('#pay [data-demo-note]');
  assert.match(note, /демо/i, 'на экране оплаты нет пометки «демо»');
  assert.match(note, /не списываются/, 'нет слов о том, что деньги не списываются');
  const sum = digits(await page.textContent('#pay .bill-sum dd'));
  await page.click('#pay [data-action="pay-confirm"]');
  await page.waitForSelector('#pay [data-pay-step="done"]');
  await page.click('#pay button[data-action="pay-close"]');
  await page.waitForSelector('#pay:not([open])', { state: 'attached' });
  return sum;
}

(async () => {
  const app = await start({ width: 375, height: 800 });
  const { page, go } = app;
  try {
    // 1. Гость видит гостевые цены
    assert.equal((await page.textContent('#status')).trim(), 'Гость');
    assert.deepEqual(await prices(page), Data.events.map((e) => e.guest), 'гость видит не гостевые цены');

    // 3а. Гостю закрытые материалы не открываются, открытые открываются
    for (const k of Data.knowledge) {
      await go('#/article/' + k.id);
      const body = await page.$('[data-article-body]');
      assert.equal(!!body, k.level === 0, 'гость и материал ' + k.id);
    }
    // 5а. Гость не видит действий бизнес-раздела
    await go('#/community');
    assert.equal(await page.$$eval('[data-action="request"]', (e) => e.length), 0);
    assert.equal(await page.$$eval('[data-action="group"]', (e) => e.length), 0);

    // 2. «Оплата» базового тарифа меняет цены и профиль
    await go('#/tariffs');
    const paid = await pay(page, '[data-tier="base"] [data-action="pay"]');
    assert.equal(paid, Core.tierById('base').rub);
    await go('#/');
    assert.deepEqual(await prices(page), Data.events.map((e) => e.member), 'после подписки цены не стали резидентскими');
    assert.equal(await page.$$eval('[data-event] .was', (e) => e.length), Data.events.length, 'нет зачёркнутых гостевых цен');
    await go('#/profile');
    assert.ok(await page.$('[data-plan="base"]'), 'в профиле не виден тариф');
    assert.equal((await page.textContent('#status')).trim(), 'Базовый');

    // 3б. Базовый открывает уровень 1, но не 2
    for (const k of Data.knowledge) {
      await go('#/article/' + k.id);
      assert.equal(!!(await page.$('[data-article-body]')), k.level <= 1, 'базовый и материал ' + k.id);
    }
    await go('#/community');
    assert.equal(await page.$$eval('[data-action="group"]', (e) => e.length), 0, 'базовый не должен вступать в кластеры');

    // 4. Билет по цене резидента лежит в профиле и после перезагрузки
    const ev = Data.events[1];
    await go('#/event/' + ev.id);
    const ticketSum = await pay(page, '[data-action="pay"][data-kind="ticket"]');
    assert.equal(ticketSum, ev.member, 'билет продан не по цене резидента');
    await page.reload();
    await go('#/profile');
    assert.ok(await page.$('[data-ticket="' + ev.id + '"]'), 'билет пропал после перезагрузки');
    assert.ok(await page.$('[data-plan="base"]'), 'тариф пропал после перезагрузки');

    // 3в. Расширенный открывает все материалы и кластеры, но не бизнес-раздел
    await go('#/tariffs');
    await pay(page, '[data-tier="plus"] [data-action="pay"]');
    for (const k of Data.knowledge) {
      await go('#/article/' + k.id);
      assert.ok(await page.$('[data-article-body]'), 'расширенный и материал ' + k.id);
    }
    await go('#/community');
    await page.click('[data-action="group"][data-id="science"]');
    assert.equal(await page.getAttribute('[data-action="group"][data-id="science"]', 'aria-pressed'), 'true');
    assert.equal(await page.$$eval('[data-action="request"]', (e) => e.length), 0, 'бизнес-раздел открыт не тому тарифу');
    await go('#/market');
    assert.equal(await page.$$eval('[data-action="request"]', (e) => e.length), 0, 'размещение в маркете открыто не тому тарифу');

    // 5. Покупка в маркете
    const pr = Data.products[0];
    await go('#/product/' + pr.id);
    assert.equal(await pay(page, '[data-action="pay"][data-kind="product"]'), pr.price);
    await go('#/profile');
    assert.ok(await page.$('[data-order="' + pr.id + '"]'), 'покупка не появилась в профиле');

    // 5б. Бизнес-раздел открывается на тарифе «Бизнес»
    await go('#/tariffs');
    await pay(page, '[data-tier="business"] [data-action="pay"]');
    await go('#/community');
    assert.equal(await page.$$eval('[data-action="request"]', (e) => e.length), Data.businessDesk.length);
    await page.click('[data-action="request"][data-id="invest"]');
    assert.match(await page.textContent('[data-desk="invest"]'), /Заявка отправлена/);
    await go('#/market');
    assert.ok(await page.$('[data-action="request"][data-id="listing"]'), 'нет кнопки размещения в маркете');

    // 6. Сброс возвращает гостя
    await go('#/profile');
    await page.click('[data-action="reset"]');
    assert.ok(await page.$('[data-plan="none"]'));
    assert.equal(await page.$$eval('[data-ticket]', (e) => e.length), 0);
    await go('#/');
    assert.deepEqual(await prices(page), Data.events.map((e) => e.guest), 'после сброса цены не гостевые');
    assert.equal((await page.textContent('#status')).trim(), 'Гость');

    assert.deepEqual(app.errors, [], 'ошибки скриптов на странице');
    console.log('E2E PASSED');
  } finally {
    await app.stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
