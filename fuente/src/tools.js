/* Atalaya: own drawing tools and indicators for KLineChart. */
(function () {
  'use strict';
  var K = klinecharts;
  function fmt(v, p) { return (+v).toFixed(p); }
  function pct(a, b) { return b ? ((a - b) / b * 100).toFixed(2) + '%' : ''; }
  function tag(x, y, text, bg, align, base) {
    return { type: 'text', ignoreEvent: true, attrs: { x: x, y: y, text: text, align: align || 'center', baseline: base || 'middle' }, styles: { color: '#ffffff', backgroundColor: bg, borderColor: bg, paddingLeft: 6, paddingRight: 6, paddingTop: 3, paddingBottom: 3, borderRadius: 3, size: 12 } };
  }

  /* Long / short position: click entry, then target, then stop. */
  K.registerOverlay({
    name: 'position',
    totalStep: 4,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: function (p) {
      var c = p.coordinates, pts = p.overlay.points, prec = p.precision.price;
      if (c.length < 2) return [];
      var x0 = c[0].x, x1 = c[1].x, left = Math.min(x0, x1), w = Math.max(Math.abs(x1 - x0), 30);
      var ey = c[0].y, ty = c[1].y;
      var sy = c.length > 2 ? c[2].y : ey + (ey - ty) / 2;
      var e = pts[0].value, t = pts[1].value, s = pts.length > 2 && pts[2].value != null ? pts[2].value : e - (t - e) / 2;
      var long = t >= e, reward = Math.abs(t - e), risk = Math.abs(e - s), rr = risk ? (reward / risk).toFixed(2) : '–';
      var g = 'rgba(34,176,125,0.20)', r = 'rgba(240,69,75,0.20)';
      var cx = left + w / 2;
      return [
        { type: 'rect', ignoreEvent: true, attrs: { x: left, y: Math.min(ey, ty), width: w, height: Math.abs(ty - ey) }, styles: { style: 'fill', color: g } },
        { type: 'rect', ignoreEvent: true, attrs: { x: left, y: Math.min(ey, sy), width: w, height: Math.abs(sy - ey) }, styles: { style: 'fill', color: r } },
        { type: 'line', attrs: { coordinates: [{ x: left, y: ey }, { x: left + w, y: ey }] }, styles: { color: '#8d989e', size: 1 } },
        tag(cx, ty, (long ? 'Objetivo ' : 'Objetivo ') + fmt(t, prec) + '  (' + (long ? '+' : '-') + fmt(reward, prec) + ', ' + pct(t, e) + ')', '#1c9a6c'),
        tag(cx, sy, 'Stop ' + fmt(s, prec) + '  (' + fmt(risk, prec) + ', ' + pct(s, e) + ')', '#d63c42'),
        tag(cx, ey, (long ? 'Largo' : 'Corto') + ' en ' + fmt(e, prec) + '  ·  R:R ' + rr, '#41494f')
      ];
    },
    performEventMoveForDrawing: function (p) {
      if (p.currentStep === 3) { p.points[2].timestamp = p.points[1].timestamp; p.points[2].dataIndex = p.points[1].dataIndex; }
    },
    performEventPressedMove: function (p) {
      var pts = p.points;
      if (pts.length < 3) return;
      if (p.performPointIndex === 1) { pts[2].timestamp = pts[1].timestamp; pts[2].dataIndex = pts[1].dataIndex; }
      if (p.performPointIndex === 2) { pts[1].timestamp = pts[2].timestamp; pts[1].dataIndex = pts[2].dataIndex; }
    }
  });

  /* Measure: price change, percent and bars between two points. */
  K.registerOverlay({
    name: 'measure',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: function (p) {
      var c = p.coordinates, pts = p.overlay.points, prec = p.precision.price;
      if (c.length < 2) return [];
      var up = pts[1].value >= pts[0].value, col = up ? 'rgba(34,176,125,0.18)' : 'rgba(240,69,75,0.18)';
      var bars = (pts[1].dataIndex || 0) - (pts[0].dataIndex || 0);
      var d = pts[1].value - pts[0].value;
      return [
        { type: 'rect', ignoreEvent: true, attrs: { x: Math.min(c[0].x, c[1].x), y: Math.min(c[0].y, c[1].y), width: Math.abs(c[1].x - c[0].x), height: Math.abs(c[1].y - c[0].y) }, styles: { style: 'fill', color: col } },
        { type: 'line', attrs: { coordinates: [c[0], c[1]] }, styles: { color: up ? '#22b07d' : '#f0454b', size: 1, style: 'dashed' } },
        tag((c[0].x + c[1].x) / 2, up ? Math.min(c[0].y, c[1].y) - 14 : Math.max(c[0].y, c[1].y) + 14, (d >= 0 ? '+' : '') + fmt(d, prec) + ' (' + pct(pts[1].value, pts[0].value) + ') · ' + bars + ' velas', up ? '#1c9a6c' : '#d63c42')
      ];
    }
  });

  /* Free text placed on the chart; text lives in extendData. */
  K.registerOverlay({
    name: 'texto',
    totalStep: 2,
    needDefaultPointFigure: false,
    needDefaultXAxisFigure: false,
    needDefaultYAxisFigure: false,
    createPointFigures: function (p) {
      var c = p.coordinates[0], st = (p.overlay.styles && p.overlay.styles.text) || {};
      if (!c) return [];
      return [{ type: 'text', attrs: { x: c.x, y: c.y, text: String(p.overlay.extendData || 'Texto'), align: 'left', baseline: 'middle' }, styles: { color: st.color || '#e6eaec', size: st.size || 14, backgroundColor: 'rgba(0,0,0,0)', borderColor: 'rgba(0,0,0,0)', paddingLeft: 2, paddingRight: 2 } }];
    }
  });

  /* Horizontal zone: a box from one price to another, extended to the right. */
  K.registerOverlay({
    name: 'zona',
    totalStep: 3,
    needDefaultPointFigure: true,
    needDefaultXAxisFigure: true,
    needDefaultYAxisFigure: true,
    createPointFigures: function (p) {
      var c = p.coordinates, b = p.bounding, st = (p.overlay.styles && p.overlay.styles.polygon) || {};
      if (c.length < 2) return [];
      return [{ type: 'rect', attrs: { x: c[0].x, y: Math.min(c[0].y, c[1].y), width: b.width - c[0].x, height: Math.abs(c[1].y - c[0].y) }, styles: { style: 'stroke_fill', color: st.color || 'rgba(255,90,54,0.14)', borderColor: st.borderColor || 'rgba(255,90,54,0.7)', borderSize: 1 } }];
    }
  });

  /* ---------- Extra indicators ---------- */
  K.registerIndicator({
    name: 'VWAP', shortName: 'VWAP', series: 'price', precision: 2, calcParams: [], shouldOhlc: false,
    figures: [{ key: 'vwap', title: 'VWAP: ', type: 'line' }],
    calc: function (list) {
      var day = null, pv = 0, vv = 0;
      return list.map(function (k) {
        var d = new Date(k.timestamp); var key = d.getUTCFullYear() + '-' + d.getUTCMonth() + '-' + d.getUTCDate();
        if (key !== day) { day = key; pv = 0; vv = 0; }
        var tp = (k.high + k.low + k.close) / 3, v = k.volume || 0;
        pv += tp * v; vv += v;
        return { vwap: vv ? pv / vv : tp };
      });
    }
  });
  K.registerIndicator({
    name: 'ATR', shortName: 'ATR', precision: 2, calcParams: [14],
    figures: [{ key: 'atr', title: 'ATR: ', type: 'line' }],
    calc: function (list, ind) {
      var n = ind.calcParams[0] || 14, prev = null, atr = null;
      return list.map(function (k, i) {
        var tr = prev ? Math.max(k.high - k.low, Math.abs(k.high - prev.close), Math.abs(k.low - prev.close)) : k.high - k.low;
        prev = k;
        atr = atr === null ? tr : (atr * (n - 1) + tr) / n;
        return i >= n - 1 ? { atr: atr } : {};
      });
    }
  });
  K.registerIndicator({
    name: 'SUPERTREND', shortName: 'Supertrend', series: 'price', precision: 2, calcParams: [10, 3],
    figures: [
      { key: 'up', title: 'Alcista: ', type: 'line', styles: function () { return { color: '#22b07d' }; } },
      { key: 'dn', title: 'Bajista: ', type: 'line', styles: function () { return { color: '#f0454b' }; } }
    ],
    calc: function (list, ind) {
      var n = ind.calcParams[0] || 10, m = ind.calcParams[1] || 3, atr = null, prev = null, ub = 0, lb = 0, dir = 1;
      return list.map(function (k, i) {
        var tr = prev ? Math.max(k.high - k.low, Math.abs(k.high - prev.close), Math.abs(k.low - prev.close)) : k.high - k.low;
        atr = atr === null ? tr : (atr * (n - 1) + tr) / n;
        var hl = (k.high + k.low) / 2, nub = hl + m * atr, nlb = hl - m * atr;
        ub = prev && (nub < ub || prev.close > ub) ? nub : (prev ? ub : nub);
        lb = prev && (nlb > lb || prev.close < lb) ? nlb : (prev ? lb : nlb);
        if (prev) { if (dir === 1 && k.close < lb) dir = -1; else if (dir === -1 && k.close > ub) dir = 1; }
        prev = k;
        if (i < n) return {};
        return dir === 1 ? { up: lb } : { dn: ub };
      });
    }
  });
})();
