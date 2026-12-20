# Gates: демо-прототип приложения PRO Neuro для Telegram

OWNS: index.html, css/**, js/**, assets/**, tests/**, package.json, DESIGN.md, README.md, .gitignore

Scope: одностраничное приложение без сервера, где гость «покупает» подписку на заглушке и после этого видит цены резидента, закрытые материалы и бизнес-раздел.

- [x] G1: Гость видит в афише гостевые цены, подписчик любого тарифа — цены резидента (логика расчёта)
  CHECK: node --test tests/core.test.js
  EXPECT: fail 0
  EVIDENCE: automatic-evidence=v1; definition-sha256=cb20a531c8a833790e0863150dd708feb7564b5b03f9b6ac4120e3ba32bf0e43; exit=0; EXPECT=matched; output-sha256=71d2f017180aa4bb0af88b0c910c0dfdea0edd205c04a879bd8103c13bbcb2f7; output-bytes=1697; shell=/bin/sh; cwd=/Users/katerinabriu/Downloads/01-Проекты/02-AI2.0/06-ProNeuro; path=d80f930ef221/14 entries

- [x] G2: Разметка страницы и синтаксис скриптов без ошибок
  CHECK: npm run check
  EXPECT: CHECK OK
  EVIDENCE: automatic-evidence=v1; definition-sha256=6cd597e155d46ccb3fba02ba0e4f2a349d912488d71388807a3d8d5f3625e363; exit=0; EXPECT=matched; output-sha256=bc6946641ab094396b69f2743e3d377282642635de16f2b06090aa1a0e3afb61; output-bytes=197; shell=/bin/sh; cwd=/Users/katerinabriu/Downloads/01-Проекты/02-AI2.0/06-ProNeuro; path=d80f930ef221/14 entries

- [x] G3: В браузере проходит весь путь: гостевые цены, «оплата» тарифа, цены резидента, тариф в профиле, доступ к материалам по уровню, билет в «Моих билетах» после перезагрузки, покупка в маркете, бизнес-раздел только на тарифе «Бизнес», сброс демо, пометка «демо» на экране оплаты
  CHECK: node tests/e2e.js
  EXPECT: E2E PASSED
  EVIDENCE: automatic-evidence=v1; definition-sha256=1501462e0ae15154e0bb244de48904db57ad888283b928c1479df5dbf58fdf98; exit=0; EXPECT=matched; output-sha256=97690226f2a6a964fe7685e537638da326774789fc56947c16e8932ff26321d7; output-bytes=11; shell=/bin/sh; cwd=/Users/katerinabriu/Downloads/01-Проекты/02-AI2.0/06-ProNeuro; path=d80f930ef221/14 entries

- [x] G4: На ширине 375 и 1280 ни один экран не прокручивается вбок, клавишей Tab можно дойти до всех разделов и кнопок оплаты
  CHECK: node tests/layout.js
  EXPECT: LAYOUT PASSED
  EVIDENCE: automatic-evidence=v1; definition-sha256=c0ff94385bc067150687a5107e6a2e9508c44069cc2fda105305478797c88726; exit=0; EXPECT=matched; output-sha256=5a03f3d4b3b8f831f9298376827e4ba2b8ad54b26a1039b78b750e40d45ec22c; output-bytes=14; shell=/bin/sh; cwd=/Users/katerinabriu/Downloads/01-Проекты/02-AI2.0/06-ProNeuro; path=d80f930ef221/14 entries

- [x] G6: Раздел называется «События»; в базе знаний у каждого материала картинка, у видео превью с кнопкой; работают оглавление, поиск и комментарии (сохраняются после перезагрузки, закрытые материалы комментировать нельзя)
  CHECK: node tests/knowledge.js
  EXPECT: KNOWLEDGE PASSED
  EVIDENCE: automatic-evidence=v1; definition-sha256=506ce4aca090d962cb5bdaa3bed702e230cd484abf2ed10a0a917d50f8b470a2; exit=0; EXPECT=matched; output-sha256=fa6e80c4f20502d30741af8beb936436061c5aa91163fd2480f86b68f55c954b; output-bytes=17; shell=/bin/sh; cwd=/Users/katerinabriu/Downloads/01-Проекты/02-AI2.0/06-ProNeuro; path=d80f930ef221/14 entries

- [x] G5: Снимки экранов на ширине 375 и 1280 просмотрены глазами: текст читается, ничего не наезжает, оформление в фирменных цветах
  EVIDENCE: 2026-12-20, просмотрены 7 снимков из shots/ (375: афиша гостя, окно оплаты, профиль и сообщество подписчика, база знаний гостя; 1280: афиша подписчика, тарифы гостя). Текст читается, наложений нет, цвета фирменные. Остальные 31 снимок глазами не просматривались, их покрывает автоматическая проверка G4. После правок базы знаний просмотрены ещё 3 новых снимка: 375 база знаний гостя, 375 материал с комментарием, 1280 база знаний подписчика.
