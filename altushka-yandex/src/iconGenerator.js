// Crisp cached HTML5 Canvas RPG Item Icon Renderer (matches merge-tree-1..6 posters 1:1)

const iconUrlCache = new Map();

function seededRand(seed) {
  let s = (seed * 9301 + 49297) % 233280;
  return () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
}

function rgbStr(rgb, a = 1) {
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${a})`;
}

export function getItemIconUrl(item, star = 0) {
  if (!item) return '';
  const key = `${item.id}_${star}`;
  if (iconUrlCache.has(key)) return iconUrlCache.get(key);
  if (typeof document === 'undefined') return '';

  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const g = c.getContext('2d');
  const cx = S / 2;
  const cy = S / 2;
  const tier = item.tier || 1;
  const c1 = item.c1 || [129, 140, 248];
  const c2 = item.c2 || [250, 204, 21];
  const hi = [
    Math.min(255, c1[0] + 85),
    Math.min(255, c1[1] + 85),
    Math.min(255, c1[2] + 85),
  ];
  const dark = '#120e1e';

  // Background
  g.fillStyle = '#0d0b18';
  g.fillRect(0, 0, S, S);

  // Radial glow scaled by tier + awakening star
  const maxR = 32 + tier * 3.4 + star * 2.5;
  const grad = g.createRadialGradient(cx, cy, 4, cx, cy, maxR);
  grad.addColorStop(0, rgbStr(c1, Math.min(0.92, 0.35 + tier * 0.06)));
  grad.addColorStop(0.65, rgbStr(c2, tier >= 6 ? 0.35 : 0.14));
  grad.addColorStop(1, 'rgba(13,11,24,0)');
  g.fillStyle = grad;
  g.beginPath();
  g.arc(cx, cy, maxR, 0, Math.PI * 2);
  g.fill();

  // Arcane rune ring for Tier >= 7
  if (tier >= 7) {
    g.strokeStyle = rgbStr(c2, 0.62);
    g.lineWidth = 2;
    g.beginPath();
    g.arc(cx, cy, 50, 0, Math.PI * 2);
    g.stroke();

    if (tier >= 9) {
      g.fillStyle = 'rgba(255, 245, 175, 0.92)';
      for (let k = 0; k < 8; k++) {
        const ang = (k * Math.PI) / 4;
        const px = cx + Math.cos(ang) * 50;
        const py = cy + Math.sin(ang) * 50;
        g.beginPath();
        g.moveTo(px, py - 4.5);
        g.lineTo(px + 4.5, py);
        g.lineTo(px, py + 4.5);
        g.lineTo(px - 4.5, py);
        g.closePath();
        g.fill();
      }
    }
  }

  // Sparkles for Tier >= 4
  const rng = seededRand((item.seed || 7) * 97 + tier * 13);
  const sparks = Math.max(0, (tier - 2) * 2 + star * 2);
  g.fillStyle = 'rgba(255, 250, 220, 0.85)';
  for (let i = 0; i < sparks; i++) {
    const a = rng() * Math.PI * 2;
    const dist = 24 + rng() * 28;
    const sx = cx + Math.cos(a) * dist;
    const sy = cy + Math.sin(a) * dist;
    g.beginPath();
    g.arc(sx, sy, 1.5 + rng() * 1.6, 0, Math.PI * 2);
    g.fill();
  }

  // Scale 192-coord system from poster generator to 128px
  g.save();
  g.scale(S / 192, S / 192);
  g.lineCap = 'round';
  g.lineJoin = 'round';

  const poly = (pts, fill, stroke, lw = 4) => {
    g.beginPath();
    pts.forEach(([x, y], idx) => (idx === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
    g.closePath();
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = lw;
      g.stroke();
    }
  };

  const shape = item.shape || 'orb';

  if (shape === 'branch') {
    g.strokeStyle = dark;
    g.lineWidth = 18;
    g.beginPath();
    g.moveTo(52, 148);
    g.lineTo(134, 48);
    g.stroke();

    g.strokeStyle = tier <= 2 ? '#785234' : '#654c94';
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(52, 148);
    g.lineTo(134, 48);
    g.stroke();

    g.strokeStyle = '#6e4c30';
    g.lineWidth = 7;
    g.beginPath();
    g.moveTo(96, 96);
    g.lineTo(68, 66);
    g.stroke();

    const gr = 12 + tier * 2.2;
    poly(
      [
        [136, 44 - gr],
        [136 + gr, 46],
        [132, 48 + gr],
        [136 - gr, 46],
      ],
      rgbStr(c1),
      dark,
      4
    );
    poly(
      [
        [66, 52],
        [76, 62],
        [66, 72],
        [56, 62],
      ],
      rgbStr(c2),
      dark,
      3
    );
  } else if (shape === 'orb') {
    const r = 34 + tier * 2;
    g.beginPath();
    g.arc(96, 96, r, 0, Math.PI * 2);
    g.fillStyle = rgbStr(c1, 0.94);
    g.fill();
    g.lineWidth = 5;
    g.strokeStyle = dark;
    g.stroke();

    g.beginPath();
    g.ellipse(82, 80, r * 0.36, r * 0.25, -0.5, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi, 0.95);
    g.fill();

    g.beginPath();
    g.ellipse(96, 96, r + 13, r * 0.45, -0.35, 0, Math.PI * 2);
    g.strokeStyle = '#fadc82';
    g.lineWidth = 5;
    g.stroke();

    if (tier >= 7) {
      g.beginPath();
      g.ellipse(96, 96, r + 12, r * 0.44, 0.95, 0, Math.PI * 2);
      g.strokeStyle = rgbStr(c2, 0.9);
      g.lineWidth = 4;
      g.stroke();
    }
  } else if (shape === 'scepter') {
    g.strokeStyle = dark;
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(44, 152);
    g.lineTo(126, 68);
    g.stroke();

    g.strokeStyle = '#d4aa4f';
    g.lineWidth = 9;
    g.beginPath();
    g.moveTo(44, 152);
    g.lineTo(126, 68);
    g.stroke();

    g.beginPath();
    g.arc(132, 64, 28, 2.1, 6.7);
    g.strokeStyle = rgbStr(c2);
    g.lineWidth = 7;
    g.stroke();

    const cr = 14 + Math.max(0, tier - 4) * 2;
    g.beginPath();
    g.arc(132, 62, cr, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 5;
    g.stroke();
  } else if (shape === 'scythe') {
    g.strokeStyle = dark;
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(48, 154);
    g.lineTo(128, 52);
    g.stroke();

    g.strokeStyle = '#b4aad6';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(48, 154);
    g.lineTo(128, 52);
    g.stroke();

    g.beginPath();
    g.arc(118, 68, 42, Math.PI * 1.1, Math.PI * 1.98);
    g.lineTo(118, 68);
    g.closePath();
    g.fillStyle = rgbStr(c1);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 4;
    g.stroke();

    g.beginPath();
    g.arc(118, 70, 12, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
  } else if (shape === 'sword') {
    poly(
      [
        [46, 146],
        [58, 130],
        [148, 38],
        [156, 36],
        [152, 48],
        [64, 146],
      ],
      rgbStr(hi),
      dark,
      4
    );
    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(58, 138);
    g.lineTo(148, 44);
    g.stroke();

    g.strokeStyle = '#ecc24b';
    g.lineWidth = 10;
    g.beginPath();
    g.moveTo(50, 110);
    g.lineTo(88, 146);
    g.stroke();

    g.strokeStyle = '#7c422e';
    g.lineWidth = 8;
    g.beginPath();
    g.moveTo(38, 154);
    g.lineTo(66, 126);
    g.stroke();
  } else if (shape === 'axe') {
    g.strokeStyle = dark;
    g.lineWidth = 15;
    g.beginPath();
    g.moveTo(48, 152);
    g.lineTo(136, 48);
    g.stroke();
    g.strokeStyle = '#8a5a32';
    g.lineWidth = 9;
    g.stroke();

    g.beginPath();
    g.moveTo(116, 72);
    g.arc(116, 72, 44, -1.1, 1.1);
    g.closePath();
    g.fillStyle = rgbStr(c1);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 4;
    g.stroke();

    if (tier >= 6) {
      g.beginPath();
      g.moveTo(112, 72);
      g.arc(112, 72, 40, 2.0, 4.15);
      g.closePath();
      g.fillStyle = rgbStr(c2);
      g.fill();
      g.strokeStyle = dark;
      g.lineWidth = 4;
      g.stroke();
    }
  } else if (shape === 'dagger') {
    poly(
      [
        [54, 144],
        [148, 40],
        [118, 98],
        [74, 136],
      ],
      rgbStr(c1),
      dark,
      4
    );
    g.strokeStyle = rgbStr(hi);
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(68, 132);
    g.lineTo(140, 48);
    g.stroke();

    g.beginPath();
    g.arc(60, 140, 11, 0, Math.PI * 2);
    g.fillStyle = rgbStr(c2);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 3;
    g.stroke();
  } else if (shape === 'boot') {
    poly(
      [
        [56, 56],
        [98, 56],
        [102, 112],
        [146, 124],
        [146, 146],
        [52, 146],
      ],
      rgbStr(c1),
      dark,
      5
    );
    g.strokeStyle = '#f2cc59';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(56, 140);
    g.lineTo(142, 140);
    g.stroke();

    if (tier >= 4) {
      poly(
        [
          [56, 78],
          [24, 52],
          [46, 62],
          [30, 38],
          [70, 66],
        ],
        rgbStr(hi),
        dark,
        3
      );
    }
  } else if (shape === 'lightning') {
    poly(
      [
        [114, 28],
        [64, 98],
        [102, 98],
        [76, 164],
        [138, 84],
        [98, 84],
      ],
      rgbStr(hi),
      rgbStr(c1),
      5
    );
  } else if (shape === 'twinblade') {
    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 11;
    g.beginPath();
    g.arc(88, 96, 46, 2.0, 5.4);
    g.stroke();

    g.strokeStyle = rgbStr(c2);
    g.lineWidth = 11;
    g.beginPath();
    g.arc(104, 96, 46, 5.1, 8.5);
    g.stroke();

    g.beginPath();
    g.arc(96, 96, 14, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 3.5;
    g.stroke();
  } else if (shape === 'shield') {
    poly(
      [
        [52, 46],
        [140, 46],
        [136, 108],
        [96, 156],
        [56, 108],
      ],
      rgbStr(c1),
      dark,
      5
    );
    poly(
      [
        [66, 60],
        [126, 60],
        [122, 104],
        [96, 138],
        [70, 104],
      ],
      rgbStr(c2),
      rgbStr(hi),
      3
    );
    g.beginPath();
    g.arc(96, 92, 11, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
  } else if (shape === 'spikes') {
    for (let k = 0; k < 8; k++) {
      const a = (k * Math.PI) / 4;
      const x2 = 96 + Math.cos(a) * 68;
      const y2 = 96 + Math.sin(a) * 68;
      poly(
        [
          [96 + Math.cos(a + 0.25) * 35, 96 + Math.sin(a + 0.25) * 35],
          [x2, y2],
          [96 + Math.cos(a - 0.25) * 35, 96 + Math.sin(a - 0.25) * 35],
        ],
        rgbStr(hi),
        dark,
        3
      );
    }
    g.beginPath();
    g.arc(96, 96, 38, 0, Math.PI * 2);
    g.fillStyle = rgbStr(c1);
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 5;
    g.stroke();
  } else if (shape === 'crown') {
    poly(
      [
        [44, 132],
        [48, 70],
        [74, 100],
        [96, 50],
        [118, 100],
        [144, 70],
        [148, 132],
      ],
      '#facc15',
      dark,
      5
    );
    g.beginPath();
    g.arc(96, 106, 11, 0, Math.PI * 2);
    g.fillStyle = rgbStr(c1);
    g.fill();
    g.strokeStyle = rgbStr(hi);
    g.lineWidth = 3;
    g.stroke();
  } else if (shape === 'heart') {
    g.fillStyle = rgbStr(c1);
    g.beginPath();
    g.arc(76, 78, 24, 0, Math.PI * 2);
    g.arc(116, 78, 24, 0, Math.PI * 2);
    g.fill();
    poly(
      [
        [53, 84],
        [139, 84],
        [96, 148],
      ],
      rgbStr(c1),
      null
    );
    g.beginPath();
    g.arc(74, 72, 8, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
  } else if (shape === 'fang') {
    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 16;
    g.beginPath();
    g.arc(96, 92, 46, Math.PI, Math.PI * 2);
    g.stroke();

    poly(
      [
        [58, 86],
        [75, 86],
        [64, 144],
      ],
      rgbStr(hi),
      dark,
      3.5
    );
    poly(
      [
        [117, 86],
        [134, 86],
        [128, 144],
      ],
      rgbStr(hi),
      dark,
      3.5
    );
    g.fillStyle = '#ff3858';
    g.beginPath();
    g.arc(83, 73, 7, 0, Math.PI * 2);
    g.arc(109, 73, 7, 0, Math.PI * 2);
    g.fill();
  } else if (shape === 'ankh') {
    g.strokeStyle = '#fad74b';
    g.lineWidth = 11;
    g.beginPath();
    g.arc(96, 62, 23, 0, Math.PI * 2);
    g.stroke();

    g.beginPath();
    g.moveTo(96, 85);
    g.lineTo(96, 154);
    g.stroke();

    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 11;
    g.beginPath();
    g.moveTo(60, 104);
    g.lineTo(132, 104);
    g.stroke();

    g.beginPath();
    g.arc(96, 104, 10, 0, Math.PI * 2);
    g.fillStyle = rgbStr(hi);
    g.fill();
  } else if (shape === 'coin') {
    const r = 42 + Math.min(10, tier);
    g.beginPath();
    g.arc(96, 96, r, 0, Math.PI * 2);
    g.fillStyle = '#f5be23';
    g.fill();
    g.strokeStyle = dark;
    g.lineWidth = 5;
    g.stroke();

    g.beginPath();
    g.arc(96, 96, r - 10, 0, Math.PI * 2);
    g.strokeStyle = '#fff096';
    g.lineWidth = 3;
    g.stroke();

    poly(
      [
        [96, 74],
        [114, 96],
        [96, 118],
        [78, 96],
      ],
      rgbStr(c2),
      dark,
      3
    );
  } else if (shape === 'sun') {
    for (let k = 0; k < 12; k++) {
      const a = (k * Math.PI) / 6;
      poly(
        [
          [96 + Math.cos(a + 0.18) * 32, 96 + Math.sin(a + 0.18) * 32],
          [96 + Math.cos(a) * 72, 96 + Math.sin(a) * 72],
          [96 + Math.cos(a - 0.18) * 32, 96 + Math.sin(a - 0.18) * 32],
        ],
        '#ffa51e',
        null
      );
    }
    g.beginPath();
    g.arc(96, 96, 34, 0, Math.PI * 2);
    g.fillStyle = '#fff082';
    g.fill();
    g.strokeStyle = '#f57814';
    g.lineWidth = 5;
    g.stroke();
  } else {
    // ring / circlet
    g.strokeStyle = rgbStr(c1);
    g.lineWidth = 11;
    g.beginPath();
    g.ellipse(96, 100, 44, 34, 0, 0, Math.PI * 2);
    g.stroke();
    poly(
      [
        [96, 42],
        [112, 64],
        [96, 84],
        [80, 64],
      ],
      rgbStr(hi),
      dark,
      3.5
    );
  }

  g.restore();

  // Awakening stars badge at bottom if star > 0
  if (star > 0) {
    g.fillStyle = 'rgba(12, 10, 24, 0.85)';
    g.fillRect(10, S - 24, S - 20, 20);
    g.fillStyle = '#fde047';
    g.font = 'bold 14px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('★'.repeat(Math.min(5, star)), cx, S - 13);
  }

  const url = c.toDataURL('image/png');
  iconUrlCache.set(key, url);
  return url;
}
