/* QR 코드 생성 (외부 요청 없음). 바이트 모드(UTF-8), 오류 정정 M, 버전 1–15, 마스크 8개 중 벌점 최소.
   App.qr.matrix(text) → { size, get(x, y) }, App.qr.svg(text, label) → SVG 문자열(여백 4모듈 포함) */
(function () {
  'use strict';
  // 버전별 [블록당 오류 정정 코드워드, [블록 수, 데이터 코드워드], …] — 오류 정정 M
  var EC_M = [null,
    [10, [1, 16]], [16, [1, 28]], [26, [1, 44]], [18, [2, 32]], [24, [2, 43]],
    [16, [4, 27]], [18, [4, 31]], [22, [2, 38], [2, 39]], [22, [3, 36], [2, 37]], [26, [4, 43], [1, 44]],
    [30, [1, 50], [4, 51]], [22, [6, 36], [2, 37]], [22, [8, 37], [1, 38]], [24, [4, 40], [5, 41]], [24, [5, 41], [5, 42]]];
  var ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
    [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];

  // GF(256), 다항식 0x11D
  var EXP = new Array(512), LOG = new Array(256);
  (function () { var x = 1; for (var i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11D; } for (i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; })();
  function gmul(a, b) { return a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]; }
  function genPoly(n) { var g = [1]; for (var i = 0; i < n; i++) { var ng = new Array(g.length + 1).fill(0); for (var j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= gmul(g[j], EXP[i]); } g = ng; } return g; }
  function rsEncode(data, n) { var g = genPoly(n), res = data.concat(new Array(n).fill(0)); for (var i = 0; i < data.length; i++) { var c = res[i]; if (c !== 0) for (var j = 0; j < g.length; j++) res[i + j] ^= gmul(g[j], c); } return res.slice(data.length); }

  function utf8(str) { var out = [], s = unescape(encodeURIComponent(str)); for (var i = 0; i < s.length; i++) out.push(s.charCodeAt(i)); return out; }
  function capacity(v) { var e = EC_M[v], c = 0; for (var i = 1; i < e.length; i++) c += e[i][0] * e[i][1]; return c; }

  function encode(text) {
    var bytes = utf8(text), v;
    for (v = 1; v <= 15; v++) { var cb = v < 10 ? 8 : 16; if (4 + cb + bytes.length * 8 <= capacity(v) * 8) break; }
    if (v > 15) throw new Error('QR: 내용이 너무 깁니다');
    var bits = [];
    function put(val, len) { for (var i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); }
    put(4, 4); put(bytes.length, v < 10 ? 8 : 16); bytes.forEach(function (b) { put(b, 8); });
    var cap = capacity(v) * 8;
    put(0, Math.min(4, cap - bits.length)); while (bits.length % 8) bits.push(0);
    var data = []; for (var i = 0; i < bits.length; i += 8) { var b = 0; for (var j = 0; j < 8; j++) b = (b << 1) | bits[i + j]; data.push(b); }
    for (var p = 0; data.length < capacity(v); p++) data.push(p % 2 ? 0x11 : 0xEC);
    // 블록 나누기 → 오류 정정 → 끼워 넣기
    var e = EC_M[v], ecn = e[0], blocks = [], ecs = [], k = 0;
    for (i = 1; i < e.length; i++) for (j = 0; j < e[i][0]; j++) { var blk = data.slice(k, k + e[i][1]); k += e[i][1]; blocks.push(blk); ecs.push(rsEncode(blk, ecn)); }
    var out = [], maxLen = Math.max.apply(null, blocks.map(function (b) { return b.length; }));
    for (i = 0; i < maxLen; i++) blocks.forEach(function (b) { if (i < b.length) out.push(b[i]); });
    for (i = 0; i < ecn; i++) ecs.forEach(function (c) { out.push(c[i]); });
    return { version: v, codewords: out };
  }

  function bch(val, poly, polyBits) { var shift = polyBits - 1; var v = val << shift; for (var i = 31; i >= shift; i--) if ((v >>> i) & 1) v ^= poly << (i - shift); return (val << shift) | v; }

  function build(text) {
    var enc = encode(text), v = enc.version, n = 17 + 4 * v;
    var m = [], fn = [];
    for (var y = 0; y < n; y++) { m.push(new Array(n).fill(0)); fn.push(new Array(n).fill(false)); }
    function set(x, y, d) { m[y][x] = d ? 1 : 0; fn[y][x] = true; }
    function finder(cx, cy) { for (var dy = -4; dy <= 4; dy++) for (var dx = -4; dx <= 4; dx++) { var x = cx + dx, y = cy + dy; if (x < 0 || y < 0 || x >= n || y >= n) continue; var d = Math.max(Math.abs(dx), Math.abs(dy)); set(x, y, d !== 2 && d !== 4); } }
    finder(3, 3); finder(n - 4, 3); finder(3, n - 4);
    for (var i = 8; i < n - 8; i++) { set(i, 6, i % 2 === 0); set(6, i, i % 2 === 0); }
    var al = ALIGN[v];
    for (i = 0; i < al.length; i++) for (var j = 0; j < al.length; j++) {
      var ax = al[i], ay = al[j];
      if ((ax === 6 && ay === 6) || (ax === 6 && ay === n - 7) || (ax === n - 7 && ay === 6)) continue;
      for (var dy = -2; dy <= 2; dy++) for (var dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }
    // 형식·버전 정보 자리 예약
    for (i = 0; i < 9; i++) { if (!fn[8][i]) set(i, 8, 0); if (!fn[i][8]) set(8, i, 0); }
    for (i = 0; i < 8; i++) { set(n - 1 - i, 8, 0); set(8, n - 1 - i, 0); }
    set(8, n - 8, 1); // 검은 모듈
    if (v >= 7) { var vb = bch(v, 0x1F25, 13); for (i = 0; i < 18; i++) { var bit = (vb >>> i) & 1; set(n - 11 + (i % 3), Math.floor(i / 3), bit); set(Math.floor(i / 3), n - 11 + (i % 3), bit); } }
    // 데이터 배치 (지그재그)
    var cw = enc.codewords, bitIdx = 0, total = cw.length * 8;
    for (var right = n - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (var vert = 0; vert < n; vert++) for (var c = 0; c < 2; c++) {
        var x = right - c, upward = ((right + 1) & 2) === 0, yy = upward ? n - 1 - vert : vert;
        if (fn[yy][x]) continue;
        var b = 0; if (bitIdx < total) { b = (cw[bitIdx >>> 3] >>> (7 - (bitIdx & 7))) & 1; bitIdx++; }
        m[yy][x] = b;
      }
    }
    var MASKS = [
      function (x, y) { return (x + y) % 2 === 0; }, function (x, y) { return y % 2 === 0; },
      function (x) { return x % 3 === 0; }, function (x, y) { return (x + y) % 3 === 0; },
      function (x, y) { return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0; }, function (x, y) { return (x * y) % 2 + (x * y) % 3 === 0; },
      function (x, y) { return ((x * y) % 2 + (x * y) % 3) % 2 === 0; }, function (x, y) { return ((x + y) % 2 + (x * y) % 3) % 2 === 0; }];
    function withMask(k) {
      var g = m.map(function (row) { return row.slice(); });
      for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (!fn[y][x] && MASKS[k](x, y)) g[y][x] ^= 1;
      var fb = bch((0 << 3) | k, 0x537, 11) ^ 0x5412; // M = 00
      for (var i = 0; i < 15; i++) {
        var bit = (fb >>> i) & 1;
        if (i < 6) g[i][8] = bit; else if (i === 6) g[7][8] = bit; else if (i === 7) g[8][8] = bit; else if (i === 8) g[8][7] = bit; else g[8][14 - i] = bit;
        if (i < 8) g[8][n - 1 - i] = bit; else g[n - 15 + i][8] = bit;
      }
      g[n - 8][8] = 1;
      return g;
    }
    function penalty(g) {
      var p = 0, x, y, run, i;
      for (y = 0; y < n; y++) { run = 1; for (x = 1; x < n; x++) { if (g[y][x] === g[y][x - 1]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (x = 0; x < n; x++) { run = 1; for (y = 1; y < n; y++) { if (g[y][x] === g[y - 1][x]) { run++; if (run === 5) p += 3; else if (run > 5) p++; } else run = 1; } }
      for (y = 0; y < n - 1; y++) for (x = 0; x < n - 1; x++) { var s = g[y][x] + g[y][x + 1] + g[y + 1][x] + g[y + 1][x + 1]; if (s === 0 || s === 4) p += 3; }
      var pat1 = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], pat2 = [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1];
      function match(get, len) { var c = 0; for (var a = 0; a <= len - 11; a++) { var ok1 = true, ok2 = true; for (i = 0; i < 11; i++) { var vv = get(a + i); if (vv !== pat1[i]) ok1 = false; if (vv !== pat2[i]) ok2 = false; } if (ok1) c++; if (ok2) c++; } return c; }
      for (y = 0; y < n; y++) p += 40 * match(function (k) { return g[y][k]; }, n);
      for (x = 0; x < n; x++) p += 40 * match(function (k) { return g[k][x]; }, n);
      var dark = 0; for (y = 0; y < n; y++) for (x = 0; x < n; x++) dark += g[y][x];
      p += Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10;
      return p;
    }
    var best = null, bestP = Infinity;
    for (var k = 0; k < 8; k++) { var g = withMask(k), pp = penalty(g); if (pp < bestP) { bestP = pp; best = g; } }
    return { size: n, version: v, rows: best, get: function (x, y) { return best[y][x] === 1; } };
  }

  var QUIET = 4;
  function svg(text, label, attrs) {
    var q = build(text), n = q.size, total = n + QUIET * 2, d = '';
    for (var y = 0; y < n; y++) {
      var x = 0;
      while (x < n) {
        if (!q.get(x, y)) { x++; continue; }
        var s = x; while (x < n && q.get(x, y)) x++;
        d += 'M' + (s + QUIET) + ' ' + (y + QUIET) + 'h' + (x - s) + 'v1h-' + (x - s) + 'z';
      }
    }
    return '<svg class="qr-svg" viewBox="0 0 ' + total + ' ' + total + '" role="img" aria-label="' + String(label).replace(/"/g, '&quot;') + '" shape-rendering="crispEdges"' + (attrs || '') + '>' +
      '<rect class="qr-bg" width="' + total + '" height="' + total + '"/><path fill="currentColor" d="' + d + '"/></svg>';
  }
  // PNG 저장용: 캔버스에 그린다 (색은 토큰에서 읽는다)
  function canvas(text, px, ink, bg) {
    var q = build(text), n = q.size, total = n + QUIET * 2, scale = Math.max(1, Math.floor(px / total));
    var cv = document.createElement('canvas'); cv.width = cv.height = total * scale;
    var ctx = cv.getContext('2d'); ctx.fillStyle = bg; ctx.fillRect(0, 0, cv.width, cv.height); ctx.fillStyle = ink;
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (q.get(x, y)) ctx.fillRect((x + QUIET) * scale, (y + QUIET) * scale, scale, scale);
    return cv;
  }
  var api = { matrix: build, svg: svg, canvas: canvas, QUIET: QUIET };
  if (typeof window !== 'undefined') { window.App = window.App || {}; window.App.qr = api; }
  if (typeof module !== 'undefined') module.exports = api;
})();
