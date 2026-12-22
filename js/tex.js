'use strict';
/* 所有貼圖都用 canvas 畫，不需要任何圖檔 */
const FONT = '"Chiron GoRound TC","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
const FONTD = '"WD XL Lubrifont TC","Chiron GoRound TC","Noto Sans TC","PingFang TC","Microsoft JhengHei",sans-serif';
function cv(w, h, fn) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  fn(c.getContext('2d'), w, h);
  return c;
}
function tex(c, o = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = o.data ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (o.rep !== false) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = o.aniso ?? 8;
  return t;
}
function speckle(g, w, h, n, a, r = 1, cols = ['#000', '#fff']) {
  for (let i = 0; i < n; i++) {
    g.globalAlpha = a * R();
    g.fillStyle = pick(cols);
    g.fillRect(R() * w, R() * h, r * (1 + R()), r * (1 + R()));
  }
  g.globalAlpha = 1;
}
function blotch(g, w, h, n, r0, r1, col, a) {
  for (let i = 0; i < n; i++) {
    const x = R() * w,
      y = R() * h,
      r = rr(r0, r1);
    for (const ox of [-w, 0, w])
      for (const oy of [-h, 0, h]) {
        if (x + ox + r < 0 || x + ox - r > w || y + oy + r < 0 || y + oy - r > h) continue;
        const q = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
        q.addColorStop(
          0,
          col +
            round(a * 255)
              .toString(16)
              .padStart(2, '0'),
        );
        q.addColorStop(1, col + '00');
        g.fillStyle = q;
        g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
      }
  }
}
const Tex = {
  // 磨石子地板：老公寓的靈魂
  terrazzo(S) {
    const chips = [],
      pal = ['#8b7f72', '#efe7da', '#57504a', '#b58a68', '#9fa796', '#d8cab2', '#7c4436', '#6d7a78', '#f6f1e8', '#a89b8a'],
      k = S / 1024;
    const one = (n, a, b) => {
      for (let i = 0; i < n; i++) {
        const r = rr(a, b) * k,
          m = 5 + floor(R() * 4),
          p = [];
        const st = rr(0.6, 1.5),
          ro = R() * PI;
        for (let j = 0; j < m; j++) {
          const t = ((j + rr(-0.3, 0.3)) / m) * TAU,
            q = r * rr(0.7, 1.15),
            x = cos(t) * q * st,
            y = sin(t) * q;
          p.push([x * cos(ro) - y * sin(ro), x * sin(ro) + y * cos(ro)]);
        }
        chips.push({ x: R() * S, y: R() * S, r: r * 1.8, p, c: pick(pal), g: R() });
      }
    };
    one(5200, 1.6, 4);
    one(1700, 4, 9);
    one(360, 9, 17);
    const draw = (g, col) => {
      for (const c of chips)
        for (const ox of [-S, 0, S])
          for (const oy of [-S, 0, S]) {
            const x = c.x + ox,
              y = c.y + oy;
            if (x < -c.r || y < -c.r || x > S + c.r || y > S + c.r) continue;
            g.fillStyle = col(c);
            g.beginPath();
            c.p.forEach((p, i) => g[i ? 'lineTo' : 'moveTo'](x + p[0], y + p[1]));
            g.fill();
          }
    };
    const strip = (g, c) => {
      g.fillStyle = c;
      const w = 7 * k;
      g.fillRect(0, 0, w, S);
      g.fillRect(0, 0, S, w);
    };
    const map = cv(S, S, (g) => {
      g.fillStyle = '#c9bca6';
      g.fillRect(0, 0, S, S);
      blotch(g, S, S, 40, S * 0.08, S * 0.25, '#a08c70', 0.22);
      speckle(g, S, S, 16000, 0.35, k);
      draw(g, (c) => c.c);
      blotch(g, S, S, 30, S * 0.05, S * 0.2, '#6b5a45', 0.1);
      strip(g, '#b08d4c');
    });
    const rough = cv(S / 2, S / 2, (g, w) => {
      g.fillStyle = '#3c3c3c';
      g.fillRect(0, 0, w, w);
      g.save();
      g.scale(0.5, 0.5);
      draw(g, (c) => (c.g > 0.5 ? '#2e2e2e' : '#444'));
      g.restore();
      blotch(g, w, w, 46, w * 0.04, w * 0.2, '#909090', 0.42);
      g.strokeStyle = '#7a7a7a';
      for (let i = 0; i < 70; i++) {
        g.globalAlpha = R() * 0.4;
        g.lineWidth = rr(0.4, 1.1);
        g.beginPath();
        const x = R() * w,
          y = R() * w,
          a = R() * TAU,
          l = rr(10, 90);
        g.moveTo(x, y);
        g.quadraticCurveTo(x + cos(a) * l * 0.5 + rr(-9, 9), y + sin(a) * l * 0.5 + rr(-9, 9), x + cos(a) * l, y + sin(a) * l);
        g.stroke();
      }
      g.globalAlpha = 1;
    });
    return { map: tex(map, { aniso: 16 }), rough: tex(rough, { data: true }) };
  },
  wood(a, b, S = 1024) {
    return tex(
      cv(S, S, (g) => {
        g.fillStyle = a;
        g.fillRect(0, 0, S, S);
        for (let i = 0; i < 520; i++) {
          const y = R() * S,
            A = rr(2, 14),
            f = (floor(rr(1, 3)) * TAU) / S,
            ph = R() * TAU;
          g.strokeStyle = R() < 0.72 ? b : '#fff1d6';
          g.globalAlpha = rr(0.03, R() < 0.1 ? 0.5 : 0.2);
          g.lineWidth = rr(0.5, 4);
          for (const o of [-S, 0, S]) {
            g.beginPath();
            for (let x = 0; x <= S; x += 16) g[x ? 'lineTo' : 'moveTo'](x, y + o + sin(x * f + ph) * A);
            g.stroke();
          }
        }
        for (let i = 0; i < 5; i++) {
          const x = rr(0.1, 0.9) * S,
            y = rr(0.1, 0.9) * S;
          for (let r = 26; r > 2; r -= 4) {
            g.globalAlpha = 0.16;
            g.strokeStyle = b;
            g.lineWidth = 2.5;
            g.beginPath();
            g.ellipse(x, y, r * 2.1, r * 0.8, 0, 0, TAU);
            g.stroke();
          }
        }
        g.globalAlpha = 1;
        speckle(g, S, S, 9000, 0.16, 1);
      }),
    );
  },
  weave(S = 256, n = 32) {
    return tex(
      cv(S, S, (g) => {
        g.fillStyle = '#808080';
        g.fillRect(0, 0, S, S);
        const u = S / n;
        for (let i = 0; i < n; i++)
          for (let j = 0; j < n; j++) {
            const h = (i + j) & 1,
              q = h ? g.createLinearGradient(i * u, 0, i * u + u, 0) : g.createLinearGradient(0, j * u, 0, j * u + u);
            q.addColorStop(0, '#333');
            q.addColorStop(0.5, '#e8e8e8');
            q.addColorStop(1, '#333');
            g.fillStyle = q;
            g.fillRect(i * u, j * u, u, u);
          }
        speckle(g, S, S, 5000, 0.3);
      }),
      { data: true },
    );
  },
  plaster(S = 512) {
    return tex(
      cv(S, S, (g) => {
        g.fillStyle = '#808080';
        g.fillRect(0, 0, S, S);
        blotch(g, S, S, 260, 6, 40, '#ffffff', 0.16);
        blotch(g, S, S, 260, 6, 40, '#000000', 0.16);
        speckle(g, S, S, 14000, 0.25);
      }),
      { data: true },
    );
  },
  smudge(S = 512, base = '#787878') {
    return tex(
      cv(S, S, (g) => {
        g.fillStyle = base;
        g.fillRect(0, 0, S, S);
        blotch(g, S, S, 90, 14, 90, '#d0d0d0', 0.3);
        blotch(g, S, S, 90, 14, 90, '#303030', 0.26);
        speckle(g, S, S, 6000, 0.25);
      }),
      { data: true },
    );
  },
  // 廚房小磁磚
  tiles(S = 1024, n = 8) {
    const q = [];
    for (let i = 0; i < n * n; i++) q.push(R());
    const f = (g, col, gap, grout) => {
      g.fillStyle = grout;
      g.fillRect(0, 0, S, S);
      const u = S / n;
      for (let i = 0; i < n; i++)
        for (let j = 0; j < n; j++) {
          g.fillStyle = col(q[i + j * n]);
          g.beginPath();
          g.roundRect(i * u + gap, j * u + gap, u - gap * 2, u - gap * 2, 6);
          g.fill();
        }
    };
    const map = cv(S, S, (g) => {
      f(g, (a) => (a < 0.16 ? '#7fa99b' : a < 0.3 ? '#9cc0b1' : `hsl(80 ${10 + a * 8}% ${84 + a * 7}%)`), 4, '#a39c8c');
      blotch(g, S, S, 30, 40, 160, '#8a7650', 0.1);
    });
    const bump = cv(S, S, (g) => {
      f(g, (a) => `rgb(${200 + a * 30},${200 + a * 30},${200 + a * 30})`, 5, '#333');
    });
    const rough = cv(S / 2, S / 2, (g) => {
      g.scale(0.5, 0.5);
      f(g, (a) => `hsl(0 0% ${12 + a * 12}%)`, 4, '#ddd');
    });
    return { map: tex(map), bump: tex(bump, { data: true }), rough: tex(rough, { data: true }) };
  },
  plaid() {
    return tex(
      cv(256, 256, (g) => {
        g.fillStyle = '#b3202c';
        g.fillRect(0, 0, 256, 256);
        g.globalAlpha = 0.55;
        g.fillStyle = '#17402b';
        g.fillRect(0, 40, 256, 60);
        g.fillRect(40, 0, 60, 256);
        g.globalAlpha = 0.7;
        g.fillStyle = '#f3ead2';
        for (const a of [12, 122, 190]) {
          g.fillRect(a, 0, 7, 256);
          g.fillRect(0, a, 256, 7);
        }
        g.fillStyle = '#e2b13c';
        g.globalAlpha = 0.6;
        g.fillRect(220, 0, 5, 256);
        g.fillRect(0, 220, 256, 5);
        g.globalAlpha = 1;
        speckle(g, 256, 256, 6000, 0.2);
      }),
    );
  },
  tabby() {
    return tex(
      cv(512, 512, (g) => {
        g.fillStyle = '#d98a3a';
        g.fillRect(0, 0, 512, 512);
        blotch(g, 512, 512, 50, 30, 100, '#f3c27a', 0.4);
        g.lineCap = 'round';
        for (let i = 0; i < 17; i++) {
          g.strokeStyle = '#8f4c17';
          g.globalAlpha = rr(0.5, 0.85);
          g.lineWidth = rr(8, 19);
          g.beginPath();
          const x = i * 31;
          g.moveTo(x, 0);
          for (let y = 0; y <= 512; y += 32) g.lineTo(x + sin(y * 0.025 + i) * 13, y);
          g.stroke();
        }
        g.globalAlpha = 1;
        for (let i = 0; i < 14000; i++) {
          g.globalAlpha = 0.2 * R();
          g.strokeStyle = R() < 0.5 ? '#fff0d0' : '#5a2a08';
          g.lineWidth = 1;
          const x = R() * 512,
            y = R() * 512;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + rr(-2, 2), y + rr(5, 13));
          g.stroke();
        }
        g.globalAlpha = 1;
      }),
    );
  },
  // 陽台外的城市夜景
  city() {
    return tex(
      cv(2048, 1024, (g, w, h) => {
        const s = g.createLinearGradient(0, 0, 0, h);
        s.addColorStop(0, '#071026');
        s.addColorStop(0.5, '#152a55');
        s.addColorStop(0.78, '#3d4a78');
        s.addColorStop(1, '#6a5a78');
        g.fillStyle = s;
        g.fillRect(0, 0, w, h);
        for (let i = 0; i < 260; i++) {
          g.globalAlpha = R();
          g.fillStyle = '#dfe9ff';
          g.fillRect(R() * w, R() * h * 0.5, 2, 2);
        }
        g.globalAlpha = 1;
        const m = g.createRadialGradient(1380, 220, 0, 1380, 220, 330);
        m.addColorStop(0, '#fffbe8');
        m.addColorStop(0.19, '#fff6d8');
        m.addColorStop(0.205, '#9fb6e855');
        m.addColorStop(1, '#9fb6e800');
        g.fillStyle = m;
        g.fillRect(900, 0, 900, 700);
        for (let l = 0; l < 3; l++) {
          let x = -40;
          while (x < w) {
            const bw = rr(70, 170),
              bh = rr(110, 330) + (2 - l) * 100,
              y = h - bh;
            g.fillStyle = ['#1b2850', '#121d3d', '#0a1228'][l];
            g.fillRect(x, y, bw, bh);
            if (R() < 0.3) g.fillRect(x + bw * 0.45, y - 40, 5, 40);
            if (R() < 0.4) g.fillRect(x + bw * 0.2, y - 18, 28, 18);
            for (let a = x + 9; a < x + bw - 12; a += 17)
              for (let b = y + 12; b < h; b += 22)
                if (R() < 0.3) {
                  g.fillStyle = pick(['#ffd68a', '#ffc065', '#fff0c8', '#bfe0ff', '#ff9d5c']);
                  g.globalAlpha = rr(0.4, 1);
                  g.fillRect(a, b, 8, 11);
                  g.globalAlpha = 1;
                }
            x += bw + rr(-8, 14);
          }
        }
      }),
      { rep: false },
    );
  },
  label(w, h, fn) {
    return tex(cv(w, h, fn), { rep: false });
  },
  slipperShadow() {
    return tex(
      cv(256, 512, (g) => {
        g.filter = 'blur(12px)';
        g.fillStyle = '#000';
        slipperPath(g, 128, 256, 82, 216);
        g.fill();
        g.filter = 'none';
      }),
      { rep: false, data: true },
    );
  },
  slipperRing() {
    return tex(
      cv(256, 512, (g) => {
        g.strokeStyle = '#fff';
        g.lineWidth = 9;
        g.setLineDash([26, 15]);
        slipperPath(g, 128, 256, 98, 236);
        g.stroke();
      }),
      { rep: false, data: true },
    );
  },
  soft() {
    return tex(
      cv(64, 64, (g) => {
        const q = g.createRadialGradient(32, 32, 0, 32, 32, 32);
        q.addColorStop(0, '#fff');
        q.addColorStop(0.35, 'rgba(255,255,255,.5)');
        q.addColorStop(1, 'rgba(255,255,255,0)');
        g.fillStyle = q;
        g.fillRect(0, 0, 64, 64);
      }),
      { rep: false },
    );
  },
  smoke() {
    return tex(
      cv(128, 128, (g) => {
        for (let i = 0; i < 26; i++) {
          const a = R() * TAU,
            d = R() * 34,
            x = 64 + cos(a) * d,
            y = 64 + sin(a) * d,
            r = rr(12, 30),
            q = g.createRadialGradient(x, y, 0, x, y, r);
          q.addColorStop(0, 'rgba(255,255,255,.17)');
          q.addColorStop(1, 'rgba(255,255,255,0)');
          g.fillStyle = q;
          g.fillRect(0, 0, 128, 128);
        }
      }),
      { rep: false },
    );
  },
  needles() {
    return tex(
      cv(256, 256, (g) => {
        g.lineCap = 'round';
        g.strokeStyle = '#4a3420';
        g.lineWidth = 7;
        g.beginPath();
        g.moveTo(128, 256);
        g.lineTo(128, 14);
        g.stroke();
        for (let i = 0; i < 230; i++) {
          const y = 250 - i * 1.05,
            s = i & 1 ? 1 : -1,
            l = rr(60, 112) * (1 - i / 330);
          g.strokeStyle = `hsl(${rr(108, 156)} ${rr(30, 52)}% ${rr(17, 42)}%)`;
          g.lineWidth = rr(3.4, 5.6);
          g.beginPath();
          g.moveTo(128, y);
          g.lineTo(128 + s * l, y - l * rr(0.42, 0.72));
          g.stroke();
        }
      }),
      { rep: false },
    );
  },
};
function slipperPath(g, x, y, a, b) {
  g.beginPath();
  g.moveTo(x, y - b);
  g.bezierCurveTo(x + a * 1.15, y - b, x + a * 1.1, y - b * 0.35, x + a * 0.82, y + b * 0.1);
  g.bezierCurveTo(x + a * 0.72, y + b * 0.5, x + a * 0.95, y + b, x, y + b);
  g.bezierCurveTo(x - a * 0.95, y + b, x - a * 0.72, y + b * 0.5, x - a * 0.82, y + b * 0.1);
  g.bezierCurveTo(x - a * 1.1, y - b * 0.35, x - a * 1.15, y - b, x, y - b);
  g.closePath();
}
