  /* ---------- One chart of the layout ---------- */
  function Pane(idx, cfg) {
    var self = this;
    this.idx = idx; this.cfg = cfg; this.raw = []; this.sub = null; this.gen = 0; this.prec = 2; this.indPanes = {}; this.pine = [];
    this.el = document.createElement('div'); this.el.className = 'pane';
    this.el.innerHTML = '<div class="ph"><span class="dot"></span><b class="sy"></b><span class="tf"></span><span class="px"></span><span class="chg"></span><span class="src muted"></span></div><div class="cv"></div><div class="ov"></div><div class="cd"></div>';
    this.el.addEventListener('mousedown', function () { App.setActive(self.idx); }, true);
    this.el.addEventListener('touchstart', function () { App.setActive(self.idx); }, { capture: true, passive: true });
  }
  Pane.prototype.mount = function (parent) {
    parent.appendChild(this.el);
    this.chart = K.init(this.el.querySelector('.cv'), { timezone: TZ, locale: 'es', styles: chartStyles(this.cfg.type) });
    var self = this;
    this.ro = new ResizeObserver(function () { self.chart && self.chart.resize(); });
    this.ro.observe(this.el);
    this.chart.setLoadDataCallback(function (p) { self.loadOlder(p); });
    this.cfg.inds.forEach(function (it) { self.addInd(it.name, it.params, true); });
    this.load();
  };
  Pane.prototype.destroy = function () {
    if (this.sub) this.sub.close();
    this.ro && this.ro.disconnect();
    this.pine.forEach(function (p) { p.remove(); });
    K.dispose(this.el.querySelector('.cv'));
    this.el.remove();
  };
  Pane.prototype.msg = function (t) { this.el.querySelector('.ov').textContent = t || ''; };
  Pane.prototype.state = function (s) {
    var d = this.el.querySelector('.dot');
    d.className = 'dot' + (s === 'live' ? ' live' : s === 'error' ? ' err' : '');
    d.title = s === 'live' ? 'En vivo' : s === 'error' ? 'Sin conexión' : 'Conectando';
  };
  Pane.prototype.head = function () {
    var info = Feeds.info(this.cfg.symbol), f = Feeds.feedOf(this.cfg.symbol);
    this.el.querySelector('.sy').textContent = Feeds.labelFor(this.cfg.symbol);
    this.el.querySelector('.tf').textContent = TF_LABEL[this.cfg.tf];
    this.el.querySelector('.src').textContent = (f ? f.name : '') + (info && info.sym !== Feeds.labelFor(this.cfg.symbol) ? ' · ' + info.sym : '');
  };
  Pane.prototype.display = function (raw) { return this.cfg.type === 'heikin' ? heikin(raw) : raw; };
  Pane.prototype.load = async function () {
    var self = this, gen = ++this.gen, cfg = this.cfg;
    if (this.sub) { this.sub.close(); this.sub = null; }
    this.head(); this.state('connecting'); this.msg('Cargando ' + Feeds.labelFor(cfg.symbol) + '…');
    this.chart.clearData();
    this.restoring = true; this.chart.removeOverlay(); this.restoring = false;
    var feed = Feeds.feedOf(cfg.symbol);
    if (!feed) { this.msg('Este mercado no está disponible.'); this.state('error'); return; }
    await Promise.race([Feeds.loadList(), new Promise(function (r) { setTimeout(r, 2500); })]);
    var sym = Feeds.split(cfg.symbol).sym, bars;
    try { bars = await feed.history(sym, cfg.tf); } catch (e) {
      if (gen !== this.gen) return;
      this.state('error'); this.msg('No pude traer datos de ' + feed.name + '. Revisa tu conexión a internet. (' + e.message + ')'); return;
    }
    if (gen !== this.gen) return;
    if (!bars.length) { this.state('error'); this.msg('Sin datos para este mercado en esta temporalidad.'); return; }
    this.raw = bars;
    var info = Feeds.info(cfg.symbol);
    this.prec = info ? info.prec : Feeds.precFrom(bars[bars.length - 1].close);
    this.chart.setPriceVolumePrecision(this.prec, 2);
    this.chart.setStyles(chartStyles(cfg.type));
    this.chart.applyNewData(this.display(bars), true);
    this.msg('');
    this.restoreDrawings();
    this.syncPine();
    this.price();
    this.sub = feed.subscribe(sym, cfg.tf, function (b) { if (gen === self.gen) self.onBar(b); }, function (s) { if (gen === self.gen) self.state(s === 'live' ? 'live' : s === 'reconnecting' ? 'error' : 'connecting'); });
  };
  Pane.prototype.loadOlder = async function (p) {
    var self = this, gen = this.gen;
    if (!this.raw.length || (p.type && p.type !== 'forward')) { p.callback([], false); return; }
    var first = this.raw[0].timestamp, feed = Feeds.feedOf(this.cfg.symbol), older = [];
    try { older = (await feed.history(Feeds.split(this.cfg.symbol).sym, this.cfg.tf, first)).filter(function (b) { return b.timestamp < first; }); } catch (e) {}
    if (gen !== this.gen) return;
    this.raw = older.concat(this.raw);
    var shown = this.display(this.raw).slice(0, older.length);
    p.callback(shown, older.length > 0);
    if (older.length) setTimeout(function () { self.restoreDrawings(); self.runPine(true); }, 50);
  };
  Pane.prototype.onBar = function (b) {
    var raw = this.raw, last = raw[raw.length - 1];
    if (!last || b.timestamp < last.timestamp) return;
    var isNew = b.timestamp > last.timestamp;
    if (isNew) raw.push(b); else raw[raw.length - 1] = b;
    var shown = b;
    if (this.cfg.type === 'heikin') {
      var list = this.chart.getDataList(), prev = list[list.length - (isNew ? 1 : 2)];
      shown = haBar(b, prev);
    }
    this.chart.updateData(shown);
    this.price();
    this.runPine(isNew);
  };
  /* Time left for the current candle, shown under the last-price label on the price axis. */
  Pane.prototype.countdown = function (now) {
    var el = this.el.querySelector('.cd'), r = this.raw, l = r[r.length - 1], tf = this.cfg.tf;
    if (!l || !this.chart) { el.style.display = 'none'; return; }
    var end = Feeds.closeOf(now, tf);
    /* Market closed or feed stalled for more than a whole candle: nothing to count down. */
    if (now - Feeds.closeOf(l.timestamp, tf) > Feeds.tfMs(tf)) { el.style.display = 'none'; return; }
    var px = this.chart.convertToPixel({ timestamp: l.timestamp, value: l.close }, { paneId: 'candle_pane' });
    var ax = this.chart.getSize('candle_pane', 'yAxis'), pn = this.chart.getSize('candle_pane');
    if (!px || px.y == null || !ax || !pn || px.y < 0 || px.y > pn.height - 20) { el.style.display = 'none'; return; }
    var left = Math.max(0, Math.round((end - now) / 1000)), d = Math.floor(left / 86400), h = Math.floor(left % 86400 / 3600), m = Math.floor(left % 3600 / 60), sec = left % 60;
    function two(n) { return (n < 10 ? '0' : '') + n; }
    el.textContent = d ? d + 'd ' + two(h) + 'h' : h ? two(h) + ':' + two(m) + ':' + two(sec) : two(m) + ':' + two(sec);
    var up = l.close >= l.open;
    el.className = 'cd ' + (up ? 'up' : 'dn');
    el.style.display = 'block';
    el.style.top = (this.el.querySelector('.cv').offsetTop + px.y + 10) + 'px';
    el.style.left = (ax.left) + 'px';
    el.style.width = ax.width + 'px';
  };
  Pane.prototype.price = function () {
    var r = this.raw, l = r[r.length - 1]; if (!l) return;
    var ref = null, dayMs = 864e5;
    for (var i = r.length - 1; i >= 0; i--) { if (r[i].timestamp <= l.timestamp - dayMs) { ref = r[i].close; break; } }
    var px = this.el.querySelector('.px'), ch = this.el.querySelector('.chg');
    px.textContent = fmtP(l.close, this.prec);
    if (ref) { var c = (l.close / ref - 1) * 100; ch.textContent = (c >= 0 ? '+' : '') + c.toFixed(2) + '% 24h'; ch.className = 'chg ' + (c >= 0 ? 'up' : 'dn'); } else ch.textContent = '';
    if (App.active() === this) App.headPrice(l.close);
  };
  Pane.prototype.setSymbol = function (id) { this.cfg.symbol = id; persist(); this.load(); };
  Pane.prototype.setTf = function (tf) { this.cfg.tf = tf; persist(); this.load(); };
  Pane.prototype.setType = function (t) {
    var was = this.cfg.type; this.cfg.type = t; persist();
    this.chart.setStyles(chartStyles(t));
    if ((was === 'heikin') !== (t === 'heikin') && this.raw.length) { this.chart.applyNewData(this.display(this.raw), true); this.restoreDrawings(); this.runPine(true); }
  };
  Pane.prototype.theme = function () { this.chart.setStyles(chartStyles(this.cfg.type)); };

  /* Indicators */
  Pane.prototype.addInd = function (name, params, initial) {
    if (this.indPanes[name]) return;
    var main = !!MAIN_IND[name];
    var id = this.chart.createIndicator(name, main, main ? { id: 'candle_pane' } : { height: 110 });
    if (!id) return;
    this.indPanes[name] = id;
    if (params && params.length) this.chart.overrideIndicator({ name: name, calcParams: params }, id);
    if (!initial) { this.cfg.inds.push({ name: name }); persist(); }
  };
  Pane.prototype.removeInd = function (name) {
    var id = this.indPanes[name]; if (!id) return;
    this.chart.removeIndicator(id, name); delete this.indPanes[name];
    this.cfg.inds = this.cfg.inds.filter(function (x) { return x.name !== name; }); persist();
  };
  Pane.prototype.indParams = function (name) {
    var id = this.indPanes[name], m = id && this.chart.getIndicatorByPaneId(id, name);
    return m ? m.calcParams : [];
  };
  Pane.prototype.setIndParams = function (name, params) {
    var id = this.indPanes[name]; if (!id) return;
    this.chart.overrideIndicator({ name: name, calcParams: params }, id);
    this.cfg.inds.forEach(function (x) { if (x.name === name) x.params = params; }); persist();
  };

  /* Pine scripts on this chart */
  Pane.prototype.syncPine = function () {
    var self = this;
    var want = this.cfg.pine.filter(function (c) { return S.scripts.some(function (s) { return s.id === c.scriptId; }); });
    this.pine.forEach(function (p) { if (want.indexOf(p.cfg) < 0) p.remove(); });
    this.pine = want.map(function (c) {
      var ex = self.pine.filter(function (p) { return p.cfg === c; })[0];
      var script = S.scripts.filter(function (s) { return s.id === c.scriptId; })[0];
      if (ex) { ex.script = script; return ex; }
      return new Pine.Instance(self, c, script);
    });
    this.runPine(true);
  };
  Pane.prototype.runPine = function (now) {
    var self = this;
    if (!this.pine.length) return;
    if (now) { clearTimeout(this.pineT); this.pineT = null; this.pine.forEach(function (p) { p.run(); }); return; }
    if (this.pineT) return;
    this.pineT = setTimeout(function () { self.pineT = null; self.pine.forEach(function (p) { p.run(); }); }, 2000);
  };
  Pane.prototype.onPineError = function (inst, msg) { toast('Pine "' + inst.script.name + '": ' + msg, 6000); };

  /* Drawings: saved per market, shared by all timeframes */
  Pane.prototype.handlers = function () {
    var self = this;
    return {
      onDrawEnd: function (e) { self.saveRec(e.overlay); return false; },
      onPressedMoveEnd: function (e) { self.saveRec(e.overlay); return false; },
      onRemoved: function (e) { self.delRec(e.overlay.id); return false; },
      onSelected: function (e) { App.select(self, e.overlay.id); return false; },
      onDeselected: function () { App.deselect(); return false; },
      onDoubleClick: function (e) { if (TEXT_TOOLS[e.overlay.name]) self.editText(e.overlay.id); return false; }
    };
  };
  Pane.prototype.recs = function () { return S.drawings[this.cfg.symbol] || (S.drawings[this.cfg.symbol] = []); };
  Pane.prototype.findRec = function (id) { return this.recs().filter(function (r) { return r.id === id; })[0]; };
  Pane.prototype.pointsOf = function (ov) {
    var list = this.chart.getDataList(), ms = Feeds.tfMs(this.cfg.tf), lastI = list.length - 1;
    return (ov.points || []).map(function (p) {
      var ts = p.timestamp;
      if (ts == null && p.dataIndex != null && list.length) ts = p.dataIndex <= lastI ? list[Math.max(0, p.dataIndex)].timestamp : list[lastI].timestamp + (p.dataIndex - lastI) * ms;
      return { timestamp: ts, value: p.value };
    });
  };
  Pane.prototype.saveRec = function (ov) {
    var recs = this.recs(), rec = this.findRec(ov.id);
    if (!rec) { rec = { id: ov.id, name: ov.name, styles: ov.styles || null, extendData: ov.extendData, lock: !!ov.lock }; recs.push(rec); }
    rec.points = this.pointsOf(ov);
    persist();
    App.syncDrawings(this);
  };
  Pane.prototype.delRec = function (id) {
    if (this.restoring) return;
    var recs = this.recs(), n = recs.length;
    S.drawings[this.cfg.symbol] = recs.filter(function (r) { return r.id !== id; });
    if (S.drawings[this.cfg.symbol].length !== n) { persist(); App.syncDrawings(this); }
    if (App.sel && App.sel.id === id) App.deselect();
  };
  Pane.prototype.restoreDrawings = function () {
    var self = this, h = this.handlers();
    this.restoring = true;
    this.chart.removeOverlay();
    this.restoring = false;
    if (!this.chart.getDataList().length) return;
    this.recs().forEach(function (r) {
      if (!r.points || !r.points.length) return;
      var o = Object.assign({ name: r.name, id: r.id, points: r.points, extendData: r.extendData, lock: !!r.lock, visible: !S.settings.hideAll, mode: S.settings.magnet ? 'weak_magnet' : 'normal' }, h);
      if (r.styles) o.styles = r.styles;
      try { self.chart.createOverlay(o); } catch (e) {}
    });
  };
  Pane.prototype.startTool = function (name, text) {
    var st = drawStyles(S.settings.color, S.settings.width, false);
    var o = Object.assign({ name: name, id: uid('d'), styles: st, mode: S.settings.magnet ? 'weak_magnet' : 'normal' }, this.handlers());
    if (text != null) o.extendData = text;
    this.chart.createOverlay(o);
  };
  Pane.prototype.editText = async function (id) {
    var rec = this.findRec(id); if (!rec) return;
    var t = await ask('Editar texto', 'Texto', rec.extendData || '');
    if (t == null) return;
    rec.extendData = t; this.chart.overrideOverlay({ id: id, extendData: t }); persist(); App.syncDrawings(this);
  };
  Pane.prototype.styleRec = function (id, patch) {
    var rec = this.findRec(id); if (!rec) return;
    var cur = rec.look || { color: S.settings.color, width: S.settings.width, dashed: false };
    Object.assign(cur, patch); rec.look = cur;
    rec.styles = drawStyles(cur.color, cur.width, cur.dashed);
    this.chart.overrideOverlay({ id: id, styles: rec.styles });
    persist(); App.syncDrawings(this);
  };
  Pane.prototype.lockRec = function (id) {
    var rec = this.findRec(id); if (!rec) return;
    rec.lock = !rec.lock; this.chart.overrideOverlay({ id: id, lock: rec.lock }); persist(); App.syncDrawings(this);
    return rec.lock;
  };
  Pane.prototype.picture = function () {
    var dark = S.settings.theme !== 'light';
    try { return this.chart.getConvertPictureUrl(true, 'jpeg', dark ? '#0f1214' : '#ffffff'); } catch (e) { return null; }
  };
