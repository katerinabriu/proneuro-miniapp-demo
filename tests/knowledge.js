'use strict';
/* База знаний в браузере: название раздела «События», карточки с картинкой и превью видео,
   оглавление, поиск, комментарии. */
const assert = require('node:assert/strict');
const { start } = require('./browser.js');
const Data = require('../js/data.js');
const Core = require('../js/core.js');

(async () => {
  const app = await start({ width: 375, height: 800 });
  const { page, go } = app;
  try {
    // Запуск из Telegram: в адресе его служебные данные, а открыться должны «События»
    await page.goto(app.base + '#tgWebAppData=query_id%3DAAE%26user%3D%257B%2522id%2522%253A1%257D&tgWebAppVersion=8.0&tgWebAppPlatform=ios');
    assert.equal((await page.textContent('h1')).trim(), 'События', 'при запуске из Telegram открылся не главный экран');
    assert.equal(await page.$$eval('[data-event]', (e) => e.length), Data.events.length);
    await go('#/nothing-here');
    assert.equal((await page.textContent('h1')).trim(), 'Такой страницы нет');
    await page.goto(app.base);

    // «Афиша» переименована в «События»
    assert.equal((await page.textContent('.tab[data-tab="events"] .tab-label')).trim(), 'События');
    assert.equal((await page.textContent('h1')).trim(), 'События');
    for (const hash of ['#/', '#/profile', '#/tariffs', '#/event/' + Data.events[0].id]) {
      await go(hash);
      assert.doesNotMatch(await page.textContent('body'), /афиш/i, 'слово «афиша» осталось на ' + hash);
    }

    // Карточки: у каждого материала картинка, у видео — кнопка воспроизведения
    await go('#/knowledge');
    await page.evaluate(() => Promise.all(Array.from(document.images).map((i) => { i.loading = 'eager'; return i.decode().catch(() => {}); })));
    const cards = await page.$$eval('[data-article]', (els) => els.map((el) => ({
      id: el.getAttribute('data-article'),
      cover: (() => { const i = el.querySelector('img.cover'); return !!i && i.complete && i.naturalWidth > 0 && i.getBoundingClientRect().height > 100; })(),
      play: !!el.querySelector('.play')
    })));
    assert.equal(cards.length, Data.knowledge.length);
    for (const c of cards) {
      const k = Data.byId(Data.knowledge, c.id);
      assert.ok(c.cover, 'нет картинки у ' + c.id);
      assert.equal(c.play, k.media === 'video', 'превью видео у ' + c.id);
    }
    assert.ok(Data.knowledge.some((k) => k.media === 'video'));

    // Оглавление: все рубрики, счётчики совпадают, нажатие переводит к рубрике
    const toc = await page.$$eval('#kb-toc [data-action="toc"]', (els) => els.map((el) => [el.getAttribute('data-id'), Number(el.querySelector('.toc-n').textContent)]));
    assert.deepEqual(toc, Data.sections.map((s) => [s.id, Data.knowledge.filter((k) => k.section === s.id).length]));
    const last = Data.sections[Data.sections.length - 1];
    await page.click('[data-action="toc"][data-id="' + last.id + '"]');
    await page.waitForTimeout(150);
    const pos = await page.evaluate((id) => {
      const el = document.getElementById('sec-' + id + '-title');
      return { top: el.getBoundingClientRect().top, focused: document.activeElement === el, h: window.innerHeight };
    }, last.id);
    assert.ok(pos.focused, 'фокус не перешёл на заголовок рубрики');
    assert.ok(pos.top >= 0 && pos.top < pos.h, 'рубрика не показалась на экране: ' + pos.top);

    // Поиск: список сужается, оглавление прячется, курсор остаётся в поле
    await page.click('#kb-q');
    await page.keyboard.type('художник');
    assert.deepEqual(await page.$$eval('[data-article]', (e) => e.map((x) => x.getAttribute('data-article'))), Core.search(Data.knowledge, 'художник').map((k) => k.id));
    assert.equal(await page.getAttribute('.found', 'data-found'), '1');
    assert.equal(await page.isVisible('#kb-toc'), false, 'оглавление не спряталось при поиске');
    assert.equal(await page.evaluate(() => document.activeElement.id), 'kb-q', 'курсор ушёл из поля поиска');
    await page.fill('#kb-q', 'такогословатутнет');
    assert.equal(await page.$$eval('[data-article]', (e) => e.length), 0);
    assert.match(await page.textContent('.found'), /Ничего не нашлось/);
    await page.fill('#kb-q', '');
    assert.equal(await page.$$eval('[data-article]', (e) => e.length), Data.knowledge.length);
    assert.equal(await page.isVisible('#kb-toc'), true);

    // Страница видео: большое превью. У закрытого материала нет ни превью-кнопки, ни комментариев
    const video = Data.knowledge.find((k) => k.media === 'video' && k.level === 0);
    await go('#/article/' + video.id);
    assert.ok(await page.$('[data-video-preview] .play'), 'нет превью видео на странице материала');
    const closed = Data.knowledge.find((k) => k.level === 2);
    await go('#/article/' + closed.id);
    assert.equal(await page.$('[data-video-preview]'), null);
    assert.equal(await page.$('[data-comment-form]'), null, 'гость может комментировать закрытый материал');

    // Комментарий: добавляется, пустой не добавляется, сохраняется после перезагрузки, виден счётчик на карточке
    const post = Data.knowledge.find((k) => k.level === 0 && !k.media);
    await go('#/article/' + post.id);
    assert.equal(await page.$('[data-comments]'), null);
    await page.fill('#c-text', 'Спасибо, возьму в работу <b>сразу</b>');
    await page.click('[data-comment-form] button[type="submit"]');
    assert.equal(await page.$$eval('[data-comments] .comment', (e) => e.length), 1);
    assert.match(await page.textContent('[data-comments]'), /возьму в работу <b>сразу<\/b>/, 'текст комментария должен показываться как есть');
    assert.equal(await page.$('[data-comments] b'), null, 'разметка из комментария попала на страницу');
    assert.equal(await page.inputValue('#c-text'), '');
    await page.fill('#c-text', '   ');
    await page.click('[data-comment-form] button[type="submit"]');
    assert.equal(await page.$$eval('[data-comments] .comment', (e) => e.length), 1);
    await page.reload();
    assert.equal(await page.$$eval('[data-comments] .comment', (e) => e.length), 1, 'комментарий пропал после перезагрузки');
    await go('#/knowledge');
    assert.equal(await page.getAttribute('[data-article="' + post.id + '"] [data-comment-count]', 'data-comment-count'), '1');

    assert.deepEqual(app.errors, [], 'ошибки скриптов на странице');
    console.log('KNOWLEDGE PASSED');
  } finally {
    await app.stop();
  }
})().catch((e) => { console.error(e); process.exit(1); });
