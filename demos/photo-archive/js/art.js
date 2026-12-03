/* 예시 사진 생성기: 실제 사진 대신 캔버스로 장면을 그린다. 시드가 같으면 같은 그림이 나온다. */
(function () {
  'use strict';

  function rng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length)]; }
  function range(r, a, b) { return a + (b - a) * r(); }

  function hex(c) {
    c = c.replace('#', '');
    return [parseInt(c.slice(0, 2), 16), parseInt(c.slice(2, 4), 16), parseInt(c.slice(4, 6), 16)];
  }
  function mix(a, b, t) {
    var x = hex(a), y = hex(b);
    var out = x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); });
    return '#' + out.map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
  }
  function rgba(c, a) { var x = hex(c); return 'rgba(' + x[0] + ',' + x[1] + ',' + x[2] + ',' + a + ')'; }

  /* 장면마다 고를 수 있는 색 조합. name 은 키워드로도 쓰인다. tone: warm/cool, light: bright/dark */
  var PALETTES = {
    mountains: [
      { name: '노을', tone: 'warm', light: 'bright', sky: ['#2b2d55', '#7b5b86', '#e58f6f', '#f7d39b'], far: '#d99b86', near: '#24223a', sun: '#fff0cf' },
      { name: '새벽', tone: 'cool', light: 'bright', sky: ['#1c2a48', '#41618c', '#9bb7cf', '#e8dccb'], far: '#8ea6bf', near: '#1b2436', sun: '#fff6e6' },
      { name: '한낮', tone: 'cool', light: 'bright', sky: ['#3f78b5', '#6fa2d4', '#b9d6ec', '#e6f0f5'], far: '#9db8c9', near: '#2f4a3c', sun: '#ffffff' },
      { name: '안개', tone: 'cool', light: 'bright', sky: ['#9aa5ad', '#b7bfc3', '#d6d9d6', '#ecebe5'], far: '#c3c8c6', near: '#47524f', sun: '#fbfaf5' }
    ],
    sea: [
      { name: '노을', tone: 'warm', light: 'bright', sky: ['#33305a', '#a35d79', '#f1936a', '#fbd59a'], sea: ['#e7a07c', '#5b3f5c', '#211b33'], sun: '#fff2c8' },
      { name: '한낮', tone: 'cool', light: 'bright', sky: ['#2f6fb0', '#5d9ad3', '#a9d0ec', '#e9f3f6'], sea: ['#8cc3d8', '#2c7895', '#12425a'], sun: '#ffffff' },
      { name: '새벽', tone: 'cool', light: 'bright', sky: ['#1f2b4a', '#4f6489', '#b3b8c8', '#f2d9c4'], sea: ['#c7bdc0', '#4d5a76', '#18223a'], sun: '#fff4e2' },
      { name: '밤바다', tone: 'cool', light: 'dark', sky: ['#05070f', '#0d1630', '#1f3157', '#34507a'], sea: ['#26406a', '#0f1d38', '#050912'], sun: '#f4f1e1' }
    ],
    dunes: [
      { name: '가을', tone: 'warm', light: 'bright', sky: ['#7aa3c7', '#a9c4d8', '#e8dcc6', '#f3e5cc'], hills: ['#d9a35f', '#c4813f', '#9c5d2e', '#6b3c22'] },
      { name: '초여름', tone: 'cool', light: 'bright', sky: ['#5f95c8', '#93bde0', '#d5e7ee', '#eef4ea'], hills: ['#a9c779', '#7fa957', '#55833f', '#2f5a2e'] },
      { name: '노을', tone: 'warm', light: 'bright', sky: ['#41355e', '#a8607a', '#f0a072', '#f9d8a4'], hills: ['#c7836a', '#93566a', '#5c3655', '#2c1d35'] }
    ],
    city: [
      { name: '야경', tone: 'cool', light: 'dark', sky: ['#060914', '#0f1b3a', '#2a3466', '#6a4a72'], bld: '#0a0e1c', win: '#ffd58a' },
      { name: '해질녘', tone: 'warm', light: 'dark', sky: ['#1b1f3d', '#4f3e6b', '#c4697a', '#f6a56f'], bld: '#16152a', win: '#ffe1a3' },
      { name: '블루아워', tone: 'cool', light: 'dark', sky: ['#0b1838', '#173a73', '#2f62a3', '#5d8cc0'], bld: '#0a1530', win: '#fff0c2' }
    ],
    architecture: [
      { name: '한낮', tone: 'warm', light: 'bright', sky: ['#2f74c4', '#5d9ae0', '#9cc6ef'], wall: '#e9dccb', shade: '#b69d86', accent: '#c96f4a' },
      { name: '오후', tone: 'warm', light: 'bright', sky: ['#4f86c6', '#86b2dc', '#cfe2ee'], wall: '#f2efe9', shade: '#c9c3ba', accent: '#2f5f8a' },
      { name: '흐림', tone: 'cool', light: 'bright', sky: ['#8e9aa6', '#b3bcc4', '#dfe3e5'], wall: '#d8d6d1', shade: '#9c9a95', accent: '#4a4f57' }
    ],
    event: [
      { name: '공연', tone: 'warm', light: 'dark', bg: ['#07060c', '#1a0f24'], beams: ['#ff8a4c', '#ffd27a', '#ff5f7e'], screen: '#ffb36b' },
      { name: '시상식', tone: 'cool', light: 'dark', bg: ['#05070f', '#111a33'], beams: ['#6fb7ff', '#b8d8ff', '#8f7bff'], screen: '#9ccaff' },
      { name: '강연', tone: 'cool', light: 'dark', bg: ['#0a0c10', '#1b232c'], beams: ['#f3f1e6', '#cfe6f2', '#ffe9c4'], screen: '#dff1ff' }
    ],
    portrait: [
      { name: '스튜디오', tone: 'warm', light: 'bright', bg: ['#e7d3c1', '#b88f78'], skin: '#2c211d', rim: '#fff3e2', bokeh: ['#f7e2c8', '#e3b998'] },
      { name: '역광', tone: 'warm', light: 'bright', bg: ['#f6cf8f', '#d77d5a'], skin: '#2a1a1a', rim: '#fff0c9', bokeh: ['#fff1c4', '#ffc98a', '#ffe2a8'] },
      { name: '실내', tone: 'cool', light: 'dark', bg: ['#2a3442', '#121820'], skin: '#0b0e13', rim: '#bfe0ff', bokeh: ['#8fb7d9', '#e9c98f', '#5f7ea0'] }
    ],
    forest: [
      { name: '안개', tone: 'cool', light: 'bright', bg: ['#d8ddd6', '#a9b5ad'], trees: ['#9aa79f', '#6f8077', '#45574e', '#1e2c26'], ray: '#ffffff' },
      { name: '가을', tone: 'warm', light: 'bright', bg: ['#f0d8b0', '#c99a62'], trees: ['#c99460', '#a46b3c', '#6e4428', '#33210f'], ray: '#fff4d6' },
      { name: '새벽', tone: 'cool', light: 'bright', bg: ['#c4cfdc', '#7d8fa6'], trees: ['#8999ae', '#5b6c84', '#38465a', '#161e2b'], ray: '#fff8ec' }
    ],
    flowers: [
      { name: '봄', tone: 'warm', light: 'bright', bg: ['#cfe3b3', '#7fa75d'], petal: '#f5b7c6', center: '#f4cc4c', bokeh: ['#fff5d8', '#f9c9d6', '#e0f0c0'] },
      { name: '초여름', tone: 'cool', light: 'bright', bg: ['#b9d6c2', '#4f8a6b'], petal: '#f7f4ee', center: '#efc23c', bokeh: ['#ffffff', '#e8f6d7', '#c9e7f2'] },
      { name: '가을', tone: 'warm', light: 'bright', bg: ['#e9c58a', '#a5652f'], petal: '#e2683f', center: '#5a2c16', bokeh: ['#ffe2a6', '#ffbf7a', '#fff1cf'] }
    ],
    stilllife: [
      { name: '자연광', tone: 'warm', light: 'bright', wall: ['#efe6da', '#d9cbb8'], table: ['#c9b49a', '#a58d70'], objs: ['#f6f2ea', '#3f5a4e', '#c8643b'] },
      { name: '파스텔', tone: 'cool', light: 'bright', wall: ['#d7e1e6', '#b7c7cf'], table: ['#e9dfd6', '#cbbcae'], objs: ['#f3c5b4', '#ffffff', '#7a9bb0'] },
      { name: '로우키', tone: 'warm', light: 'dark', wall: ['#2a2622', '#141210'], table: ['#3a322b', '#1d1915'], objs: ['#d8b88a', '#7c2f24', '#e9e3d6'] }
    ]
  };

  function plan(scene, seed) {
    var r = rng(seed * 31 + 7);
    var p = pick(r, PALETTES[scene]);
    var base = p.sky ? p.sky[2] : p.bg ? p.bg[0] : p.wall ? (Array.isArray(p.wall) ? p.wall[0] : p.wall) : '#888888';
    return { scene: scene, seed: seed, palette: p, name: p.name, tone: p.tone, light: p.light, base: base };
  }

  /* ---------- 공통 도구 ---------- */
  function vgrad(ctx, y0, y1, stops) {
    var g = ctx.createLinearGradient(0, y0, 0, y1);
    stops.forEach(function (c, i) { g.addColorStop(i / (stops.length - 1), c); });
    return g;
  }
  function glow(ctx, x, y, rad, color, a) {
    var g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, rgba(color, a));
    g.addColorStop(1, rgba(color, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  function ridgePoints(r, n, rough) {
    var pts = new Array(n + 1).fill(0);
    pts[0] = r() - 0.5; pts[n] = r() - 0.5;
    var step = n, amp = 1;
    while (step > 1) {
      var half = step / 2;
      for (var i = half; i < n; i += step) {
        pts[i] = (pts[i - half] + pts[i + half]) / 2 + (r() - 0.5) * amp;
      }
      amp *= rough; step = half;
    }
    return pts;
  }
  function fillRidge(ctx, w, h, pts, baseY, amp, fill) {
    var n = pts.length - 1;
    ctx.beginPath();
    ctx.moveTo(0, h);
    for (var i = 0; i <= n; i++) ctx.lineTo((i / n) * w, baseY + pts[i] * amp);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fillStyle = fill;
    ctx.fill();
  }
  function blurred(ctx, px, fn) {
    ctx.save();
    if ('filter' in ctx) ctx.filter = 'blur(' + Math.max(0.5, px) + 'px)';
    fn();
    ctx.restore();
  }

  /* ---------- 장면 ---------- */
  var S = {};

  S.mountains = function (ctx, w, h, r, p) {
    var hz = h * range(r, 0.55, 0.68);
    ctx.fillStyle = vgrad(ctx, 0, hz, p.sky); ctx.fillRect(0, 0, w, h);
    var sx = w * range(r, 0.2, 0.8), sy = hz * range(r, 0.55, 0.85);
    glow(ctx, sx, sy, Math.max(w, h) * 0.55, p.sun, 0.55);
    ctx.fillStyle = rgba(p.sun, 0.95); ctx.beginPath(); ctx.arc(sx, sy, Math.min(w, h) * 0.035, 0, 7); ctx.fill();
    var layers = 4 + Math.floor(r() * 2);
    var lake = r() < 0.4;
    for (var i = 0; i < layers; i++) {
      var t = i / (layers - 1);
      var baseY = hz - h * 0.2 + t * h * (lake ? 0.22 : 0.36);
      var amp = h * (0.26 - t * 0.12);
      var pts = ridgePoints(r, 128, 0.52 + r() * 0.08);
      var col = mix(p.far, p.near, Math.pow(t, 0.9));
      fillRidge(ctx, w, h, pts, baseY, amp, col);
      if (i < layers - 1) {
        ctx.fillStyle = vgrad(ctx, baseY - amp * 0.2, baseY + amp * 0.9, [rgba(p.sun, 0), rgba(p.far, 0.35)]);
        ctx.fillRect(0, baseY - amp * 0.2, w, amp * 1.2);
      }
    }
    if (lake) {
      var ly = h * 0.8;
      ctx.fillStyle = vgrad(ctx, ly, h, [mix(p.sky[2], p.near, 0.35), mix(p.sky[1], p.near, 0.7)]);
      ctx.fillRect(0, ly, w, h - ly);
      ctx.globalAlpha = 0.5;
      for (var k = 0; k < 60; k++) {
        var yy = ly + Math.pow(r(), 1.4) * (h - ly);
        var ww = w * range(r, 0.02, 0.12);
        ctx.fillStyle = rgba(p.sun, range(r, 0.1, 0.5));
        ctx.fillRect(sx - ww / 2 + (r() - 0.5) * w * 0.12, yy, ww, Math.max(1, h * 0.002));
      }
      ctx.globalAlpha = 1;
    }
  };

  S.sea = function (ctx, w, h, r, p) {
    var hz = h * range(r, 0.48, 0.62);
    ctx.fillStyle = vgrad(ctx, 0, hz, p.sky); ctx.fillRect(0, 0, w, hz + 1);
    var sx = w * range(r, 0.25, 0.75), sy = hz - h * range(r, 0.02, 0.2);
    glow(ctx, sx, sy, Math.max(w, h) * 0.5, p.sun, 0.5);
    ctx.fillStyle = rgba(p.sun, 0.95); ctx.beginPath(); ctx.arc(sx, sy, Math.min(w, h) * 0.04, 0, 7); ctx.fill();
    /* 구름 */
    blurred(ctx, w * 0.01, function () {
      for (var c = 0; c < 7; c++) {
        ctx.fillStyle = rgba(p.sky[3], range(r, 0.15, 0.35));
        ctx.beginPath();
        ctx.ellipse(w * r(), hz * range(r, 0.15, 0.7), w * range(r, 0.12, 0.3), h * range(r, 0.008, 0.025), 0, 0, 7);
        ctx.fill();
      }
    });
    if (r() < 0.55) {
      var pts = ridgePoints(r, 64, 0.55);
      ctx.save(); ctx.beginPath(); ctx.rect(w * range(r, -0.2, 0.4), 0, w * range(r, 0.3, 0.6), h); ctx.clip();
      fillRidge(ctx, w, hz + 1, pts.map(function (v) { return Math.abs(v); }), hz, -h * 0.07, rgba(p.sea[1], 0.85));
      ctx.restore();
    }
    ctx.fillStyle = vgrad(ctx, hz, h, p.sea); ctx.fillRect(0, hz, w, h - hz);
    for (var i = 0; i < 260; i++) {
      var d = Math.pow(r(), 1.6);
      var y = hz + d * (h - hz);
      var spread = w * (0.04 + d * 0.22);
      var x = sx + (r() - 0.5) * spread * 2;
      var len = w * (0.005 + d * 0.05) * range(r, 0.5, 1.4);
      ctx.fillStyle = rgba(p.sun, (1 - d) * range(r, 0.2, 0.75));
      ctx.fillRect(x - len / 2, y, len, Math.max(1, h * 0.0016 * (1 + d * 2)));
    }
    for (var j = 0; j < 90; j++) {
      var dy = Math.pow(r(), 1.3);
      ctx.fillStyle = rgba(p.sea[2], range(r, 0.15, 0.4));
      ctx.fillRect(w * r(), hz + dy * (h - hz), w * range(r, 0.04, 0.2) * (0.3 + dy), Math.max(1, h * 0.002 * (1 + dy * 2)));
    }
  };

  S.dunes = function (ctx, w, h, r, p) {
    ctx.fillStyle = vgrad(ctx, 0, h * 0.6, p.sky); ctx.fillRect(0, 0, w, h);
    glow(ctx, w * range(r, 0.2, 0.8), h * 0.25, w * 0.6, '#ffffff', 0.25);
    var n = p.hills.length;
    for (var i = 0; i < n; i++) {
      var t = i / (n - 1);
      var base = h * (0.45 + t * 0.2);
      var x1 = w * range(r, 0.1, 0.5), x2 = w * range(r, 0.5, 0.95);
      ctx.beginPath();
      ctx.moveTo(-w * 0.05, base + h * range(r, -0.05, 0.08));
      ctx.bezierCurveTo(x1, base - h * range(r, 0.05, 0.18), x2, base + h * range(r, -0.05, 0.12), w * 1.05, base - h * range(r, 0, 0.1));
      ctx.lineTo(w * 1.05, h); ctx.lineTo(-w * 0.05, h); ctx.closePath();
      var g = ctx.createLinearGradient(0, base - h * 0.15, w * 0.3, h);
      g.addColorStop(0, mix(p.hills[i], '#ffffff', 0.18));
      g.addColorStop(0.5, p.hills[i]);
      g.addColorStop(1, mix(p.hills[i], '#000000', 0.25));
      ctx.fillStyle = g; ctx.fill();
      if (i === n - 2 && r() < 0.7) {
        for (var k = 0; k < 14; k++) {
          var tx = w * r(), ty = base + h * range(r, 0.02, 0.12);
          ctx.fillStyle = rgba(p.hills[n - 1], 0.8);
          ctx.beginPath(); ctx.ellipse(tx, ty, w * 0.007, h * 0.018, 0, 0, 7); ctx.fill();
        }
      }
    }
  };

  S.city = function (ctx, w, h, r, p) {
    ctx.fillStyle = vgrad(ctx, 0, h * 0.75, p.sky); ctx.fillRect(0, 0, w, h);
    for (var s = 0; s < 80; s++) {
      ctx.fillStyle = rgba('#ffffff', range(r, 0.1, 0.6));
      ctx.fillRect(w * r(), h * r() * 0.4, Math.max(1, w * 0.0015), Math.max(1, w * 0.0015));
    }
    var ground = h * range(r, 0.72, 0.82);
    [0.55, 1].forEach(function (depth) {
      var x = -w * 0.02;
      while (x < w) {
        var bw = w * range(r, 0.035, 0.1) * (depth < 1 ? 0.8 : 1);
        var bh = h * range(r, 0.12, depth < 1 ? 0.5 : 0.62);
        var top = ground - bh;
        ctx.fillStyle = depth < 1 ? mix(p.bld, p.sky[2], 0.35) : p.bld;
        ctx.fillRect(x, top, bw - Math.max(1, w * 0.002), bh);
        if (r() < 0.25) {
          ctx.fillRect(x + bw * 0.45, top - h * 0.05, Math.max(1, w * 0.002), h * 0.05);
          ctx.fillStyle = '#ff5a4f';
          ctx.fillRect(x + bw * 0.45 - 1, top - h * 0.05, Math.max(2, w * 0.004), Math.max(2, w * 0.004));
        }
        var cols = Math.max(2, Math.floor(bw / (w * 0.011)));
        var rows = Math.floor(bh / (h * 0.022));
        var lit = range(r, 0.15, 0.6) * (depth < 1 ? 0.6 : 1);
        for (var cy = 0; cy < rows; cy++) for (var cx = 0; cx < cols; cx++) {
          if (r() < lit) {
            ctx.fillStyle = rgba(p.win, range(r, 0.35, 0.95) * (depth < 1 ? 0.6 : 1));
            ctx.fillRect(x + (cx + 0.3) * (bw / cols), top + (cy + 0.4) * h * 0.022, bw / cols * 0.45, h * 0.011);
          }
        }
        x += bw;
      }
    });
    ctx.fillStyle = vgrad(ctx, ground, h, [mix(p.bld, p.sky[1], 0.3), '#020308']);
    ctx.fillRect(0, ground, w, h - ground);
    for (var q = 0; q < 140; q++) {
      ctx.fillStyle = rgba(p.win, range(r, 0.05, 0.3));
      ctx.fillRect(w * r(), ground + (h - ground) * Math.pow(r(), 1.5), w * range(r, 0.003, 0.03), Math.max(1, h * 0.002));
    }
    blurred(ctx, w * 0.012, function () {
      for (var b = 0; b < 14; b++) {
        var col = pick(r, [p.win, '#ff7a59', '#9fd0ff', p.sky[3]]);
        ctx.fillStyle = rgba(col, range(r, 0.25, 0.6));
        ctx.beginPath(); ctx.arc(w * r(), h * range(r, 0.78, 1.02), w * range(r, 0.015, 0.05), 0, 7); ctx.fill();
      }
    });
  };

  S.architecture = function (ctx, w, h, r, p) {
    ctx.fillStyle = vgrad(ctx, 0, h, p.sky); ctx.fillRect(0, 0, w, h);
    var variant = r() < 0.5 ? 'grid' : 'curve';
    if (variant === 'grid') {
      ctx.save();
      ctx.translate(w * range(r, 0.05, 0.35), h * range(r, 0.05, 0.3));
      var sk = range(r, -0.25, 0.25);
      ctx.transform(1, sk * 0.4, 0, 1, 0, 0);
      var fw = w * 1.2, fh = h * 1.3;
      ctx.fillStyle = p.wall; ctx.fillRect(0, 0, fw, fh);
      var cw = w * range(r, 0.07, 0.12), ch = cw * range(r, 0.9, 1.5);
      for (var y = cw * 0.4; y < fh; y += ch) for (var x = cw * 0.4; x < fw; x += cw) {
        ctx.fillStyle = mix(p.shade, '#1d2733', 0.45);
        ctx.fillRect(x, y, cw * 0.62, ch * 0.62);
        ctx.fillStyle = rgba(p.sky[2], 0.45);
        ctx.fillRect(x, y, cw * 0.62, ch * 0.18);
        ctx.fillStyle = rgba('#000000', 0.12);
        ctx.fillRect(x + cw * 0.62, y, cw * 0.06, ch * 0.62);
      }
      if (r() < 0.6) { ctx.fillStyle = p.accent; ctx.fillRect(cw * 0.4 + cw * Math.floor(r() * 4), ch * 0.4 + ch * Math.floor(r() * 4) + cw * 0.4, cw * 0.62, ch * 0.62); }
      ctx.restore();
      ctx.fillStyle = rgba('#1a1410', 0.28);
      ctx.beginPath(); ctx.moveTo(0, h * range(r, 0.3, 0.6)); ctx.lineTo(w, h * range(r, 0.6, 1)); ctx.lineTo(w, h); ctx.lineTo(0, h); ctx.fill();
    } else {
      var n = 3 + Math.floor(r() * 3);
      for (var i = 0; i < n; i++) {
        var cx = w * range(r, -0.1, 1.1), cy = h * range(r, 0.6, 1.3), rad = Math.max(w, h) * range(r, 0.35, 0.8);
        var g = ctx.createLinearGradient(cx - rad, cy - rad, cx + rad, cy);
        g.addColorStop(0, mix(p.wall, '#ffffff', 0.4));
        g.addColorStop(0.55, p.wall);
        g.addColorStop(1, p.shade);
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(cx, cy, rad, 0, 7); ctx.fill();
        ctx.strokeStyle = rgba('#000000', 0.08); ctx.lineWidth = Math.max(1, w * 0.002); ctx.stroke();
      }
      ctx.fillStyle = p.accent;
      ctx.fillRect(w * range(r, 0.1, 0.8), h * range(r, 0.45, 0.75), w * 0.02, h * 0.06);
    }
  };

  S.event = function (ctx, w, h, r, p) {
    ctx.fillStyle = vgrad(ctx, 0, h, p.bg); ctx.fillRect(0, 0, w, h);
    var sx = w * range(r, 0.25, 0.4), sw = w * range(r, 0.3, 0.45), stY = h * 0.18, shh = h * 0.28;
    glow(ctx, sx + sw / 2, stY + shh / 2, w * 0.4, p.screen, 0.35);
    ctx.fillStyle = rgba(p.screen, 0.85); ctx.fillRect(sx, stY, sw, shh);
    ctx.fillStyle = rgba('#ffffff', 0.35); ctx.fillRect(sx + sw * 0.08, stY + shh * 0.2, sw * 0.5, shh * 0.08);
    ctx.fillRect(sx + sw * 0.08, stY + shh * 0.36, sw * 0.32, shh * 0.06);
    ctx.globalCompositeOperation = 'screen';
    var beams = 3 + Math.floor(r() * 4);
    for (var i = 0; i < beams; i++) {
      var bx = w * range(r, 0, 1), col = pick(r, p.beams);
      var tx = bx + w * range(r, -0.35, 0.35), spread = w * range(r, 0.08, 0.18);
      var g = ctx.createLinearGradient(bx, 0, tx, h * 0.75);
      g.addColorStop(0, rgba(col, 0.55)); g.addColorStop(1, rgba(col, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(bx - w * 0.006, 0); ctx.lineTo(bx + w * 0.006, 0); ctx.lineTo(tx + spread, h * 0.8); ctx.lineTo(tx - spread, h * 0.8); ctx.fill();
      glow(ctx, bx, 0, w * 0.05, col, 0.9);
    }
    blurred(ctx, w * 0.02, function () {
      for (var hz = 0; hz < 6; hz++) { ctx.fillStyle = rgba(pick(r, p.beams), 0.06); ctx.fillRect(0, h * range(r, 0.3, 0.7), w, h * 0.15); }
    });
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = rgba('#000000', 0.55); ctx.fillRect(0, h * 0.62, w, h * 0.04);
    for (var row = 0; row < 4; row++) {
      var y = h * (0.74 + row * 0.08);
      var size = w * (0.025 + row * 0.01);
      var x = -size;
      while (x < w + size) {
        var hy = y + (r() - 0.5) * size * 0.6;
        ctx.fillStyle = mix('#05050a', p.bg[1], 0.25 - row * 0.06);
        ctx.beginPath(); ctx.ellipse(x, hy, size * 0.55, size * 0.65, 0, 0, 7); ctx.fill();
        ctx.beginPath(); ctx.ellipse(x, hy + size * 1.3, size * 1.15, size * 0.9, 0, 0, 7); ctx.fill();
        if (r() < 0.06 && row < 3) {
          ctx.fillRect(x + size * 0.4, hy - size * 1.6, size * 0.18, size * 1.2);
          ctx.fillStyle = rgba('#ffffff', 0.85); ctx.fillRect(x + size * 0.3, hy - size * 2, size * 0.4, size * 0.6);
        }
        x += size * range(r, 1.3, 2.1);
      }
    }
  };

  S.portrait = function (ctx, w, h, r, p) {
    var g = ctx.createRadialGradient(w * 0.5, h * 0.35, 0, w * 0.5, h * 0.4, Math.max(w, h) * 0.8);
    g.addColorStop(0, p.bg[0]); g.addColorStop(1, p.bg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    blurred(ctx, Math.min(w, h) * 0.02, function () {
      for (var b = 0; b < 22; b++) {
        ctx.fillStyle = rgba(pick(r, p.bokeh), range(r, 0.15, 0.55));
        ctx.beginPath(); ctx.arc(w * r(), h * r() * 0.8, Math.min(w, h) * range(r, 0.02, 0.07), 0, 7); ctx.fill();
      }
    });
    var cx = w * range(r, 0.38, 0.62), s = Math.min(w, h * 0.75);
    var headY = h * range(r, 0.36, 0.44), hr = s * 0.17;
    var tilt = range(r, -0.12, 0.12);
    function body() {
      ctx.beginPath();
      ctx.moveTo(cx - s * 0.62, h * 1.02);
      ctx.bezierCurveTo(cx - s * 0.6, headY + hr * 2.1, cx - s * 0.3, headY + hr * 1.55, cx - hr * 0.45, headY + hr * 1.15);
      ctx.lineTo(cx - hr * 0.42, headY + hr * 0.6);
      ctx.lineTo(cx + hr * 0.42, headY + hr * 0.6);
      ctx.lineTo(cx + hr * 0.45, headY + hr * 1.15);
      ctx.bezierCurveTo(cx + s * 0.3, headY + hr * 1.55, cx + s * 0.6, headY + hr * 2.1, cx + s * 0.62, h * 1.02);
      ctx.closePath();
      ctx.moveTo(cx + hr, headY);
      ctx.ellipse(cx, headY, hr * 0.86, hr * 1.08, tilt, 0, 7);
    }
    ctx.save();
    if ('filter' in ctx) ctx.filter = 'blur(' + (s * 0.012) + 'px)';
    body(); ctx.fillStyle = rgba(p.rim, 0.9); ctx.fill();
    ctx.restore();
    ctx.save(); ctx.translate(-s * 0.006, s * 0.004);
    body(); ctx.fillStyle = p.skin; ctx.fill();
    ctx.restore();
    ctx.fillStyle = p.skin;
    ctx.beginPath(); ctx.ellipse(cx, headY - hr * 0.3, hr * 0.9, hr * 0.85, tilt, Math.PI * 1.05, Math.PI * 1.95); ctx.fill();
  };

  S.forest = function (ctx, w, h, r, p) {
    ctx.fillStyle = vgrad(ctx, 0, h, p.bg); ctx.fillRect(0, 0, w, h);
    var n = p.trees.length;
    for (var L = 0; L < n; L++) {
      var t = L / (n - 1);
      var base = h * (0.55 + t * 0.35);
      var th = h * (0.35 + t * 0.35);
      var x = -w * 0.05;
      ctx.fillStyle = p.trees[L];
      while (x < w * 1.05) {
        var tw = th * range(r, 0.22, 0.32);
        var top = base - th * range(r, 0.7, 1.05);
        for (var tier = 0; tier < 4; tier++) {
          var ty = top + (base - top) * tier * 0.22;
          var tww = tw * (0.45 + tier * 0.2);
          ctx.beginPath(); ctx.moveTo(x, ty); ctx.lineTo(x + tww / 2, ty + (base - top) * 0.38); ctx.lineTo(x - tww / 2, ty + (base - top) * 0.38); ctx.fill();
        }
        ctx.fillRect(x - tw * 0.04, base - (base - top) * 0.1, tw * 0.08, h);
        x += tw * range(r, 0.45, 0.9);
      }
      ctx.fillRect(0, base, w, h - base);
      if (L < n - 1) { ctx.fillStyle = vgrad(ctx, base - th * 0.5, base, [rgba(p.bg[0], 0), rgba(p.bg[0], 0.45)]); ctx.fillRect(0, base - th * 0.5, w, th * 0.55); }
    }
    ctx.globalCompositeOperation = 'screen';
    var ox = w * range(r, 0.1, 0.9);
    for (var k = 0; k < 5; k++) {
      var g = ctx.createLinearGradient(ox, 0, ox + w * 0.3, h);
      g.addColorStop(0, rgba(p.ray, 0.22)); g.addColorStop(1, rgba(p.ray, 0));
      ctx.fillStyle = g;
      var off = w * range(r, -0.2, 0.3), wd = w * range(r, 0.02, 0.07);
      ctx.beginPath(); ctx.moveTo(ox + off, 0); ctx.lineTo(ox + off + wd, 0); ctx.lineTo(ox + off + wd * 4 + w * 0.3, h); ctx.lineTo(ox + off + w * 0.3, h); ctx.fill();
    }
    ctx.globalCompositeOperation = 'source-over';
  };

  S.flowers = function (ctx, w, h, r, p) {
    var g = ctx.createRadialGradient(w * 0.6, h * 0.3, 0, w * 0.5, h * 0.5, Math.max(w, h));
    g.addColorStop(0, p.bg[0]); g.addColorStop(1, p.bg[1]);
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    blurred(ctx, Math.min(w, h) * 0.03, function () {
      for (var b = 0; b < 30; b++) {
        ctx.fillStyle = rgba(pick(r, p.bokeh), range(r, 0.15, 0.5));
        ctx.beginPath(); ctx.arc(w * r(), h * r(), Math.min(w, h) * range(r, 0.03, 0.1), 0, 7); ctx.fill();
      }
      for (var f = 0; f < 5; f++) drawFlower(w * r(), h * r(), Math.min(w, h) * range(r, 0.05, 0.09), 0.55);
    });
    var count = 1 + Math.floor(r() * 3);
    for (var i = 0; i < count; i++) {
      var fx = w * range(r, 0.25, 0.75), fy = h * range(r, 0.3, 0.65), fr = Math.min(w, h) * range(r, 0.12, 0.2) / (i ? 1.5 : 1);
      ctx.strokeStyle = mix(p.bg[1], '#1d3a1f', 0.5); ctx.lineWidth = Math.max(2, fr * 0.06);
      ctx.beginPath(); ctx.moveTo(fx, fy); ctx.quadraticCurveTo(fx + fr * range(r, -0.6, 0.6), fy + h * 0.25, fx + fr * range(r, -0.4, 0.4), h * 1.05); ctx.stroke();
      drawFlower(fx, fy, fr, 1);
    }
    function drawFlower(x, y, rad, a) {
      var petals = 5 + Math.floor(r() * 4), rot = r() * 6.28;
      for (var k = 0; k < petals; k++) {
        var ang = rot + (k / petals) * Math.PI * 2;
        ctx.save(); ctx.translate(x, y); ctx.rotate(ang);
        var pg = ctx.createLinearGradient(0, 0, rad, 0);
        pg.addColorStop(0, mix(p.petal, '#000000', 0.15)); pg.addColorStop(1, mix(p.petal, '#ffffff', 0.25));
        ctx.globalAlpha = a; ctx.fillStyle = pg;
        ctx.beginPath(); ctx.ellipse(rad * 0.55, 0, rad * 0.55, rad * 0.24, 0, 0, 7); ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = a; ctx.fillStyle = p.center;
      ctx.beginPath(); ctx.arc(x, y, rad * 0.18, 0, 7); ctx.fill();
      ctx.globalAlpha = 1;
    }
  };

  S.stilllife = function (ctx, w, h, r, p) {
    var ty = h * range(r, 0.58, 0.7);
    ctx.fillStyle = vgrad(ctx, 0, ty, p.wall); ctx.fillRect(0, 0, w, ty);
    ctx.fillStyle = vgrad(ctx, ty, h, p.table); ctx.fillRect(0, ty, w, h - ty);
    ctx.fillStyle = rgba('#000000', 0.08); ctx.fillRect(0, ty, w, Math.max(1, h * 0.004));
    ctx.globalCompositeOperation = p.light === 'dark' ? 'screen' : 'soft-light';
    ctx.fillStyle = rgba('#ffffff', p.light === 'dark' ? 0.08 : 0.5);
    var lx = w * range(r, 0.05, 0.5);
    ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx + w * 0.3, 0); ctx.lineTo(lx + w * 0.55, ty); ctx.lineTo(lx + w * 0.2, ty); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
    var n = 2 + Math.floor(r() * 2);
    var xs = [];
    for (var i = 0; i < n; i++) xs.push(w * (0.2 + (0.6 * (i + 0.5)) / n) + (r() - 0.5) * w * 0.08);
    xs.forEach(function (x, i) {
      var col = p.objs[i % p.objs.length];
      var kind = pick(r, ['cup', 'sphere', 'box', 'vase']);
      var s = Math.min(w, h) * range(r, 0.12, 0.2);
      var by = ty + h * range(r, 0.04, 0.14);
      blurred(ctx, s * 0.12, function () {
        ctx.fillStyle = rgba('#000000', p.light === 'dark' ? 0.5 : 0.22);
        ctx.beginPath(); ctx.ellipse(x + s * 0.45, by, s * 0.9, s * 0.16, -0.08, 0, 7); ctx.fill();
      });
      var g = ctx.createLinearGradient(x - s / 2, 0, x + s / 2, 0);
      g.addColorStop(0, mix(col, '#ffffff', 0.3)); g.addColorStop(0.45, col); g.addColorStop(1, mix(col, '#000000', 0.4));
      ctx.fillStyle = g;
      if (kind === 'sphere') {
        var rg = ctx.createRadialGradient(x - s * 0.15, by - s * 0.55, s * 0.05, x, by - s * 0.4, s * 0.5);
        rg.addColorStop(0, mix(col, '#ffffff', 0.45)); rg.addColorStop(1, mix(col, '#000000', 0.35));
        ctx.fillStyle = rg; ctx.beginPath(); ctx.arc(x, by - s * 0.42, s * 0.42, 0, 7); ctx.fill();
      } else if (kind === 'box') {
        ctx.fillRect(x - s * 0.4, by - s * 0.7, s * 0.8, s * 0.7);
        ctx.fillStyle = mix(col, '#ffffff', 0.25);
        ctx.beginPath(); ctx.moveTo(x - s * 0.4, by - s * 0.7); ctx.lineTo(x - s * 0.25, by - s * 0.82); ctx.lineTo(x + s * 0.55, by - s * 0.82); ctx.lineTo(x + s * 0.4, by - s * 0.7); ctx.fill();
        ctx.fillStyle = mix(col, '#000000', 0.35);
        ctx.beginPath(); ctx.moveTo(x + s * 0.4, by - s * 0.7); ctx.lineTo(x + s * 0.55, by - s * 0.82); ctx.lineTo(x + s * 0.55, by - s * 0.12); ctx.lineTo(x + s * 0.4, by); ctx.fill();
      } else if (kind === 'vase') {
        ctx.beginPath();
        ctx.moveTo(x - s * 0.12, by - s * 1.3);
        ctx.bezierCurveTo(x - s * 0.1, by - s * 0.9, x - s * 0.5, by - s * 0.7, x - s * 0.32, by - s * 0.05);
        ctx.lineTo(x + s * 0.32, by - s * 0.05);
        ctx.bezierCurveTo(x + s * 0.5, by - s * 0.7, x + s * 0.1, by - s * 0.9, x + s * 0.12, by - s * 1.3);
        ctx.closePath(); ctx.fill();
        ctx.fillStyle = mix(col, '#000000', 0.5); ctx.beginPath(); ctx.ellipse(x, by - s * 1.3, s * 0.12, s * 0.035, 0, 0, 7); ctx.fill();
      } else {
        ctx.fillRect(x - s * 0.35, by - s * 0.62, s * 0.7, s * 0.6);
        ctx.beginPath(); ctx.ellipse(x, by - s * 0.02, s * 0.35, s * 0.08, 0, 0, Math.PI); ctx.fill();
        ctx.fillStyle = mix(col, '#000000', 0.45); ctx.beginPath(); ctx.ellipse(x, by - s * 0.62, s * 0.35, s * 0.08, 0, 0, 7); ctx.fill();
        ctx.strokeStyle = mix(col, '#000000', 0.15); ctx.lineWidth = s * 0.07;
        ctx.beginPath(); ctx.ellipse(x + s * 0.4, by - s * 0.35, s * 0.13, s * 0.16, 0, -1.3, 1.3); ctx.stroke();
      }
    });
  };

  function finish(ctx, w, h, r, p) {
    var v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.35, w / 2, h / 2, Math.max(w, h) * 0.75);
    v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,' + (p.light === 'dark' ? 0.45 : 0.22) + ')');
    ctx.fillStyle = v; ctx.fillRect(0, 0, w, h);
    if (w * h > 4200000) return; /* 아주 큰 그림은 낟알 생략 */
    var img = ctx.getImageData(0, 0, w, h), d = img.data;
    var amt = p.light === 'dark' ? 14 : 10;
    var s = 1234567;
    for (var i = 0; i < d.length; i += 4) {
      s = (s * 1103515245 + 12345) & 0x7fffffff;
      var n = ((s >> 8) % 255 / 255 - 0.5) * amt;
      d[i] += n; d[i + 1] += n; d[i + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
  }

  function draw(canvas, photo, width) {
    var height = Math.round(width / photo.ratio);
    canvas.width = width; canvas.height = height;
    var ctx = canvas.getContext('2d');
    var pl = plan(photo.scene, photo.seed);
    var r = rng(photo.seed);
    S[photo.scene](ctx, width, height, r, pl.palette);
    finish(ctx, width, height, r, pl.palette);
    return canvas;
  }

  /* 한 프레임에 하나씩 그려서 스크롤이 끊기지 않게 한다 */
  var cache = new Map();
  var queue = [];
  var busy = false;
  function pump() {
    if (busy || !queue.length) return;
    busy = true;
    var job = queue.shift();
    requestAnimationFrame(function () {
      try {
        var c = document.createElement('canvas');
        draw(c, job.photo, job.width);
        c.toBlob(function (blob) {
          var url = URL.createObjectURL(blob);
          cache.set(job.key, url);
          job.resolve(url);
          busy = false; pump();
        }, 'image/jpeg', 0.86);
      } catch (e) { busy = false; job.reject(e); pump(); }
    });
  }
  function render(photo, width, urgent) {
    if (photo.src) return Promise.resolve(photo.src);
    var key = photo.id + '@' + width;
    if (cache.has(key)) return Promise.resolve(cache.get(key));
    var pending = queue.find(function (j) { return j.key === key; });
    if (pending) return pending.promise;
    var job = { key: key, photo: photo, width: width };
    job.promise = new Promise(function (res, rej) { job.resolve = res; job.reject = rej; });
    if (urgent) queue.unshift(job); else queue.push(job);
    pump();
    return job.promise;
  }
  function toBlob(photo, width) {
    return new Promise(function (res) {
      var c = document.createElement('canvas');
      draw(c, photo, width);
      c.toBlob(res, 'image/jpeg', 0.9);
    });
  }

  window.Art = { plan: plan, render: render, draw: draw, toBlob: toBlob, rng: rng, PALETTES: PALETTES };
})();
