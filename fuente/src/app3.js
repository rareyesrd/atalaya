  /* ---------- Application ---------- */
  var panes = [];
  var App = {
    sel: null,
    active: function () { return panes[S.active] || panes[0]; },
    setActive: function (i) {
      if (S.active === i && panes[i] && panes[i].el.classList.contains('active')) return;
      S.active = i; panes.forEach(function (p, j) { p.el.classList.toggle('active', j === i && panes.length > 1); });
      App.header(); renderSide(); persist();
    },
    header: function () {
      var p = App.active(); if (!p) return;
      $('#symTxt').textContent = Feeds.labelFor(p.cfg.symbol);
      Array.prototype.forEach.call($('#tfs').children, function (b) { b.classList.toggle('on', b.dataset.v === p.cfg.tf); });
      var t = CHART_TYPES.filter(function (x) { return x[0] === p.cfg.type; })[0];
      $('#typeBtn').innerHTML = I.candle + '<span>' + esc(t ? t[1] : 'Velas') + '</span>';
    },
    headPrice: function () {},
    select: function (pane, id) { App.sel = { pane: pane, id: id }; showSelBar(); },
    deselect: function () { App.sel = null; var b = $('.selbar'); if (b) b.remove(); },
    syncDrawings: function (from) { panes.forEach(function (p) { if (p !== from && p.cfg.symbol === from.cfg.symbol) p.restoreDrawings(); }); },
    setSymbol: function (id) {
      var targets = S.sync ? panes : [App.active()];
      targets.forEach(function (p) { p.setSymbol(id); });
      App.header(); renderSide();
    }
  };

  function buildGrid() {
    var grid = $('#grid'), L = LAYOUTS.filter(function (l) { return l[0] === S.layout; })[0] || LAYOUTS[0], n = L[1];
    while (S.panes.length < n) {
      var base = S.panes[0];
      S.panes.push({ symbol: base.symbol, tf: DEFAULT_TFS[S.panes.length] || '1h', type: base.type, inds: [{ name: 'VOL' }], pine: [] });
    }
    grid.className = 'grid-' + L[0];
    panes.slice(n).forEach(function (p) { p.destroy(); });
    panes = panes.slice(0, n);
    for (var i = 0; i < n; i++) if (!panes[i]) { var p = new Pane(i, S.panes[i]); panes[i] = p; p.mount(grid); }
    if (S.active >= n) S.active = 0;
    panes.forEach(function (p, j) { p.el.classList.toggle('active', j === S.active && n > 1); });
    App.header();
  }

  /* Header controls */
  function buildHeader() {
    $('#tfs').innerHTML = TFS.map(function (t) { return '<button data-v="' + t + '" title="' + t + '">' + TF_LABEL[t] + '</button>'; }).join('');
    $('#tfs').onclick = function (e) { var b = e.target.closest('button'); if (b) { App.active().setTf(b.dataset.v); App.header(); } };
    $('#symBtn').onclick = function () { openSearch(''); };
    $('#typeBtn').onclick = function (e) {
      flyout(e.currentTarget, CHART_TYPES.map(function (t) { return '<button data-v="' + t[0] + '">' + esc(t[1]) + '</button>'; }).join(''), function (v) { App.active().setType(v); App.header(); });
    };
    $('#indBtn').innerHTML = I.ind + '<span>Indicadores</span>';
    $('#indBtn').onclick = openIndicators;
    $('#pineBtn').innerHTML = I.code + '<span>Pine Script</span>';
    $('#pineBtn').onclick = function () { openPine(); };
    $('#layBtn').innerHTML = I.layout + '<span>Multichart</span>';
    $('#layBtn').onclick = openLayouts;
    $('#syncBtn').innerHTML = I.link;
    $('#syncBtn').classList.toggle('on', S.sync);
    $('#syncBtn').onclick = function () { S.sync = !S.sync; this.classList.toggle('on', S.sync); persist(); toast(S.sync ? 'Cambiar de mercado cambia todos los charts.' : 'Cada chart tiene su propio mercado.'); };
    $('#bakBtn').innerHTML = I.disk + '<span>Respaldo</span>';
    $('#bakBtn').onclick = openBackup;
    $('#themeBtn').innerHTML = I.sun;
    $('#themeBtn').onclick = function () { S.settings.theme = S.settings.theme === 'light' ? 'dark' : 'light'; applyTheme(); persist(); };
    $('#sideBtn').innerHTML = I.side;
    $('#sideBtn').onclick = function () { S.settings.side = !S.settings.side; applySide(); persist(); };
  }
  function applyTheme() { document.documentElement.dataset.theme = S.settings.theme === 'light' ? 'light' : 'dark'; panes.forEach(function (p) { p.theme(); }); }
  function applySide() {
    var app = $('#app'), narrow = innerWidth <= 900;
    app.classList.toggle('noside', !S.settings.side && !narrow);
    app.classList.toggle('side', !!S.settings.side && narrow);
    $('#sideBtn').classList.toggle('on', !!S.settings.side);
    setTimeout(function () { panes.forEach(function (p) { p.chart.resize(); }); }, 30);
  }

  /* Left toolbar */
  function buildTools() {
    var nav = $('#tools'), h = '<button class="tb" data-a="cursor" title="Cursor (Esc cancela el dibujo)">' + I.cursor + '</button><div class="tsep"></div>';
    TOOL_GROUPS.forEach(function (g) { h += '<button class="tb" data-g="' + g.id + '" title="' + esc(g.title) + '">' + I[g.items[0][2]] + '<span class="corner"></span></button>'; });
    h += '<div class="tsep"></div><button class="tb" data-a="magnet" title="Imán: pega los puntos al precio de la vela">' + I.magnet + '</button>';
    h += '<button class="tb" data-a="lock" title="Bloquear todos los dibujos">' + I.lock + '</button>';
    h += '<button class="tb" data-a="hide" title="Ocultar o mostrar los dibujos">' + I.eye + '</button>';
    h += '<button class="tb" data-a="clear" title="Borrar todos los dibujos de este mercado">' + I.trash + '</button>';
    nav.innerHTML = h;
    nav.querySelector('[data-a=magnet]').classList.toggle('on', !!S.settings.magnet);
    nav.querySelector('[data-a=hide]').classList.toggle('on', !!S.settings.hideAll);
    nav.onclick = async function (e) {
      var b = e.target.closest('button'); if (!b) return;
      var p = App.active();
      if (b.dataset.g) {
        var g = TOOL_GROUPS.filter(function (x) { return x.id === b.dataset.g; })[0];
        flyout(b, '<h4>' + esc(g.title) + '</h4>' + g.items.map(function (it) { return '<button data-v="' + it[0] + '">' + I[it[2]] + '<span>' + esc(it[1]) + '</span></button>'; }).join(''), function (v) { useTool(v); });
        return;
      }
      var a = b.dataset.a;
      if (a === 'cursor') { panes.forEach(function (x) { x.restoreDrawings(); }); }
      if (a === 'magnet') { S.settings.magnet = !S.settings.magnet; b.classList.toggle('on', S.settings.magnet); persist(); panes.forEach(function (x) { x.restoreDrawings(); }); toast(S.settings.magnet ? 'Imán activado' : 'Imán desactivado'); }
      if (a === 'lock') {
        var recs = p.recs(), all = recs.length && recs.every(function (r) { return r.lock; });
        recs.forEach(function (r) { r.lock = !all; }); persist(); panes.forEach(function (x) { if (x.cfg.symbol === p.cfg.symbol) x.restoreDrawings(); });
        toast(!all ? 'Dibujos bloqueados' : 'Dibujos desbloqueados');
      }
      if (a === 'hide') { S.settings.hideAll = !S.settings.hideAll; b.classList.toggle('on', S.settings.hideAll); persist(); panes.forEach(function (x) { x.restoreDrawings(); }); }
      if (a === 'clear') {
        var n = p.recs().length; if (!n) { toast('No hay dibujos en este mercado.'); return; }
        if (await confirmBox('Borrar dibujos', 'Se borrarán los ' + n + ' dibujos de ' + Feeds.labelFor(p.cfg.symbol) + ' en todas las temporalidades.', 'Borrar')) {
          S.drawings[p.cfg.symbol] = []; persist(); panes.forEach(function (x) { if (x.cfg.symbol === p.cfg.symbol) x.restoreDrawings(); }); App.deselect();
        }
      }
    };
  }
  async function useTool(name) {
    var p = App.active(), text = null;
    if (TEXT_TOOLS[name]) { text = await ask(TOOL_NAMES[name], 'Escribe el texto y luego haz clic en el chart', ''); if (text == null || !text.trim()) return; }
    p.startTool(name, text);
    toast(TOOL_NAMES[name] + ': haz clic en el chart para colocar los puntos.', 2200);
  }

  /* Floating bar for the selected drawing */
  function showSelBar() {
    var old = $('.selbar'); if (old) old.remove();
    var s = App.sel; if (!s) return;
    var rec = s.pane.findRec(s.id);
    var bar = document.createElement('div'); bar.className = 'selbar';
    bar.innerHTML = COLORS.map(function (c) { return '<button data-c="' + c + '" title="Color"><span class="sw" style="background:' + c + '"></span></button>'; }).join('') +
      '<button data-w title="Grosor">' + I.width + '</button><button data-d title="Línea punteada">' + I.dash + '</button>' +
      (rec && TEXT_TOOLS[rec.name] ? '<button data-t title="Editar texto">' + I.text + '</button>' : '') +
      '<button data-l title="Bloquear">' + I.lock + '</button><button data-x title="Borrar (Supr)">' + I.trash + '</button>';
    bar.addEventListener('mousedown', function (e) { e.stopPropagation(); });
    bar.onclick = function (e) {
      var b = e.target.closest('button'); if (!b || !App.sel) return;
      var p = App.sel.pane, id = App.sel.id, r = p.findRec(id), look = (r && r.look) || { color: S.settings.color, width: S.settings.width, dashed: false };
      if (b.dataset.c) { p.styleRec(id, { color: b.dataset.c }); S.settings.color = b.dataset.c; persist(); }
      if (b.hasAttribute('data-w')) p.styleRec(id, { width: look.width >= 3 ? 1 : look.width + 1 });
      if (b.hasAttribute('data-d')) p.styleRec(id, { dashed: !look.dashed });
      if (b.hasAttribute('data-t')) p.editText(id);
      if (b.hasAttribute('data-l')) toast(p.lockRec(id) ? 'Dibujo bloqueado' : 'Dibujo desbloqueado');
      if (b.hasAttribute('data-x')) { p.chart.removeOverlay({ id: id }); App.deselect(); }
    };
    s.pane.el.appendChild(bar);
  }

  /* ---------- Search ---------- */
  var CATS = [['all', 'Todos'], ['index', 'Índices y acciones'], ['crypto', 'Cripto'], ['perp', 'Futuros perpetuos cripto'], ['metal', 'Metales']];
  function openSearch(initial, forWatch) {
    var cat = 'all', src = 'all';
    var d = dialog(forWatch ? 'Agregar a la lista' : 'Buscar mercado',
      '<input type="search" id="q" autofocus placeholder="NAS100, US100, SPX500, XAUUSD, BTC, TSLA…" value="' + esc(initial) + '">' +
      '<div class="chips" id="cats">' + CATS.map(function (c, i) { return '<button data-v="' + c[0] + '" class="' + (i ? '' : 'on') + '">' + c[1] + '</button>'; }).join('') + '</div>' +
      (Feeds.active().length > 1 ? '<div class="chips" id="srcs"><button data-v="all" class="on">Todas las fuentes</button>' + Feeds.active().map(function (k) { return '<button data-v="' + k + '">' + esc(Feeds.all[k].name) + '</button>'; }).join('') + '</div>' : '') +
      '<div class="res" id="res"><p class="muted">Cargando mercados…</p></div>', '');
    var q = d.querySelector('#q'), res = d.querySelector('#res');
    function pick(id) {
      closeDialog();
      if (forWatch) { if (S.watch.indexOf(id) < 0) S.watch.push(id); persist(); renderSide(); }
      else App.setSymbol(id);
    }
    function render() {
      var list = Feeds.list(), t = q.value.trim().toUpperCase(), out = [], seen = {};
      var al = Feeds.resolveAlias(t);
      if (al && al.id) { out.push({ id: al.id, label: Feeds.labelFor(al.id), desc: al.label + ' (equivalente gratis)', feed: Feeds.split(al.id).feed }); seen[al.id] = 1; }
      list.forEach(function (x) {
        if (out.length > 120 || seen[x.id]) return;
        if (cat !== 'all' && x.cat !== cat) return;
        if (src !== 'all' && x.feed !== src) return;
        var lab = Feeds.labelFor(x.id);
        if (t && x.sym.toUpperCase().indexOf(t) < 0 && lab.toUpperCase().indexOf(t) < 0) return;
        out.push({ id: x.id, label: lab, desc: x.desc + (lab !== x.sym ? ' · ' + x.sym : ''), feed: x.feed });
      });
      if (!t && cat === 'all') out.sort(function (a, b) { return (a.feed === 'HL' && /^xyz:/.test(Feeds.split(a.id).sym) ? 0 : 1) - (b.feed === 'HL' && /^xyz:/.test(Feeds.split(b.id).sym) ? 0 : 1); });
      var h = '';
      if (al && !al.id) h += '<p class="muted small">No encontré un mercado gratis para ' + esc(al.label) + ' ahora mismo.</p>';
      if (!list.length) h += '<p class="muted">No pude cargar la lista de mercados. Revisa tu conexión a internet y vuelve a abrir la búsqueda.</p>';
      h += out.slice(0, 120).map(function (o) { var f = Feeds.feeds[o.feed]; return '<button data-id="' + esc(o.id) + '"><span class="n">' + esc(o.label) + '</span><span class="d">' + esc(o.desc) + '</span><span class="badge">' + esc(f ? f.name : o.feed) + '</span></button>'; }).join('');
      if (list.length && !out.length) h += '<p class="muted">Sin resultados.</p>';
      res.innerHTML = h;
    }
    res.onclick = function (e) { var b = e.target.closest('button[data-id]'); if (b) pick(b.dataset.id); };
    q.addEventListener('input', render);
    q.addEventListener('keydown', function (e) { if (e.key === 'Enter') { var b = res.querySelector('button[data-id]'); if (b) pick(b.dataset.id); } });
    d.querySelector('#cats').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; cat = b.dataset.v; Array.prototype.forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); }); render(); };
    var sc = d.querySelector('#srcs');
    if (sc) sc.onclick = function (e) { var b = e.target.closest('button'); if (!b) return; src = b.dataset.v; Array.prototype.forEach.call(this.children, function (c) { c.classList.toggle('on', c === b); }); render(); };
    Feeds.loadList().then(function () { if (openDlg === d) render(); });
    if (Feeds.list().length) render();
  }

  /* ---------- Indicators dialog ---------- */
  function openIndicators() {
    var p = App.active();
    function body() {
      var act = Object.keys(p.indPanes);
      var h = '<h4 style="margin:0 0 8px">En este chart</h4>';
      if (!act.length && !p.cfg.pine.length) h += '<p class="muted small">Todavía no hay indicadores.</p>';
      act.forEach(function (n) {
        var desc = (INDICATORS.filter(function (x) { return x[0] === n; })[0] || [n, n])[1];
        h += '<div class="act"><b>' + esc(desc) + '</b><label class="small muted">Parámetros <input type="text" data-p="' + n + '" value="' + esc(p.indParams(n).join(', ')) + '"></label><button class="btn sm" data-rm="' + n + '">Quitar</button></div>';
      });
      p.cfg.pine.forEach(function (c) {
        var s = S.scripts.filter(function (x) { return x.id === c.scriptId; })[0]; if (!s) return;
        h += '<div class="act"><b>' + esc(s.name) + ' <span class="badge">Pine</span></b><button class="btn sm" data-pset="' + c.id + '">Ajustes</button><button class="btn sm" data-prm="' + c.id + '">Quitar</button></div>';
      });
      h += '<h4 style="margin:16px 0 4px">Agregar</h4><input type="search" id="iq" placeholder="Buscar indicador"><div class="ilist" id="il"></div>';
      return h;
    }
    var d = dialog('Indicadores', body(), '<button class="btn" id="toPine">' + I.code + 'Mis indicadores Pine</button>');
    function list() {
      var t = (d.querySelector('#iq').value || '').toLowerCase();
      d.querySelector('#il').innerHTML = INDICATORS.filter(function (x) { return !t || (x[0] + x[1]).toLowerCase().indexOf(t) >= 0; }).map(function (x) {
        return '<button data-add="' + x[0] + '"><span>' + esc(x[1]) + '</span><span class="muted small">' + (x[2] ? 'Sobre el precio' : 'Panel aparte') + (p.indPanes[x[0]] ? ' · activo' : '') + '</span></button>';
      }).join('') + S.scripts.map(function (s) { return '<button data-addp="' + s.id + '"><span>' + esc(s.name) + '</span><span class="badge">Pine</span></button>'; }).join('');
    }
    function refresh() { d.querySelector('.db').innerHTML = body(); wire(); list(); }
    function wire() { d.querySelector('#iq').addEventListener('input', list); }
    d.querySelector('.db').addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.dataset.add) { p.addInd(b.dataset.add); refresh(); }
      if (b.dataset.rm) { p.removeInd(b.dataset.rm); refresh(); }
      if (b.dataset.addp) { addPine(p, b.dataset.addp); refresh(); }
      if (b.dataset.prm) { p.cfg.pine = p.cfg.pine.filter(function (c) { return c.id !== b.dataset.prm; }); persist(); p.syncPine(); refresh(); }
      if (b.dataset.pset) { pineSettings(p, b.dataset.pset); }
    });
    d.querySelector('.db').addEventListener('change', function (e) {
      var n = e.target.dataset && e.target.dataset.p; if (!n) return;
      var v = e.target.value.split(/[ ,;]+/).filter(Boolean).map(Number).filter(function (x) { return isFinite(x); });
      p.setIndParams(n, v);
    });
    d.querySelector('#toPine').onclick = function () { openPine(); };
    wire(); list();
  }
  function addPine(p, scriptId) {
    p.cfg.pine.push({ id: uid('p'), scriptId: scriptId, inputs: {} }); persist(); p.syncPine();
  }
  async function pineSettings(p, instId) {
    var c = p.cfg.pine.filter(function (x) { return x.id === instId; })[0]; if (!c) return;
    var s = S.scripts.filter(function (x) { return x.id === c.scriptId; })[0];
    var meta = [];
    try { meta = await Pine.inputsMeta(s.code); } catch (e) { toast('El script tiene un error: ' + e.message); return; }
    var editable = meta.filter(function (m) { return /int|float|bool|string|color|source/.test(m.type); });
    var h = editable.length ? '' : '<p class="muted">Este script no tiene entradas para ajustar.</p>';
    editable.forEach(function (m, i) {
      var key = m.title || m.name || m.id, val = c.inputs[key] != null ? c.inputs[key] : m.defval;
      var inp;
      if (m.type === 'bool') inp = '<label class="ck"><input type="checkbox" data-k="' + i + '"' + (val ? ' checked' : '') + '> ' + esc(key) + '</label>';
      else if (m.options && m.options.length) inp = '<select data-k="' + i + '">' + m.options.map(function (o) { return '<option' + (String(o) === String(val) ? ' selected' : '') + '>' + esc(o) + '</option>'; }).join('') + '</select>';
      else if (m.type === 'source') inp = '<select data-k="' + i + '">' + ['open', 'high', 'low', 'close', 'hl2', 'hlc3', 'ohlc4', 'hlcc4'].map(function (o) { return '<option' + (o === String(val) ? ' selected' : '') + '>' + o + '</option>'; }).join('') + '</select>';
      else inp = '<input type="' + (/int|float/.test(m.type) ? 'number' : 'text') + '" data-k="' + i + '" value="' + esc(val) + '"' + (m.step ? ' step="' + m.step + '"' : /float/.test(m.type) ? ' step="any"' : '') + '>';
      h += m.type === 'bool' ? '<div class="field">' + inp + '</div>' : '<label class="field"><span>' + esc(key) + '</span>' + inp + '</label>';
    });
    var d = dialog('Ajustes de ' + s.name, h, '<button class="btn" data-reset>Valores por defecto</button><button class="btn pri" data-ok>Aplicar</button>');
    d.querySelector('[data-ok]').onclick = function () {
      var out = {};
      editable.forEach(function (m, i) {
        var el = d.querySelector('[data-k="' + i + '"]'), key = m.title || m.name || m.id, v;
        if (m.type === 'bool') v = el.checked; else if (/int/.test(m.type)) v = parseInt(el.value, 10); else if (/float/.test(m.type)) v = parseFloat(el.value); else v = el.value;
        if (String(v) !== String(m.defval)) out[key] = v;
      });
      c.inputs = out; persist(); closeDialog(); p.syncPine(); p.pine.forEach(function (x) { if (x.cfg === c) { x.sig = ''; x.run(); } });
    };
    d.querySelector('[data-reset]').onclick = function () { c.inputs = {}; persist(); closeDialog(); p.pine.forEach(function (x) { if (x.cfg === c) { x.sig = ''; x.run(); } }); };
  }
