'use strict';
/* Ширина 375 и 1280: нет прокрутки вбок, клавишей Tab доступны разделы и оплата.
   С ключом --shots сохраняет снимки экранов в папку, переданную следом. */
const assert = require('node:assert/strict');
const path = require('node:path');
const { start } = require('./browser.js');
const Core = require('../js/core.js');
const Data = require('../js/data.js');

const shotsAt = process.argv.indexOf('--shots');
const shotsDir = shotsAt !== -1 ? process.argv[shotsAt + 1] : null;

const ROUTES = [
  ['events', '#/'], ['event', '#/event/' + Data.events[0].id], ['community', '#/community'],
  ['market', '#/market'], ['product', '#/product/' + Data.products[0].id],
  ['knowledge', '#/knowledge'], ['article', '#/article/' + Data.knowledge[0].id], ['article-locked', '#/article/' + Data.knowledge[2].id],
  ['tariffs', '#/tariffs'], ['profile', '#/profile']
];

async function overflow(page) {
  return page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const bad = [];
    document.querySelectorAll('body *').forEach((el) => {
      // Фигуры внутри рисунка обрезаются его рамкой, поэтому меряем сам рисунок, а не их
      if (el.ownerSVGElement) return;
      const r = el.getBoundingClientRect();
      if (r.width && (r.right > w + 1 || r.left < -1)) bad.push(el.tagName + '.' + (el.getAttribute('class') || ''));
    });
    return { scroll: document.documentElement.scrollWidth - w, bad: bad.slice(0, 5) };
  });
}

async function tabStops(page, limit) {
  await page.evaluate(() => { document.activeElement.blur(); window.scrollTo(0, 0); });
  const seen = [];
  for (let i = 0; i < limit; i++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body) return null;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        key: (el.getAttribute('href') || '') + '|' + (el.getAttribute('data-action') || '') + '|' + (el.getAttribute('data-id') || ''),
        visible: r.width > 0 && r.height > 0,
        outlined: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2
      };
    });
    if (info) seen.push(info);
  }
  return seen;
}

(async () => {
  for (const width of [375, 1280]) {
    const app = await start({ width, height: 800 });
    const { page, go } = app;
    try {
      for (const mode of ['guest', 'member']) {
        if (mode === 'member') {
          // Состояние подписчика с билетом и покупкой — самые длинные экраны
          let s = Core.subscribe(Core.emptyState(), 'business');
          s = Core.buyTicket(s, Data.events[0]);
          s = Core.buyTicket(s, Data.events[4]);
          s = Core.buyProduct(s, Data.products[3]);
          s = Core.toggleGroup(s, 'tours', Data.GROUP_LEVEL);
          s = Core.addComment(s, Data.knowledge[0].id, 'Посмотрела запись. Про сон и утренний свет — самое полезное, уже пробую.', 'Катерина', 0, '2026-12-20T09:00:00Z');
          await page.evaluate(([k, v]) => localStorage.setItem(k, v), [Core.STORAGE_KEY, JSON.stringify(s)]);
          await page.reload();
        }
        for (const [name, hash] of ROUTES) {
          await go(hash);
          const o = await overflow(page);
          assert.ok(o.scroll <= 0 && o.bad.length === 0, `${width}px, ${mode}, ${name}: вылезает за край ${JSON.stringify(o)}`);
          if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `${width}-${mode}-${name}.png`), fullPage: true });
        }
      }

      // Окно оплаты тоже не должно вылезать
      await go('#/tariffs');
      await page.click('[data-tier="base"] [data-action="pay"]');
      await page.waitForSelector('#pay[open]');
      const o = await overflow(page);
      assert.ok(o.scroll <= 0 && o.bad.length === 0, `${width}px, окно оплаты: ${JSON.stringify(o)}`);
      if (shotsDir) await page.screenshot({ path: path.join(shotsDir, `${width}-pay.png`) });

      // Tab внутри окна оплаты: обе кнопки достижимы, фокус не уходит под окно
      const inPay = await tabStops(page, 4);
      const payKeys = new Set(inPay.map((x) => x.key));
      assert.ok(payKeys.has('|pay-confirm|') && payKeys.has('|pay-close|'), 'Tab не доходит до кнопок оплаты');
      assert.ok(inPay.every((x) => x.key.includes('pay-')), 'фокус ушёл из окна оплаты на страницу');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#pay:not([open])', { state: 'attached' });

      // Tab на странице тарифов: все пять разделов, кнопки тарифов, видимая рамка фокуса
      await page.evaluate(([k]) => localStorage.removeItem(k), [Core.STORAGE_KEY]);
      await page.reload();
      await go('#/tariffs');
      const stops = await tabStops(page, 14);
      const keys = stops.map((x) => x.key);
      for (const href of ['#/', '#/community', '#/market', '#/knowledge', '#/profile']) {
        assert.ok(keys.includes(href + '||'), `${width}px: Tab не доходит до раздела ${href}`);
      }
      for (const t of Core.TIERS) {
        assert.ok(keys.includes('|pay|' + t.id), `${width}px: Tab не доходит до кнопки тарифа ${t.id}`);
      }
      assert.ok(stops.every((x) => x.visible && x.outlined), `${width}px: у элемента в фокусе нет видимой рамки`);

      assert.deepEqual(app.errors, [], 'ошибки скриптов на странице');
    } finally {
      await app.stop();
    }
  }
  console.log('LAYOUT PASSED');
})().catch((e) => { console.error(e); process.exit(1); });
