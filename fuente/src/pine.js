/* Atalaya: Pine Script support through PineTS (LuxAlgo, AGPL-3.0). */
var Pine = (function () {
  'use strict';
  var K = klinecharts;
  var PTS = window.PineTSLib;
  var TFP = { '1m': '1', '2m': '2', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '12h': '720', '1D': 'D', '1W': 'W', '1M': 'M' };
  var DRAW_STYLES = { shape: 1, char: 1, background: 1, fill: 1, barcolor: 1, label: 1, drawing_line: 1, drawing_box: 1, linefill: 1, drawing_polyline: 1, table: 1 };

  function available() { return !!(PTS && PTS.PineTS && PTS.Indicator); }

  function inputsMeta(code) {
    var ind = new PTS.Indicator(code);
    return Promise.resolve(ind.prepare()).then(function () { return ind.getInputsMeta() || []; });
  }

  /* Run a script on a list of bars. Returns a plain description the chart can draw. */
  async function compute(code, inputs, bars, ticker, tf) {
    var ms = Feeds.tfMs(tf);
    var candles = bars.map(function (k) { return { open: k.open, high: k.high, low: k.low, close: k.close, volume: k.volume || 0, openTime: k.timestamp, closeTime: k.timestamp + ms - 1 }; });
    var ind = new PTS.Indicator(code, inputs || {});
    var ctx = await new PTS.PineTS(candles, ticker, TFP[tf] || '1').run(ind);
    var meta = ctx.indicator || {};
    var series = [], draws = [], i = 0, byTitle = {};
    Object.keys(ctx.plots || {}).forEach(function (key) {
      var pl = ctx.plots[key], o = pl.options || {}, st = o.style || '';
      var map = new Map();
      (pl.data || []).forEach(function (d) { map.set(d.time, d); });
      var item = { key: key, title: pl.title || key, style: st, options: o, map: map, data: pl.data || [] };
      byTitle[item.title] = item; byTitle[key] = item;
      if (key.indexOf('__') === 0 || DRAW_STYLES[st]) { draws.push(item); return; }
      item.fk = 'p' + (i++);
      series.push(item);
    });
    return { title: meta.shorttitle || meta.title || 'Pine', overlay: !!meta.overlay, series: series, draws: draws, byTitle: byTitle, warnings: ctx.warnings || [] };
  }

  function num(v) { return typeof v === 'number' && isFinite(v) ? v : null; }

  function figureFor(s) {
    var st = s.style, type = 'line';
    if (/histogram|columns/.test(st)) type = 'bar';
    else if (/circles|cross/.test(st)) type = 'circle';
    var base = s.options.color || '#2962ff';
    return {
      key: s.fk, title: s.title + ': ', type: type, baseValue: 0,
      styles: function (data) {
        var cur = data.current && data.current.indicatorData, c = (cur && cur['c_' + s.fk]) || base;
        return type === 'bar' ? { color: c, borderColor: c, style: 'fill' } : type === 'circle' ? { color: c, borderColor: c, style: 'fill' } : { color: c, size: s.options.linewidth || 1 };
      }
    };
  }

  function shapePath(ctx, shape, x, y, r) {
    ctx.beginPath();
    if (/triangle_up|arrow_up|label_up/.test(shape)) { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r); ctx.lineTo(x - r, y + r); ctx.closePath(); }
    else if (/triangle_down|arrow_down|label_down/.test(shape)) { ctx.moveTo(x, y + r); ctx.lineTo(x + r, y - r); ctx.lineTo(x - r, y - r); ctx.closePath(); }
    else if (/square/.test(shape)) ctx.rect(x - r, y - r, 2 * r, 2 * r);
    else if (/diamond/.test(shape)) { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y); ctx.lineTo(x, y + r); ctx.lineTo(x - r, y); ctx.closePath(); }
    else if (/xcross|cross/.test(shape)) { ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r); }
    else ctx.arc(x, y, r, 0, Math.PI * 2);
  }

  function colOf(c, d) { return c || d; }

  /* Custom drawing of shapes, background colours, fills, labels, lines and boxes. */
  function drawExtras(res, p, overlay) {
    var ctx = p.ctx, list = p.kLineDataList, vr = p.visibleRange, xA = p.xAxis, yA = p.yAxis, b = p.bounding, half = (p.barSpace.bar || 6) / 2;
    var from = Math.max(0, vr.from), to = Math.min(list.length, vr.to);
    ctx.save();
    res.draws.forEach(function (d) {
      var st = d.style;
      if (st === 'background') {
        for (var i = from; i < to; i++) { var e = d.map.get(list[i].timestamp), c = e && ((e.options && e.options.color) || null); if (!c || e.value === null && !(e.options && e.options.color)) continue; ctx.fillStyle = c; var x = xA.convertToPixel(i); ctx.fillRect(x - p.barSpace.halfGapBar, 0, p.barSpace.gapBar, b.height); }
      } else if (st === 'fill') {
        var a = res.byTitle[d.options.plot1], z = res.byTitle[d.options.plot2];
        if (!a || !z) return;
        for (var j = Math.max(from, 1); j < to; j++) {
          var t0 = list[j - 1].timestamp, t1 = list[j].timestamp;
          var a0 = a.map.get(t0), a1 = a.map.get(t1), z0 = z.map.get(t0), z1 = z.map.get(t1);
          if (!a0 || !a1 || !z0 || !z1 || num(a0.value) === null || num(a1.value) === null || num(z0.value) === null || num(z1.value) === null) continue;
          var fe = d.map.get(t1), fc = (fe && fe.options && fe.options.color) || d.options.color;
          if (!fc) continue;
          var x0 = xA.convertToPixel(j - 1), x1 = xA.convertToPixel(j);
          ctx.fillStyle = fc; ctx.beginPath();
          ctx.moveTo(x0, yA.convertToPixel(a0.value)); ctx.lineTo(x1, yA.convertToPixel(a1.value)); ctx.lineTo(x1, yA.convertToPixel(z1.value)); ctx.lineTo(x0, yA.convertToPixel(z0.value)); ctx.closePath(); ctx.fill();
        }
      } else if (st === 'shape' || st === 'char') {
        for (var k = from; k < to; k++) {
          var bar = list[k], en = d.map.get(bar.timestamp);
          if (!en || en.value === false || en.value === null || en.value === undefined || (typeof en.value === 'number' && !isFinite(en.value))) continue;
          var o = Object.assign({}, d.options, en.options || {}), shape = o.shape || '', loc = o.location || 'AboveBar';
          if (d.key.indexOf('plotarrow') === 0 && typeof en.value === 'number') { if (en.value === 0) continue; shape = en.value > 0 ? 'shape_arrow_up' : 'shape_arrow_down'; loc = en.value > 0 ? 'BelowBar' : 'AboveBar'; }
          var xx = xA.convertToPixel(k), yy, r = Math.max(3, Math.min(7, half + 1)), col = o.color || (st === 'char' ? '#e6eaec' : '#2962ff');
          if (!overlay && /Bar/.test(loc)) loc = loc === 'AboveBar' ? 'Top' : 'Bottom';
          if (loc === 'AboveBar') yy = yA.convertToPixel(bar.high) - r - 6;
          else if (loc === 'BelowBar') yy = yA.convertToPixel(bar.low) + r + 6;
          else if (loc === 'Top') yy = r + 4;
          else if (loc === 'Bottom') yy = b.height - r - 4;
          else yy = yA.convertToPixel(typeof en.value === 'number' ? en.value : bar.close);
          ctx.fillStyle = col; ctx.strokeStyle = col;
          if (st === 'char') { ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(o.char || '•', xx, yy); }
          else { shapePath(ctx, shape, xx, yy, r); if (/cross/.test(shape)) { ctx.lineWidth = 1.5; ctx.stroke(); } else ctx.fill(); }
          if (o.text) { ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = loc === 'BelowBar' || loc === 'Bottom' ? 'top' : 'bottom'; ctx.fillStyle = o.textcolor || col; ctx.fillText(String(o.text), xx, loc === 'BelowBar' || loc === 'Bottom' ? yy + r + 2 : yy - r - 2); }
        }
      } else if (d.key === '__lines__' || d.key === '__boxes__' || d.key === '__labels__') {
        var objs = {};
        d.data.forEach(function (e) { (e.value || []).forEach(function (o) { objs[o.id] = o; }); });
        var idxOf = function (v, xloc) {
          if (xloc === 'bt' || xloc === 'bar_time') { for (var q = list.length - 1; q >= 0; q--) if (list[q].timestamp <= v) return q; return 0; }
          return v;
        };
        Object.keys(objs).forEach(function (id) {
          var o = objs[id]; if (o._deleted) return;
          if (d.key === '__lines__') {
            var X1 = xA.convertToPixel(idxOf(o.x1, o.xloc)), X2 = xA.convertToPixel(idxOf(o.x2, o.xloc)), Y1 = yA.convertToPixel(o.y1), Y2 = yA.convertToPixel(o.y2);
            if (/r|both/.test(o.extend || '') && X2 !== X1) { var sl = (Y2 - Y1) / (X2 - X1); Y2 = Y2 + sl * (b.width - X2); X2 = b.width; }
            ctx.strokeStyle = o.color || '#2962ff'; ctx.lineWidth = o.width || 1; ctx.setLineDash(/dash/.test(o.style) ? [6, 4] : /dot/.test(o.style) ? [2, 3] : []);
            ctx.beginPath(); ctx.moveTo(X1, Y1); ctx.lineTo(X2, Y2); ctx.stroke(); ctx.setLineDash([]);
          } else if (d.key === '__boxes__') {
            var L = xA.convertToPixel(idxOf(o.left, o.xloc)), R = xA.convertToPixel(idxOf(o.right, o.xloc)), T = yA.convertToPixel(o.top), B = yA.convertToPixel(o.bottom);
            if (/r|both/.test(o.extend || '')) R = b.width;
            if (o.bgcolor) { ctx.fillStyle = o.bgcolor; ctx.fillRect(L, Math.min(T, B), R - L, Math.abs(B - T)); }
            if (o.border_color) { ctx.strokeStyle = o.border_color; ctx.lineWidth = o.border_width || 1; ctx.strokeRect(L, Math.min(T, B), R - L, Math.abs(B - T)); }
            if (o.text) { ctx.fillStyle = o.text_color || '#e6eaec'; ctx.font = '12px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(String(o.text), (L + R) / 2, (T + B) / 2); }
          } else {
            var xi = idxOf(o.x, o.xloc), lx = xA.convertToPixel(xi), bar2 = list[Math.max(0, Math.min(list.length - 1, xi))], ly;
            if (o.yloc === 'ab' && bar2) ly = yA.convertToPixel(bar2.high); else if (o.yloc === 'bl' && bar2) ly = yA.convertToPixel(bar2.low); else ly = yA.convertToPixel(o.y);
            var fs = /tiny/.test(o.size || '') ? 9 : /small/.test(o.size || '') ? 11 : /large|huge/.test(o.size || '') ? 14 : 12;
            var lines = String(o.text || '').split('\n'); ctx.font = fs + 'px sans-serif';
            var w = 0; lines.forEach(function (t) { w = Math.max(w, ctx.measureText(t).width); }); w += 10;
            var lh = fs + 3, h = lines.length * lh + 6, st2 = o.style || '', top;
            /* label_up hangs under the point, label_down sits above it, others are centred */
            if (/label_up|arrowup|triangleup/.test(st2) || o.yloc === 'bl') top = ly + 6;
            else if (/label_down|arrowdown|triangledown/.test(st2) || o.yloc === 'ab') top = ly - 6 - h;
            else top = ly - h / 2;
            if (!/none/.test(st2)) {
              ctx.fillStyle = o.color || '#2962ff'; ctx.fillRect(lx - w / 2, top, w, h);
              if (top > ly) { ctx.beginPath(); ctx.moveTo(lx - 4, top); ctx.lineTo(lx + 4, top); ctx.lineTo(lx, ly + 1); ctx.closePath(); ctx.fill(); }
              else if (top + h < ly) { ctx.beginPath(); ctx.moveTo(lx - 4, top + h); ctx.lineTo(lx + 4, top + h); ctx.lineTo(lx, ly - 1); ctx.closePath(); ctx.fill(); }
            }
            ctx.fillStyle = o.textcolor || '#ffffff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            lines.forEach(function (t, n) { ctx.fillText(t, lx, top + 3 + lh * n + lh / 2); });
          }
        });
      } else if (d.key === '__tables__') {
        var tabs = {};
        d.data.forEach(function (e) { (e.value || []).forEach(function (o) { tabs[o.id] = o; }); });
        Object.keys(tabs).forEach(function (id) { var tb = tabs[id]; if (!tb._deleted) drawTable(ctx, tb, b); });
      }
    });
    ctx.restore();
  }

  /* Pine tables: a grid of cells pinned to a corner or edge of the pane. */
  function drawTable(ctx, tb, b) {
    var rows = tb.cells || [], nR = rows.length, nC = 0, i, j;
    rows.forEach(function (r) { nC = Math.max(nC, (r || []).length); });
    if (!nR || !nC) return;
    var fsOf = function (s) { return /tiny/.test(s || '') ? 9 : /small/.test(s || '') ? 11 : /large|huge/.test(s || '') ? 14 : 12; };
    var cw = [], rh = [];
    for (j = 0; j < nC; j++) cw[j] = 0;
    for (i = 0; i < nR; i++) {
      rh[i] = 0;
      for (j = 0; j < nC; j++) {
        var c = rows[i] && rows[i][j]; if (!c) continue;
        var fs = fsOf(c.text_size), ls = String(c.text == null ? '' : c.text).split('\n');
        ctx.font = fs + 'px sans-serif';
        ls.forEach(function (t) { cw[j] = Math.max(cw[j], ctx.measureText(t).width + 12); });
        rh[i] = Math.max(rh[i], ls.length * (fs + 3) + 6);
      }
    }
    var W = cw.reduce(function (a, v) { return a + v; }, 0), H = rh.reduce(function (a, v) { return a + v; }, 0), pad = 8;
    var pos = tb.position || 'top_right', x0, y0;
    x0 = /left/.test(pos) ? pad : /right/.test(pos) ? b.width - W - pad : (b.width - W) / 2;
    y0 = /^top/.test(pos) ? pad : /^bottom/.test(pos) ? b.height - H - pad : (b.height - H) / 2;
    if (tb.bgcolor) { ctx.fillStyle = tb.bgcolor; ctx.fillRect(x0, y0, W, H); }
    var y = y0;
    for (i = 0; i < nR; i++) {
      var x = x0;
      for (j = 0; j < nC; j++) {
        var cc = rows[i] && rows[i][j];
        if (cc) {
          if (cc.bgcolor) { ctx.fillStyle = cc.bgcolor; ctx.fillRect(x, y, cw[j], rh[i]); }
          var f2 = fsOf(cc.text_size), l2 = String(cc.text == null ? '' : cc.text).split('\n');
          ctx.font = f2 + 'px sans-serif'; ctx.fillStyle = cc.text_color || '#e6eaec'; ctx.textBaseline = 'middle';
          var al = cc.text_halign || 'center'; ctx.textAlign = /left/.test(al) ? 'left' : /right/.test(al) ? 'right' : 'center';
          var tx = /left/.test(al) ? x + 6 : /right/.test(al) ? x + cw[j] - 6 : x + cw[j] / 2;
          l2.forEach(function (t, n) { ctx.fillText(t, tx, y + 3 + (f2 + 3) * n + (f2 + 3) / 2); });
        }
        x += cw[j];
      }
      y += rh[i];
    }
    if (tb.border_color && tb.border_width) { ctx.strokeStyle = tb.border_color; ctx.lineWidth = 1; ctx.strokeRect(x0, y0, W, H); }
  }

  /* One script placed on one chart pane. */
  function Instance(pane, cfg, script) {
    this.pane = pane; this.cfg = cfg; this.script = script;
    this.name = 'PINE_' + cfg.id; this.res = null; this.ver = 0; this.paneId = null; this.busy = false; this.queued = false; this.sig = '';
    this.error = null;
  }
  Instance.prototype.register = function () {
    var self = this, res = this.res;
    K.registerIndicator({
      name: self.name, shortName: res.title, series: res.overlay ? 'price' : 'normal',
      precision: res.overlay ? self.pane.prec : 2, calcParams: [self.ver], shouldOhlc: false,
      figures: res.series.map(figureFor),
      calc: function (list) {
        var r = self.res; if (!r) return list.map(function () { return {}; });
        return list.map(function (k) {
          var o = {};
          r.series.forEach(function (s) {
            var e = s.map.get(k.timestamp); if (!e) return;
            var v = num(e.value); if (v === null) return;
            o[s.fk] = v; var c = e.options && e.options.color; if (c) o['c_' + s.fk] = c;
          });
          return o;
        });
      },
      draw: function (p) { if (self.res && self.res.draws.length) drawExtras(self.res, p, self.res.overlay); return false; }
    });
  };
  Instance.prototype.run = async function () {
    if (this.busy) { this.queued = true; return; }
    var bars = this.pane.chart.getDataList();
    if (!bars || bars.length < 2) return;
    this.busy = true;
    try {
      var res = await compute(this.script.code, this.cfg.inputs, bars, Feeds.labelFor(this.pane.cfg.symbol), this.pane.cfg.tf);
      var sig = res.overlay + '|' + res.series.map(function (s) { return s.fk + s.style + s.title; }).join(',');
      this.res = res; this.error = null; this.ver++;
      var chart = this.pane.chart;
      if (sig !== this.sig) {
        if (this.paneId) chart.removeIndicator(this.paneId, this.name);
        this.register();
        this.paneId = chart.createIndicator(this.name, res.overlay, res.overlay ? { id: 'candle_pane' } : { height: 120 });
        this.sig = sig;
      } else {
        chart.overrideIndicator({ name: this.name, calcParams: [this.ver] }, this.paneId);
      }
    } catch (e) {
      this.error = (e && e.message) || String(e);
      if (this.pane.onPineError) this.pane.onPineError(this, this.error);
    }
    this.busy = false;
    if (this.queued) { this.queued = false; this.run(); }
  };
  Instance.prototype.remove = function () { if (this.paneId) this.pane.chart.removeIndicator(this.paneId, this.name); this.paneId = null; this.sig = ''; };

  var EXAMPLES = [
    { name: 'Cruce de EMAs', code: '//@version=6\nindicator("Cruce de EMAs", overlay=true)\nrapida = input.int(9, "EMA rápida")\nlenta = input.int(21, "EMA lenta")\nf = ta.ema(close, rapida)\ns = ta.ema(close, lenta)\nplot(f, "Rápida", color=color.orange, linewidth=2)\nplot(s, "Lenta", color=color.blue, linewidth=2)\nplotshape(ta.crossover(f, s), "Compra", shape.triangleup, location.belowbar, color.green)\nplotshape(ta.crossunder(f, s), "Venta", shape.triangledown, location.abovebar, color.red)\n' },
    { name: 'RSI con zonas', code: '//@version=6\nindicator("RSI con zonas")\nlen = input.int(14, "Longitud")\nr = ta.rsi(close, len)\nplot(r, "RSI", color = r > 70 ? color.red : r < 30 ? color.green : color.purple, linewidth=2)\nhline(70, "Sobrecompra")\nhline(30, "Sobreventa")\nbgcolor(r > 70 ? color.new(color.red, 85) : r < 30 ? color.new(color.green, 85) : na)\n' },
    { name: 'Bandas de Bollinger con relleno', code: '//@version=6\nindicator("BB relleno", overlay=true)\nlen = input.int(20, "Longitud")\nmult = input.float(2.0, "Desviaciones")\n[m, u, l] = ta.bb(close, len, mult)\nplot(m, "Media", color=color.orange)\np1 = plot(u, "Superior", color=color.teal)\np2 = plot(l, "Inferior", color=color.teal)\nfill(p1, p2, color.new(color.teal, 88))\n' },
    { name: 'MACD histograma', code: '//@version=6\nindicator("MACD")\n[m, s, h] = ta.macd(close, 12, 26, 9)\nplot(h, "Histograma", style=plot.style_columns, color = h >= 0 ? color.new(color.green, 30) : color.new(color.red, 30))\nplot(m, "MACD", color=color.blue)\nplot(s, "Señal", color=color.orange)\n' },
    { name: 'Máximo y mínimo del día anterior', code: '//@version=6\nindicator("Máx/mín previo", overlay=true)\nvar float ph = na\nvar float pl = na\nvar float h = na\nvar float l = na\nif ta.change(time("D")) != 0\n    ph := h\n    pl := l\n    h := high\n    l := low\nelse\n    h := na(h) ? high : math.max(h, high)\n    l := na(l) ? low : math.min(l, low)\nplot(ph, "Máximo previo", color=color.green, style=plot.style_stepline)\nplot(pl, "Mínimo previo", color=color.red, style=plot.style_stepline)\n' }
  ];

  var BUILTINS = (typeof PINE_BUILTINS !== 'undefined' && PINE_BUILTINS) || [];

  return { available: available, compute: compute, inputsMeta: inputsMeta, Instance: Instance, EXAMPLES: EXAMPLES, BUILTINS: BUILTINS };
})();
