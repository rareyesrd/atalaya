/* Atalaya: market data feeds (free, no API key). */
var Feeds = (function () {
  'use strict';
  var TF = {
    '1m': 6e4, '2m': 12e4, '3m': 18e4, '5m': 3e5, '15m': 9e5, '30m': 18e5, '1h': 36e5, '2h': 72e5,
    '4h': 144e5, '12h': 432e5, '1D': 864e5, '1W': 6048e5, '1M': 2592e6
  };
  function tfMs(tf) { return TF[tf] || 6e4; }
  function lowerTf(tf) { return tf === '1D' ? '1d' : tf === '1W' ? '1w' : tf; }
  function decimals(s) {
    s = String(s);
    if (s.indexOf('e-') > 0) return Math.min(10, parseInt(s.split('e-')[1], 10) + 2);
    if (s.indexOf('.') < 0) return 0;
    s = s.replace(/0+$/, '');
    var d = s.length - s.indexOf('.') - 1;
    return d < 0 ? 0 : d;
  }
  function precFrom(price) {
    var d = decimals(price), v = Math.abs(+price);
    if (v >= 1000) d = Math.max(d, 1); else if (v >= 1) d = Math.max(d, 2); else d = Math.max(d, 4);
    return Math.min(d, 8);
  }
  async function getJSON(url, opts) {
    var r = await fetch(url, opts);
    if (!r.ok) throw new Error('HTTP ' + r.status + ' en ' + url.split('?')[0]);
    return r.json();
  }

  /* A reconnecting WebSocket. onOpen(ws) sends subscriptions. */
  function Sock(url, onOpen, onMsg, onState, pingMsg) {
    var ws, dead = false, tries = 0, ping;
    function open() {
      if (dead) return;
      onState('connecting');
      try { ws = new WebSocket(url); } catch (e) { retry(); return; }
      ws.onopen = function () {
        tries = 0; onState('live'); onOpen(ws);
        if (pingMsg) ping = setInterval(function () { try { ws.send(pingMsg); } catch (e) {} }, 25000);
      };
      ws.onmessage = function (ev) { var m; try { m = JSON.parse(ev.data); } catch (e) { return; } onMsg(m); };
      ws.onclose = function () { clearInterval(ping); if (!dead) { onState('reconnecting'); retry(); } };
      ws.onerror = function () { try { ws.close(); } catch (e) {} };
    }
    function retry() { tries++; setTimeout(open, Math.min(15000, 800 * tries)); }
    open();
    return { close: function () { dead = true; clearInterval(ping); try { ws && ws.close(); } catch (e) {} }, send: function (m) { try { ws && ws.readyState === 1 && ws.send(m); } catch (e) {} } };
  }

  /* ---------- Binance (spot and USD-M futures) ---------- */
  function binance(kind) {
    var fut = kind === 'BNF';
    var rest = fut ? ['https://fapi.binance.com/fapi/v1'] : ['https://api.binance.com/api/v3', 'https://data-api.binance.vision/api/v3'];
    var wsBase = fut ? 'wss://fstream.binance.com/ws/' : 'wss://stream.binance.com:9443/ws/';
    var lim = fut ? 1500 : 1000;
    async function call(path) {
      var err;
      for (var i = 0; i < rest.length; i++) {
        try { return await getJSON(rest[i] + path); } catch (e) { err = e; }
      }
      throw err;
    }
    function bar(k) { return { timestamp: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; }
    return {
      id: kind,
      name: fut ? 'Binance Futuros' : 'Binance',
      tfs: Object.keys(TF),
      history: async function (sym, tf, endTime) {
        var q = '/klines?symbol=' + encodeURIComponent(sym) + '&interval=' + lowerTf(tf) + '&limit=' + lim + (endTime ? '&endTime=' + (endTime - 1) : '');
        var a = await call(q);
        return a.map(bar);
      },
      subscribe: function (sym, tf, onBar, onState) {
        return Sock(wsBase + sym.toLowerCase() + '@kline_' + lowerTf(tf), function () {}, function (m) {
          var k = m.k || (m.data && m.data.k);
          if (!k) return;
          onBar({ timestamp: +k.t, open: +k.o, high: +k.h, low: +k.l, close: +k.c, volume: +k.v });
        }, onState);
      },
      list: async function () {
        var a = await call('/ticker/price');
        return a.filter(function (t) { return /(USDT|USDC|FDUSD|BTC|EUR)$/.test(t.symbol); }).map(function (t) {
          return { id: kind + ':' + t.symbol, sym: t.symbol, feed: kind, desc: (fut ? 'Perpetuo ' : 'Spot ') + t.symbol, prec: precFrom(t.price), cat: fut ? (/^(XAU|XAG|XPT|XPD)/.test(t.symbol) ? 'metal' : 'perp') : 'crypto' };
        });
      },
      quotes: async function (syms) {
        var out = {};
        if (!syms.length) return out;
        if (!fut) {
          var a = await call('/ticker/24hr?symbols=' + encodeURIComponent(JSON.stringify(syms)));
          a.forEach(function (t) { out[t.symbol] = { last: +t.lastPrice, chg: +t.priceChangePercent }; });
        } else {
          await Promise.all(syms.map(async function (s) {
            try { var t = await call('/ticker/24hr?symbol=' + encodeURIComponent(s)); out[s] = { last: +t.lastPrice, chg: +t.priceChangePercent }; } catch (e) {}
          }));
        }
        return out;
      }
    };
  }

  /* ---------- Hyperliquid (crypto perps and HIP-3 markets such as Nasdaq-100) ---------- */
  function hyperliquid() {
    var API = 'https://api.hyperliquid.xyz/info';
    function post(body) { return getJSON(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }); }
    function bar(c) { return { timestamp: +c.t, open: +c.o, high: +c.h, low: +c.l, close: +c.c, volume: +c.v }; }
    var dexCache = null;
    async function dexes() {
      if (dexCache) return dexCache;
      var names = [''];
      try { var d = await post({ type: 'perpDexs' }); d.forEach(function (x) { if (x && x.name) names.push(x.name); }); } catch (e) {}
      dexCache = names; return names;
    }
    function full(dex, n) { return dex && n.indexOf(':') < 0 ? dex + ':' + n : n; }
    return {
      id: 'HL',
      name: 'Hyperliquid',
      tfs: Object.keys(TF),
      history: async function (sym, tf, endTime) {
        var ms = tfMs(tf), end = endTime ? endTime - 1 : Date.now(), start = end - ms * 1500;
        var a = await post({ type: 'candleSnapshot', req: { coin: sym, interval: lowerTf(tf), startTime: Math.floor(start), endTime: Math.floor(end) } });
        return (a || []).map(bar).sort(function (x, y) { return x.timestamp - y.timestamp; });
      },
      subscribe: function (sym, tf, onBar, onState) {
        return Sock('wss://api.hyperliquid.xyz/ws', function (ws) {
          ws.send(JSON.stringify({ method: 'subscribe', subscription: { type: 'candle', coin: sym, interval: lowerTf(tf) } }));
        }, function (m) {
          if (m.channel !== 'candle' || !m.data) return;
          var arr = Array.isArray(m.data) ? m.data : [m.data];
          arr.forEach(function (c) { if (c.s === sym || !c.s) onBar(bar(c)); });
        }, onState, JSON.stringify({ method: 'ping' }));
      },
      list: async function () {
        var ds = await dexes(), out = [];
        await Promise.all(ds.map(async function (dex) {
          try {
            var r = await post(dex ? { type: 'metaAndAssetCtxs', dex: dex } : { type: 'metaAndAssetCtxs' });
            var uni = r[0].universe, ctx = r[1];
            uni.forEach(function (u, i) {
              if (u.isDelisted) return;
              var n = full(dex, u.name), px = ctx[i] && (ctx[i].markPx || ctx[i].midPx);
              out.push({ id: 'HL:' + n, sym: n, feed: 'HL', desc: dex ? 'Mercado ' + dex + ' en Hyperliquid' : 'Perpetuo cripto en Hyperliquid', prec: px ? precFrom(px) : 2, cat: dex ? 'index' : 'crypto', dex: dex });
            });
          } catch (e) {}
        }));
        return out;
      },
      quotes: async function (syms) {
        var out = {}, byDex = {};
        syms.forEach(function (s) { var d = s.indexOf(':') > 0 ? s.split(':')[0] : ''; (byDex[d] = byDex[d] || []).push(s); });
        await Promise.all(Object.keys(byDex).map(async function (dex) {
          try {
            var r = await post(dex ? { type: 'metaAndAssetCtxs', dex: dex } : { type: 'metaAndAssetCtxs' });
            r[0].universe.forEach(function (u, i) {
              var n = full(dex, u.name), c = r[1][i];
              if (c && byDex[dex].indexOf(n) >= 0) { var last = +(c.markPx || c.midPx), prev = +c.prevDayPx; out[n] = { last: last, chg: prev ? (last / prev - 1) * 100 : 0 }; }
            });
          } catch (e) {}
        }));
        return out;
      }
    };
  }


  /* ---------- Shared helpers for exchanges that lack some timeframes ---------- */
  var DAY = 864e5;
  function bucket(ts, tf) {
    if (tf === '1M') { var d = new Date(ts); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1); }
    if (tf === '1W') { var off = 4 * DAY; return Math.floor((ts - off) / 6048e5) * 6048e5 + off; }
    var ms = tfMs(tf); return Math.floor(ts / ms) * ms;
  }
  /* When the candle that holds ts closes. */
  function closeOf(ts, tf) {
    var b = bucket(ts, tf);
    if (tf === '1M') { var d = new Date(b); return Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1); }
    return b + tfMs(tf);
  }
  function aggregate(bars, tf) {
    var out = [], cur = null;
    bars.forEach(function (b) {
      var t = bucket(b.timestamp, tf);
      if (!cur || cur.timestamp !== t) { cur = { timestamp: t, open: b.open, high: b.high, low: b.low, close: b.close, volume: b.volume || 0 }; out.push(cur); }
      else { cur.high = Math.max(cur.high, b.high); cur.low = Math.min(cur.low, b.low); cur.close = b.close; cur.volume += b.volume || 0; }
    });
    return out;
  }
  /* Wraps a feed so that timeframes it lacks are built from a smaller one. */
  function withAgg(f, native, baseOf, pages) {
    var h = f.history, sub = f.subscribe, seed = {};
    f.tfs = Object.keys(TF);
    f.history = async function (sym, tf, endTime) {
      if (native.indexOf(tf) >= 0) return h(sym, tf, endTime);
      var base = baseOf[tf], all = [], end = endTime;
      for (var i = 0; i < (pages || 3); i++) {
        var part = await h(sym, base, end);
        if (!part.length) break;
        all = part.concat(all); end = part[0].timestamp;
      }
      var seen = {}; all = all.filter(function (b) { if (seen[b.timestamp]) return false; seen[b.timestamp] = 1; return true; }).sort(function (a, b) { return a.timestamp - b.timestamp; });
      var out = aggregate(all, tf);
      if (!endTime && out.length) { var lt = out[out.length - 1].timestamp, sp = {}; all.forEach(function (b) { if (bucket(b.timestamp, tf) === lt) sp[b.timestamp] = b; }); seed[sym + '|' + tf] = { t: lt, parts: sp }; }
      if (endTime) { var lim = bucket(endTime, tf); out = out.filter(function (b) { return b.timestamp < lim; }); }
      if (out.length > 1) out.shift();
      return out;
    };
    f.subscribe = function (sym, tf, onBar, onState) {
      if (native.indexOf(tf) >= 0) return sub(sym, tf, onBar, onState);
      var base = baseOf[tf], sd = seed[sym + '|' + tf], parts = sd ? Object.assign({}, sd.parts) : {}, curT = sd ? sd.t : null;
      return sub(sym, base, function (b) {
        var t = bucket(b.timestamp, tf);
        if (t !== curT) { curT = t; parts = {}; }
        parts[b.timestamp] = b;
        var list = Object.keys(parts).sort().map(function (k) { return parts[k]; });
        var a = aggregate(list, tf)[0];
        if (a) onBar(a);
      }, onState);
    };
    return f;
  }

  /* ---------- Bybit (spot and USDT perpetuals) ---------- */
  function bybit(kind) {
    var cat = kind === 'BYF' ? 'linear' : 'spot', API = 'https://api.bybit.com/v5/market';
    var IV = { '1m': '1', '3m': '3', '5m': '5', '15m': '15', '30m': '30', '1h': '60', '2h': '120', '4h': '240', '12h': '720', '1D': 'D', '1W': 'W', '1M': 'M' };
    async function call(path) { var j = await getJSON(API + path); if (j.retCode) throw new Error(j.retMsg || 'Bybit'); return j.result; }
    return {
      id: kind, name: cat === 'linear' ? 'Bybit Futuros' : 'Bybit', tfs: Object.keys(TF),
      history: async function (sym, tf, endTime) {
        var r = await call('/kline?category=' + cat + '&symbol=' + encodeURIComponent(sym) + '&interval=' + IV[tf] + '&limit=1000' + (endTime ? '&end=' + (endTime - 1) : ''));
        return (r.list || []).map(function (k) { return { timestamp: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; }).reverse();
      },
      subscribe: function (sym, tf, onBar, onState) {
        var topic = 'kline.' + IV[tf] + '.' + sym;
        return Sock('wss://stream.bybit.com/v5/public/' + cat, function (ws) { ws.send(JSON.stringify({ op: 'subscribe', args: [topic] })); }, function (m) {
          if (m.topic !== topic || !m.data) return;
          m.data.forEach(function (k) { onBar({ timestamp: +k.start, open: +k.open, high: +k.high, low: +k.low, close: +k.close, volume: +k.volume }); });
        }, onState, JSON.stringify({ op: 'ping' }));
      },
      list: async function () {
        var r = await call('/tickers?category=' + cat);
        return (r.list || []).filter(function (t) { return /(USDT|USDC)$/.test(t.symbol); }).map(function (t) {
          return { id: kind + ':' + t.symbol, sym: t.symbol, feed: kind, desc: (cat === 'linear' ? 'Perpetuo ' : 'Spot ') + t.symbol + ' en Bybit', prec: precFrom(t.lastPrice), cat: cat === 'linear' ? (/^(XAU|XAG|PAXG)/.test(t.symbol) ? 'metal' : 'perp') : 'crypto' };
        });
      },
      quotes: async function (syms) {
        var out = {}, r = await call('/tickers?category=' + cat);
        (r.list || []).forEach(function (t) { if (syms.indexOf(t.symbol) >= 0) out[t.symbol] = { last: +t.lastPrice, chg: +t.price24hPcnt * 100 }; });
        return out;
      }
    };
  }

  /* ---------- Bitget (spot) ---------- */
  function bitget() {
    var API = 'https://api.bitget.com/api/v2/spot';
    var G = { '1m': '1min', '5m': '5min', '15m': '15min', '30m': '30min', '1h': '1h', '4h': '4h', '12h': '12h', '1D': '1day', '1W': '1week', '1M': '1M' };
    var C = { '1m': 'candle1m', '5m': 'candle5m', '15m': 'candle15m', '30m': 'candle30m', '1h': 'candle1H', '4h': 'candle4H', '12h': 'candle12H', '1D': 'candle1D', '1W': 'candle1W', '1M': 'candle1M' };
    async function call(path) { var j = await getJSON(API + path); if (j.code && j.code !== '00000') throw new Error(j.msg || 'Bitget'); return j.data; }
    function bar(k) { return { timestamp: +k[0], open: +k[1], high: +k[2], low: +k[3], close: +k[4], volume: +k[5] }; }
    var f = {
      id: 'BG', name: 'Bitget',
      history: async function (sym, tf, endTime) {
        var path = endTime ? '/market/history-candles?limit=200&endTime=' + (endTime - 1) : '/market/candles?limit=1000';
        var a = await call(path + '&symbol=' + encodeURIComponent(sym) + '&granularity=' + G[tf]);
        return (a || []).map(bar).sort(function (x, y) { return x.timestamp - y.timestamp; });
      },
      subscribe: function (sym, tf, onBar, onState) {
        var arg = { instType: 'SPOT', channel: C[tf], instId: sym };
        return Sock('wss://ws.bitget.com/v2/ws/public', function (ws) { ws.send(JSON.stringify({ op: 'subscribe', args: [arg] })); }, function (m) {
          if (!m.arg || m.arg.channel !== arg.channel || m.arg.instId !== sym || !m.data) return;
          m.data.forEach(function (k) { onBar(bar(k)); });
        }, onState, 'ping');
      },
      list: async function () {
        var a = await call('/market/tickers');
        return (a || []).filter(function (t) { return /(USDT|USDC)$/.test(t.symbol); }).map(function (t) {
          return { id: 'BG:' + t.symbol, sym: t.symbol, feed: 'BG', desc: 'Spot ' + t.symbol + ' en Bitget', prec: precFrom(t.lastPr), cat: 'crypto' };
        });
      },
      quotes: async function (syms) {
        var out = {}, a = await call('/market/tickers');
        (a || []).forEach(function (t) { if (syms.indexOf(t.symbol) >= 0) out[t.symbol] = { last: +t.lastPr, chg: +t.change24h * 100 }; });
        return out;
      }
    };
    return withAgg(f, Object.keys(G), { '3m': '1m', '2h': '1h' }, 2);
  }

  /* ---------- Coinbase (spot, USD pairs) ---------- */
  function coinbase() {
    var API = 'https://api.exchange.coinbase.com';
    var GR = { '1m': 60, '5m': 300, '15m': 900, '1h': 3600, '1D': 86400 };
    var last = {};
    var f = {
      id: 'CB', name: 'Coinbase',
      history: async function (sym, tf, endTime) {
        var g = GR[tf], end = endTime ? endTime - 1 : Date.now(), start = end - g * 1000 * 299;
        var a = await getJSON(API + '/products/' + encodeURIComponent(sym) + '/candles?granularity=' + g + '&start=' + new Date(start).toISOString() + '&end=' + new Date(end).toISOString());
        var out = (a || []).map(function (k) { return { timestamp: k[0] * 1000, open: +k[3], high: +k[2], low: +k[1], close: +k[4], volume: +k[5] }; }).sort(function (x, y) { return x.timestamp - y.timestamp; });
        if (!endTime && out.length) last[sym + '|' + tf] = Object.assign({}, out[out.length - 1]);
        return out;
      },
      subscribe: function (sym, tf, onBar, onState) {
        var key = sym + '|' + tf;
        return Sock('wss://ws-feed.exchange.coinbase.com', function (ws) { ws.send(JSON.stringify({ type: 'subscribe', product_ids: [sym], channels: ['ticker'] })); }, function (m) {
          if (m.type !== 'ticker' || m.product_id !== sym) return;
          var p = +m.price, t = bucket(m.time ? Date.parse(m.time) : Date.now(), tf), b = last[key];
          if (!b || b.timestamp !== t) { if (b && t < b.timestamp) return; b = last[key] = { timestamp: t, open: p, high: p, low: p, close: p, volume: 0 }; }
          b.high = Math.max(b.high, p); b.low = Math.min(b.low, p); b.close = p; b.volume += +m.last_size || 0;
          onBar(Object.assign({}, b));
        }, onState);
      },
      list: async function () {
        var a = await getJSON(API + '/products');
        return (a || []).filter(function (x) { return !x.trading_disabled && x.status === 'online' && /^(USD|USDC|EUR)$/.test(x.quote_currency); }).map(function (x) {
          return { id: 'CB:' + x.id, sym: x.id, feed: 'CB', desc: 'Spot ' + x.id + ' en Coinbase', prec: Math.min(8, decimals(x.quote_increment)), cat: 'crypto' };
        });
      },
      quotes: async function (syms) {
        var out = {};
        await Promise.all(syms.map(async function (s) {
          try { var t = await getJSON(API + '/products/' + encodeURIComponent(s) + '/stats'); out[s] = { last: +t.last, chg: +t.open ? (t.last / t.open - 1) * 100 : 0 }; } catch (e) {}
        }));
        return out;
      }
    };
    var w = withAgg(f, Object.keys(GR), { '3m': '1m', '30m': '15m', '2h': '1h', '4h': '1h', '12h': '1h', '1W': '1D', '1M': '1D' }, 4);
    /* Live bars for built timeframes come straight from trades, so they need the last built bar. */
    var hist = w.history;
    w.history = async function (sym, tf, endTime) { var out = await hist(sym, tf, endTime); if (!endTime && out.length) last[sym + '|' + tf] = Object.assign({}, out[out.length - 1]); return out; };
    w.subscribe = function (sym, tf, onBar, onState) { return f.subscribe.call(null, sym, tf, onBar, onState); };
    return w;
  }

  /* ---------- Demo feed (only with #demo in the address, for testing without internet) ---------- */
  function demo() {
    function seed(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h % 900) + 100; }
    function gen(sym, tf, end, n) {
      var ms = tfMs(tf), t0 = Math.floor(end / ms) * ms - (n - 1) * ms, p = seed(sym), out = [];
      for (var i = 0; i < n; i++) {
        var t = t0 + i * ms, r = Math.sin(t / ms / 9) * 0.004 + Math.sin(t / ms / 37) * 0.006 + Math.sin(t / 7.7e5) * 0.002;
        var o = p; p = p * (1 + r); var h = Math.max(o, p) * 1.002, l = Math.min(o, p) * 0.998;
        out.push({ timestamp: t, open: o, high: h, low: l, close: p, volume: 1000 + (i % 50) * 30 });
      }
      return out;
    }
    return {
      id: 'DEMO', name: 'Demo', tfs: Object.keys(TF),
      history: async function (sym, tf, endTime) { return gen(sym, tf, endTime ? endTime - tfMs(tf) : Date.now(), 600); },
      subscribe: function (sym, tf, onBar, onState) {
        onState('live');
        var last = gen(sym, tf, Date.now(), 1)[0];
        var iv = setInterval(function () { last.close *= 1 + (Math.random() - 0.5) * 0.001; last.high = Math.max(last.high, last.close); last.low = Math.min(last.low, last.close); onBar(Object.assign({}, last)); }, 1000);
        return { close: function () { clearInterval(iv); } };
      },
      list: async function () {
        return ['NAS100', 'SPX500', 'XAUUSD', 'BTCUSD'].map(function (s) { return { id: 'DEMO:' + s, sym: s, feed: 'DEMO', desc: 'Datos de prueba', prec: 2, cat: 'index' }; });
      },
      quotes: async function (syms) { var o = {}; syms.forEach(function (s) { o[s] = { last: seed(s) * 1.01, chg: 0.42 }; }); return o; }
    };
  }

  var isDemo = /demo/.test(location.hash);
  var ALL = isDemo ? { DEMO: demo() } : { HL: hyperliquid(), BNF: binance('BNF'), BN: binance('BN'), BY: bybit('BY'), BYF: bybit('BYF'), BG: bitget(), CB: coinbase() };
  /* No exchange sends 2-minute candles, so every live feed builds them from 1-minute ones. */
  if (!isDemo) Object.keys(ALL).forEach(function (k) { ALL[k] = withAgg(ALL[k], Object.keys(TF).filter(function (t) { return t !== '2m'; }), { '2m': '1m' }, 3); });
  var feeds = ALL, off = [];
  function setOff(list) { off = (list || []).filter(function (k) { return ALL[k]; }); }
  function active() { return Object.keys(ALL).filter(function (k) { return off.indexOf(k) < 0; }); }

  /* Names people use for CFD/index symbols, mapped to the free markets above. */
  var ALIASES = [
    { re: /^(NAS100|NAS|USTEC|US100|NQ|MNQ|NDX|NASDAQ|NAS100USD|USTECH)$/i, label: 'Nasdaq 100', find: [/^xyz:XYZ100$/, /:(XYZ100|NDX|NAS100|US100)$/i], demo: 'NAS100' },
    { re: /^(SPX500|SPX|US500|ES|MES|SP500|SPY|S&P500)$/i, label: 'S&P 500', find: [/^xyz:SP500$/, /:(SP500|SPX|US500)$/i], demo: 'SPX500' },
    { re: /^(US30|DJ30|DJI|YM|MYM|DOW|WS30)$/i, label: 'Dow Jones 30', find: [/:(US30|DJ30|DJI|DOW|YM)$/i] },
    { re: /^(XAUUSD|GOLD|ORO|GC|MGC|XAU)$/i, label: 'Oro', find: [/^BNF:XAUUSDT$/, /:(GOLD|XAU)$/i], demo: 'XAUUSD' },
    { re: /^(XAGUSD|SILVER|PLATA|SI|XAG)$/i, label: 'Plata', find: [/^BNF:XAGUSDT$/, /:(SILVER|XAG)$/i] },
    { re: /^(USOIL|WTI|CL|MCL|OIL|PETROLEO|XTIUSD|UKOIL|BRENT)$/i, label: 'Petróleo', find: [/:(CL|WTI|OIL|USOIL|BRENT|BRENTOIL)$/i] },
    { re: /^(BTCUSD|BTC|BITCOIN)$/i, label: 'Bitcoin', find: [/^BN:BTCUSDT$/], demo: 'BTCUSD' },
    { re: /^(ETHUSD|ETH)$/i, label: 'Ethereum', find: [/^BN:ETHUSDT$/] },
    { re: /^(EURUSD|EUR)$/i, label: 'Euro / dólar', find: [/:(EUR|EURUSD)$/i, /^BN:EURUSDT$/] },
    { re: /^(JP225|NIKKEI|NI225)$/i, label: 'Nikkei 225', find: [/:(JP225|NIKKEI)$/i] }
  ];

  var allList = null, listPromise = null;
  function loadList() {
    if (listPromise) return listPromise;
    listPromise = Promise.all(active().map(function (k) { return feeds[k].list().catch(function () { return []; }); })).then(function (parts) {
      allList = [].concat.apply([], parts);
      return allList;
    });
    return listPromise;
  }
  function info(id) {
    if (!allList) return null;
    for (var i = 0; i < allList.length; i++) if (allList[i].id === id) return allList[i];
    return null;
  }
  function resolveAlias(q) {
    q = String(q || '').trim().replace(/\s+/g, '');
    for (var i = 0; i < ALIASES.length; i++) {
      var a = ALIASES[i];
      if (!a.re.test(q)) continue;
      if (isDemo && a.demo) return { id: 'DEMO:' + a.demo, label: a.label };
      if (!allList) return { label: a.label, id: null };
      for (var j = 0; j < a.find.length; j++) for (var k = 0; k < allList.length; k++) if (a.find[j].test(allList[k].id) || a.find[j].test(allList[k].sym)) return { id: allList[k].id, label: a.label };
      return { id: null, label: a.label };
    }
    return null;
  }
  function labelFor(id) {
    var m = {
      'HL:xyz:XYZ100': 'NAS100', 'HL:xyz:SP500': 'SPX500', 'BNF:XAUUSDT': 'XAUUSD', 'BNF:XAGUSDT': 'XAGUSD', 'BN:BTCUSDT': 'BTCUSD', 'BN:ETHUSDT': 'ETHUSD'
    };
    if (m[id]) return m[id];
    var p = split(id); return p.sym.replace(/^xyz:/, '');
  }
  function split(id) { var i = id.indexOf(':'); return { feed: id.slice(0, i), sym: id.slice(i + 1) }; }
  function feedOf(id) { return feeds[split(id).feed]; }
  return { setOff: setOff, active: active, all: ALL, reload: function () { listPromise = null; allList = null; return loadList(); }, feeds: feeds, isDemo: isDemo, tfMs: tfMs, TF: TF, bucket: bucket, closeOf: closeOf, loadList: loadList, info: info, resolveAlias: resolveAlias, labelFor: labelFor, split: split, feedOf: feedOf, aliases: ALIASES, list: function () { return allList || []; }, precFrom: precFrom };
})();
