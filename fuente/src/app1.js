/* Atalaya: main application. */
(function () {
  'use strict';
  var K = klinecharts;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  var uid = function (p) { return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); };
  var TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;

  var I = {
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="6"/><path d="M20 20l-4.5-4.5"/></svg>',
    candle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 3v4M7 15v6M17 3v6M17 17v4"/><rect x="5" y="7" width="4" height="8" fill="currentColor"/><rect x="15" y="9" width="4" height="8"/></svg>',
    ind: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 17l5-6 4 4 8-9"/><path d="M3 21h18"/></svg>',
    code: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16"/></svg>',
    layout: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M12 4v16M3 12h9"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M10 14a4 4 0 005.7 0l3-3a4 4 0 00-5.7-5.7l-1 1"/><path d="M14 10a4 4 0 00-5.7 0l-3 3a4 4 0 005.7 5.7l1-1"/></svg>',
    disk: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 3h11l3 3v15H5z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/></svg>',
    sun: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>',
    side: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/></svg>',
    cursor: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 3l14 8-6 1.5L10 19z"/></svg>',
    line: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20L20 4"/><circle cx="4" cy="20" r="1.6" fill="currentColor"/><circle cx="20" cy="4" r="1.6" fill="currentColor"/></svg>',
    ray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 18L22 6"/><circle cx="4" cy="18" r="1.6" fill="currentColor"/></svg>',
    xline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M1 20L23 4"/></svg>',
    hline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12h20"/></svg>',
    hray: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 12h16"/><circle cx="6" cy="12" r="1.6" fill="currentColor"/></svg>',
    vline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v20"/></svg>',
    pline: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12h13"/><rect x="16" y="9" width="6" height="6" rx="1"/></svg>',
    channel: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 15L15 3M9 21L21 9"/></svg>',
    arrow: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 20L19 5M11 5h8v8"/></svg>',
    fib: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 4h18M3 9h18M3 13h18M3 20h18"/><path d="M5 20L19 4" stroke-dasharray="2 2"/></svg>',
    rect: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="6" width="16" height="12"/></svg>',
    zone: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 8h18M4 15h18"/><path d="M4 8v7" /></svg>',
    circle: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="8"/></svg>',
    tri: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 4l9 16H3z"/></svg>',
    para: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M7 6h14l-4 12H3z"/></svg>',
    wave: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 18l5-10 4 6 5-10 6 12"/></svg>',
    pos: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="4" width="18" height="8" fill="currentColor" fill-opacity=".25"/><rect x="3" y="12" width="18" height="6"/></svg>',
    ruler: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 17L17 3l4 4L7 21z"/><path d="M7 13l2 2M10 10l2 2M13 7l2 2"/></svg>',
    text: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M5 5h14M12 5v15"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 4h16v12H9l-5 4z"/></svg>',
    tagi: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M3 12l5-5h13v10H8z"/></svg>',
    magnet: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3v8a6 6 0 0012 0V3"/><path d="M6 7h4M14 7h4"/></svg>',
    lock: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 018 0v4"/></svg>',
    eye: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/></svg>',
    width: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M3 6h18" stroke-width="1"/><path d="M3 12h18" stroke-width="2"/><path d="M3 18h18" stroke-width="3.5"/></svg>',
    dash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12h4M10 12h4M18 12h4"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/></svg>'
  };

  var TOOL_GROUPS = [
    { id: 'lines', title: 'Líneas', items: [
      ['segment', 'Línea de tendencia', 'line'], ['rayLine', 'Rayo', 'ray'], ['straightLine', 'Línea extendida', 'xline'],
      ['horizontalStraightLine', 'Línea horizontal', 'hline'], ['horizontalRayLine', 'Rayo horizontal', 'hray'], ['verticalStraightLine', 'Línea vertical', 'vline'],
      ['priceLine', 'Línea de precio', 'pline'], ['parallelStraightLine', 'Canal paralelo', 'channel'], ['priceChannelLine', 'Canal de precio', 'channel'], ['arrow', 'Flecha', 'arrow']] },
    { id: 'fib', title: 'Fibonacci y Gann', items: [
      ['fibonacciLine', 'Retroceso de Fibonacci', 'fib'], ['fibonacciExtension', 'Extensión de Fibonacci', 'fib'], ['fibonacciSegment', 'Segmentos de Fibonacci', 'fib'],
      ['fibonacciSpeedResistanceFan', 'Abanico de Fibonacci', 'fib'], ['fibonacciCircle', 'Círculos de Fibonacci', 'circle'], ['fibonacciSpiral', 'Espiral de Fibonacci', 'circle'], ['gannBox', 'Caja de Gann', 'rect']] },
    { id: 'shapes', title: 'Formas y zonas', items: [
      ['rect', 'Rectángulo', 'rect'], ['zona', 'Zona de oferta/demanda (se extiende)', 'zone'], ['circle', 'Círculo', 'circle'], ['triangle', 'Triángulo', 'tri'], ['parallelogram', 'Paralelogramo', 'para']] },
    { id: 'patterns', title: 'Patrones y ondas', items: [
      ['abcd', 'Patrón ABCD', 'wave'], ['xabcd', 'Patrón XABCD (armónico)', 'wave'], ['threeWaves', 'Tres ondas', 'wave'], ['fiveWaves', 'Cinco ondas (Elliott)', 'wave'], ['eightWaves', 'Ocho ondas', 'wave'], ['anyWaves', 'Ondas libres', 'wave']] },
    { id: 'pos', title: 'Posición y medición', items: [
      ['position', 'Posición larga o corta (entrada, objetivo, stop)', 'pos'], ['measure', 'Medir rango de precio', 'ruler']] },
    { id: 'text', title: 'Texto y notas', items: [
      ['texto', 'Texto', 'text'], ['simpleAnnotation', 'Nota con flecha', 'note'], ['simpleTag', 'Etiqueta de precio', 'tagi']] }
  ];
  var TEXT_TOOLS = { texto: 1, simpleAnnotation: 1, simpleTag: 1 };
  var TOOL_NAMES = {};
  TOOL_GROUPS.forEach(function (g) { g.items.forEach(function (it) { TOOL_NAMES[it[0]] = it[1]; }); });

  var INDICATORS = [
    ['MA', 'Medias móviles simples (MA)', true], ['EMA', 'Medias móviles exponenciales (EMA)', true], ['SMA', 'Media móvil suavizada (SMA)', true],
    ['BOLL', 'Bandas de Bollinger', true], ['VWAP', 'VWAP diario', true], ['SUPERTREND', 'Supertrend', true], ['SAR', 'SAR parabólico', true], ['BBI', 'BBI (promedio multiperiodo)', true], ['AVP', 'Precio promedio (AVP)', true],
    ['VOL', 'Volumen', false], ['MACD', 'MACD', false], ['RSI', 'RSI', false], ['ATR', 'ATR (rango verdadero promedio)', false], ['KDJ', 'Estocástico KDJ', false],
    ['CCI', 'CCI', false], ['DMI', 'DMI / ADX', false], ['OBV', 'OBV (balance de volumen)', false], ['WR', 'Williams %R', false], ['MTM', 'Momentum', false], ['ROC', 'ROC (tasa de cambio)', false],
    ['TRIX', 'TRIX', false], ['AO', 'Awesome Oscillator', false], ['BIAS', 'BIAS', false], ['BRAR', 'BRAR', false], ['CR', 'CR', false], ['PSY', 'PSY', false], ['DMA', 'DMA', false], ['VR', 'VR', false], ['EMV', 'EMV', false], ['PVT', 'PVT', false]
  ];
  var MAIN_IND = {}; INDICATORS.forEach(function (x) { if (x[2]) MAIN_IND[x[0]] = 1; });
  var CHART_TYPES = [['candle_solid', 'Velas'], ['candle_stroke', 'Velas huecas'], ['heikin', 'Heikin Ashi'], ['ohlc', 'Barras OHLC'], ['area', 'Línea con área']];
  var TFS = ['1m', '2m', '3m', '5m', '15m', '30m', '1h', '2h', '4h', '12h', '1D', '1W', '1M'];
  var TF_LABEL = { '1m': '1m', '2m': '2m', '3m': '3m', '5m': '5m', '15m': '15m', '30m': '30m', '1h': '1H', '2h': '2H', '4h': '4H', '12h': '12H', '1D': 'D', '1W': 'S', '1M': 'M' };
  var LAYOUTS = [['l1', 1, 'Un chart'], ['l2v', 2, 'Dos lado a lado'], ['l2h', 2, 'Dos arriba y abajo'], ['l3', 3, 'Uno grande y dos'], ['l4', 4, 'Cuatro'], ['l6', 6, 'Seis']];
  var DEFAULT_TFS = ['15m', '1h', '4h', '1D', '5m', '1m'];
  var COLORS = ['#ff5a36', '#2f8cff', '#22b07d', '#f5c542', '#b56cff', '#e6eaec', '#f0454b'];

  /* ---------- Saved state ---------- */
  var KEY = 'atalaya.v1';
  var S = null;
  function defaults() {
    var first = Feeds.isDemo ? 'DEMO:NAS100' : 'HL:xyz:XYZ100';
    return {
      v: 1, layout: 'l1', active: 0, sync: false,
      panes: [{ symbol: first, tf: '15m', type: 'candle_solid', inds: [{ name: 'VOL' }], pine: [] }],
      watch: Feeds.isDemo ? ['DEMO:NAS100', 'DEMO:SPX500', 'DEMO:XAUUSD', 'DEMO:BTCUSD'] : ['HL:xyz:XYZ100', 'HL:xyz:SP500', 'BNF:XAUUSDT', 'BNF:XAGUSDT', 'BN:BTCUSDT', 'BN:ETHUSDT'],
      drawings: {}, notes: [], scripts: Pine.EXAMPLES.map(function (e) { return { id: uid('s'), name: e.name, code: e.code }; }),
      settings: { theme: 'dark', magnet: false, color: '#ff5a36', width: 1, side: true }
    };
  }
  function load() {
    try { var raw = localStorage.getItem(KEY); if (raw) { var s = JSON.parse(raw); if (s && s.v === 1) return Object.assign(defaults(), s); } } catch (e) {}
    return defaults();
  }
  var saveT = null, lastSaved = null;
  function persist() {
    clearTimeout(saveT);
    $('#saveSt').textContent = 'Guardando…';
    saveT = setTimeout(function () {
      try {
        localStorage.setItem(KEY, JSON.stringify(S));
        lastSaved = new Date();
        $('#saveSt').textContent = 'Guardado ' + lastSaved.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + (FileBak.linked() ? ' · archivo' : '');
        FileBak.write();
      } catch (e) {
        $('#saveSt').textContent = 'No se pudo guardar';
        toast('El navegador no dejó guardar: ' + e.message);
      }
    }, 350);
  }

  /* ---------- Pictures of the chart (kept in IndexedDB) ---------- */
  var IDB = (function () {
    var dbp = null;
    function db() {
      if (dbp) return dbp;
      dbp = new Promise(function (res, rej) {
        try {
          var r = indexedDB.open('atalaya', 1);
          r.onupgradeneeded = function () { r.result.createObjectStore('shots'); r.result.createObjectStore('kv'); };
          r.onsuccess = function () { res(r.result); }; r.onerror = function () { rej(r.error); };
        } catch (e) { rej(e); }
      });
      return dbp;
    }
    function op(store, mode, fn) { return db().then(function (d) { return new Promise(function (res, rej) { var t = d.transaction(store, mode), s = t.objectStore(store), r = fn(s); t.oncomplete = function () { res(r && r.result); }; t.onerror = function () { rej(t.error); }; }); }); }
    return {
      put: function (store, k, v) { return op(store, 'readwrite', function (s) { return s.put(v, k); }); },
      get: function (store, k) { return op(store, 'readonly', function (s) { return s.get(k); }); },
      del: function (store, k) { return op(store, 'readwrite', function (s) { return s.delete(k); }); },
      all: function (store) { return db().then(function (d) { return new Promise(function (res) { var out = {}, t = d.transaction(store, 'readonly'), c = t.objectStore(store).openCursor(); c.onsuccess = function () { var cur = c.result; if (cur) { out[cur.key] = cur.value; cur.continue(); } else res(out); }; c.onerror = function () { res(out); }; }); }); }
    };
  })();

  /* ---------- Optional live backup to a file on disk (Chrome and Edge) ---------- */
  var FileBak = (function () {
    var handle = null, ok = false, writing = false, again = false;
    async function init() {
      if (!window.showSaveFilePicker) return;
      try { handle = await IDB.get('kv', 'fileHandle'); if (handle && (await handle.queryPermission({ mode: 'readwrite' })) === 'granted') ok = true; } catch (e) { handle = null; }
    }
    async function write() {
      if (!handle || !ok) return;
      if (writing) { again = true; return; }
      writing = true;
      try { var w = await handle.createWritable(); await w.write(JSON.stringify(S, null, 1)); await w.close(); } catch (e) { ok = false; }
      writing = false;
      if (again) { again = false; write(); }
    }
    return {
      supported: function () { return !!window.showSaveFilePicker; },
      linked: function () { return !!handle && ok; },
      pending: function () { return !!handle && !ok; },
      name: function () { return handle ? handle.name : ''; },
      init: init, write: write,
      link: async function () {
        handle = await window.showSaveFilePicker({ suggestedName: 'atalaya-analisis.json', types: [{ description: 'Respaldo de Atalaya', accept: { 'application/json': ['.json'] } }] });
        ok = true; await IDB.put('kv', 'fileHandle', handle); await write();
      },
      reconnect: async function () { if (!handle) return; ok = (await handle.requestPermission({ mode: 'readwrite' })) === 'granted'; if (ok) write(); },
      unlink: async function () { handle = null; ok = false; await IDB.del('kv', 'fileHandle'); }
    };
  })();

  /* ---------- Small UI helpers ---------- */
  function toast(msg, ms) {
    var t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, ms || 3200);
  }
  var openDlg = null;
  function dialog(title, bodyHTML, footHTML, opts) {
    closeDialog();
    var back = document.createElement('div'); back.className = 'back';
    back.innerHTML = '<div class="dlg' + (opts && opts.wide ? ' wide' : '') + '" role="dialog" aria-label="' + esc(title) + '"><div class="dh"><h3>' + esc(title) + '</h3><button class="btn sm" data-x>Cerrar</button></div><div class="db">' + bodyHTML + '</div>' + (footHTML ? '<div class="df">' + footHTML + '</div>' : '') + '</div>';
    back.addEventListener('mousedown', function (e) { if (e.target === back) closeDialog(); });
    back.querySelector('[data-x]').onclick = closeDialog;
    document.body.appendChild(back); openDlg = back;
    var f = back.querySelector('[autofocus]'); if (f) setTimeout(function () { f.focus(); }, 30);
    return back;
  }
  function closeDialog() { if (openDlg) { openDlg.remove(); openDlg = null; } }
  function ask(title, label, value) {
    return new Promise(function (res) {
      var d = dialog(title, '<label class="field"><span>' + esc(label) + '</span><input type="text" id="askIn" autofocus value="' + esc(value || '') + '"></label>', '<button class="btn" data-c>Cancelar</button><button class="btn pri" data-ok>Aceptar</button>');
      var inp = d.querySelector('#askIn');
      function done(v) { closeDialog(); res(v); }
      d.querySelector('[data-ok]').onclick = function () { done(inp.value); };
      d.querySelector('[data-c]').onclick = function () { done(null); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter') done(inp.value); });
    });
  }
  function confirmBox(title, text, okLabel) {
    return new Promise(function (res) {
      var d = dialog(title, '<p>' + esc(text) + '</p>', '<button class="btn" data-c>Cancelar</button><button class="btn pri" data-ok>' + esc(okLabel || 'Aceptar') + '</button>');
      d.querySelector('[data-ok]').onclick = function () { closeDialog(); res(true); };
      d.querySelector('[data-c]').onclick = function () { closeDialog(); res(false); };
    });
  }
  var fly = null;
  function flyout(anchor, html, onClick) {
    closeFly();
    fly = document.createElement('div'); fly.className = 'fly'; fly.innerHTML = html;
    document.body.appendChild(fly);
    var r = anchor.getBoundingClientRect();
    var left = anchor.closest('nav') ? r.right + 6 : r.left, top = anchor.closest('nav') ? r.top : r.bottom + 4;
    fly.style.left = Math.min(left, innerWidth - fly.offsetWidth - 8) + 'px';
    fly.style.top = Math.max(8, Math.min(top, innerHeight - fly.offsetHeight - 8)) + 'px';
    fly.addEventListener('click', function (e) { var b = e.target.closest('button[data-v]'); if (b) { closeFly(); onClick(b.dataset.v); } });
    setTimeout(function () { document.addEventListener('mousedown', outside); }, 0);
  }
  function outside(e) { if (fly && !fly.contains(e.target)) closeFly(); }
  function closeFly() { if (fly) { fly.remove(); fly = null; document.removeEventListener('mousedown', outside); } }
  function hexA(hex, a) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
    var n = parseInt(m[1], 16); return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function drawStyles(color, width, dashed) {
    var ls = dashed ? 'dashed' : 'solid';
    return {
      line: { color: color, size: width, style: ls, dashedValue: [5, 4] },
      polygon: { color: hexA(color, 0.14), borderColor: color, borderSize: width, borderStyle: ls },
      rect: { color: hexA(color, 0.14), borderColor: color, borderSize: width },
      circle: { color: hexA(color, 0.14), borderColor: color, borderSize: width },
      arc: { color: color, size: width },
      text: { color: color, backgroundColor: hexA(color, 0.0), borderColor: hexA(color, 0) }
    };
  }
  function fmtP(v, p) { return v == null || !isFinite(v) ? '–' : (+v).toLocaleString('en-US', { minimumFractionDigits: p, maximumFractionDigits: p }); }

  /* ---------- Chart look ---------- */
  K.registerLocale('es', { time: 'Hora: ', open: 'A: ', high: 'Máx: ', low: 'Mín: ', close: 'C: ', volume: 'Vol: ', change: 'Cambio: ', turnover: 'Monto: ' });
  function chartStyles(type) {
    var dark = S.settings.theme !== 'light';
    var text = dark ? '#8d989e' : '#5d666b', grid = dark ? '#1b2124' : '#e6e8e3', axis = dark ? '#2a3136' : '#d6dad3';
    var up = dark ? '#22b07d' : '#0f9d6b', dn = dark ? '#f0454b' : '#d9363e';
    return {
      grid: { horizontal: { color: grid }, vertical: { color: grid } },
      candle: {
        type: type === 'heikin' ? 'candle_solid' : (type || 'candle_solid'),
        bar: { upColor: up, downColor: dn, noChangeColor: text, upBorderColor: up, downBorderColor: dn, noChangeBorderColor: text, upWickColor: up, downWickColor: dn, noChangeWickColor: text },
        area: { lineColor: '#ff5a36', lineSize: 2, backgroundColor: [{ offset: 0, color: 'rgba(255,90,54,0.02)' }, { offset: 1, color: 'rgba(255,90,54,0.22)' }] },
        priceMark: { high: { color: text }, low: { color: text }, last: { upColor: up, downColor: dn, noChangeColor: text } },
        tooltip: { showRule: 'always', showType: 'standard', text: { color: text } }
      },
      indicator: { tooltip: { text: { color: text } }, lastValueMark: { show: false } },
      xAxis: { axisLine: { color: axis }, tickLine: { color: axis }, tickText: { color: text } },
      yAxis: { axisLine: { color: axis }, tickLine: { color: axis }, tickText: { color: text } },
      separator: { color: axis },
      crosshair: { horizontal: { line: { color: text }, text: { backgroundColor: dark ? '#2a3136' : '#5d666b' } }, vertical: { line: { color: text }, text: { backgroundColor: dark ? '#2a3136' : '#5d666b' } } },
      overlay: { line: { color: S.settings.color }, point: { color: S.settings.color, borderColor: hexA(S.settings.color, 0.35), activeColor: S.settings.color, activeBorderColor: hexA(S.settings.color, 0.35) }, text: { color: dark ? '#e6eaec' : '#16191b' } }
    };
  }
  function heikin(raw) {
    var out = [], prev = null;
    for (var i = 0; i < raw.length; i++) { var b = haBar(raw[i], prev); out.push(b); prev = b; }
    return out;
  }
  function haBar(k, prev) {
    var c = (k.open + k.high + k.low + k.close) / 4, o = prev ? (prev.open + prev.close) / 2 : (k.open + k.close) / 2;
    return { timestamp: k.timestamp, open: o, high: Math.max(k.high, o, c), low: Math.min(k.low, o, c), close: c, volume: k.volume };
  }
