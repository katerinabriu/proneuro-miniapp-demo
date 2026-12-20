/* Отрисованная графика: обложки в духе логотипа канала (сиреневые линии,
   светящиеся бирюзовые узлы на фиолетовом), значки разделов и рисунок билета. */
(function (root) {
  'use strict';

  function rng(seed) {
    var s = (seed * 9301 + 49297) % 233280;
    return function () {
      s = (s * 9301 + 49297) % 233280;
      return s / 233280;
    };
  }

  var PALETTES = [
    ['#5b21e6', '#2a0f7a'],
    ['#6a35ff', '#1b0b4d'],
    ['#4a1fd0', '#120733'],
    ['#7a3cff', '#2c1080']
  ];

  /* Обложка 320×180: созвездие узлов, соединённых пунктиром. */
  function cover(seed) {
    var r = rng(seed);
    var pal = PALETTES[seed % PALETTES.length];
    var n = 5 + Math.floor(r() * 3);
    var pts = [];
    for (var i = 0; i < n; i++) {
      pts.push([
        Math.round(30 + (260 * (i + 0.5)) / n + (r() - 0.5) * 30),
        Math.round(30 + r() * 120)
      ]);
    }
    var path = pts.map(function (p, i) { return (i ? 'L' : 'M') + p[0] + ' ' + p[1]; }).join(' ');
    var arcs = '';
    for (var k = 0; k < 3; k++) {
      var cx = Math.round(r() * 320), cy = Math.round(r() * 180), rad = Math.round(50 + r() * 70);
      arcs += '<circle cx="' + cx + '" cy="' + cy + '" r="' + rad + '" fill="none" stroke="#c9b6ff" stroke-opacity=".16" stroke-width="5"/>';
    }
    var nodes = pts.map(function (p) {
      return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="15" fill="#35e0f0" fill-opacity=".22"/>' +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="8" fill="#35e0f0" fill-opacity=".55"/>' +
        '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.5" fill="#fff"/>';
    }).join('');
    var id = 'g' + seed;
    return '<svg class="cover" viewBox="0 0 320 180" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">' +
      '<defs><linearGradient id="' + id + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="' + pal[0] + '"/><stop offset="1" stop-color="' + pal[1] + '"/></linearGradient></defs>' +
      '<rect width="320" height="180" fill="url(#' + id + ')"/>' + arcs +
      '<path d="' + path + '" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="2" stroke-dasharray="7 6" stroke-linecap="round"/>' +
      nodes + '</svg>';
  }

  function icon(body) {
    return '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">' + body + '</svg>';
  }

  var icons = {
    events: icon('<rect x="3.5" y="5" width="17" height="15" rx="3"/><path d="M8 3v4M16 3v4M3.5 10h17"/><circle cx="12" cy="15" r="1.6" fill="currentColor" stroke="none"/>'),
    community: icon('<circle cx="6" cy="7" r="2.3"/><circle cx="18" cy="7" r="2.3"/><circle cx="12" cy="17" r="2.3"/><path d="M8 8.2l2.8 6.6M16 8.2l-2.8 6.6M8.3 7h7.4" stroke-dasharray="2.2 2.2"/>'),
    market: icon('<path d="M4 8h16l-1.2 10.2a2 2 0 0 1-2 1.8H7.2a2 2 0 0 1-2-1.8L4 8z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>'),
    knowledge: icon('<path d="M4 5.5c2.7-1 5.3-1 8 .7 2.7-1.7 5.3-1.7 8-.7v13c-2.7-1-5.3-1-8 .7-2.7-1.7-5.3-1.7-8-.7v-13z"/><path d="M12 6.2v13"/>'),
    profile: icon('<circle cx="12" cy="8.5" r="3.7"/><path d="M4.5 20c1-3.6 4-5.4 7.5-5.4s6.500 1.800 7.500 5.400"/>'),
    lock: icon('<rect x="5" y="10.500" width="14" height="9.500" rx="2.500"/><path d="M8.500 10.500V8a3.500 3.500 0 0 1 7 0v2.500"/>'),
    check: icon('<path d="M5 12.500l4.500 4.500L19 7.500"/>'),
    back: icon('<path d="M14.500 5.500L8 12l6.500 6.500"/>'),
    shield: icon('<path d="M12 3.500l7 2.600v5.400c0 4.300-2.900 7.400-7 9-4.100-1.600-7-4.700-7-9V6.100l7-2.600z"/><path d="M8.800 12.200l2.300 2.300 4.200-4.400"/>'),
    pin: icon('<path d="M12 21s6.500-5.600 6.500-11a6.500 6.500 0 0 0-13 0c0 5.400 6.500 11 6.500 11z"/><circle cx="12" cy="10" r="2.300"/>'),
    play: '<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8.5 5.6v12.8a1 1 0 0 0 1.5.9l10.4-6.4a1 1 0 0 0 0-1.8L10 4.7a1 1 0 0 0-1.5.9z" fill="currentColor"/></svg>',
    comment: icon('<path d="M5 5.5h14A1.5 1.5 0 0 1 20.5 7v8.5A1.5 1.5 0 0 1 19 17h-6.5L8 20.5V17H5a1.5 1.5 0 0 1-1.5-1.5V7A1.5 1.5 0 0 1 5 5.5z"/>'),
    search: icon('<circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/>'),
    clock: icon('<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>')
  };

  /* Рисунок на билете: не настоящий QR-код, а узор из кода билета. */
  function ticketMark(code) {
    var seed = 0;
    for (var i = 0; i < code.length; i++) seed = (seed * 31 + code.charCodeAt(i)) % 100000;
    var r = rng(seed);
    var cells = '';
    var N = 9;
    for (var y = 0; y < N; y++) {
      for (var x = 0; x < N; x++) {
        var corner = (x < 3 && y < 3) || (x > N - 4 && y < 3) || (x < 3 && y > N - 4);
        var on = corner ? !(x % (N - 1) === 1 && y % (N - 1) === 1) && !((x === 1 || x === N - 2) && (y === 1 || y === N - 2)) : r() > 0.5;
        if (corner) on = (x === 1 || x === N - 2) && (y === 1 || y === N - 2) ? true : (x === 0 || x === 2 || x === N - 1 || x === N - 3 || y === 0 || y === 2 || y === N - 1 || y === N - 3);
        if (on) cells += '<rect x="' + x + '" y="' + y + '" width="1" height="1"/>';
      }
    }
    return '<svg class="ticket-mark" viewBox="-1 -1 ' + (N + 2) + ' ' + (N + 2) + '" aria-hidden="true" focusable="false">' +
      '<rect x="-1" y="-1" width="' + (N + 2) + '" height="' + (N + 2) + '" rx="1" fill="#fff"/><g fill="#120733">' + cells + '</g></svg>';
  }

  root.PNArt = { cover: cover, icons: icons, ticketMark: ticketMark };
})(typeof self !== 'undefined' ? self : this);
