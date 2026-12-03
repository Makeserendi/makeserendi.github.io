/* 사진 대신 쓰는 그림: 코드로 그린 SVG. 같은 kind + seed면 늘 같은 그림이 나온다. */
(function () {
  'use strict';

  function rng(seed) {
    let a = (seed * 2654435761) >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
  const f = (n) => Math.round(n * 10) / 10;

  const WOODS = ['#b58a62', '#9c7350', '#c9a47e', '#7d5a3f', '#d9c2a0', '#e8e3db', '#5e4636'];
  const SAUCERS = ['#f6f2ec', '#2f3a44', '#d9cbb8', '#e7eef0', '#c9d6c3', '#f2e1d3'];
  const WALLS = ['#efe6d8', '#dfe7e2', '#f2e3d3', '#e6e1ea', '#f4efe6', '#d9e2e8'];

  function grain(r, color, w, h) {
    let s = '';
    for (let i = 0; i < 14; i++) {
      const y = f(r() * h);
      s += `<rect x="0" y="${y}" width="${w}" height="${f(1 + r() * 3)}" fill="${color}" opacity="${f(0.05 + r() * 0.08)}"/>`;
    }
    return s;
  }

  function light(r) {
    const x = f(40 + r() * 160);
    return `<polygon points="${x},0 ${x + 120},0 ${x + 330},500 ${x + 160},500" fill="#fff" opacity="0.12"/>`;
  }

  function latte(r) {
    const wood = pick(r, WOODS), saucer = pick(r, SAUCERS), cup = pick(r, ['#ffffff', '#f3ede4', '#3a3f45', '#e7d3bf', '#cfe0dc']);
    const coffee = pick(r, ['#6b4226', '#7a4b2a', '#5a3620']);
    const milk = '#f3e6d3';
    const cx = f(190 + r() * 20), cy = f(240 + r() * 30);
    const tilt = f(-25 + r() * 50);
    let art;
    if (r() < 0.5) {
      art = `<path d="M0 55 C -62 5 -52 -48 0 -18 C 52 -48 62 5 0 55 Z" fill="${milk}"/>
             <path d="M0 40 C -34 8 -30 -22 0 -6 C 30 -22 34 8 0 40 Z" fill="${coffee}" opacity=".35"/>
             <path d="M0 -50 L0 58" stroke="${milk}" stroke-width="3"/>`;
    } else {
      art = '';
      for (let i = 0; i < 5; i++) {
        const y = 40 - i * 19, rx = 46 - i * 7;
        art += `<ellipse cx="0" cy="${y}" rx="${rx}" ry="${f(rx * 0.45)}" fill="${milk}"/>`;
        art += `<ellipse cx="0" cy="${y - 5}" rx="${rx - 6}" ry="${f((rx - 6) * 0.4)}" fill="${coffee}"/>`;
      }
      art += `<path d="M0 -58 L0 60" stroke="${milk}" stroke-width="3"/>`;
    }
    return `<rect width="400" height="500" fill="${wood}"/>${grain(r, '#000', 400, 500)}
      <ellipse cx="${cx + 14}" cy="${cy + 18}" rx="140" ry="140" fill="#000" opacity=".14"/>
      <circle cx="${cx}" cy="${cy}" r="135" fill="${saucer}"/>
      <circle cx="${cx}" cy="${cy}" r="112" fill="none" stroke="#000" stroke-opacity=".06" stroke-width="3"/>
      <g transform="translate(${cx} ${cy}) rotate(${tilt})">
        <rect x="80" y="-16" width="58" height="32" rx="16" fill="${cup}" stroke="#000" stroke-opacity=".08"/>
        <circle r="96" fill="${cup}"/>
        <circle r="96" fill="none" stroke="#000" stroke-opacity=".08" stroke-width="2"/>
        <circle r="80" fill="${coffee}"/>
        <circle r="80" fill="url(#crema)"/>
        ${art}
      </g>
      <g transform="translate(${cx - 120} ${cy + 108}) rotate(-35)">
        <rect x="0" y="-5" width="96" height="10" rx="5" fill="#c8c8c8"/>
        <ellipse cx="104" cy="0" rx="18" ry="12" fill="#d6d6d6"/>
      </g>
      ${light(r)}
      <defs><radialGradient id="crema"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#3b2212" stop-opacity=".45"/></radialGradient></defs>`;
  }

  function windowSeat(r) {
    const wall = pick(r, WALLS), wood = pick(r, WOODS.slice(0, 5));
    const evening = r() < 0.35;
    const sky1 = evening ? '#f7c59f' : '#bfe0f2', sky2 = evening ? '#a5b8d8' : '#f4ead6';
    const frame = pick(r, ['#ffffff', '#3b3b3b', '#8a6a4a', '#5d7a6b']);
    let trees = '';
    for (let i = 0; i < 7; i++) trees += `<circle cx="${f(60 + r() * 280)}" cy="${f(250 + r() * 60)}" r="${f(28 + r() * 30)}" fill="${pick(r, ['#7fa36b', '#93b37c', '#6a8f5a'])}" opacity=".75"/>`;
    const leaves = Array.from({ length: 7 }, () => `<ellipse cx="0" cy="-28" rx="10" ry="28" fill="${pick(r, ['#4f7d4a', '#5f9157', '#3f6a3d'])}" transform="translate(0 -30) rotate(${f(-70 + r() * 140)})"/>`).join('');
    const mug = pick(r, ['#ffffff', '#e9d7c3', '#2e3338', '#c7d9d2']);
    return `<rect width="400" height="500" fill="${wall}"/>
      <defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky1}"/><stop offset="1" stop-color="${sky2}"/></linearGradient></defs>
      <rect x="55" y="40" width="290" height="300" fill="url(#sky)"/>
      ${trees}
      <rect x="55" y="40" width="290" height="300" fill="none" stroke="${frame}" stroke-width="12"/>
      <path d="M200 40 V340 M55 170 H345" stroke="${frame}" stroke-width="8"/>
      <rect x="40" y="336" width="320" height="16" fill="${frame}" opacity=".9"/>
      <g transform="translate(296 336)">${leaves}<path d="M-16 0 L-21 -32 H21 L16 0 Z" fill="#c96f4a"/></g>
      <polygon points="60,340 340,340 400,500 0,500" fill="#fff" opacity=".1"/>
      <rect x="0" y="392" width="400" height="108" fill="${wood}"/><g transform="translate(0 392)">${grain(r, '#000', 400, 108)}</g>
      <rect x="0" y="392" width="400" height="6" fill="#000" opacity=".12"/>
      <ellipse cx="135" cy="430" rx="62" ry="12" fill="#000" opacity=".15"/>
      <ellipse cx="130" cy="424" rx="58" ry="11" fill="${pick(r, SAUCERS)}"/>
      <path d="M95 345 H165 V405 Q165 424 130 424 Q95 424 95 405 Z" fill="${mug}"/>
      <path d="M165 360 q26 0 26 20 q0 20 -26 20" fill="none" stroke="${mug}" stroke-width="9"/>
      <ellipse cx="130" cy="345" rx="35" ry="6" fill="#6b4226"/>`;
  }

  function dessert(r) {
    const table = pick(r, ['#e8e3db', '#d9c2a0', '#f1ece4', '#c9a47e', '#dfe5e8']);
    const fill = pick(r, [['#f2d27a', '#c0392b'], ['#4a2c20', '#f5efe6'], ['#9cbf6e', '#f7f1e3'], ['#e98a9a', '#ffffff'], ['#b8743c', '#3a2416']]);
    const cx = 200, cy = f(240 + r() * 30);
    let tops = '';
    for (let i = 0; i < 12; i++) {
      const a = r() * Math.PI * 2, d = r() * 60;
      tops += `<circle cx="${f(cx + Math.cos(a) * d)}" cy="${f(cy + Math.sin(a) * d)}" r="${f(6 + r() * 7)}" fill="${fill[1]}" opacity=".92"/>`;
    }
    let dust = '';
    for (let i = 0; i < 40; i++) dust += `<circle cx="${f(cx - 80 + r() * 160)}" cy="${f(cy - 80 + r() * 160)}" r="1.4" fill="#fff" opacity=".7"/>`;
    return `<rect width="400" height="500" fill="${table}"/>${grain(r, '#7d6a55', 400, 500)}
      <ellipse cx="${cx + 12}" cy="${cy + 16}" rx="150" ry="150" fill="#000" opacity=".12"/>
      <circle cx="${cx}" cy="${cy}" r="150" fill="#fbfaf8"/>
      <circle cx="${cx}" cy="${cy}" r="128" fill="none" stroke="#000" stroke-opacity=".05" stroke-width="3"/>
      <circle cx="${cx}" cy="${cy}" r="96" fill="#c98b4f"/>
      <circle cx="${cx}" cy="${cy}" r="96" fill="none" stroke="#a86d38" stroke-width="6" stroke-dasharray="6 7"/>
      <circle cx="${cx}" cy="${cy}" r="82" fill="${fill[0]}"/>
      ${tops}${dust}
      <g transform="translate(${cx + 70} ${cy + 150}) rotate(-28)">
        <rect x="-4" y="-120" width="8" height="120" rx="4" fill="#cfcfcf"/>
        <path d="M-12 -120 V-160 M-4 -120 V-162 M4 -120 V-162 M12 -120 V-160" stroke="#cfcfcf" stroke-width="4" stroke-linecap="round"/>
        <rect x="-14" y="-126" width="28" height="10" rx="4" fill="#cfcfcf"/>
      </g>
      ${light(r)}`;
  }

  function interior(r) {
    const wall = pick(r, ['#e9dccb', '#d8cbb8', '#3d3a36', '#e2e6e0', '#efe2d2']);
    const dark = wall === '#3d3a36';
    const counter = pick(r, ['#7d5a3f', '#b58a62', '#4a4a4a', '#9aa89a']);
    let jars = '';
    [150, 235].forEach((y) => {
      let x = 40;
      while (x < 340) {
        const w = f(18 + r() * 26), h = f(26 + r() * 44);
        jars += `<rect x="${f(x)}" y="${f(y - h)}" width="${w}" height="${h}" rx="4" fill="${pick(r, ['#c4a27c', '#7c9c8e', '#e3d2bb', '#a3674a', '#d9b26f', '#596b7c'])}"/>`;
        x += w + 6 + r() * 14;
      }
      jars += `<rect x="30" y="${y}" width="340" height="9" fill="${dark ? '#8b7355' : '#a07a55'}"/>`;
    });
    let lamps = '';
    [100, 200, 300].forEach((x) => {
      const y = f(250 + r() * 30);
      lamps += `<circle cx="${x}" cy="${y + 10}" r="70" fill="url(#glow)"/>
        <path d="M${x} 0 V${y - 24}" stroke="#2b2b2b" stroke-width="2"/>
        <path d="M${x - 26} ${y} A26 26 0 0 1 ${x + 26} ${y} Z" fill="${pick(r, ['#2f2f2f', '#c98b4f', '#e8e3db', '#4f6b5c'])}"/>
        <circle cx="${x}" cy="${y + 3}" r="7" fill="#ffe6b0"/>`;
    });
    return `<rect width="400" height="500" fill="${wall}"/>
      <defs><radialGradient id="glow"><stop offset="0" stop-color="#ffd98a" stop-opacity=".55"/><stop offset="1" stop-color="#ffd98a" stop-opacity="0"/></radialGradient></defs>
      ${jars}${lamps}
      <rect x="0" y="370" width="400" height="130" fill="${counter}"/>
      <rect x="0" y="362" width="400" height="14" fill="${dark ? '#bfa88c' : '#e9dfd2'}"/>
      <rect x="250" y="318" width="78" height="46" rx="6" fill="#b9b9b9"/>
      <rect x="262" y="330" width="18" height="18" rx="9" fill="#555"/><rect x="296" y="330" width="18" height="18" rx="9" fill="#555"/>
      <rect x="70" y="330" width="34" height="34" rx="4" fill="#f4efe6"/><rect x="112" y="340" width="24" height="24" rx="4" fill="#f4efe6"/>
      <g transform="translate(0 370)">${grain(r, '#000', 400, 130)}</g>`;
  }

  function facade(r) {
    const wall = pick(r, ['#f1ebe2', '#c9806a', '#e7dfd1', '#58646e', '#a9b8a4', '#efe4cf']);
    const aw1 = pick(r, ['#2f5d50', '#8b2f2f', '#2b3a55', '#c07a2c', '#3c3c3c']);
    const aw2 = '#f7f3ec';
    let stripes = '';
    for (let i = 0; i < 10; i++) stripes += `<polygon points="${30 + i * 34},150 ${64 + i * 34},150 ${58 + i * 35},205 ${22 + i * 35},205" fill="${i % 2 ? aw2 : aw1}"/>`;
    let bricks = '';
    if (wall === '#c9806a') for (let y = 0; y < 400; y += 18) for (let x = (y / 18) % 2 ? -20 : 0; x < 400; x += 40) bricks += `<rect x="${x}" y="${y}" width="38" height="16" fill="#000" opacity="${f(0.03 + r() * 0.06)}"/>`;
    const pot = () => `<path d="M-18 0 L-14 -30 H14 L18 0 Z" fill="#b86a45"/>` + Array.from({ length: 5 }, () => `<circle cx="${f(-16 + r() * 32)}" cy="${f(-40 - r() * 30)}" r="${f(12 + r() * 9)}" fill="${pick(r, ['#5f9157', '#4f7d4a', '#73a463'])}"/>`).join('');
    return `<defs><linearGradient id="sky2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#cfe3f0"/><stop offset="1" stop-color="#f3eee6"/></linearGradient>
      <linearGradient id="inside" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe2a8"/><stop offset="1" stop-color="#d79b5b"/></linearGradient></defs>
      <rect width="400" height="500" fill="url(#sky2)"/>
      <rect x="0" y="40" width="400" height="390" fill="${wall}"/>${bricks}
      <rect x="120" y="80" width="160" height="40" rx="6" fill="${aw1}"/><circle cx="200" cy="100" r="10" fill="${aw2}"/>
      ${stripes}
      <rect x="40" y="215" width="190" height="170" fill="url(#inside)"/>
      <path d="M135 215 V385 M40 300 H230" stroke="#2b2b2b" stroke-width="5"/>
      <rect x="40" y="215" width="190" height="170" fill="none" stroke="#2b2b2b" stroke-width="7"/>
      <path d="M70 385 v-40 h26 v40 M160 385 v-30 h30 v30" stroke="#6b4a33" stroke-width="5" fill="none"/>
      <rect x="260" y="215" width="100" height="175" fill="#2b2b2b"/>
      <rect x="270" y="225" width="80" height="120" fill="url(#inside)" opacity=".85"/>
      <circle cx="340" cy="300" r="4" fill="#d9c08a"/>
      <rect x="0" y="390" width="400" height="110" fill="#cfc8bd"/>
      <path d="M0 430 H400 M0 470 H400 M80 390 V500 M200 390 V500 M320 390 V500" stroke="#b8b0a3" stroke-width="2"/>
      <g transform="translate(240 392)">${pot()}</g><g transform="translate(378 392)">${pot()}</g>`;
  }

  const KINDS = { latte, window: windowSeat, dessert, interior, facade };
  const cache = new Map();

  function art(kind, seed) {
    const key = kind + ':' + seed;
    if (cache.has(key)) return cache.get(key);
    const draw = KINDS[kind] || latte;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 500" preserveAspectRatio="xMidYMid slice">${draw(rng(seed + kind.length * 101))}</svg>`;
    const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg.replace(/\s{2,}/g, ' '));
    cache.set(key, uri);
    return uri;
  }

  window.Art = { art, kinds: Object.keys(KINDS), rng };
})();
