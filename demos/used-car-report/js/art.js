/* 직접 그린 SVG: 차량 펼친 그림(판금·도막)과 예시 사진. */
(function () {
  'use strict';
  var D = window.UCR_DATA;

  var FILL = {
    ok: ['#e5f4ea', '#8fcfa8'],
    paint: ['#fff0bf', '#e2b53e'],
    sheet: ['#ffd8b0', '#e08a35'],
    replace: ['#fbcdc9', '#d4524b'],
    none: ['#f2f3f5', '#c4c9d2']
  };
  var STW = { ok: '정상', paint: '도장', sheet: '판금', replace: '교환' };

  /* 펼친 차량 그림 좌표 (viewBox 0 0 320 540). 가운데 열: 범퍼·후드·루프·트렁크, 양옆: 펜더·도어 */
  var GEO = {
    fb: [100, 26, 120, 30, 14],
    hd: [104, 64, 112, 104, 12],
    rf: [104, 214, 112, 112, 10],
    tk: [104, 366, 112, 84, 12],
    rb: [100, 458, 120, 30, 14],
    lff: [22, 72, 70, 96, 10],
    lfd: [22, 176, 70, 104, 6],
    lrd: [22, 286, 70, 92, 6],
    lq: [22, 384, 70, 82, 10],
    rff: [228, 72, 70, 96, 10],
    rfd: [228, 176, 70, 104, 6],
    rrd: [228, 286, 70, 92, 6],
    rq: [228, 384, 70, 82, 10]
  };

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function panelKey(p, v) {
    if (v.st && v.st !== 'ok') return v.st;
    if (!p.bumper && (v.um == null || v.um === '')) return 'none';
    return 'ok';
  }

  function diagram(panels, opt) {
    opt = opt || {};
    var out = ['<svg class="car-dia" viewBox="0 0 320 540" role="img" aria-label="차량 외판 판금·도막 그림">'];
    out.push('<text x="160" y="14" text-anchor="middle" class="dia-dir">▲ 차 앞쪽</text>');
    out.push('<text x="57" y="532" text-anchor="middle" class="dia-dir">왼쪽(운전석)</text>');
    out.push('<text x="263" y="532" text-anchor="middle" class="dia-dir">오른쪽</text>');
    /* 바퀴 위치 */
    [[10, 96], [10, 400], [302, 96], [302, 400]].forEach(function (w) {
      out.push('<rect x="' + w[0] + '" y="' + w[1] + '" width="8" height="48" rx="4" fill="#3b404a"/>');
    });
    /* 유리 */
    out.push('<path d="M108 174 L212 174 L204 206 L116 206 Z" class="glass"/>');
    out.push('<path d="M116 334 L204 334 L212 358 L108 358 Z" class="glass"/>');
    D.PANELS.forEach(function (p) {
      var g = GEO[p.id]; var v = panels[p.id] || {};
      var k = panelKey(p, v); var f = FILL[k];
      var sel = opt.selected === p.id;
      var cx = g[0] + g[2] / 2, cy = g[1] + g[3] / 2;
      out.push('<g class="pn' + (opt.interactive ? ' tap' : '') + (sel ? ' sel' : '') + '" data-panel="' + p.id + '"' +
        (opt.interactive ? ' tabindex="0" role="button" aria-label="' + esc(p.name) + '"' : '') + '>');
      out.push('<rect x="' + g[0] + '" y="' + g[1] + '" width="' + g[2] + '" height="' + g[3] + '" rx="' + g[4] + '" fill="' + f[0] + '" stroke="' + (sel ? '#1f4fd8' : f[1]) + '" stroke-width="' + (sel ? 3 : 1.5) + '"' + (k === 'none' ? ' stroke-dasharray="4 3"' : '') + '/>');
      if (p.bumper) {
        out.push('<text x="' + cx + '" y="' + (cy + 4) + '" text-anchor="middle" class="pl">' + p.short + (k !== 'ok' ? ' · <tspan class="ps">' + STW[k] + '</tspan>' : '') + '</text>');
      } else {
        var um = v.um == null || v.um === '' ? '—' : v.um;
        out.push('<text x="' + cx + '" y="' + (cy - 12) + '" text-anchor="middle" class="pl">' + p.short + '</text>');
        out.push('<text x="' + cx + '" y="' + (cy + 6) + '" text-anchor="middle" class="pv">' + um + (um !== '—' ? '<tspan class="pu">μm</tspan>' : '') + '</text>');
        if (k !== 'ok' && k !== 'none') out.push('<text x="' + cx + '" y="' + (cy + 22) + '" text-anchor="middle" class="ps">' + STW[k] + '</text>');
      }
      out.push('</g>');
    });
    out.push('</svg>');
    return out.join('');
  }

  function legend() {
    return '<div class="legend">' + ['ok', 'paint', 'sheet', 'replace', 'none'].map(function (k) {
      return '<span><i style="background:' + FILL[k][0] + ';border-color:' + FILL[k][1] + '"></i>' + (k === 'none' ? '미측정' : STW[k]) + '</span>';
    }).join('') + '</div>';
  }

  /* ---------- 예시 사진 (SVG) ---------- */
  var COLORS = { '진주 흰색': '#f1eee6', '짙은 회색': '#4d525b', '하늘색': '#9cc8e6', '검정': '#2b2e35', '은색': '#bcc2c9', '흰색': '#f6f6f6', '빨강': '#c8423b', '파랑': '#3a64b8' };

  function body(slot, c, km) {
    var dark = '#24272d';
    switch (slot) {
      case 'left':
      case 'right':
        var t = slot === 'right' ? ' transform="translate(400 0) scale(-1 1)"' : '';
        return '<g' + t + '><path d="M52 200 Q50 168 84 160 L130 154 Q160 116 196 112 L262 110 Q296 112 318 150 L346 158 Q360 164 358 200 Z" fill="' + c + '" stroke="#00000033" stroke-width="2"/>' +
          '<path d="M144 154 Q168 124 198 122 L232 121 L232 154 Z M240 121 L262 121 Q288 124 304 152 L240 154 Z" fill="#2c3440" opacity=".85"/>' +
          '<circle cx="118" cy="202" r="26" fill="' + dark + '"/><circle cx="118" cy="202" r="12" fill="#9aa1ab"/>' +
          '<circle cx="300" cy="202" r="26" fill="' + dark + '"/><circle cx="300" cy="202" r="12" fill="#9aa1ab"/>' +
          '<rect x="346" y="166" width="10" height="8" rx="2" fill="#ffcf6b"/></g>';
      case 'front':
      case 'rear':
        var lamp = slot === 'front' ? '#fff6d8' : '#e0524a';
        return '<path d="M110 208 L116 150 Q124 132 146 128 L254 128 Q276 132 284 150 L290 208 Z" fill="' + c + '" stroke="#00000033" stroke-width="2"/>' +
          '<path d="M134 150 Q140 112 160 104 L240 104 Q260 112 266 150 Z" fill="#2c3440" opacity=".85"/>' +
          '<rect x="124" y="160" width="40" height="14" rx="6" fill="' + lamp + '" stroke="#00000033"/><rect x="236" y="160" width="40" height="14" rx="6" fill="' + lamp + '" stroke="#00000033"/>' +
          (slot === 'front' ? '<rect x="172" y="174" width="56" height="20" rx="4" fill="#3a3f48"/>' : '<rect x="170" y="182" width="60" height="16" rx="3" fill="#fff" stroke="#00000044"/>') +
          '<rect x="112" y="206" width="26" height="22" rx="4" fill="' + dark + '"/><rect x="262" y="206" width="26" height="22" rx="4" fill="' + dark + '"/>';
      case 'interior':
        return '<rect x="0" y="0" width="400" height="300" fill="#3a3d44"/><path d="M0 190 Q200 130 400 190 L400 300 L0 300 Z" fill="#26282d"/>' +
          '<circle cx="130" cy="200" r="58" fill="none" stroke="#14161a" stroke-width="14"/><circle cx="130" cy="200" r="16" fill="#14161a"/>' +
          '<rect x="210" y="150" width="96" height="56" rx="8" fill="#101216"/><rect x="216" y="156" width="84" height="44" rx="4" fill="#2f5b8c"/>' +
          '<rect x="60" y="60" width="280" height="50" rx="20" fill="#7d8a99" opacity=".5"/>';
      case 'engine':
        return '<rect x="0" y="0" width="400" height="300" fill="#4a4e56"/><rect x="110" y="80" width="180" height="120" rx="12" fill="#2d3036"/>' +
          '<rect x="130" y="96" width="140" height="30" rx="6" fill="#8c939d"/><circle cx="80" cy="110" r="26" fill="#d7c25a"/><rect x="300" y="90" width="60" height="70" rx="6" fill="#1c1e22"/>' +
          '<path d="M60 220 Q200 250 340 220" stroke="#1c1e22" stroke-width="12" fill="none"/><circle cx="330" cy="200" r="14" fill="#5a8fd6"/>';
      case 'cluster':
        return '<rect x="0" y="0" width="400" height="300" fill="#121418"/>' +
          '<circle cx="130" cy="140" r="78" fill="none" stroke="#3a3f48" stroke-width="6"/><circle cx="270" cy="140" r="78" fill="none" stroke="#3a3f48" stroke-width="6"/>' +
          '<line x1="130" y1="140" x2="84" y2="104" stroke="#f05a4f" stroke-width="4"/><line x1="270" y1="140" x2="236" y2="88" stroke="#f05a4f" stroke-width="4"/>' +
          '<rect x="150" y="228" width="100" height="30" rx="6" fill="#1f2a36"/><text x="200" y="249" text-anchor="middle" fill="#9fd1ff" font-size="16" font-family="sans-serif">' + (km ? km.toLocaleString('ko-KR') + ' km' : '') + '</text>';
      case 'under':
        return '<rect x="0" y="0" width="400" height="300" fill="#2a2c30"/><rect x="40" y="40" width="320" height="220" rx="16" fill="#3c3f45"/>' +
          '<path d="M80 150 L320 150" stroke="#8a8f97" stroke-width="10"/><ellipse cx="320" cy="150" rx="22" ry="14" fill="#6d727a"/>' +
          '<rect x="70" y="70" width="70" height="40" rx="6" fill="#1d1f23"/><rect x="260" y="200" width="70" height="40" rx="6" fill="#1d1f23"/>';
      default: /* defect */
        return '<rect x="0" y="0" width="400" height="300" fill="' + c + '"/><path d="M0 230 Q200 190 400 230 L400 300 L0 300 Z" fill="#00000018"/>' +
          '<path d="M150 120 L250 160 M160 140 L236 170 M170 112 L230 140" stroke="#7d5a3b" stroke-width="3" opacity=".7"/>' +
          '<circle cx="200" cy="140" r="64" fill="none" stroke="#e0423a" stroke-width="5" stroke-dasharray="10 6"/>';
    }
  }

  function photoSvg(slot, car) {
    var c = COLORS[car && car.color] || '#bcc2c9';
    var outdoor = ['left', 'right', 'front', 'rear'].indexOf(slot) >= 0;
    var bg = outdoor ? '<rect width="400" height="300" fill="#dfe5ec"/><rect y="200" width="400" height="100" fill="#b8bec7"/>' : '';
    var s = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300">' + bg + body(slot, c, car && car.km) +
      '<rect x="10" y="10" width="76" height="22" rx="11" fill="#0008"/><text x="48" y="25" text-anchor="middle" fill="#fff" font-size="12" font-family="sans-serif">예시 사진</text></svg>';
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(s);
  }

  function photoSrc(p, car) {
    if (p.src && p.src.indexOf('mock:') === 0) return photoSvg(p.src.slice(5), car);
    return p.src;
  }

  window.UCR_ART = { diagram: diagram, legend: legend, photoSrc: photoSrc, FILL: FILL };
})();
