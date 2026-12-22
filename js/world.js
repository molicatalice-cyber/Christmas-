'use strict';
/* 場景：平安夜的台灣老公寓。1 單位 = 10 公分，房間 6.4 × 4.4 公尺 */
const Mat = {},
  W = { foods: [], tops: [], glue: [], bricks: [], anim: [], nest: null, spots: [] };
const hdr = (c, k) => new THREE.Color(c).multiplyScalar(k);
let K; // 靜態場景 Kit

function makeMats() {
  const m = (k, p, o) => (Mat[k] = Gfx.mat(p, o)),
    weave = Tex.weave(),
    plast = Tex.plaster(),
    smu = Tex.smudge(),
    smuL = Tex.smudge(512, '#b8b8b8'),
    tz = Tex.terrazzo(Gfx.mobile ? 1024 : 2048),
    tl = Tex.tiles();
  m('floor', { map: tz.map, roughnessMap: tz.rough, roughness: 1, box: 13 }, { floor: true });
  m('wall', { bumpMap: plast, bumpScale: 1.2, roughness: 0.82, roughnessMap: smuL, box: 7 });
  m('tile', { map: tl.map, bumpMap: tl.bump, bumpScale: 3, roughnessMap: tl.rough, roughness: 1, box: 8 });
  m('woodL', { map: Tex.wood('#c79a63', '#7c4f25'), roughnessMap: smuL, roughness: 0.75, box: 7 });
  m('woodD', { map: Tex.wood('#6e4527', '#2c170a'), roughnessMap: smu, roughness: 0.8, box: 7 });
  m('paint', { roughness: 0.8, roughnessMap: smu, box: 4 });
  m('gloss', { roughness: 0.13 });
  m('matte', { roughness: 0.9 });
  m('skin', { roughness: 0.55 });
  m('rubber', { roughness: 0.7, bumpMap: smu, bumpScale: 0.4, box: 1.5 });
  m('metal', { roughness: 0.62, metalness: 1, roughnessMap: smu, box: 3 });
  m('chrome', { roughness: 0.1, metalness: 1 });
  m('cloth', { bumpMap: weave, bumpScale: 4, roughness: 0.95, box: 1.4 });
  m('plaid', { map: Tex.plaid(), bumpMap: weave, bumpScale: 2, roughness: 0.95, box: 3 });
  m('tabby', { map: Tex.tabby(), roughness: 0.85, box: 4 });
  m('glass', { transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.1, depthWrite: false, side: THREE.DoubleSide });
  m('wet', { roughness: 0.16, transparent: true, opacity: 0.93 });
  Mat.glow = new THREE.MeshBasicMaterial({ vertexColors: true });
  Mat.lamp = new THREE.MeshBasicMaterial({ color: 0x222222 });
}
const labelMat = (t, p = {}) => Gfx.mat({ map: t, roughness: 0.7, vertexColors: false, ...p }, {});
const plainLabel = (t, k = 1) => new THREE.MeshBasicMaterial({ map: t, color: new THREE.Color(k, k, k) });

// 依 Kit 目前的變換加碰撞體
function cx(x, y, z) {
  const e = K.base.elements,
    v = v3(x, y, z).applyMatrix4(K.base);
  return { v, ry: atan2(e[8], e[0]), s: hypot(e[0], e[1], e[2]) };
}
function colB(x, y, z, w, h, d, o = {}) {
  const c = cx(x, y, z);
  return Sdf.box(c.v.x, c.v.y, c.v.z, w * c.s, h * c.s, d * c.s, { ...o, ry: c.ry + (o.ry || 0) });
}
function colC(x, y, z, r, h, o = {}) {
  const c = cx(x, y, z);
  return Sdf.cyl(c.v.x, c.v.y, c.v.z, r * c.s, h * c.s, o);
}
function box(mat, x, y, z, w, h, d, o = {}) {
  K.add(mat, Geo.rbox(w, h, d, o.r ?? 0.08, o.seg || 2), { p: [x, y + h / 2, z], r: [0, o.ry || 0, 0], c: o.c });
  if (o.col !== false) colB(x, y + h / 2, z, w, h, d, o);
}
function cyl(mat, x, y, z, r, h, o = {}) {
  K.add(mat, Geo.cyl(o.rt ?? r, r, h, o.seg || 28), { p: [x, y, z], c: o.c });
  if (o.col !== false) colC(x, y + h / 2, z, max(r, o.rt || 0), h, o);
}
function lathe(mat, x, y, z, pts, o = {}) {
  K.add(mat, Geo.lathe(pts, o.seg || 36), { p: [x, y, z], c: o.c, s: o.s });
  if (o.col !== false) {
    let r = 0,
      h = 0;
    for (const p of pts) {
      r = max(r, p[0]);
      h = max(h, p[1]);
    }
    colC(x, y + (o.h || h) / 2, z, o.R || r, o.h || h, o);
  }
}
const crumbArea = (x0, x1, z0, z1, y, n = 1) => W.tops.push({ x0, x1, z0, z1, y, n });

function buildWorld() {
  Sdf.reset();
  K = new Kit();
  const S = Gfx.scene;
  W.root = new THREE.Group();
  S.add(W.root);
  // 房間六面
  Sdf.plane(0, 1, 0, 0, 'floor');
  Sdf.plane(0, -1, 0, 26, 'ceil');
  Sdf.plane(1, 0, 0, 32, 'wall');
  Sdf.plane(-1, 0, 0, 32, 'wall');
  Sdf.plane(0, 0, 1, 22, 'wall');
  Sdf.plane(0, 0, -1, 22, 'wall');
  const fk = new Kit();
  fk.add('floor', Geo.plane(64, 44), { r: [-PI / 2, 0, 0] });
  W.floor = fk.build(S, { cast: false })[0];
  Gfx.hideRefl.push(W.floor);
  shell();
  kitchen();
  dining();
  living();
  shelf();
  doorway();
  tree();
  clutter();
  W.statics = K.build(W.root);
  W.statics.forEach((m) => {
    if (m.material === Mat.glow || m.material === Mat.lamp) m.castShadow = false;
  });
  rug();
  foods();
  traps();
  nest();
  atmosphere();
}

/* ---------------- 牆、陽台、窗 ---------------- */
function shell() {
  const cream = '#e6d9bd',
    green = '#6f9c8a',
    g2 = '#3f6357',
    T = 1.2;
  // 老公寓經典：下半截綠漆、上半截米白
  const slab = (ax, a0, a1, y0, y1, side) => {
    const w = a1 - a0,
      c = (a0 + a1) / 2,
      h = y1 - y0;
    if (w < 0.01 || h < 0.01) return;
    const f = (u, v, H, col) => {
      const p = ax === 'x' ? [c, u + H / 2, side * (22 + T / 2)] : [side * (32 + T / 2), u + H / 2, c],
        d = ax === 'x' ? [w, H, T] : [T, H, w];
      K.add('wall', new THREE.BoxGeometry(...d), { p, c: col });
    };
    if (y0 < 9 && y1 > 9) {
      f(y0, 0, 9 - y0, green);
      f(9, 0, y1 - 9, cream);
    } else f(y0, 0, h, y1 <= 9 ? green : cream);
  };
  slab('x', -33, -19, 0, 26, -1);
  slab('x', -19, -11, 0, 12.5, -1);
  slab('x', -19, -11, 20, 26, -1);
  slab('x', -11, 33, 0, 26, -1);
  slab('x', -33, 33, 0, 26, 1);
  slab('z', -23, 23, 0, 26, -1);
  slab('z', -23, -7, 0, 26, 1);
  slab('z', 13, 23, 0, 26, 1);
  slab('z', -7, 13, 21, 26, 1);
  // 天花板與燈具不投影（頂燈的陰影相機就在天花板高度），改用室外高牆擋月光
  const nk = new Kit();
  nk.add('wall', new THREE.BoxGeometry(66, 1, 46), { p: [0, 26.5, 0], c: '#ddd4c0' });
  nk.add('gloss', Geo.rbox(13, 0.9, 2, 0.08), { p: [0, 25.55, 1], c: '#eee' });
  nk.build(W.root, { cast: false });
  K.add('wall', new THREE.BoxGeometry(1.2, 50, 120), { p: [33.4, 46.1, 0], c: '#8a8d92' });
  const strip = (x, z, w, d) => {
    box('wall', x, 8.9, z, w, 0.3, d, { c: '#f5ecd8', col: false, r: 0.05 });
    box('gloss', x, 0, z, w, 1, d, { c: g2, col: false, r: 0.06 });
  };
  strip(16.5, -21.94, 31, 0.22);
  strip(4.5, 21.94, 49, 0.22);
  strip(-31.94, 4, 0.22, 36);
  strip(31.94, -14.5, 0.22, 15);
  strip(31.94, 17.5, 0.22, 9);
  // 陽台落地門
  const al = '#a8b0b3';
  for (const z of [-7, -0.4, 6.4, 13]) box('metal', 32.1, 0, z, 0.7, 21, 0.55, { c: al, tag: 'frame' });
  for (const y of [0, 9.6, 20.5]) box('metal', 32.1, y, 3, 0.6, 0.5, 20, { c: al, tag: 'frame' });
  K.add('glass', Geo.plane(20, 20.5), { p: [32.2, 10.5, 3], r: [0, -PI / 2, 0], c: '#9fc4e8' });
  for (const [z, s] of [
    [-6.6, 1],
    [12.6, -1],
  ]) {
    const n = 60,
      g = Geo.plane(4.6, 21, n, 1),
      P = g.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const u = P.getX(i);
      P.setZ(i, sin(u * 5.2) * 0.3 + sin(u * 11) * 0.07);
    }
    g.computeVertexNormals();
    K.add('cloth', g, { p: [31.1, 11.3, z + s * 0.4], r: [0, -PI / 2, 0], c: '#c9b28f' });
    K.add('cloth', g, { p: [31.1, 11.3, z + s * 0.4], r: [0, PI / 2, 0], c: '#c9b28f' });
    colB(31.1, 11.3, z + s * 0.4, 0.5, 21, 4.6, { tag: 'soft' });
  }
  K.add('woodD', Geo.cyl(0.18, 0.18, 24, 12), { p: [31.1, 21.9, -9], r: [PI / 2, 0, 0] });
  // 陽台外：欄杆、盆栽、城市
  K.add('wall', new THREE.BoxGeometry(12, 1, 30), { p: [39, -0.55, 3], c: '#8a8d92' });
  for (let z = -10; z < 17; z += 1.6) K.add('metal', Geo.cyl(0.13, 0.13, 9, 8), { p: [44, 0, z], c: '#54626e' });
  K.add('metal', new THREE.BoxGeometry(0.5, 0.4, 30), { p: [44, 9, 3], c: '#54626e' });
  for (const [z, h] of [
    [9, 7],
    [11.4, 4.6],
    [-4.6, 5.6],
  ]) {
    K.add('matte', Geo.cyl(1.3, 1, 2.2, 18), { p: [40, 0, z], c: '#9b5333' });
    for (let i = 0; i < 20; i++) {
      const a = i * 2.4,
        l = h * rr(0.5, 1);
      K.add(
        'matte',
        Geo.tube(
          [
            [0, 0, 0],
            [cos(a) * l * 0.15, l * 0.6, sin(a) * l * 0.15],
            [cos(a) * l * 0.5, l * 0.8, sin(a) * l * 0.5],
          ],
          0.11,
          8,
          5,
        ),
        { p: [40, 2.1, z], c: '#2f5a37' },
      );
    }
  }
  const city = new THREE.Mesh(
    Geo.plane(230, 100),
    new THREE.MeshBasicMaterial({ map: Tex.city(), color: new THREE.Color(1.25, 1.25, 1.35), fog: false }),
  );
  city.position.set(110, 26, 8);
  city.rotation.y = -PI / 2;
  W.root.add(city);
  W.city = city;
  // 廚房窗
  for (const x of [-19, -15, -11]) box('metal', x, 12.5, -21.8, 0.4, 7.5, 0.5, { c: al });
  for (const y of [12.3, 19.9]) box('metal', -15, y, -21.7, 8.4, 0.4, 0.9, { c: al });
  const w2 = new THREE.Mesh(
    Geo.plane(8, 7.5),
    plainLabel(
      Tex.label(256, 256, (g) => {
        const q = g.createLinearGradient(0, 0, 0, 256);
        q.addColorStop(0, '#16264e');
        q.addColorStop(1, '#4a5684');
        g.fillStyle = q;
        g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#0b1328';
        g.fillRect(20, 120, 90, 140);
        g.fillRect(140, 80, 80, 180);
        for (let i = 0; i < 26; i++) {
          g.fillStyle = pick(['#ffd68a', '#ffefc4']);
          g.fillRect(28 + floor(R() * 5) * 16, 130 + floor(R() * 7) * 18, 8, 10);
          g.fillRect(148 + floor(R() * 4) * 18, 92 + floor(R() * 8) * 19, 8, 10);
        }
      }),
    ),
  );
  w2.position.set(-15, 16.2, -22.6);
  W.root.add(w2);
  // 天花板日光燈
  Sdf.box(0, 25.55, 1, 13, 0.9, 2);
  K.add('lamp', Geo.cyl(0.3, 0.3, 12, 16), { p: [-6, 24.9, 0.5], r: [0, 0, -PI / 2] });
  K.add('lamp', Geo.cyl(0.3, 0.3, 12, 16), { p: [-6, 24.9, 1.5], r: [0, 0, -PI / 2] });
}

/* ---------------- 廚房 ---------------- */
function kitchen() {
  K.at([0, 0, 0], () => {
    K.add('tile', Geo.plane(37, 6.4), { p: [-13.5, 12, -21.97] });
    K.add('tile', Geo.plane(8, 5), { p: [1, 17.6, -21.96] });
  });
  // 冰箱（下面是蟑螂窩）
  const fg = '#8fb7b2';
  box('gloss', -27.9, 1, -18.3, 6.6, 11.2, 6.5, { c: fg, r: 0.5, seg: 4 });
  box('gloss', -27.9, 12.35, -18.3, 6.6, 5.9, 6.5, { c: fg, r: 0.5, seg: 4 });
  colB(-27.9, 9.6, -18.3, 6.4, 17, 6.3, { r: 0.3 });
  for (const [x, z] of [
    [-30.6, -20.9],
    [-25.2, -20.9],
    [-30.6, -15.7],
    [-25.2, -15.7],
  ])
    cyl('rubber', x, 0, z, 0.35, 1.05, { c: '#222' });
  box('chrome', -25.3, 6.6, -14.75, 0.35, 4.6, 0.45, { r: 0.15 });
  box('chrome', -25.3, 13.2, -14.75, 0.35, 3.2, 0.45, { r: 0.15 });
  const note = (x, y, w, h, fn, rz = 0) =>
    K.add(labelMat(Tex.label(256, 256, fn), { roughness: 0.95 }), Geo.plane(w, h), { p: [x, y, -14.98], r: [0, 0, rz] });
  note(
    -28.6,
    9.4,
    2,
    2,
    (g) => {
      g.fillStyle = '#ffe26b';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#23201a';
      g.font = '700 40px ' + FONT;
      g.textAlign = 'center';
      ['廚房有蟑螂', '記得買', '黏蟑屋！！'].forEach((t, i) => g.fillText(t, 128, 84 + i * 54));
    },
    0.05,
  );
  note(
    -30,
    14.9,
    1.7,
    1.7,
    (g) => {
      g.fillStyle = '#fff';
      g.fillRect(0, 0, 256, 256);
      g.fillStyle = '#c62f2f';
      g.fillRect(0, 0, 256, 74);
      g.fillStyle = '#fff';
      g.font = '700 46px ' + FONT;
      g.textAlign = 'center';
      g.fillText('十二月', 128, 54);
      g.fillStyle = '#222';
      g.font = '900 140px ' + FONT;
      g.fillText('24', 128, 208);
    },
    -0.04,
  );
  for (const [x, y, c] of [
    [-28.6, 10.3, '#d33'],
    [-30, 15.7, '#2a6fd0'],
    [-26.9, 15.6, '#e8b923'],
  ])
    K.add('gloss', Geo.sph(0.17, 12, 8), { p: [x, y, -14.95], c });
  // 流理台
  const cb = '#d9cfb9';
  box('paint', -10.5, 1.05, -19, 27, 7.35, 5.5, { c: cb, r: 0.1 });
  box('gloss', -10.5, 8.4, -18.85, 27.4, 0.42, 6.2, { c: '#cfd3d2', r: 0.1 });
  crumbArea(-23.6, 2.6, -21.4, -16.2, 8.82, 3);
  for (let i = 0; i < 7; i++) {
    const x = -22.05 + i * 3.85;
    box('paint', x, 1.35, -16.2, 3.7, 6.8, 0.16, { c: '#e9e1cf', col: false, r: 0.06 });
    K.add('chrome', Geo.cyl(0.09, 0.09, 1.6, 10), { p: [x + (i & 1 ? -1.3 : 1.3), 5.6, -15.98] });
  }
  for (const x of [-23.4, -17, -10.5, -4, 2.4]) for (const z of [-21, -17]) cyl('metal', x, 0, z, 0.28, 1.06, { c: '#666' });
  // 水槽、水龍頭
  K.add('chrome', Geo.rbox(6.4, 0.16, 4.1, 0.07), { p: [-15.2, 8.86, -18.9] });
  K.add('metal', Geo.rbox(5.7, 0.06, 3.4, 0.02), { p: [-15.2, 8.95, -18.9], c: '#5b6265' });
  K.add(
    'chrome',
    Geo.tube(
      [
        [0, 0, 0],
        [0, 2, 0],
        [0, 3.1, 0.5],
        [0, 3.1, 1.6],
        [0, 2.4, 1.9],
      ],
      0.2,
      30,
      12,
    ),
    { p: [-15.2, 8.8, -21] },
  );
  colC(-15.2, 10, -21, 0.25, 2.4);
  cyl('chrome', -13.9, 8.8, -21, 0.22, 0.8);
  cyl('chrome', -16.5, 8.8, -21, 0.22, 0.8);
  // 瓦斯爐 + 抽油煙機
  box('gloss', -0.6, 8.82, -18.9, 6, 0.35, 4.6, { c: '#1c1d20', r: 0.1 });
  for (const x of [-2, 0.9]) {
    K.add('metal', Geo.torus(0.9, 0.1), { p: [x, 9.32, -18.9], r: [PI / 2, 0, 0], c: '#333' });
    for (let i = 0; i < 4; i++)
      K.add('metal', Geo.rbox(0.14, 0.22, 1.1, 0.04), {
        p: [x + cos((i * PI) / 2) * 0.8, 9.32, -18.9 + sin((i * PI) / 2) * 0.8],
        r: [0, (-i * PI) / 2 + PI / 2, 0],
        c: '#2a2a2a',
      });
  }
  box('metal', -0.6, 17, -19.6, 6, 1.4, 4.4, { c: '#b9bdbf' });
  box('metal', -0.6, 18.4, -20.4, 3, 7.6, 2.8, { c: '#b9bdbf' });
  // 吊櫃
  box('paint', -7.2, 15.4, -20.2, 7, 6.8, 3.5, { c: '#e9e1cf', r: 0.1 });
  for (const x of [-8.95, -5.45]) {
    box('paint', x, 15.6, -18.4, 3.35, 6.4, 0.15, { c: '#f1eadb', col: false });
    K.add('chrome', Geo.cyl(0.08, 0.08, 1.2, 8), { p: [x + (x < -7 ? 1.3 : -1.3), 16.1, -18.25] });
  }
  // 電鍋、菜刀架、瓶罐
  K.at([-21.3, 8.82, -18.7], () => {
    lathe(
      'gloss',
      0,
      0,
      0,
      [
        [0, 0],
        [1.45, 0],
        [1.55, 0.2],
        [1.6, 2.1],
        [1.5, 2.25],
        [0, 2.25],
      ],
      { c: '#1e7a4c' },
    );
    lathe(
      'chrome',
      0,
      2.25,
      0,
      [
        [1.6, 0],
        [1.62, 0.1],
        [1.2, 0.45],
        [0.3, 0.68],
        [0, 0.7],
      ],
      { h: 0.6, R: 1.45 },
    );
    cyl('rubber', 0, 2.9, 0, 0.32, 0.35, { c: '#1a1a1a' });
    for (const s of [-1, 1]) box('rubber', s * 1.8, 1.5, 0, 0.5, 0.3, 0.9, { c: '#1a1a1a' });
    box('rubber', 0, 0.35, 1.6, 0.6, 0.7, 0.2, { c: '#eee' });
    K.add('glow', Geo.sph(0.07, 8, 6), { p: [0, 0.95, 1.72], c: hdr('#ff8a2a', 5) });
  });
  const bottle = (x, z, h, c, lab, txt) => {
    const g = Tex.label(256, 128, (g, w, H) => {
      g.fillStyle = lab;
      g.fillRect(0, 0, w, H);
      g.fillStyle = '#fff';
      g.font = '900 58px ' + FONTD;
      g.textAlign = 'center';
      g.fillText(txt, 64, 84);
      g.fillText(txt, 192, 84);
    });
    lathe(
      'gloss',
      x,
      8.82,
      z,
      [
        [0, 0],
        [0.5, 0],
        [0.52, h * 0.62],
        [0.2, h * 0.8],
        [0.2, h],
        [0, h],
      ],
      { c },
    );
    K.add(labelMat(g, { roughness: 0.5 }), Geo.cyl(0.535, 0.535, h * 0.32, 24, true), {
      p: [x, 8.82 + h * 0.18, z],
      r: [0, -0.4, 0],
    });
    K.add('gloss', Geo.cyl(0.23, 0.23, 0.28, 14), { p: [x, 8.82 + h, z], c: '#c22' });
  };
  bottle(-3.9, -21, 2.6, '#2a130b', '#b5281f', '醬油');
  bottle(-4.4, -19.9, 2.2, '#cda13a', '#2d6b3b', '香油');
  bottle(-5.4, -21, 2.4, '#e8e2cf', '#1e5fa8', '米酒');
  K.at([-11.3, 8.82, -20.6], 0.2, () => {
    box('woodD', 0, 0, 0, 1.3, 2, 0.9);
    for (let i = 0; i < 4; i++) box('rubber', -0.42 + i * 0.28, 2, 0, 0.17, 0.9, 0.3, { c: '#141414' });
  });
  // 櫃台上的一串小燈
  for (let i = 0; i <= 44; i++) {
    const u = i / 44,
      x = lerp(-23.5, 2.6, u),
      y = 15 - abs(sin(u * PI * 5)) * 0.8;
    W.spots.push([x, y, -21.7]);
  }
  // 垃圾桶
  K.at([5.6, 0, -19.6], () => {
    lathe(
      'paint',
      0,
      0,
      0,
      [
        [0, 0],
        [1.4, 0],
        [1.75, 4.6],
        [1.9, 4.7],
        [1.9, 5],
        [0, 5],
      ],
      { c: '#3b6ea5' },
    );
    K.add('matte', Geo.lump(0.9, 0.1, 4, 2), { p: [0.3, 5.1, 0.2], c: '#efe9da' });
  });
}

/* ---------------- 餐桌 ---------------- */
function dining() {
  K.at([-9, 0, 0], () => {
    box('woodL', 0, 7.05, 0, 13, 0.5, 8, { r: 0.12 });
    box('woodL', 0, 6.4, 0, 11.6, 0.66, 6.6, { r: 0.05 });
    for (const x of [-5.7, 5.7]) for (const z of [-3.3, 3.3]) box('woodL', x, 0, z, 0.75, 7.1, 0.75, { r: 0.12 });
    box('cloth', 0, 7.55, 0, 4, 0.035, 8.1, { c: '#a8232c', col: false, r: 0.01 });
    for (const s of [-1, 1]) box('cloth', 0, 6, s * 4.04, 4, 1.56, 0.035, { c: '#a8232c', col: false, r: 0.01 });
    for (const s of [-1, 1])
      for (let i = 0; i < 13; i++)
        K.add('matte', Geo.cyl(0.05, 0.07, 0.5, 6), { p: [-1.9 + i * 0.317, 5.55, s * 4.05], c: '#f0e6cd' });
    K.at([0.2, 7.58, -0.6], () => {
      lathe(
        'gloss',
        0,
        0,
        0,
        [
          [0, 0],
          [1, 0],
          [1.05, 0.12],
          [0.4, 0.16],
          [0, 0.16],
        ],
        { c: '#d9b45a' },
      );
      cyl('matte', 0, 0.15, 0, 0.36, 1.7, { c: '#f3e6cf' });
      K.add('glow', new THREE.SphereGeometry(0.12, 10, 10), { p: [0, 2.12, 0], s: [1, 2.3, 1], c: hdr('#ff9a33', 9) });
      for (let i = 0; i < 9; i++) {
        const a = (i / 9) * TAU;
        K.add('matte', Geo.lump(0.24, 0.08, i, 1), { p: [cos(a) * 0.72, 0.25, sin(a) * 0.72], c: i % 3 ? '#2c5b34' : '#b5202a' });
      }
    });
  });
  crumbArea(-15.2, -2.8, -3.7, 3.7, 7.56, 3);
  const chair = (x, z, ry) =>
    K.at([x, 0, z], ry, () => {
      box('woodL', 0, 4.1, 0, 4.2, 0.4, 4, { r: 0.14 });
      for (const a of [-1.75, 1.75]) {
        box('woodL', a, 0, -1.65, 0.48, 9, 0.48);
        box('woodL', a, 0, 1.65, 0.48, 4.2, 0.48);
      }
      for (const y of [5.6, 7, 8.4]) box('woodL', 0, y, -1.65, 3.4, 0.7, 0.3);
      box('woodL', 0, 1.6, 0, 3.4, 0.3, 0.3);
    });
  chair(-12.5, -5.6, 0.1);
  chair(-5.5, 6, PI - 0.25);
  chair(-13.2, 6.2, PI + 0.12);
  crumbArea(-14, -11, -7, -4.4, 4.5, 0.5);
}

/* ---------------- 客廳 ---------------- */
function living() {
  // 沙發
  K.at([14.5, 0, 17.4], () => {
    const c = '#3f6e82',
      d = '#345c6d';
    box('cloth', 0, 1.3, 0.2, 19, 1.7, 8, { c: d, r: 0.3, seg: 3 });
    for (const x of [-4.05, 4.05]) box('cloth', x, 2.9, -0.5, 7.9, 1.6, 6.6, { c, r: 0.55, seg: 4 });
    for (const x of [-4.05, 4.05])
      K.at([x, 4.3, 2.6], [-0.18, 0, 0], () => {
        K.add('cloth', Geo.rbox(7.8, 5, 1.9, 0.7, 4), { p: [0, 2.2, 0], c });
      });
    colB(0, 6, 3.1, 16.4, 5.4, 2.1, { r: 0.5 });
    for (const s of [-1, 1]) box('cloth', s * 8.75, 1.3, 0, 1.7, 5, 8, { c: d, r: 0.6, seg: 4 });
    for (const x of [-8.6, 8.6]) for (const z of [-3.2, 3.6]) cyl('woodD', x, 0, z, 0.35, 1.4, { rt: 0.45 });
    K.at([-5.4, 4.6, -0.4], [-0.35, 0.3, 0], () => K.add('plaid', Geo.rbox(3.6, 3.4, 1.2, 0.55, 4), { p: [0, 1.6, 0.4] }));
    K.at([5.8, 4.6, -0.2], [-0.4, -0.35, 0.1], () =>
      K.add('cloth', Geo.rbox(3.2, 3.2, 1.2, 0.55, 4), { p: [0, 1.5, 0.4], c: '#e8dcc0' }),
    );
  });
  crumbArea(7, 22, 14.4, 17, 4.55, 1);
  // 茶几
  K.at([14.5, 0, 3.6], () => {
    box('woodD', 0, 3.75, 0, 11, 0.45, 6, { r: 0.14 });
    box('woodD', 0, 1.2, 0, 9.8, 0.25, 4.8, { r: 0.06 });
    for (const x of [-4.8, 4.8]) for (const z of [-2.4, 2.4]) box('woodD', x, 0, z, 0.6, 3.8, 0.6);
    K.at([3.3, 4.2, 1.4], 0.5, () => {
      box('rubber', 0, 0, 0, 0.75, 0.25, 2.4, { c: '#17181b', r: 0.1 });
      for (let i = 0; i < 15; i++)
        K.add('rubber', Geo.rbox(0.14, 0.1, 0.14, 0.03, 1), {
          p: [-0.2 + (i % 3) * 0.2, 0.27, -0.8 + floor(i / 3) * 0.28],
          c: i ? '#8d9499' : '#d22',
        });
    });
    K.at([-3.7, 4.2, -0.9], 0.25, () => {
      ['#c9552f', '#2f6f8f', '#e6c14c'].forEach((c, i) =>
        box('paint', i * 0.08, i * 0.19, 0, 2.3, 0.19, 3, { c, ry: i * 0.1, r: 0.02 }),
      );
    });
    lathe(
      'gloss',
      3.9,
      4.2,
      -1.5,
      [
        [0, 0],
        [0.42, 0],
        [0.5, 0.1],
        [0.52, 1.15],
        [0.46, 1.15],
        [0.44, 0.2],
        [0, 0.2],
      ],
      { c: '#e9e4d8' },
    );
    K.add('gloss', Geo.torus(0.33, 0.08, 10, 20), { p: [4.5, 4.75, -1.5], c: '#e9e4d8' });
  });
  crumbArea(9.4, 19.6, 1, 6.2, 4.21, 2);
  crumbArea(10, 19, 1.6, 5.6, 1.46, 0.6);
  // 電視櫃 + 電視（播著壁爐影片）
  K.at([14, 0, -19.6], () => {
    box('woodD', 0, 1, 0, 14, 3.6, 4.2, { r: 0.1 });
    for (const x of [-4.6, 0, 4.6]) {
      box('woodD', x, 1.25, 2.12, 4.4, 3.1, 0.15, { col: false });
      K.add('metal', Geo.sph(0.18, 12, 8), { p: [x + 1.6, 2.8, 2.3], c: '#c9a552' });
    }
    for (const x of [-6.5, 6.5]) for (const z of [-1.6, 1.6]) cyl('woodD', x, 0, z, 0.3, 1.1);
    box('rubber', 0, 5.3, -0.9, 12.4, 7.1, 0.5, { c: '#0c0d0f', r: 0.1 });
    box('rubber', 0, 4.6, -0.9, 1.2, 0.8, 0.4, { c: '#0c0d0f' });
    box('rubber', 0, 4.6, -0.6, 4.4, 0.12, 1.8, { c: '#0c0d0f', r: 0.05 });
  });
  crumbArea(7.4, 20.6, -19.4, -17.8, 4.62, 1);
  W.fire = new THREE.ShaderMaterial({
    uniforms: { t: { value: 0 }, k: { value: 1 } },
    vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec2 u;uniform float t,k;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.03+7.1;a*=.5;}return s;}
    void main(){vec2 p=u;float w=fb(vec2(p.x*5.,p.y*3.-t*1.5));float x=abs(p.x-.5)*2.;float f=1.35-p.y*1.65-x*x*1.25+(w-.5)*1.5+(fb(vec2(p.x*13.,p.y*8.-t*3.))-.5)*.5;f=clamp(f,0.,1.);vec3 c=mix(vec3(.04,.012,.01),vec3(1.5,.22,.02),smoothstep(.05,.5,f));c=mix(c,vec3(2.6,1.15,.2),smoothstep(.45,.8,f));c=mix(c,vec3(3.2,2.5,1.3),smoothstep(.8,1.,f));
    vec2 q=(p-vec2(.5,.13))*vec2(1.9,1.);for(int i=0;i<3;i++){float a=float(i)*.5-.5;vec2 r=mat2(cos(a*.5),-sin(a*.5),sin(a*.5),cos(a*.5))*(q-vec2(a*.35,float(i==1)*.1));float d=max(abs(r.x)-.42,abs(r.y)-.055);c=mix(c,vec3(.11,.045,.02)+vec3(1.5,.3,.03)*pow(n(r*vec2(26.,50.)+t*.2),4.),smoothstep(.012,0.,d));}
    float br=step(.0,min(fract(p.x*7.+step(.5,fract(p.y*5.))*.5)-.05,fract(p.y*10.)-.09));float eg=max(smoothstep(.86,.89,x),smoothstep(.86,.89,p.y));c=mix(c,vec3(.075,.026,.014)*(.4+br)*(1.+w),eg);gl_FragColor=vec4(c*k,1.);}`,
  });
  const tv = new THREE.Mesh(Geo.plane(11.9, 6.6), W.fire);
  tv.position.set(14, 8.86, -20.23);
  W.root.add(tv);
  // 牆上：時鐘、畫
  K.at([14.5, 16.8, 21.9], PI, () => {
    box('woodD', 0, -2.6, 0, 8.4, 5.6, 0.3);
    K.add(
      labelMat(
        Tex.label(768, 512, (g, w, h) => {
          const s = g.createLinearGradient(0, 0, 0, h);
          s.addColorStop(0, '#f1b56a');
          s.addColorStop(0.55, '#ef8d63');
          s.addColorStop(1, '#8c4a63');
          g.fillStyle = s;
          g.fillRect(0, 0, w, h);
          g.fillStyle = '#ffe9b8';
          g.beginPath();
          g.arc(520, 190, 60, 0, TAU);
          g.fill();
          [
            ['#a65d72', 300, 90],
            ['#6d4264', 360, 70],
            ['#3b2a4d', 420, 50],
          ].forEach(([c, y, a], k) => {
            g.fillStyle = c;
            g.beginPath();
            g.moveTo(0, h);
            for (let x = 0; x <= w; x += 12) g.lineTo(x, y - sin(x * 0.008 + k * 1.7) * a - sin(x * 0.021 + k) * a * 0.3);
            g.lineTo(w, h);
            g.fill();
          });
        }),
      ),
      Geo.plane(7.7, 4.9),
      { p: [0, 0.2, 0.17] },
    );
  });
  K.at([-31.85, 17.5, -4], PI / 2, () => {
    K.add('gloss', Geo.cyl(2, 2, 0.4, 40), { r: [PI / 2, 0, 0], c: '#a02b2b' });
    K.add(
      labelMat(
        Tex.label(256, 256, (g) => {
          g.fillStyle = '#f7f1e1';
          g.fillRect(0, 0, 256, 256);
          g.fillStyle = '#222';
          g.font = '800 34px ' + FONT;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          for (let i = 1; i < 13; i++) g.fillText(i, 128 + sin((i / 12) * TAU) * 98, 128 - cos((i / 12) * TAU) * 98);
        }),
      ),
      new THREE.CircleGeometry(1.75, 40),
      { p: [0, 0, 0.42] },
    );
  });
  W.hands = [1.05, 1.5].map((l, i) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.04, l, i ? 0.07 : 0.12).translate(0, l / 2, 0), Mat.rubber.clone());
    m.material = Gfx.mat({ color: '#111', vertexColors: false });
    m.position.set(-31.36 + i * 0.04, 17.5, -4);
    W.root.add(m);
    return m;
  });
}

/* ---------------- 書櫃 ---------------- */
function shelf() {
  const titles = [
    ['變形記', '#3b3a5a'],
    ['斷捨離', '#d9d2c1'],
    ['昆蟲記', '#4a7a3f'],
    ['小強求生指南', '#a6322b'],
    ['台灣小吃大全', '#d98b2b'],
    ['睡眠革命', '#2c4d73'],
    ['如何克服恐懼', '#7a4a78'],
    ['拖鞋的歷史', '#2a6fd0'],
    ['貓的心事', '#c7703c'],
    ['居家收納術', '#7fa38f'],
  ];
  const mats = titles.map(([t, c]) => {
    const L = new THREE.Color(c).getHSL({}).l > 0.6;
    return labelMat(
      Tex.label(96, 512, (g, w, h) => {
        g.fillStyle = c;
        g.fillRect(0, 0, w, h);
        g.fillStyle = L ? '#333' : '#fff';
        g.fillRect(10, 26, 76, 4);
        g.fillRect(10, h - 32, 76, 4);
        const f = min(66, 400 / t.length);
        g.font = '900 ' + f + 'px ' + FONTD;
        g.textAlign = 'center';
        [...t].forEach((s, i) => g.fillText(s, w / 2, 86 + i * f * 1.06));
      }),
      { roughness: 0.75 },
    );
  });
  K.at([-8, 0, 20], PI, () => {
    for (const x of [-8, 0, 8]) box('woodD', x, 0.95, 0, 0.45, 16, 3.6);
    box('woodD', 0, 1.1, -1.6, 16, 15.7, 0.2, { col: false });
    for (let i = 0; i < 5; i++) box('woodD', 0, 0.95 + i * 3.9, 0, 16.4, 0.42, 3.7);
    for (const x of [-7.6, 7.6]) for (const z of [-1.2, 1.2]) box('woodD', x, 0, z, 0.6, 1, 0.6);
    const q = rng(7);
    for (let s = 0; s < 4; s++)
      for (const side of [-1, 1]) {
        let x = side < 0 ? -7.6 : 0.4;
        const lim = x + 7 * (0.72 + q() * 0.25),
          y = 1.37 + s * 3.9;
        while (x < lim) {
          const w = 0.5 + q() * 0.45,
            h = 2.4 + q() * 0.85,
            d = 2 + q() * 0.5,
            i = floor(q() * titles.length);
          box('paint', x + w / 2, y, 0.2, w - 0.03, h, d, { c: titles[i][1], r: 0.04, seg: 1 });
          K.add(mats[i], Geo.plane(w - 0.1, h - 0.1), { p: [x + w / 2, y + h / 2, 0.2 + d / 2 + 0.006], uv: 1 });
          x += w;
        }
      }
    // 櫃頂：盒子與公仔
    box('paint', -5.4, 16.98, 0, 3.4, 1.5, 2.4, { c: '#a77b4d' });
  });
  crumbArea(-15.6, -0.4, 18.6, 21.4, 16.98, 1.4);
}

/* ---------------- 大門 ---------------- */
function doorway() {
  const x = -24.5;
  for (const s of [-1, 1]) box('woodD', x + s * 4.6, 0, 21.8, 0.7, 20.6, 0.6);
  box('woodD', x, 20, 21.8, 9.9, 0.7, 0.6);
  K.add('glow', new THREE.PlaneGeometry(8.6, 20), { p: [x, 10, 21.93], r: [0, PI, 0], c: hdr('#0a0806', 1) });
  const d = new Kit();
  d.add('woodD', Geo.rbox(8.5, 19.9, 0.5, 0.06), { p: [4.25, 10, 0] });
  for (const y of [5.4, 14.2]) d.add('woodD', Geo.rbox(6.2, 6.6, 0.7, 0.12), { p: [4.25, y, 0] });
  d.add('chrome', Geo.sph(0.5, 20, 14), { p: [7.6, 9, -0.7] });
  W.door = new THREE.Group();
  d.build(W.door);
  W.door.position.set(x - 4.25, 0, 21.55);
  W.root.add(W.door);
  W.doorA = 0;
  W.gap = new THREE.Mesh(Geo.plane(8.4, 0.22), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  W.gap.position.set(x, 0.12, 21.2);
  W.gap.rotation.y = PI;
  W.root.add(W.gap);
  // 門墊、鞋子、雨傘桶
  box('matte', x, 0, 17.3, 7.4, 0.16, 4, { c: '#7d5b3a', small: 1, r: 0.05 });
  K.add(
    labelMat(
      Tex.label(512, 256, (g, w, h) => {
        g.fillStyle = '#80603d';
        g.fillRect(0, 0, w, h);
        speckle(g, w, h, 16000, 0.5, 2, ['#3c2a17', '#b58d5e']);
        g.fillStyle = '#2a1b0d';
        g.font = '900 104px ' + FONTD;
        g.textAlign = 'center';
        g.fillText('歡迎回家', w / 2, 164);
      }),
      { roughness: 1 },
    ),
    Geo.plane(7.1, 3.7),
    { p: [x, 0.175, 17.3], r: [-PI / 2, 0, PI] },
  );
  K.at([-18.6, 0, 20.4], () => {
    cyl('metal', 0, 0, 0, 0.95, 3.6, { c: '#6f8790' });
    K.add('cloth', Geo.cyl(0.2, 0.5, 5.4, 10), { p: [0.2, 1.6, 0.1], r: [0.1, 0, -0.12], c: '#c43a3a' });
    K.add('woodD', Geo.torus(0.45, 0.12, 8, 18, PI), { p: [0.98, 8, 0.55], r: [0, 0.4, 0] });
  });
  const shoe = (X, z, ry, c) =>
    K.at([X, 0, z], ry, () => {
      K.add('rubber', Geo.rbox(1.05, 0.32, 2.8, 0.15, 3), { p: [0, 0.17, 0], c: '#efeae0' });
      K.add('cloth', Geo.sph(0.55, 18, 12), { p: [0, 0.45, 0.75], s: [0.95, 0.85, 1.3], c });
      K.add('cloth', Geo.cyl(0.46, 0.52, 1, 18, true), { p: [0, 0.3, -0.7], s: [1, 1, 1.25], c });
      K.add('matte', Geo.cyl(0.4, 0.4, 0.05, 16), { p: [0, 0.95, -0.7], s: [1, 1, 1.25], c: '#111' });
      for (let i = 0; i < 4; i++)
        K.add('matte', Geo.cyl(0.045, 0.045, 0.75, 6), {
          p: [-0.36, 0.84 + i * 0.05, 0.25 - i * 0.2],
          r: [0, 0, -PI / 2],
          c: '#fff',
        });
      colB(0, 0.5, 0, 1.05, 1, 2.8, { r: 0.3, small: 1 });
    });
  shoe(-29.9, 19.4, 0.1, '#33466b');
  shoe(-31, 19.2, -0.05, '#33466b');
}

/* ---------------- 聖誕樹 ---------------- */
function tree() {
  const X = 26.2,
    Z = -16.2,
    q = rng(24);
  W.tree = { x: X, z: Z };
  K.at([X, 0, Z], () => {
    lathe(
      'cloth',
      0,
      0,
      0,
      [
        [0, 0],
        [2.1, 0],
        [2.4, 2.2],
        [2.2, 2.3],
        [0, 2.2],
      ],
      { c: '#a8232c' },
    );
    cyl('woodD', 0, 2, 0, 0.45, 17, { rt: 0.15 });
  });
  // 枝葉：交叉貼片
  const g1 = Geo.plane(1.9, 2.5),
    g2 = Geo.plane(1.9, 2.5);
  g1.translate(0, 1.15, 0);
  g2.translate(0, 1.15, 0).rotateY(PI / 2);
  const A = mergeGeos(
    [
      { g: g1, m: new THREE.Matrix4(), c: new THREE.Color('#fff'), uv: 1 },
      { g: g2, m: new THREE.Matrix4(), c: new THREE.Color('#fff'), uv: 1 },
    ],
    0,
  );
  const nm = A.attributes.normal;
  for (let i = 0; i < nm.count; i++) nm.setXYZ(i, 0, 1, 0);
  const mat = Gfx.mat({ map: Tex.needles(), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.75 }, { key: 'leaf', up: 1 }),
    M = [],
    bulbs = [],
    balls = [],
    o = new THREE.Object3D(),
    up = v3(0, 1, 0),
    d = v3();
  const N = Gfx.mobile ? 150 : 250;
  for (let i = 0; i < N; i++) {
    const u = i / N,
      y = 3 + u * 16.6,
      L = lerp(5, 0.5, pow(u, 0.85)) * (0.86 + q() * 0.2),
      a = i * 2.39996 + q() * 0.3,
      n = max(1, round(L * 2.3));
    for (let k = 0; k < n; k++) {
      const r = ((k + 0.6) / n) * L,
        dr = -r * r * 0.045 + 0.25;
      d.set(cos(a + (q() - 0.5) * 0.5), 0.1 - r * 0.06 + q() * 0.22, sin(a + (q() - 0.5) * 0.5)).normalize();
      o.position.set(X + cos(a) * r * 0.82, y + dr, Z + sin(a) * r * 0.82);
      o.quaternion.setFromUnitVectors(up, d);
      o.scale.setScalar(0.62 + q() * 0.36);
      o.updateMatrix();
      M.push(o.matrix.clone());
    }
    if (i % 1 === 0) bulbs.push([X + cos(a) * L * 0.93, y - L * L * 0.04 + 0.1, Z + sin(a) * L * 0.93]);
    if (i % 4 === 2 && u < 0.93)
      balls.push([X + cos(a + 0.2) * L * 0.95, y - L * L * 0.045 - 0.55, Z + sin(a + 0.2) * L * 0.95, 0.34 + q() * 0.24]);
  }
  const lv = new THREE.InstancedMesh(A, mat, M.length);
  M.forEach((m, i) => lv.setMatrixAt(i, m));
  const cc = new THREE.Color();
  M.forEach((m, i) => lv.setColorAt(i, cc.setHSL(0.36 + q() * 0.05, 0.2, 0.62 + q() * 0.38)));
  lv.castShadow = true;
  lv.receiveShadow = true;
  lv.frustumCulled = false;
  lv.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: mat.map, alphaTest: 0.4 });
  W.root.add(lv);
  W.bulbs = bulbs.concat(W.spots); // 樹燈 + 廚房燈串
  const pal = ['#d8272f', '#e9b23c', '#2b6fd6', '#dfe6ee', '#1f8a4c'];
  balls.forEach((b, i) => {
    K.add('chrome', Geo.sph(b[3], 22, 16), { p: b.slice(0, 3), c: pal[i % 5] });
    K.add('metal', Geo.cyl(0.07, 0.07, 0.12, 8), { p: [b[0], b[1] + b[3], b[2]], c: '#d8b45a' });
  });
  // 星星
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) {
    const r = i & 1 ? 0.55 : 1.3,
      a = (i / 10) * TAU + PI / 2;
    s[i ? 'lineTo' : 'moveTo'](cos(a) * r, sin(a) * r);
  }
  const sg = new THREE.ExtrudeGeometry(s, { depth: 0.25, bevelSize: 0.1, bevelThickness: 0.15, bevelSegments: 2 });
  K.add('glow', sg, { p: [X, 20.6, Z], r: [0, -0.7, 0], c: hdr('#ffc04a', 2.6) });
  // 禮物
  const gift = (x, z, w, h, dp, ry, c, r) =>
    K.at([x, 0, z], ry, () => {
      box(c === 'plaid' ? 'plaid' : 'paint', 0, 0, 0, w, h, dp, { c: c === 'plaid' ? '#fff' : c, r: 0.05 });
      box('gloss', 0, -0.01, 0, 0.55, h + 0.05, dp + 0.06, { c: r, col: false, r: 0.02 });
      box('gloss', 0, -0.01, 0, w + 0.06, h + 0.05, 0.55, { c: r, col: false, r: 0.02 });
      for (const a of [0.5, 2.2, 3.7, 5.3])
        K.add('gloss', Geo.torus(0.42, 0.1, 8, 20), {
          p: [cos(a) * 0.42, h + 0.32, sin(a) * 0.42],
          r: [0, -a, 0],
          s: [1, 0.75, 2.4],
          c: r,
        });
    });
  gift(21.9, -13, 3.4, 2.4, 2.6, 0.4, '#e8e1cf', '#b3202c');
  gift(25.2, -10.6, 2.6, 3.4, 2.6, -0.3, '#b3202c', '#e6c04e');
  gift(29, -10.9, 3.6, 1.7, 3, 0.15, 'plaid', '#f0e2ba');
  gift(21.6, -17.4, 2.2, 1.8, 2.2, -0.2, '#256a45', '#f0e2ba');
  gift(29.6, -13.8, 2.3, 4, 2.3, 0.5, '#2f66b8', '#fff');
  crumbArea(20.6, 23, -13.8, -12.2, 2.45, 0.3);
  // 給聖誕老人的小凳
  K.at([19.4, 0, -8.6], () => {
    cyl('woodL', 0, 3.7, 0, 2.3, 0.4);
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * TAU + 0.3;
      K.add('woodL', Geo.cyl(0.24, 0.3, 4, 12), { p: [cos(a) * 1.75, 0, sin(a) * 1.75], r: [-sin(a) * 0.1, 0, cos(a) * 0.1] });
      colC(cos(a) * 1.6, 1.9, sin(a) * 1.6, 0.3, 3.8);
    }
  });
  crumbArea(17.8, 21, -10.1, -7.2, 4.11, 0.5);
}

/* ---------------- 地上的雜物 ---------------- */
function clutter() {
  const brick = (x, z, ry, c, n = 2, m = 4) =>
    K.at([x, 0, z], ry, () => {
      K.add('gloss', Geo.rbox(m * 0.3, 0.36, n * 0.3, 0.025, 1), { p: [0, 0.18, 0], c });
      for (let i = 0; i < m; i++)
        for (let j = 0; j < n; j++)
          K.add('gloss', Geo.cyl(0.09, 0.09, 0.07, 12), { p: [(i - (m - 1) / 2) * 0.3, 0.36, (j - (n - 1) / 2) * 0.3], c });
      colB(0, 0.18, 0, m * 0.3, 0.36, n * 0.3, { small: 1, r: 0.02 });
    });
  for (const [bx, bz] of [
    [-1.5, 6.6],
    [4.2, -10.6],
    [-21, 11],
  ]) {
    W.bricks.push({ x: bx, z: bz });
    const c = ['#d22b2b', '#2a6fd0', '#f1c21b', '#2f9a4e', '#fff'];
    for (let i = 0; i < 7; i++) {
      const a = i * 2.4,
        r = 0.3 + i * 0.22;
      brick(bx + cos(a) * r, bz + sin(a) * r, R() * 3, c[i % 5], 1 + (i % 2), 2 + ((i * 7) % 3));
    }
  }
  // 掉落的聖誕球（鏡面，會映出整個房間）
  for (const [x, z, r, c] of [
    [3.6, 9.4, 0.75, '#d8272f'],
    [22.4, -5.4, 0.85, '#e9b23c'],
    [-19.6, -10.4, 0.7, '#dfe6ee'],
    [1.4, -13.6, 0.6, '#2b6fd6'],
    [8.7, 10.8, 0.62, '#1f8a4c'],
  ]) {
    K.add('chrome', Geo.sph(r, 36, 26), { p: [x, r, z], c });
    K.add('metal', Geo.cyl(0.13, 0.13, 0.2, 12), { p: [x + r * 0.92, r + r * 0.38, z], r: [0, 0, -1.18], c: '#d8b45a' });
    Sdf.sph(x, r, z, r, { small: 1 });
  }
  // 硬幣、鉛筆、襪子、玩具車
  for (const [x, z] of [
    [-3, -8.5],
    [-2.2, -9.1],
    [6.4, 1.2],
    [-24, -4],
  ]) {
    K.add('metal', Geo.cyl(0.3, 0.3, 0.05, 26), { p: [x, 0, z], c: '#c8a25a' });
    K.add('metal', Geo.torus(0.27, 0.025, 6, 26), { p: [x, 0.055, z], r: [PI / 2, 0, 0], c: '#d9b870' });
  }
  K.at([-3.6, 0, 11.4], 0.7, () => {
    K.add('paint', new THREE.CylinderGeometry(0.18, 0.18, 4, 6).rotateX(PI / 2), { p: [0, 0.17, 0], c: '#e7b416' });
    K.add('woodL', new THREE.CylinderGeometry(0.02, 0.18, 0.6, 12).rotateX(PI / 2), { p: [0, 0.17, 2.3] });
    K.add('matte', new THREE.CylinderGeometry(0.185, 0.185, 0.5, 12).rotateX(PI / 2), { p: [0, 0.17, -2.2], c: '#e58a94' });
    const a = cx(0, 0.17, -2.3).v,
      b = cx(0, 0.17, 2.4).v;
    Sdf.cap([a.x, a.y, a.z], [b.x, b.y, b.z], 0.18, { small: 1 });
  });
  K.at([2.4, 0, 15.6], -0.8, () => {
    box('gloss', 0, 0.28, 0, 1.4, 0.55, 3, { c: '#c8252c', r: 0.2, seg: 4, small: 1 });
    box('glass', 0, 0.8, -0.15, 1.15, 0.5, 1.5, { c: '#9cc7e8', r: 0.2, small: 1 });
    K.add('gloss', Geo.rbox(1.1, 0.1, 1.3, 0.05), { p: [0, 1.32, -0.15], c: '#c8252c' });
    for (const a of [-0.72, 0.72])
      for (const b of [-0.95, 0.95])
        K.add('rubber', new THREE.CylinderGeometry(0.33, 0.33, 0.25, 20).rotateZ(PI / 2), { p: [a, 0.33, b], c: '#151515' });
    for (const a of [-0.42, 0.42]) K.add('chrome', Geo.sph(0.13, 12, 8), { p: [a, 0.55, 1.5] });
  });
  K.at([27.6, 0, 20.4], 1.4, () => {
    K.add('cloth', Geo.limb(0.52, 0.5, 1.9, 14), { p: [0, 0.32, 0], r: [PI / 2, 0, 0], s: [1, 1, 0.62], c: '#e9e4d6' });
    K.add('cloth', Geo.limb(0.5, 0.42, 1.2, 14), { p: [0, 0.3, -1.9], r: [PI / 2, 0, -1.2], s: [1, 1, 0.6], c: '#c22d2d' });
    colB(0, 0.3, -1, 1, 0.6, 2.6, { r: 0.25, small: 1 });
  });
  // 延長線
  K.add(
    'rubber',
    Geo.tube(
      [
        [21.6, 0.09, -20.6],
        [21.9, 0.09, -15.5],
        [18.4, 0.09, -13.4],
        [12, 0.09, -14.6],
        [7.5, 0.09, -16.4],
        [7, 0.09, -20],
      ],
      0.09,
      90,
      7,
    ),
    { c: '#d8d4c8' },
  );
  box('gloss', 21.6, 0, -20.4, 0.9, 0.5, 2.6, { c: '#e8e4d8', small: 1 });
  K.add('glow', Geo.sph(0.09, 8, 6), { p: [21.6, 0.52, -19.4], c: hdr('#ff3020', 5) });
  // 灰塵毛球
  for (let i = 0; i < 10; i++) {
    const [x, z] = pick([
      [14, 18],
      [-10, -19],
      [14, -20],
      [-28, -19.6],
    ]);
    K.add('matte', Geo.lump(rr(0.12, 0.24), 0.16, i, 2), {
      p: [x + rr(-6, 6) * (x === -28 ? 0.3 : 1), 0.12, z + rr(-1, 1)],
      c: '#6d6862',
    });
  }
}

/* ---------------- 地毯草原 ---------------- */
function rug() {
  const cx0 = 14.5,
    cz = 3.4,
    w = 21,
    d = 13;
  const pat = (x, z) => {
    const e = min(w / 2 - abs(x), d / 2 - abs(z)),
      a = abs(((x + 60) % 3) - 1.5),
      b = abs(((z + 60) % 3) - 1.5),
      dia = a + b;
    return e < 0.6 ? '#efe3c6' : e < 1.3 ? '#1f5a44' : dia < 0.8 ? '#efe3c6' : dia < 1.15 ? '#d9a33c' : '#b02a35';
  };
  const bt = Tex.label(420, 260, (g, W, H) => {
    for (let i = 0; i < W; i += 2)
      for (let j = 0; j < H; j += 2) {
        g.fillStyle = pat((i / W - 0.5) * w, (j / H - 0.5) * d);
        g.fillRect(i, j, 2, 2);
      }
    g.fillStyle = 'rgba(0,0,0,.45)';
    g.fillRect(0, 0, W, H);
    speckle(g, W, H, 30000, 0.35, 1);
  });
  const k = new Kit();
  k.add(labelMat(bt, { roughness: 1 }), Geo.plane(w, d), { p: [cx0, 0.05, cz], r: [-PI / 2, 0, 0] });
  k.build(W.root, { cast: false });
  Gfx.hideRefl.push(W.root.children[W.root.children.length - 1]);
  const n = Gfx.mobile ? 18000 : 72000,
    g = new THREE.BufferGeometry();
  g.setAttribute(
    'position',
    new THREE.Float32BufferAttribute(
      [-0.017, 0, 0, 0.017, 0, 0, -0.021, 0.14, 0.025, 0.021, 0.14, 0.025, -0.004, 0.25, 0.085, 0.011, 0.235, 0.08],
      3,
    ),
  );
  g.setAttribute(
    'normal',
    new THREE.Float32BufferAttribute([-0.4, 0.7, 0.4, 0.4, 0.7, 0.4, -0.4, 0.8, 0.3, 0.4, 0.8, 0.3, -0.2, 1, 0, 0.3, 1, 0], 3),
  );
  g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 0.5, 1, 0.5, 0.5, 1, 0.5, 1], 2));
  g.setAttribute(
    'color',
    new THREE.Float32BufferAttribute(
      [0.35, 0.35, 0.35, 0.35, 0.35, 0.35, 0.85, 0.85, 0.85, 0.85, 0.85, 0.85, 1.25, 1.25, 1.25, 1.25, 1.25, 1.25],
      3,
    ),
  );
  g.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4]);
  W.rugU = { uPl: { value: v3() } };
  const mat = Gfx.mat(
    { roughness: 0.95, side: THREE.DoubleSide },
    {
      key: 'rug',
      up: 1,
      u: W.rugU,
      vh: 'uniform vec3 uPl;',
      v: `vec3 ip=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float pd=distance(ip,uPl);float ps=(1.-smoothstep(.1,.75,pd))*position.y*2.6;transformed.y*=1.-ps*.9;`,
    },
  );
  const m = new THREE.InstancedMesh(g, mat, n),
    o = new THREE.Object3D(),
    c = new THREE.Color();
  for (let i = 0; i < n; i++) {
    const x = rr(-w / 2, w / 2),
      z = rr(-d / 2, d / 2);
    o.position.set(cx0 + x, 0.06, cz + z);
    o.rotation.set(rr(-0.4, 0.4), R() * TAU, 0);
    o.scale.set(rr(0.45, 0.85) * (Gfx.mobile ? 2 : 1), rr(0.65, 1.3), rr(0.6, 2));
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    c.set(pat(x, z)).multiplyScalar(rr(0.75, 1.05));
    m.setColorAt(i, c);
  }
  m.receiveShadow = true;
  m.frustumCulled = false;
  W.root.add(m);
  Gfx.hideRefl.push(m);
  W.rug = { x0: cx0 - w / 2, x1: cx0 + w / 2, z0: cz - d / 2, z1: cz + d / 2 };
}

/* ---------------- 八大美食 ---------------- */
function foods() {
  const F = (id, name, line, pos, ry, build, biteAt, bite, s = 1.35) => {
    const outer = K;
    K = new Kit();
    K.at(pos, ry, s, () => build());
    K.build(W.root);
    K = new Kit();
    bite();
    const g = new THREE.Group();
    K.build(g);
    K = outer;
    const M = new THREE.Matrix4().compose(v3(...pos), new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), ry), v3(s, s, s)),
      p = v3(...biteAt).applyMatrix4(M);
    g.position.copy(p);
    g.scale.setScalar(s);
    g.rotation.y = ry;
    W.root.add(g);
    g.userData.s = s;
    W.foods.push({ id, name, line, pos: p, g, eaten: false, prog: 0 });
  };
  const nug = (seed, r = 0.34) => K.add('matte', Geo.lump(r, 0.1, seed, 4), { c: ['#c47a2c', '#b5691f', '#d18d3b'][seed % 3] });
  // 珍珠奶茶
  F(
    'boba',
    '珍珠奶茶',
    '半糖少冰，大小剛好可以游泳',
    [-13.2, 7.56, -2],
    0.5,
    () => {
      lathe(
        'gloss',
        0,
        0.02,
        0,
        [
          [0, 0],
          [0.44, 0],
          [0.52, 1.45],
          [0, 1.45],
        ],
        { c: '#c99a6c', h: 1.75, R: 0.56 },
      );
      lathe(
        'glass',
        0,
        0,
        0,
        [
          [0, 0],
          [0.47, 0],
          [0.6, 1.78],
          [0.57, 1.8],
        ],
        { col: false, c: '#fff' },
      );
      for (let i = 0; i < 46; i++) {
        const a = i * 2.4,
          y = 0.1 + (i % 6) * 0.11;
        K.add('gloss', Geo.sph(0.095, 12, 8), { p: [cos(a) * (0.43 + y * 0.05), y, sin(a) * (0.43 + y * 0.05)], c: '#170b07' });
      }
      K.add('gloss', Geo.cyl(0.6, 0.6, 0.03, 32), { p: [0, 1.79, 0], c: '#f3d9e2' });
      K.add('gloss', Geo.cyl(0.13, 0.13, 2.5, 16), { p: [0.12, 0.3, 0], r: [0, 0, -0.12], c: '#e8558b' });
      K.add(
        labelMat(
          Tex.label(512, 256, (g, w, h) => {
            g.fillStyle = '#fff';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#e8558b';
            g.font = '900 120px ' + FONTD;
            g.textAlign = 'center';
            g.fillText('珍奶', w / 2, 150);
            g.font = '700 34px ' + FONT;
            g.fillStyle = '#444';
            g.fillText('半糖 少冰', w / 2, 212);
          }),
        ),
        new THREE.CylinderGeometry(0.575, 0.55, 0.55, 24, 1, true, -0.7, 1.4),
        { p: [0, 1.05, 0] },
      );
      K.add(
        'wet',
        Geo.lathe(
          [
            [0, 0.02],
            [0.55, 0.02],
            [0.62, 0],
          ],
          24,
        ),
        { p: [0.95, 0, 0.55], s: [1.2, 1, 0.8], c: '#b98a5e' },
      );
      for (const [x, z] of [
        [1.3, 0.9],
        [0.7, 1],
        [1.5, 0.3],
      ])
        K.add('gloss', Geo.sph(0.11, 14, 10), { p: [x, 0.11, z], c: '#170b07' });
    },
    [1, 0.16, 0.6],
    () => {
      K.add('gloss', Geo.sph(0.17, 18, 14), { c: '#1c0d08' });
    },
  );
  // 滷肉飯
  F(
    'lurou',
    '滷肉飯',
    '人間美味，蟑間也是',
    [-4.6, 7.56, 1.2],
    -0.4,
    () => {
      lathe(
        'gloss',
        0,
        0,
        0,
        [
          [0, 0.06],
          [0.5, 0.06],
          [0.52, 0],
          [0.6, 0.06],
          [1, 0.5],
          [1.12, 0.82],
          [1.06, 0.84],
          [0.95, 0.62],
        ],
        { c: '#f3efe4', h: 0.8, R: 1.1 },
      );
      K.add('gloss', Geo.torus(1.09, 0.04, 8, 40), { p: [0, 0.82, 0], r: [PI / 2, 0, 0], c: '#2558a8' });
      K.add('matte', Geo.sph(1, 24, 12), { p: [0, 0.55, 0], s: [1, 0.5, 1], c: '#efe8d6' });
      const q = rng(5);
      for (let i = 0; i < 230; i++) {
        const a = q() * TAU,
          r = sqrt(q()) * 0.96,
          y = 0.55 + 0.5 * sqrt(max(0, 1 - r * r));
        K.add('gloss', Geo.sph(0.05, 6, 5), {
          p: [cos(a) * r, y, sin(a) * r],
          r: [q() * 3, q() * 3, 0],
          s: [1, 1, 2.3],
          c: '#fbf6ea',
        });
      }
      for (let i = 0; i < 95; i++) {
        const a = q() * TAU,
          r = sqrt(q()) * 0.72;
        K.add('gloss', Geo.rbox(0.13 + q() * 0.1, 0.1, 0.12 + q() * 0.1, 0.03, 1), {
          p: [cos(a) * r - 0.1, 0.62 + 0.5 * sqrt(max(0, 1 - r * r)) + q() * 0.06, sin(a) * r],
          r: [q(), q() * 3, q()],
          c: ['#5a2a12', '#7b3c18', '#a55f2d', '#401c0c'][i % 4],
        });
      }
      K.add('gloss', new THREE.SphereGeometry(0.36, 22, 12, 0, TAU, 0, PI / 2), {
        p: [0.5, 0.93, 0.42],
        r: [2.8, 0, 0.2],
        c: '#b27a45',
      });
      K.add('matte', new THREE.CircleGeometry(0.35, 24), { p: [0.5, 0.95, 0.42], r: [-PI / 2 - 0.3, 0.2, 0], c: '#f4e8cf' });
      K.add('gloss', Geo.sph(0.18, 16, 10), { p: [0.5, 0.97, 0.42], s: [1, 0.35, 1], c: '#e8891d' });
      K.add('gloss', Geo.rbox(0.5, 0.1, 0.7, 0.04), { p: [-0.62, 0.96, 0.4], r: [0.2, 0.5, 0.3], c: '#f1c630' });
      for (const x of [-0.16, 0.16])
        K.add('woodL', Geo.cyl(0.05, 0.035, 3.4, 8), { p: [1.7 + x, 0.08, 1.6], r: [-PI / 2, 0, -0.2] });
      for (let i = 0; i < 8; i++)
        K.add('gloss', Geo.sph(0.05, 6, 5), {
          p: [rr(-1.6, 1.6), 0.05, 1.4 + rr(-0.2, 0.4)],
          r: [0, R() * 3, 0],
          s: [1, 1, 2.3],
          c: '#fbf6ea',
        });
    },
    [-0.2, 0.16, 1.55],
    () => {
      K.add('gloss', Geo.rbox(0.42, 0.26, 0.36, 0.08), { c: '#6b3214' });
      K.add('gloss', Geo.rbox(0.42, 0.1, 0.36, 0.05), { p: [0, 0.16, 0], c: '#d9a878' });
      for (let i = 0; i < 7; i++)
        K.add('gloss', Geo.sph(0.05, 6, 5), {
          p: [rr(-0.3, 0.3), -0.1, rr(-0.3, 0.3)],
          s: [1, 1, 2.3],
          r: [0, R() * 3, 0],
          c: '#fbf6ea',
        });
    },
  );
  // 鹽酥雞
  F(
    'chicken',
    '鹽酥雞',
    '九層塔的香味，三公尺外就聞到了',
    [15.2, 4.2, 4.6],
    0.3,
    () => {
      const t = labelMat(
        Tex.label(512, 512, (g, w, h) => {
          g.fillStyle = '#ead9b4';
          g.fillRect(0, 0, w, h);
          speckle(g, w, h, 9000, 0.16, 1);
          g.fillStyle = '#c0261d';
          g.font = '900 150px ' + FONTD;
          g.textAlign = 'center';
          g.fillText('鹽酥雞', w / 2, 260);
          g.font = '700 40px ' + FONT;
          g.fillText('趁熱吃・小心燙', w / 2, 340);
          g.lineWidth = 10;
          g.strokeStyle = '#c0261d';
          g.strokeRect(24, 90, w - 48, 300);
          blotch(g, w, h, 16, 30, 110, '#8a5a1d', 0.3);
        }),
        { side: THREE.DoubleSide },
      );
      K.add(t, new THREE.CylinderGeometry(1, 0.78, 1.9, 4, 1, true, PI / 4).scale(1, 1, 0.62), { p: [0, 0.97, 0] });
      colB(0, 0.9, 0, 1.4, 1.8, 0.9, { r: 0.1 });
      K.at([0, 0, 0], () => {
        for (let i = 0; i < 15; i++) {
          K.add('matte', Geo.lump(0.33, 0.1, i, 3), {
            p: [cos(i * 2.4) * 0.42 * (i % 3) * 0.5, 1.55 + (i % 4) * 0.14, sin(i * 2.4) * 0.2 * (i % 3) * 0.5],
            c: ['#c47a2c', '#b5691f', '#d18d3b'][i % 3],
          });
        }
      });
      for (let i = 0; i < 7; i++)
        K.add('gloss', Geo.sph(0.3, 12, 6), {
          p: [rr(-0.5, 0.5), 1.95 + R() * 0.1, rr(-0.3, 0.3)],
          r: [R(), R() * 6, R()],
          s: [1, 0.1, 0.55],
          c: '#254a1c',
        });
      for (const [x, z, s] of [
        [1.4, 0.6, 1],
        [1.05, 1.15, 5],
        [-1.2, 1, 8],
        [1.9, 1.3, 4],
      ])
        K.add('matte', Geo.lump(0.3, 0.1, s, 4), { p: [x, 0.27, z], c: '#c47a2c' });
      K.add('woodL', Geo.cyl(0.035, 0.035, 2.4, 8), { p: [1.05, 0.3, 1.15], r: [0.5, 0, -1] });
    },
    [0.15, 0.3, 1.35],
    () => {
      nug(3);
      K.add('gloss', Geo.sph(0.24, 12, 6), { p: [0.05, 0.33, 0], r: [0.2, 1, 0.2], s: [1, 0.1, 0.55], c: '#2c5a22' });
    },
  );
  // 鳳梨酥
  F(
    'pine',
    '鳳梨酥',
    '書櫃頂端的寶藏，土鳳梨餡',
    [-10.2, 16.98, 20],
    PI,
    () => {
      box('paint', 0, 0, 0.1, 2.6, 0.5, 1.7, { c: '#c62f2f', r: 0.04 });
      K.add(
        labelMat(
          Tex.label(512, 320, (g, w, h) => {
            g.fillStyle = '#c62f2f';
            g.fillRect(0, 0, w, h);
            g.strokeStyle = '#f0cc62';
            g.lineWidth = 8;
            g.strokeRect(18, 18, w - 36, h - 36);
            g.fillStyle = '#f0cc62';
            g.font = '900 130px ' + FONTD;
            g.textAlign = 'center';
            g.fillText('鳳梨酥', w / 2, 205);
          }),
        ),
        Geo.plane(2.5, 1.6),
        { p: [0, 0.505, 0.1], r: [-PI / 2, 0, 0] },
      );
      for (const [x, z, r] of [
        [-1.9, 0.7, 0.3],
        [-1.5, -0.4, -0.5],
      ]) {
        K.add('matte', Geo.rbox(0.75, 0.36, 0.95, 0.09, 3), { p: [x, 0.19, z], r: [0, r, 0], c: '#d9a04a' });
        K.add('matte', Geo.rbox(0.6, 0.02, 0.8, 0.01), { p: [x, 0.375, z], r: [0, r, 0], c: '#b9762a' });
      }
    },
    [1.95, 0.22, 0.5],
    () => {
      K.add('matte', Geo.rbox(0.78, 0.38, 0.98, 0.09, 3), { c: '#dda650' });
      K.add('gloss', Geo.rbox(0.56, 0.22, 0.08, 0.04), { p: [0, 0, 0.47], c: '#c9851c' });
    },
  );
  // 草莓蛋糕
  F(
    'cake',
    '草莓蛋糕',
    '平安夜的主角，奶油像雪地一樣',
    [-8.2, 8.82, -18.6],
    0,
    () => {
      lathe(
        'gloss',
        0,
        0,
        0,
        [
          [0, 0],
          [1.7, 0],
          [2, 0.14],
          [1.95, 0.18],
          [1.6, 0.1],
          [0, 0.1],
        ],
        { c: '#f2eee2', h: 0.16, R: 1.95 },
      );
      lathe(
        'matte',
        0,
        0.12,
        0,
        [
          [0, 0],
          [1.42, 0],
          [1.46, 0.06],
          [1.46, 1.2],
          [1.38, 1.3],
          [0, 1.3],
        ],
        { c: '#fbf3e6', h: 1.3, seg: 48 },
      );
      const q = rng(3);
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * TAU;
        K.add(
          'matte',
          Geo.lathe(
            [
              [0, 0],
              [0.17, 0],
              [0.2, 0.08],
              [0.13, 0.18],
              [0.05, 0.27],
              [0, 0.3],
            ],
            12,
          ),
          { p: [cos(a) * 1.27, 1.4, sin(a) * 1.27], c: '#fffaf0' },
        );
        K.add('matte', Geo.sph(0.15, 10, 8), { p: [cos(a) * 1.46, 0.2, sin(a) * 1.46], c: '#fffaf0' });
        if (i % 2)
          K.add(
            'gloss',
            Geo.lathe(
              [
                [0, 0],
                [0.05, 0.1],
                [0.02, 0.8],
                [0, 0.85],
              ],
              8,
            ),
            { p: [cos(a) * 1.44, 1.38, sin(a) * 1.44], r: [PI, 0, 0], c: '#a8182c' },
          );
      }
      const sb = (x, y, z, s, r) => {
        K.add(
          'gloss',
          Geo.lathe(
            [
              [0, 0],
              [0.12, 0.06],
              [0.25, 0.26],
              [0.27, 0.4],
              [0.17, 0.5],
              [0, 0.52],
            ],
            16,
          ),
          { p: [x, y, z], r, s, c: '#cf1a27' },
        );
        K.add('matte', Geo.cyl(0.02, 0.2, 0.07, 6), { p: [x, y + 0.5 * s, z], s, r, c: '#3a7a2e' });
      };
      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * TAU;
        sb(cos(a) * 0.78, 1.4, sin(a) * 0.78, 1, [0, a, 0]);
      }
      sb(0, 1.4, 0, 1.25, [0, 0, 0]);
      for (const a of [0.5, 2.6, 4.7]) {
        K.add('gloss', Geo.cyl(0.045, 0.045, 0.75, 8), {
          p: [cos(a) * 0.38, 1.4, sin(a) * 0.38],
          c: ['#e9b23c', '#2b6fd6', '#1f8a4c'][floor(a / 2)],
        });
      }
      K.add('matte', Geo.rbox(1.05, 0.5, 0.06, 0.02), { p: [0, 1.75, 1.05], r: [-0.25, 0, 0], c: '#4a2413' });
      K.add(
        labelMat(
          Tex.label(256, 128, (g, w, h) => {
            g.fillStyle = '#4a2413';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#fff3dc';
            g.font = '900 54px ' + FONTD;
            g.textAlign = 'center';
            g.fillText('聖誕快樂', w / 2, 82);
          }),
        ),
        Geo.plane(1, 0.46),
        { p: [0, 1.76, 1.09], r: [-0.25, 0, 0] },
      );
      K.add('matte', Geo.lump(0.3, 0.1, 3, 3), { p: [1.7, 0.16, 1.75], s: [1.3, 0.5, 1], c: '#fff8ec' });
    },
    [0.5, 0.28, 2.15],
    () => {
      K.add(
        'gloss',
        Geo.lathe(
          [
            [0, 0],
            [0.12, 0.06],
            [0.25, 0.26],
            [0.27, 0.4],
            [0.17, 0.5],
            [0, 0.52],
          ],
          18,
        ),
        { p: [0.2, 0, 0], r: [0, 0, 1.25], s: 1.15, c: '#dc1c2a' },
      );
      K.add('matte', Geo.sph(0.2, 12, 8), { p: [-0.02, -0.12, 0.1], s: [1.4, 0.5, 1.2], c: '#fff8ec' });
    },
  );
  // 小籠包
  F(
    'xlb',
    '小籠包',
    '十八摺，每一摺都是愛',
    [-2, 9.42, -18.9],
    0.3,
    () => {
      lathe(
        'woodL',
        0,
        0,
        0,
        [
          [0, 0.3],
          [1.24, 0.3],
          [1.24, 0],
          [1.42, 0],
          [1.42, 0.85],
          [1.26, 0.85],
          [1.24, 0.34],
        ],
        { h: 0.4, R: 1.4 },
      );
      for (const y of [0.12, 0.7]) K.add('woodD', Geo.torus(1.43, 0.05, 6, 48), { p: [0, y, 0], r: [PI / 2, 0, 0] });
      K.add('cloth', Geo.cyl(1.22, 1.22, 0.03, 30), { p: [0, 0.32, 0], c: '#efe9d8' });
      for (let i = 0; i < 6; i++) {
        const a = (i / 5) * TAU;
        K.at([i < 5 ? cos(a) * 0.76 : 0, 0.34, i < 5 ? sin(a) * 0.76 : 0], a, () => K.add('gloss', bunGeo(), { c: '#f3e8d2' }));
      }
      K.at([2.6, -0.56, 0.9], () => {
        lathe(
          'gloss',
          0,
          0,
          0,
          [
            [0, 0],
            [0.5, 0],
            [0.62, 0.2],
            [0.56, 0.2],
            [0.46, 0.08],
            [0, 0.08],
          ],
          { c: '#f2eee2' },
        );
        K.add('gloss', Geo.cyl(0.52, 0.5, 0.02, 24), { p: [0, 0.1, 0], c: '#2a1108' });
      });
    },
    [-1.7, -0.3, 1.3],
    () => {
      K.add('gloss', bunGeo(), { c: '#f6ecd8' });
    },
    1.2,
  );
  // 聖誕餅乾
  F(
    'cookie',
    '聖誕薑餅',
    '要給聖誕老公公的，但他遲到了',
    [19.4, 4.12, -8.6],
    -0.9,
    () => {
      lathe(
        'gloss',
        0,
        0,
        0,
        [
          [0, 0],
          [0.7, 0],
          [1.05, 0.13],
          [1.03, 0.17],
          [0.65, 0.07],
          [0, 0.07],
        ],
        { c: '#2f6a4a', h: 0.15 },
      );
      const ck = (x, z, ry, y = 0.1) => K.at([x, y, z], [0, ry, 0], () => gman());
      ck(-0.25, 0.1, 0.4);
      ck(0.3, -0.15, 2.2, 0.24);
      lathe(
        'glass',
        -0.9,
        0,
        -0.95,
        [
          [0, 0],
          [0.34, 0],
          [0.4, 1.2],
          [0.38, 1.2],
        ],
        { c: '#fff', h: 1.2 },
      );
      K.add('gloss', Geo.cyl(0.37, 0.33, 0.95, 24), { p: [-0.9, 0.03, -0.95], c: '#fbf7ee' });
      K.add(
        labelMat(
          Tex.label(256, 160, (g, w, h) => {
            g.fillStyle = '#fff8e4';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#b3202c';
            g.font = '700 40px ' + FONT;
            g.textAlign = 'center';
            g.fillText('給聖誕老公公', w / 2, 70);
            g.fillText('辛苦了♡', w / 2, 120);
          }),
          { side: THREE.DoubleSide },
        ),
        Geo.plane(1.1, 0.7),
        { p: [0.75, 0.38, -0.95], r: [-0.25, -0.4, 0] },
      );
    },
    [0.7, 0.1, 1.05],
    () => {
      K.at([0, 0, 0], [0, 0.5, 0], () => gman());
    },
    1.25,
  );
  // 貓罐頭
  F(
    'cat',
    '貓罐頭',
    '別人的宵夜最好吃。別吵醒牠',
    [-20.8, 0, 3.4],
    0.5,
    () => {
      lathe(
        'gloss',
        0,
        0,
        0,
        [
          [0, 0.1],
          [0.8, 0.1],
          [1.15, 0],
          [1.25, 0.06],
          [1.05, 0.6],
          [0.95, 0.62],
          [0.85, 0.3],
          [0, 0.3],
        ],
        { c: '#e2673b', h: 0.5, R: 1.15 },
      );
      K.add('matte', Geo.lump(0.8, 0.06, 2, 4), { p: [0, 0.35, 0], s: [1, 0.38, 1], c: '#8a4b2c' });
      for (let i = 0; i < 40; i++) {
        const a = R() * TAU,
          r = sqrt(R()) * 0.72;
        K.add('gloss', Geo.lump(0.11, 0.12, i, 1), {
          p: [cos(a) * r, 0.62 - r * 0.13, sin(a) * r],
          c: pick(['#a5602f', '#7d3f22', '#c07a45']),
        });
      }
      const f = new THREE.ConeGeometry(0.24, 0.45, 4);
      for (let i = 0; i < 1; i++) K.add('gloss', f, { p: [0, 0.72, 0], s: [0.01, 0.01, 0.01], c: '#fff' });
    },
    [1.2, 0.17, 1],
    () => {
      K.add('gloss', Geo.lump(0.2, 0.1, 3, 3), { c: '#a35a2c' });
      K.add('gloss', Geo.lump(0.13, 0.1, 5, 2), { p: [0.28, -0.05, 0.1], c: '#7d3f22' });
    },
  );
}
let _bun;
function bunGeo() {
  if (_bun) return _bun;
  const g = Geo.lathe(
      [
        [0, 0],
        [0.3, 0],
        [0.4, 0.08],
        [0.4, 0.2],
        [0.3, 0.33],
        [0.14, 0.42],
        [0.08, 0.47],
        [0, 0.44],
      ],
      54,
    ),
    P = g.attributes.position;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i),
      y = P.getY(i),
      z = P.getZ(i),
      a = atan2(z, x) + y * 2,
      r = hypot(x, z),
      k = sstep(0.08, 0.36, y) * 0.1 * cos(a * 18);
    P.setXYZ(i, x * (1 + k), y, z * (1 + k));
  }
  g.computeVertexNormals();
  return (_bun = g);
}
function gman() {
  const c = '#a8652c',
    f = (g, o) => K.add('matte', g, { ...o, c });
  f(Geo.cyl(0.27, 0.27, 0.1, 24), { p: [0, 0, -0.42] });
  f(Geo.rbox(0.4, 0.1, 0.62, 0.05, 3), { p: [0, 0.05, 0.05] });
  for (const s of [-1, 1]) {
    f(Geo.rbox(0.2, 0.1, 0.5, 0.05, 3), { p: [s * 0.3, 0.05, -0.08], r: [0, s * 1.1, 0] });
    f(Geo.rbox(0.22, 0.1, 0.5, 0.05, 3), { p: [s * 0.16, 0.05, 0.46], r: [0, s * 0.28, 0] });
    K.add('gloss', Geo.sph(0.035, 8, 6), { p: [s * 0.09, 0.11, -0.47], c: '#fff' });
    K.add('gloss', Geo.rbox(0.17, 0.03, 0.04, 0.01), { p: [s * 0.2, 0.11, 0.6], r: [0, s * 0.28, 0], c: '#fff' });
    K.add('gloss', Geo.rbox(0.04, 0.03, 0.16, 0.01), { p: [s * 0.42, 0.11, -0.14], r: [0, s * 1.1, 0], c: '#fff' });
  }
  K.add('gloss', Geo.torus(0.11, 0.018, 6, 14, PI), { p: [0, 0.105, -0.42], r: [PI / 2, 0, 0], c: '#fff' });
  for (const [z, k] of [
    [-0.08, '#d8272f'],
    [0.12, '#2f9a4e'],
  ])
    K.add('gloss', Geo.sph(0.05, 8, 6), { p: [0, 0.11, z], c: k });
}

/* ---------------- 黏蟑屋 ---------------- */
function traps() {
  const wallT = Tex.label(512, 256, (g, w, h) => {
    g.fillStyle = '#f7e9b9';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#c62f2f';
    g.font = '900 92px ' + FONTD;
    g.textAlign = 'center';
    g.fillText('溫馨小屋', w / 2, 118);
    g.font = '700 40px ' + FONT;
    g.fillStyle = '#333';
    g.fillText('歡迎光臨・免費入住', w / 2, 190);
  });
  const LM = labelMat(wallT);
  for (const [x, z, ry] of [
    [-30.2, -9.5, PI / 2],
    [4.9, 20, PI],
    [30.2, -3.2, -PI / 2],
    [-4, -13.7, 0],
  ]) {
    const o = K;
    K = new Kit();
    K.at([x, 0, z], ry, () => {
      box('matte', 0, 0, 0, 3.4, 0.06, 2.4, { c: '#f1e3bb', col: false, r: 0.02 });
      K.add('wet', Geo.rbox(3, 0.05, 2.1, 0.02), { p: [0, 0.075, 0], c: '#d9b23c' });
      for (const s of [-1, 1]) {
        K.add(LM, Geo.plane(3.4, 1.05), { p: [0, 0.55, s * 1.21], r: [0, s > 0 ? 0 : PI, 0] });
        K.add('matte', Geo.rbox(3.4, 1.05, 0.05, 0.02), { p: [0, 0.55, s * 1.17], c: '#f1e3bb' });
        colB(0, 0.55, s * 1.19, 3.4, 1.05, 0.1, { r: 0.03, small: 1 });
        K.add('paint', Geo.rbox(3.7, 0.06, 1.75, 0.02), { p: [0, 1.5, s * 0.7], r: [s * 0.62, 0, 0], c: '#c62f2f' });
        for (let i = 0; i < 7; i++)
          K.add('paint', Geo.rbox(0.05, 0.08, 1.7, 0.02), {
            p: [-1.6 + i * 0.53, 1.54, s * 0.7],
            r: [s * 0.62, 0, 0],
            c: '#9c2020',
          });
      }
      colB(0, 1.55, 0, 3.6, 0.9, 1.7, { r: 0.3, small: 1 });
      K.add('matte', Geo.lump(0.22, 0.1, 7, 2), { p: [0, 0.2, 0], c: '#b5742c' });
      K.at([-0.75, 0.1, 0.45], 0.8, () => K.add('roach', roachGeo(), { s: 0.3, r: [PI, 0, 0], p: [0, 0.12, 0], uv: 1 })); // 一位不幸的前輩
    });
    K.build(W.root);
    K = o;
    W.glue.push({ x, z, ry, c: cos(ry), s: sin(ry) });
  }
}

/* ---------------- 蟑螂窩 ---------------- */
function nest() {
  const o = K;
  K = new Kit();
  W.nest = v3(-28, 0, -18.6);
  K.at([-28, 0, -19.4], () => {
    K.add(
      'matte',
      Geo.lathe(
        [
          [0, 0.1],
          [1.4, 0.1],
          [1.8, 0.02],
          [2, 0],
        ],
        30,
      ),
      { c: '#8f6b40' },
    );
    for (let i = 0; i < 46; i++) {
      const a = R() * TAU,
        r = sqrt(R()) * 1.7;
      K.add('matte', Geo.rbox(rr(0.25, 0.7), 0.02, rr(0.06, 0.3), 0.005, 1), {
        p: [cos(a) * r, 0.12 + R() * 0.06, sin(a) * r],
        r: [rr(-0.3, 0.3), R() * 6, rr(-0.3, 0.3)],
        c: pick(['#c9a36a', '#efe3c6', '#a87a45', '#d7c49a']),
      });
    }
    for (const [x, z, r] of [
      [-1.1, 0.5, 0.3],
      [0.9, -0.4, 1.2],
      [0.1, 0.9, -0.6],
      [1.3, 0.7, 2],
    ]) {
      K.add('gloss', Geo.rbox(0.24, 0.24, 0.5, 0.1, 3), { p: [x, 0.25, z], r: [0, r, 0], c: '#5a2712' });
      K.add('gloss', Geo.rbox(0.05, 0.06, 0.48, 0.02, 1), { p: [x, 0.375, z], r: [0, r, 0], c: '#8a4a22' });
    }
    K.add('woodL', Geo.cyl(0.08, 0.08, 0.5, 6), { p: [-1.9, 0.1, 1.2] });
    K.add('glow', Geo.sph(0.1, 10, 8), { p: [0, 0.9, -1.4], c: hdr('#ffb45a', 5) }); // 偷來的小燈泡
  });
  K.build(W.root);
  K = o;
}

/* ---------------- 氣氛：燈泡、光束、灰塵 ---------------- */
function atmosphere() {
  const g = Geo.sph(0.13, 10, 8),
    m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff }), W.bulbs.length),
    o = new THREE.Object3D();
  W.bulbs.forEach((b, i) => {
    o.position.set(...b);
    o.scale.set(1, 1.4, 1);
    o.updateMatrix();
    m.setMatrixAt(i, o.matrix);
    m.setColorAt(i, new THREE.Color(1, 1, 1));
  });
  m.frustumCulled = false;
  W.root.add(m);
  W.bulbMesh = m;
  W.bulbPal = ['#ff2a1a', '#ffb52a', '#2a7bff', '#29e06a', '#ff4fa0'].map((c) => new THREE.Color(c));
  // 月光光束
  const sg = Tex.label(64, 256, (g, w, h) => {
    const q = g.createLinearGradient(0, 0, 0, h);
    q.addColorStop(0, '#fff');
    q.addColorStop(1, '#000');
    g.fillStyle = q;
    g.fillRect(0, 0, w, h);
    const a = g.createLinearGradient(0, 0, w, 0);
    a.addColorStop(0, '#000');
    a.addColorStop(0.25, 'rgba(0,0,0,0)');
    a.addColorStop(0.75, 'rgba(0,0,0,0)');
    a.addColorStop(1, '#000');
    g.fillStyle = a;
    g.fillRect(0, 0, w, h);
  });
  W.shaft = new THREE.MeshBasicMaterial({
    map: sg,
    color: new THREE.Color(0.035, 0.06, 0.11),
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  for (const z of [-3.6, 3, 9.7])
    for (const dz of [-1.4, 0, 1.4]) {
      const p = new THREE.Mesh(Geo.plane(4.4, 40), W.shaft);
      const dir = W.moonDir.clone().negate(),
        a = v3(32, 12, z + dz),
        c = a.clone().addScaledVector(dir, 19);
      p.position.copy(c);
      p.quaternion.setFromRotationMatrix(
        new THREE.Matrix4().makeBasis(
          v3(0, 0, 1),
          dir.clone().negate(),
          v3()
            .crossVectors(v3(0, 0, 1), dir.clone().negate())
            .normalize(),
        ),
      );
      p.rotateY(dz * 0.5);
      p.renderOrder = 5;
      p.layers.set(1);
      W.root.add(p);
    }
  // 灰塵：環繞攝影機的無限體積
  const n = Gfx.mobile ? 260 : 620,
    P = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i++) P[i] = R() * 16;
  const dg = new THREE.BufferGeometry();
  dg.setAttribute('position', new THREE.BufferAttribute(P, 3));
  W.dust = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uC: { value: v3() }, t: Gfx.U.uTime, k: { value: v3(0.4, 0.5, 0.8) }, h: { value: 700 } },
    vertexShader: `uniform vec3 uC;uniform float t,h;varying float a;void main(){vec3 p=position+vec3(sin(t*.21+position.y),-t*.12+sin(t*.3+position.x)*.4,cos(t*.17+position.z))*.8;p=uC+mod(p-uC,16.)-8.;vec4 v=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;float d=-v.z;a=smoothstep(8.,3.,d)*smoothstep(.3,1.2,d)*step(.0,p.y)*(.4+.6*fract(position.x*7.3));gl_PointSize=clamp(h*.02/d,1.,9.);}`,
    fragmentShader:
      'uniform vec3 k;varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(k,a*smoothstep(.5,.0,d)*.55);}',
  });
  const pts = new THREE.Points(dg, W.dust);
  pts.frustumCulled = false;
  pts.layers.set(1);
  pts.renderOrder = 6;
  W.root.add(pts);
}

/* ---------------- 燈光 ---------------- */
const Lights = {
  on: 0,
  tgt: 0,
  fl: 0,
  k: 0,
  init() {
    W.moonDir = v3(0.84, 0.5, 0.16).normalize();
    const S = Gfx.scene,
      ms = Gfx.mobile ? 1024 : 2048;
    this.moon = new THREE.DirectionalLight('#8fb4ff', 2.6);
    this.moon.position.copy(W.moonDir).multiplyScalar(80);
    this.moon.target.position.set(4, 4, 0);
    this.lamp = new THREE.DirectionalLight('#fff3df', 0);
    this.lamp.position.set(3, 25.3, 5);
    this.lamp.target.position.set(0, 0, 0);
    for (const [l, w, h, n, f] of [
      [this.moon, 34, 36, 1, 150],
      [this.lamp, 38, 29, 0.1, 44],
    ]) {
      l.castShadow = true;
      l.shadow.mapSize.set(ms, ms);
      const c = l.shadow.camera;
      c.left = -w;
      c.right = w;
      c.top = h;
      c.bottom = -h;
      c.near = n;
      c.far = f;
      l.shadow.bias = -0.0006;
      l.shadow.normalBias = 0.05;
      l.shadow.radius = 3;
      S.add(l, l.target);
    }
    this.hemi = new THREE.HemisphereLight('#fff6e6', '#b9a78a', 0);
    S.add(this.hemi);
    this.exp = 1.5;
  },
  flick() {
    this.fl = 0.75;
  },
  set(on) {
    this.tgt = on ? 1 : 0;
    if (on) this.fl = 0.9;
  },
  update(dt, t) {
    const was = this.k;
    let k = this.tgt;
    if (this.fl > 0) {
      this.fl -= dt;
      if (this.tgt) k = this.fl > 0.75 ? 1 : this.fl > 0.6 ? 0.05 : this.fl > 0.5 ? 0.8 : this.fl > 0.3 ? 0.08 : 1;
    }
    this.k = k;
    this.lamp.intensity = 3.1 * k;
    this.hemi.intensity = 0.85 * k;
    Mat.lamp.color.setScalar(0.12 + 5.5 * k);
    this.lamp.shadow.autoUpdate = k > 0;
    if (k > 0 && was === 0) this.lamp.shadow.needsUpdate = true;
    Gfx.scene.environment = k > 0.5 ? Gfx.env.day : Gfx.env.night;
    Gfx.scene.environmentIntensity = k > 0.5 ? 0.85 : 1.9;
    // 眼睛適應：開燈瞬間過曝
    this.exp = damp(this.exp, k > 0.5 ? 0.98 : 1.8, k > 0.5 ? 3.2 : 1.1, dt);
    Gfx.set(Gfx.mFin, 'exp', this.exp);
    const U = Gfx.U,
      T = W.tree,
      tw = (i) => 0.72 + 0.28 * sin(t * (1.1 + i * 0.3) + i * 2),
      p = 0.5 + 0.5 * sin(t * 0.55),
      fire = 0.8 + 0.2 * sin(t * 9.1) * sin(t * 5.3) + 0.12 * sin(t * 23);
    U.uLp.value[0].set(T.x - 3.6, 7.5, T.z + 4.2);
    U.uLc.value[0].setRGB
      ? 0
      : U.uLc.value[0].set(lerp(3.4, 2.4, p), lerp(0.7, 1.5, p), lerp(0.42, 0.3, p)).multiplyScalar(tw(0) * 1.9);
    U.uLp.value[1].set(14, 8.4, -17.6);
    U.uLc.value[1].set(3.2, 1.15, 0.26).multiplyScalar(fire * 1.75);
    U.uLp.value[2].set(-9, 13.6, -19);
    U.uLc.value[2].set(1.9, 1.15, 0.45).multiplyScalar(tw(2) * 0.72);
    U.uLp.value[3].set(-28, 0.72, -19.6);
    U.uLc.value[3].set(2.4, 1.2, 0.4).multiplyScalar(1.1);
    {
      const p = this.eyeP || U.uLp.value[4];
      U.uLp.value[4].copy(p);
      U.uLc.value[4].set(0.5, 0.56, 0.72).multiplyScalar(this.eyeK ?? 0.5);
    }
    if (k > 0.5) for (let i = 0; i < 3; i++) U.uLc.value[i].multiplyScalar(0.45);
    W.fire.uniforms.t.value = t;
    W.fire.uniforms.k.value = k > 0.5 ? 0.5 : 1;
    W.dust.uniforms.k.value.set(k > 0.5 ? 0.9 : 0.5, k > 0.5 ? 0.85 : 0.55, k > 0.5 ? 0.7 : 0.75);
    W.shaft.color.setRGB(0.035, 0.06, 0.11).multiplyScalar(k > 0.5 ? 0.25 : 1);
    if ((this.bt = (this.bt || 0) - dt) < 0) {
      this.bt = 0.09;
      const c = new THREE.Color();
      W.bulbs.forEach((b, i) => {
        const s = pow(0.5 + 0.5 * sin(t * 1.7 + i * 1.9 + (i % 5) * 1.2), 2);
        c.copy(W.bulbPal[i % 5]).multiplyScalar(0.5 + s * 7);
        W.bulbMesh.setColorAt(i, c);
      });
      W.bulbMesh.instanceColor.needsUpdate = true;
    }
  },
};
