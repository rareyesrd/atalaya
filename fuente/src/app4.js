  /* ---------- Pine Script editor ---------- */
  function openPine(selectId) {
    var cur = selectId || (S.scripts[0] && S.scripts[0].id);
    var d = dialog('Pine Script', '<div class="pine"><div class="lib" id="lib"></div><div class="ed">' +
      '<div class="row"><input type="text" id="pname" placeholder="Nombre del script" style="flex:1;min-width:160px"></div>' +
      '<textarea id="pcode" spellcheck="false" autocapitalize="off" autocomplete="off"></textarea>' +
      '<div class="console" id="pcon">Pega aquí el código fuente de un indicador de Pine Script v5 o v6, por ejemplo uno de código abierto de TradingView, y pulsa Guardar para tenerlo en Mis indicadores. Si da error, pulsa Adaptar con IA.</div>' +
      '<div class="row"><button class="btn" id="pnew">Nuevo</button><button class="btn" id="pdel">Borrar</button><span class="grow"></span><button class="btn" id="pai" title="Copia el código y unas instrucciones para pegarlas en ChatGPT, Claude o Gemini">Adaptar con IA</button><button class="btn" id="ptest">Probar</button><button class="btn" id="psave">Guardar</button><button class="btn pri" id="padd">Guardar y agregar al chart</button></div>' +
      '</div></div>', '', { wide: true });
    d.querySelector('.db').style.padding = '0';
    var name = d.querySelector('#pname'), code = d.querySelector('#pcode'), con = d.querySelector('#pcon');
    function lib() {
      d.querySelector('#lib').innerHTML = '<h4 class="muted small" style="margin:4px 8px">Mis indicadores</h4>' + S.scripts.map(function (s) { return '<button data-id="' + s.id + '" class="' + (s.id === cur ? 'on' : '') + '">' + esc(s.name) + '</button>'; }).join('');
    }
    function show() { var s = S.scripts.filter(function (x) { return x.id === cur; })[0]; name.value = s ? s.name : ''; code.value = s ? s.code : '//@version=6\nindicator("Mi indicador", overlay=true)\nplot(ta.sma(close, 20), "SMA 20", color=color.orange)\n'; lib(); }
    function save() {
      var s = S.scripts.filter(function (x) { return x.id === cur; })[0];
      var nm = name.value.trim() || (/indicator\(\s*["']([^"']+)/.exec(code.value) || [])[1] || 'Script sin nombre';
      if (!s) { s = { id: uid('s') }; S.scripts.push(s); cur = s.id; }
      s.name = nm; s.code = code.value; persist(); lib();
      panes.forEach(function (p) { if (p.cfg.pine.some(function (c) { return c.scriptId === s.id; })) { p.syncPine(); p.pine.forEach(function (x) { if (x.cfg.scriptId === s.id) { x.sig = ''; x.run(); } }); } });
      return s;
    }
    async function test() {
      var p = App.active(), bars = p.chart.getDataList();
      con.className = 'console'; con.textContent = 'Calculando…';
      if (!Pine.available()) { con.className = 'console err'; con.textContent = 'El motor de Pine no cargó.'; return false; }
      try {
        var r = await Pine.compute(code.value, {}, bars.slice(-1500), Feeds.labelFor(p.cfg.symbol), p.cfg.tf);
        con.textContent = 'Listo: "' + r.title + '" con ' + r.series.length + ' líneas' + (r.draws.length ? ' y ' + r.draws.filter(function (x) { return x.key.indexOf('__') !== 0; }).length + ' marcas o rellenos' : '') + (r.overlay ? ', sobre el precio.' : ', en un panel aparte.') + (r.warnings.length ? '\nAvisos: ' + r.warnings.map(function (w) { return w.message || w; }).join('; ') : '');
        return true;
      } catch (e) { con.className = 'console err'; con.textContent = 'Error: ' + (e && e.message || e); return false; }
    }
    d.querySelector('#lib').onclick = function (e) { var b = e.target.closest('button[data-id]'); if (b) { cur = b.dataset.id; show(); } };
    d.querySelector('#pnew').onclick = function () { cur = null; show(); name.focus(); };
    d.querySelector('#pdel').onclick = async function () {
      var s = S.scripts.filter(function (x) { return x.id === cur; })[0]; if (!s) return;
      if (!(await confirmBox('Borrar script', 'Se borrará "' + s.name + '" y se quitará de los charts.', 'Borrar'))) { openPine(cur); return; }
      S.scripts = S.scripts.filter(function (x) { return x !== s; });
      panes.forEach(function (p) { p.cfg.pine = p.cfg.pine.filter(function (c) { return c.scriptId !== s.id; }); p.syncPine(); });
      persist(); openPine();
    };
    d.querySelector('#ptest').onclick = test;
    d.querySelector('#pai').onclick = async function () {
      var err = /^Error: /.test(con.textContent) ? con.textContent : '';
      if (!err && code.value.trim()) { await test(); err = /^Error: /.test(con.textContent) ? con.textContent : ''; }
      var txt = AI_PROMPT + (err ? '\n\nEl error que da ahora es:\n' + err.replace(/^Error: /, '') : '') + '\n\nCódigo:\n```pine\n' + code.value + '\n```';
      var ok = false;
      try { await navigator.clipboard.writeText(txt); ok = true; } catch (e) {}
      if (!ok) { try { var ta = document.createElement('textarea'); ta.value = txt; document.body.appendChild(ta); ta.select(); ok = document.execCommand('copy'); ta.remove(); } catch (e) {} }
      con.className = 'console';
      con.textContent = ok ? 'Copiado. Pégalo en ChatGPT, Claude o Gemini, y luego pega aquí el código que te devuelva, en lugar del actual. Después pulsa Probar.' : 'No pude copiar solo. Selecciona todo el código con Ctrl+A o Cmd+A, cópialo y pídele a tu IA que lo adapte.';
    };
    d.querySelector('#psave').onclick = function () { save(); con.className = 'console'; con.textContent = 'Guardado.'; };
    d.querySelector('#padd').onclick = async function () {
      if (!(await test())) return;
      var s = save(); addPine(App.active(), s.id); closeDialog(); toast('"' + s.name + '" agregado al chart.');
    };
    code.addEventListener('keydown', function (e) {
      if (e.key === 'Tab') { e.preventDefault(); var a = code.selectionStart; code.setRangeText('    ', a, code.selectionEnd, 'end'); }
    });
    show();
  }

  var AI_PROMPT = 'Adapta este indicador de Pine Script para que funcione en Atalaya, un chart que ejecuta Pine Script v5 y v6 en el navegador con la librería PineTS. Reglas:\n' +
    '- Devuelve solo el código completo en un bloque, listo para pegar, empezando con //@version=6 o //@version=5 y con indicator().\n' +
    '- Usa solo los datos del mercado del chart (open, high, low, close, volume, time). request.security y request.* no pueden traer otros símbolos ni datos económicos; si el original los usa, reemplázalos por un cálculo con el mismo símbolo o quita esa parte y explícalo en un comentario.\n' +
    '- Se dibujan plot, plotshape, plotchar, plotarrow, hline, fill, bgcolor, line.new, box.new y label.new. No se dibujan table, polyline, linefill ni barcolor: quítalos o cámbialos por plot o label.\n' +
    '- No uses strategy(), alertas ni librerías import.\n' +
    '- Mantén los mismos inputs y colores cuando se pueda.';

  /* ---------- Layouts ---------- */
  function layIcon(id) {
    var r = { l1: [[0, 0, 44, 30]], l2v: [[0, 0, 21, 30], [23, 0, 21, 30]], l2h: [[0, 0, 44, 14], [0, 16, 44, 14]], l3: [[0, 0, 28, 30], [30, 0, 14, 14], [30, 16, 14, 14]], l4: [[0, 0, 21, 14], [23, 0, 21, 14], [0, 16, 21, 14], [23, 16, 21, 14]], l6: [[0, 0, 13, 14], [15, 0, 14, 14], [31, 0, 13, 14], [0, 16, 13, 14], [15, 16, 14, 14], [31, 16, 13, 14]] }[id];
    return '<svg viewBox="0 0 44 30">' + r.map(function (x) { return '<rect x="' + x[0] + '" y="' + x[1] + '" width="' + x[2] + '" height="' + x[3] + '" rx="2" fill="currentColor" opacity=".35"/>'; }).join('') + '</svg>';
  }
  function openLayouts() {
    var d = dialog('Multichart', '<div class="lay">' + LAYOUTS.map(function (l) { return '<button data-v="' + l[0] + '" class="' + (l[0] === S.layout ? 'on' : '') + '">' + layIcon(l[0]) + esc(l[2]) + '</button>'; }).join('') + '</div>' +
      '<p class="muted small" style="margin-top:14px">Haz clic en un chart para elegirlo; el mercado, la temporalidad y las herramientas se aplican al chart elegido. Con el botón de enlace arriba, cambiar de mercado cambia todos los charts.</p>', '');
    d.querySelector('.lay').onclick = function (e) { var b = e.target.closest('button'); if (!b) return; S.layout = b.dataset.v; persist(); closeDialog(); buildGrid(); };
  }

  /* ---------- Backup, sources and licences ---------- */
  function openBackup() {
    var fileRow = FileBak.supported()
      ? (FileBak.linked() ? '<p>Guardando también en el archivo <b>' + esc(FileBak.name()) + '</b> cada vez que cambias algo.</p><button class="btn sm" id="fUn">Desvincular archivo</button>'
        : FileBak.pending() ? '<p>El archivo <b>' + esc(FileBak.name()) + '</b> necesita tu permiso otra vez para seguir guardando.</p><button class="btn sm pri" id="fRe">Dar permiso</button> <button class="btn sm" id="fUn">Desvincular</button>'
          : '<p>Puedes elegir un archivo en tu computadora (por ejemplo en iCloud Drive o Dropbox) y Atalaya lo actualizará cada vez que guardes.</p><button class="btn sm" id="fLink">Elegir archivo de respaldo</button>')
      : '<p class="muted small">Tu navegador no permite guardar directo en un archivo; usa Exportar de vez en cuando (Chrome y Edge sí lo permiten).</p>';
    var n = Object.keys(S.drawings).reduce(function (a, k) { return a + S.drawings[k].length; }, 0);
    var d = dialog('Respaldo y fuentes',
      '<p><b>Dónde se guarda:</b> en este navegador, en esta computadora. Tienes ' + n + ' dibujos, ' + S.notes.length + ' análisis y ' + S.scripts.length + ' scripts.</p>' +
      '<div class="row"><button class="btn" id="bExp">Exportar respaldo</button><label class="btn" style="cursor:pointer">Importar respaldo<input type="file" id="bImp" accept=".json,application/json" hidden></label></div>' +
      '<div style="margin-top:14px">' + fileRow + '</div>' +
      '<h4 style="margin:18px 0 6px">Fuentes de datos</h4><p class="small muted" style="margin:0 0 6px">Elige de qué exchanges quieres ver mercados. Todas son gratis y en vivo.</p><div class="srcs">' +
      Object.keys(Feeds.all).map(function (k) { var f = Feeds.all[k]; return '<label class="ck small"><input type="checkbox" data-src="' + k + '"' + (S.settings.feedsOff && S.settings.feedsOff.indexOf(k) >= 0 ? '' : ' checked') + '> ' + esc(f.name) + '</label>'; }).join('') + '</div>' +
      '<h4 style="margin:18px 0 6px">Datos de mercado</h4>' +
      '<ul class="small" style="margin:0;padding-left:18px;line-height:1.6">' +
      '<li><b>Hyperliquid</b>: NAS100 (mercado XYZ100 que sigue al Nasdaq 100), SPX500 y otros índices y acciones de la sección xyz, más cripto. En vivo, 24/7, gratis y sin clave.</li>' +
      '<li><b>Binance Futuros</b>: oro (XAUUSDT), plata (XAGUSDT), algunas acciones y cripto. En vivo, gratis.</li>' +
      '<li><b>Binance</b>: cripto spot. En vivo, gratis.</li>' +
      '<li><b>Bybit, Bitget y Coinbase</b>: cripto spot, y en Bybit también perpetuos. En vivo, gratis.</li></ul>' +
      '<p class="small muted">Estos mercados siguen al índice, pero no son el feed de tu bróker: el precio puede diferir unos puntos del CFD o del futuro de CME, y fuera del horario del mercado de contado se mueven por oferta y demanda.</p>' +
      '<h4 style="margin:18px 0 6px">Atajos</h4><p class="small">Escribe sobre el chart para buscar un mercado · <span class="kbd">Supr</span> borra el dibujo elegido · <span class="kbd">Esc</span> cancela · doble clic en un texto para editarlo · rueda del ratón para zoom.</p>' +
      '<h4 style="margin:18px 0 6px">Software libre que usa Atalaya</h4><p class="small muted">KLineChart 9.8.12 y las herramientas extra de KLineChart Pro (Apache-2.0, github.com/klinecharts). PineTS 0.13.1 de LuxAlgo (AGPL-3.0, github.com/LuxAlgo/PineTS); el código va incluido sin compilar en este archivo. Pine Script es una marca de TradingView; Atalaya no tiene relación con TradingView.</p>', '');
    d.querySelector('#bExp').onclick = async function () {
      var shots = {}; try { shots = await IDB.all('shots'); } catch (e) {}
      var blob = new Blob([JSON.stringify({ atalaya: 1, exported: new Date().toISOString(), state: S, shots: shots })], { type: 'application/json' });
      var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'atalaya-respaldo-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    };
    d.querySelector('#bImp').onchange = async function () {
      var f = this.files[0]; if (!f) return;
      try {
        var j = JSON.parse(await f.text()), st = j.state || j;
        if (!st || st.v !== 1 || !st.panes) throw new Error('no es un respaldo de Atalaya');
        if (!(await confirmBox('Importar respaldo', 'Esto reemplaza tus dibujos, análisis, scripts y charts actuales por los del archivo "' + f.name + '".', 'Importar'))) return;
        S = Object.assign(defaults(), st);
        if (j.shots) for (var k in j.shots) await IDB.put('shots', k, j.shots[k]);
        localStorage.setItem(KEY, JSON.stringify(S)); location.reload();
      } catch (e) { toast('No pude leer el archivo: ' + e.message, 5000); }
    };
    d.querySelectorAll('input[data-src]').forEach(function (cb) {
      cb.onchange = function () {
        var offL = []; d.querySelectorAll('input[data-src]').forEach(function (x) { if (!x.checked) offL.push(x.dataset.src); });
        if (offL.length === Object.keys(Feeds.all).length) { cb.checked = true; toast('Deja al menos una fuente activa.'); return; }
        S.settings.feedsOff = offL; Feeds.setOff(offL); persist();
        Feeds.reload().then(function () { renderSide(); toast('Fuentes actualizadas.'); });
      };
    });
    var fl = d.querySelector('#fLink'), fr = d.querySelector('#fRe'), fu = d.querySelector('#fUn');
    if (fl) fl.onclick = async function () { try { await FileBak.link(); persist(); openBackup(); } catch (e) { if (e.name !== 'AbortError') toast(e.message); } };
    if (fr) fr.onclick = async function () { await FileBak.reconnect(); persist(); openBackup(); };
    if (fu) fu.onclick = async function () { await FileBak.unlink(); persist(); openBackup(); };
  }

  /* ---------- Side panel: watchlist and analysis journal ---------- */
  var tab = 'w', quotes = {}, noteScope = 'sym';
  function renderSide() {
    $('#tabW').classList.toggle('on', tab === 'w'); $('#tabN').classList.toggle('on', tab === 'n');
    var c = $('#tabc'), p = App.active();
    if (tab === 'w') {
      c.innerHTML = '<table class="wl"><tbody>' + S.watch.map(function (id) {
        var q = quotes[id], info = Feeds.info(id), prec = info ? info.prec : 2, f = Feeds.feedOf(id);
        return '<tr data-id="' + esc(id) + '" class="' + (p && p.cfg.symbol === id ? 'on' : '') + '"><td><span class="n">' + esc(Feeds.labelFor(id)) + '</span><span class="s">' + esc(f ? f.name : '') + '</span></td><td class="r">' + (q ? fmtP(q.last, prec) : '–') + '<span class="s ' + (q && q.chg >= 0 ? 'up' : 'dn') + '" style="max-width:none">' + (q ? (q.chg >= 0 ? '+' : '') + q.chg.toFixed(2) + '%' : '') + '</span></td><td style="width:24px"><button class="x" data-rm="' + esc(id) + '" title="Quitar">×</button></td></tr>';
      }).join('') + '</tbody></table><div class="pad"><button class="btn sm" id="wAdd">+ Agregar mercado</button></div>';
      $('#wAdd').onclick = function () { openSearch('', true); };
    } else {
      var sym = p ? p.cfg.symbol : '';
      var list = S.notes.filter(function (n) { return noteScope === 'all' || n.symbol === sym; }).slice().sort(function (a, b) { return b.ts - a.ts; });
      c.innerHTML = '<div class="pad"><div class="row" style="justify-content:space-between"><b>' + (noteScope === 'all' ? 'Todos los análisis' : 'Análisis de ' + esc(Feeds.labelFor(sym))) + '</b><button class="btn sm" id="nScope">' + (noteScope === 'all' ? 'Solo este mercado' : 'Ver todos') + '</button></div>' +
        '<textarea id="nText" rows="4" style="margin-top:10px" placeholder="Tu idea: nivel clave, sesgo, plan de entrada…"></textarea>' +
        '<div class="row" style="margin-top:8px;justify-content:space-between"><label class="ck small"><input type="checkbox" id="nShot" checked> Adjuntar foto del chart</label><button class="btn sm pri" id="nSave">Guardar análisis</button></div>' +
        (list.length ? '' : '<p class="muted small" style="margin-top:14px">Aquí quedan tus análisis con la fecha, el precio y una foto del chart, para revisarlos después.</p>') +
        list.map(function (n) {
          return '<div class="note" data-id="' + n.id + '"><div class="meta"><span>' + esc(Feeds.labelFor(n.symbol)) + ' · ' + esc(TF_LABEL[n.tf] || n.tf) + ' · ' + esc(fmtP(n.price, n.prec || 2)) + '</span><span>' + new Date(n.ts).toLocaleString([], { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) + '</span></div><div class="t">' + esc(n.text) + '</div>' + (n.shot ? '<img alt="Foto del chart" data-shot="' + n.id + '">' : '') + '<div class="row" style="margin-top:8px"><button class="btn sm" data-go="' + n.id + '">Abrir mercado</button><button class="btn sm" data-del="' + n.id + '">Borrar</button></div></div>';
        }).join('') + '</div>';
      $('#nScope').onclick = function () { noteScope = noteScope === 'all' ? 'sym' : 'all'; renderSide(); };
      $('#nSave').onclick = saveNote;
      c.querySelectorAll('img[data-shot]').forEach(function (img) { IDB.get('shots', img.dataset.shot).then(function (u) { if (u) img.src = u; else img.remove(); }).catch(function () { img.remove(); }); });
    }
  }
  async function saveNote() {
    var p = App.active(), t = $('#nText').value.trim();
    if (!t) { toast('Escribe tu análisis primero.'); return; }
    var last = p.raw[p.raw.length - 1];
    var n = { id: uid('n'), symbol: p.cfg.symbol, tf: p.cfg.tf, ts: Date.now(), price: last ? last.close : null, prec: p.prec, text: t, shot: false };
    if ($('#nShot').checked) { var u = p.picture(); if (u) { try { await IDB.put('shots', n.id, u); n.shot = true; } catch (e) {} } }
    S.notes.push(n); persist(); renderSide(); toast('Análisis guardado.');
  }
  $('#tabW').onclick = function () { tab = 'w'; renderSide(); };
  $('#tabN').onclick = function () { tab = 'n'; renderSide(); };
  $('#tabc').addEventListener('click', async function (e) {
    var tr = e.target.closest('tr[data-id]'), b = e.target.closest('button');
    if (b && b.dataset.rm) { S.watch = S.watch.filter(function (x) { return x !== b.dataset.rm; }); persist(); renderSide(); return; }
    if (tr) { App.setSymbol(tr.dataset.id); return; }
    if (b && b.dataset.del) {
      if (!(await confirmBox('Borrar análisis', 'Se borrará este análisis y su foto.', 'Borrar'))) return;
      S.notes = S.notes.filter(function (n) { return n.id !== b.dataset.del; }); IDB.del('shots', b.dataset.del).catch(function () {}); persist(); renderSide();
    }
    if (b && b.dataset.go) { var n = S.notes.filter(function (x) { return x.id === b.dataset.go; })[0]; if (n) { var p = App.active(); p.cfg.tf = n.tf; App.setSymbol(n.symbol); App.header(); } }
    var img = e.target.closest('img[data-shot]');
    if (img && img.src) { var d = dialog('Foto del análisis', '<img src="' + img.src + '" style="width:100%;border-radius:8px" alt="Foto del chart">', '', { wide: true }); d.querySelector('.dlg').style.height = 'auto'; }
  });
  async function pollQuotes() {
    var by = {};
    S.watch.forEach(function (id) { var s = Feeds.split(id); (by[s.feed] = by[s.feed] || []).push(s.sym); });
    await Promise.all(Object.keys(by).map(async function (f) {
      var feed = Feeds.feeds[f]; if (!feed) return;
      try { var q = await feed.quotes(by[f]); Object.keys(q).forEach(function (s) { quotes[f + ':' + s] = q[s]; }); } catch (e) {}
    }));
    if (tab === 'w') renderSide();
  }

  /* ---------- Keyboard ---------- */
  document.addEventListener('keydown', function (e) {
    var typing = /INPUT|TEXTAREA|SELECT/.test((e.target.tagName || '')) || e.target.isContentEditable;
    if (e.key === 'Escape') { if (openDlg) closeDialog(); else if (fly) closeFly(); return; }
    if (typing || openDlg) return;
    if ((e.key === 'Delete' || e.key === 'Backspace') && App.sel) { e.preventDefault(); App.sel.pane.chart.removeOverlay({ id: App.sel.id }); App.deselect(); return; }
    if (e.key.length === 1 && /[a-z0-9]/i.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) { e.preventDefault(); openSearch(e.key.toUpperCase()); }
  });
  window.addEventListener('resize', applySide);

  /* ---------- Start ---------- */
  S = load();
  Feeds.setOff(S.settings.feedsOff || []);
  if (!S.scripts || !S.scripts.length) S.scripts = defaults().scripts;
  /* Indicators that ship with Atalaya: added once to Mis indicadores; if you delete one it stays deleted. */
  S.settings.builtins = S.settings.builtins || [];
  var addedB = false;
  Pine.BUILTINS.forEach(function (b) {
    if (S.settings.builtins.indexOf(b.key) !== -1) return;
    S.settings.builtins.push(b.key); addedB = true;
    if (!S.scripts.some(function (s) { return s.builtin === b.key; })) S.scripts.unshift({ id: uid('s'), name: b.name, code: b.code, builtin: b.key });
  });
  applyTheme();
  buildHeader(); buildTools();
  buildGrid();
  applySide();
  renderSide();
  if (addedB) persist();
  FileBak.init().then(function () { if (FileBak.pending()) $('#saveSt').textContent = 'Guardado · archivo sin permiso'; });
  Feeds.loadList().then(function () {
    panes.forEach(function (p) { p.head(); });
    if (!Feeds.list().length) toast('No pude conectar con los mercados. Revisa tu conexión a internet.', 6000);
    renderSide();
  });
  pollQuotes(); setInterval(pollQuotes, 5000);
  function tick() { var now = Date.now(); panes.forEach(function (p) { try { p.countdown(now); } catch (e) {} }); }
  tick(); setInterval(tick, 1000);
  window.Atalaya = { S: function () { return S; }, panes: function () { return panes; }, App: App };
})();
