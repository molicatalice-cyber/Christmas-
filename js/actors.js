'use strict';
/* 角色：蟑螂模型、屋主、貓、掃地機器人、小蟑螂、碎屑、粒子 */
function makeActorMats() {
  Mat.roach = Gfx.mat({ roughness: 0.2, metalness: 0.12, side: THREE.DoubleSide });
  Mat.roachRun = Gfx.mat(
    { roughness: 0.22, metalness: 0.1, side: THREE.DoubleSide },
    {
      key: 'run',
      v: 'float lg=smoothstep(.17,.5,abs(position.x));transformed.z+=lg*.13*sin(uTime*36.+sign(position.x)*1.57+floor(position.z*5.)*3.14+float(gl_InstanceID));',
    },
  );
}
let _roach = {};
function roachGeo(lo) {
  if (_roach[lo ? 1 : 0]) return _roach[lo ? 1 : 0];
  const L = [],
    n = lo ? 0.4 : 1,
    S = (a, b) => [max(6, round(a * n)), max(4, round(b * n))];
  const add = (g, c, p = [0, 0, 0], r = [0, 0, 0], s = [1, 1, 1]) =>
    L.push({
      g,
      c: new THREE.Color(c),
      uv: 1,
      m: new THREE.Matrix4().compose(v3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), v3(...s)),
    });
  add(Geo.sph(1, ...S(28, 18)), '#4a1c0b', [0, 0.1, 0.12], [0, 0, 0], [0.19, 0.085, 0.42]);
  for (const s of [-1, 1])
    add(
      Geo.sph(1, ...S(28, 18)),
      s > 0 ? '#8c3a14' : '#7a3011',
      [s * 0.055, 0.135, 0.16],
      [0.03, s * 0.055, -s * 0.1],
      [0.145, 0.062, 0.44],
    );
  add(Geo.sph(1, ...S(28, 16)), '#a85a22', [0, 0.145, -0.27], [-0.12, 0, 0], [0.185, 0.062, 0.15]);
  add(Geo.sph(1, ...S(20, 12)), '#4a1709', [0, 0.163, -0.265], [-0.12, 0, 0], [0.105, 0.055, 0.095]);
  add(Geo.sph(1, ...S(18, 12)), '#5b210c', [0, 0.1, -0.42], [0.5, 0, 0], [0.085, 0.075, 0.07]);
  for (const s of [-1, 1]) {
    add(Geo.sph(1, ...S(12, 8)), '#0a0605', [s * 0.062, 0.12, -0.445], [0, 0, 0], [0.032, 0.045, 0.034]);
    add(Geo.sph(1, 6, 4), '#d9b27a', [s * 0.035, 0.145, -0.475], [0, 0, 0], [0.012, 0.012, 0.01]);
  }
  const legs = [
      [-0.2, 0.55, -0.62, 0.26],
      [0.02, 0.62, 0.1, 0.34],
      [0.18, 0.62, 0.72, 0.42],
    ],
    A = v3(),
    B = v3();
  for (const s of [-1, 1])
    legs.forEach(([z, x, fz, l]) => {
      const hip = v3(s * 0.1, 0.07, z),
        knee = v3(s * (x * 0.55), 0.17, lerp(z, fz, 0.42)),
        foot = v3(s * x * 0.93, 0.03, fz * 0.92),
        toe = v3(s * x, 0.005, fz + sign(fz) * 0.1);
      const seg = (a, b, r0, r1, c) => {
        A.subVectors(b, a);
        const len = A.length();
        L.push({
          g: Geo.limb(r0, r1, len, lo ? 4 : 8),
          c: new THREE.Color(c),
          uv: 1,
          m: new THREE.Matrix4().compose(
            a,
            new THREE.Quaternion().setFromUnitVectors(DOWN(), A.clone().normalize()),
            v3(1, 1, 1),
          ),
        });
      };
      seg(hip, knee, 0.032, 0.022, '#7a3312');
      seg(knee, foot, 0.02, 0.011, '#8f431a');
      seg(foot, toe, 0.01, 0.006, '#a8622c');
      if (!lo)
        for (let i = 1; i < 7; i++) {
          B.lerpVectors(knee, foot, i / 7);
          const d = v3(s * 0.02 * (i & 1 ? 1 : -1), 0.02, 0.05).normalize();
          add(new THREE.ConeGeometry(0.0055, 0.055, 4), '#3a1407', B.clone().addScaledVector(d, 0.025).toArray(), [
            1,
            0,
            s * 0.8 * (i & 1 ? 1 : -1),
          ]);
        }
    });
  for (const s of [-1, 1]) {
    add(new THREE.ConeGeometry(0.013, 0.15, 6), '#6b2a10', [s * 0.07, 0.1, 0.6], [PI / 2 - 0.1, 0, -s * 0.5]);
    if (lo)
      add(
        Geo.tube(
          [
            [s * 0.04, 0.13, -0.46],
            [s * 0.16, 0.25, -0.7],
            [s * 0.3, 0.22, -1],
          ],
          0.006,
          5,
          3,
        ),
        '#5a240e',
      );
  }
  return (_roach[lo ? 1 : 0] = mergeGeos(L, 0));
}
/* 會甩動的觸角：一串小圓柱 */
class Antenna {
  constructor(parent, side, len, r, n = 20, mat) {
    this.n = n;
    this.s = side;
    this.len = len;
    const g = new THREE.CylinderGeometry(0.95, 1, 1, 8).translate(0, 0.5, 0),
      c = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < c.length; i += 3) {
      c[i] = 0.36;
      c[i + 1] = 0.15;
      c[i + 2] = 0.06;
    }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.m = new THREE.InstancedMesh(g, mat || Mat.roach, n);
    this.m.frustumCulled = false;
    this.r = r;
    this.lx = 0;
    this.ly = 0;
    parent.add(this.m);
    this.o = new THREE.Object3D();
    this.ph = R() * 9;
  }
  // base：根部位置；yaw/pitch：初始方向；bx/by：外力彎曲
  update(t, base, yaw, pitch, bx, by, act = 1) {
    this.lx += (bx - this.lx) * 0.16;
    this.ly += (by - this.ly) * 0.16;
    const o = this.o,
      seg = this.len / this.n,
      s = this.s,
      up = v3(0, 1, 0),
      d = v3(),
      p = base.clone();
    let y = yaw + sin(t * 1.9 + this.ph) * 0.1 * act + sin(t * 5.3 + this.ph * 2) * 0.035 * act,
      x = pitch + sin(t * 1.3 + this.ph) * 0.1 * act;
    for (let i = 0; i < this.n; i++) {
      const u = i / this.n;
      y += (s * -0.012 + this.lx * u * 0.16 + sin(t * 7 - i * 0.55 + this.ph) * 0.012 * act) * (24 / this.n);
      x += (-0.036 * (1 - u * 0.3) + this.ly * u * 0.16 + cos(t * 6.1 - i * 0.5 + this.ph) * 0.012 * act) * (24 / this.n);
      d.set(sin(y) * cos(x), sin(x), -cos(y) * cos(x));
      o.position.copy(p);
      o.quaternion.setFromUnitVectors(up, d);
      const r = this.r * lerp(1, 0.22, u) * (1 + (i & 1) * 0.07);
      o.scale.set(r, seg * 1.04, r);
      o.updateMatrix();
      this.m.setMatrixAt(i, o.matrix);
      p.addScaledVector(d, seg);
    }
    this.m.instanceMatrix.needsUpdate = true;
    this.tip = p;
  }
}
/* 藍白拖 */
function slipperKit(k) {
  const sh = new THREE.Shape(),
    a = 0.56,
    b = 1.45;
  sh.moveTo(0, b);
  sh.bezierCurveTo(a * 1.15, b, a * 1.1, b * 0.35, a * 0.82, -b * 0.1);
  sh.bezierCurveTo(a * 0.72, -b * 0.5, a * 0.95, -b, 0, -b);
  sh.bezierCurveTo(-a * 0.95, -b, -a * 0.72, -b * 0.5, -a * 0.82, -b * 0.1);
  sh.bezierCurveTo(-a * 1.1, b * 0.35, -a * 1.15, b, 0, b);
  const ex = (d) =>
    new THREE.ExtrudeGeometry(sh, { depth: d, bevelSize: 0.035, bevelThickness: 0.03, bevelSegments: 2, curveSegments: 18 });
  k.add('rubber', ex(0.1), { p: [0, -0.16, 0], r: [PI / 2, 0, 0], c: '#1f5fc4' });
  k.add('rubber', ex(0.1), { p: [0, 0.0, 0], r: [PI / 2, 0, 0], c: '#f4f3ee' });
  for (const s of [-1, 1])
    k.add(
      'rubber',
      Geo.tube(
        [
          [0, 0.02, 0.72],
          [s * 0.2, 0.34, 0.5],
          [s * 0.46, 0.3, 0.02],
          [s * 0.5, 0.0, -0.34],
        ],
        0.085,
        20,
        8,
      ),
      { c: '#1f5fc4' },
    );
  k.add('rubber', Geo.sph(0.1, 12, 8), { p: [0, 0.1, 0.72], c: '#1f5fc4' });
  const T = Tex.label(256, 640, (g, w, h) => {
    g.fillStyle = '#1f5fc4';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#123f8c';
    g.lineWidth = 9;
    for (let y = 10; y < h; y += 26) {
      g.beginPath();
      for (let x = 0; x <= w; x += 16) g[x ? 'lineTo' : 'moveTo'](x, y + ((x / 16) & 1) * 13);
      g.stroke();
    }
    g.fillStyle = '#1f5fc4';
    g.fillRect(48, 262, 160, 116);
    g.fillStyle = '#e9efff';
    g.font = '900 74px ' + FONTD;
    g.textAlign = 'center';
    g.fillText('42', 128, 346);
  });
  const sg = new THREE.ShapeGeometry(sh, 18),
    P = sg.attributes.position,
    U = sg.attributes.uv;
  for (let i = 0; i < P.count; i++) U.setXY(i, P.getX(i) / (a * 2.1) + 0.5, P.getY(i) / (b * 2.05) + 0.5);
  k.add(labelMat(T, { roughness: 0.75 }), sg, { p: [0, -0.295, 0], r: [PI / 2, 0, 0] }); // 鞋底花紋：玩家最常看到的一面
}
function makeSlipper() {
  const k = new Kit(),
    g = new THREE.Group();
  slipperKit(k);
  k.build(g);
  g.visible = false;
  Gfx.scene.add(g);
  return g;
}

/* ============================ 屋主 ============================ */
const SAY = {
  enter: ['誰在那邊？', '奇怪，好像有聲音…', '口好渴，喝個水。', '我怎麼覺得有東西在動？'],
  spot: ['啊！蟑螂！！', '有小強！！！', '站住！不要跑！', '拖鞋！我的拖鞋呢！'],
  miss: ['可惡！', '怎麼這麼快！', '吼！差一點！', '你給我出來！'],
  lost: ['跑去哪了…', '我明明看到牠在這裡。', '出來！我知道你在裡面！'],
  leave: ['算了，明天買殺蟲劑。', '眼不見為淨…睡覺。', '應該是我看錯了吧。'],
  fly: ['牠會飛！！牠會飛啦！！！', '啊啊啊不要過來！！！', '救命啊啊啊啊！！！'],
  dead: ['咦…死了嗎？', '終於死了吧…拿衛生紙。'],
  scare: ['詐屍啊啊啊啊！！！', '牠還活著！！！！'],
  brick: ['啊！！！誰把積木放這裡！！', '嗷嗷嗷我的腳！！！'],
  spray: ['看我的殺蟲劑！', '噴死你！'],
  hit: ['打到了！', '哼，看你往哪跑。'],
};
class Human {
  constructor() {
    const S = Gfx.scene,
      sk = '#eab08a',
      skd = '#dd9d78';
    this.g = new THREE.Group();
    S.add(this.g);
    this.mk = (fn) => {
      const k = new Kit(),
        g = new THREE.Group();
      fn(k);
      k.build(g);
      this.g.add(g);
      return g;
    };
    this.L1 = 4.15;
    this.L2 = 3.95;
    this.A1 = 3.1;
    this.A2 = 2.9;
    this.torso = this.mk((k) => {
      k.add(
        'cloth',
        Geo.lathe(
          [
            [0, -0.5],
            [1.62, -0.4],
            [1.82, 0.4],
            [1.78, 1.5],
            [1.8, 2.8],
            [1.86, 3.9],
            [1.5, 4.5],
            [0.98, 4.75],
            [0.9, 4.7],
          ],
          40,
        ),
        { s: [1.06, 1, 0.72], c: '#f3f1ea' },
      );
      k.add('cloth', Geo.sph(1.4, 28, 18), { p: [0, 1.15, 0.48], s: [1.1, 0.95, 0.8], c: '#f3f1ea' });
      k.add(
        'skin',
        Geo.lathe(
          [
            [0, 3.6],
            [1.84, 3.7],
            [1.72, 4.3],
            [1.2, 4.92],
            [0.72, 5.25],
            [0.66, 6],
            [0, 6],
          ],
          32,
        ),
        { s: [1.03, 1, 0.69], c: sk },
      );
      for (const s of [-1, 1]) {
        k.add('skin', Geo.sph(0.72, 20, 14), { p: [s * 1.86, 4.42, 0], c: sk });
        k.add(
          'cloth',
          Geo.tube(
            [
              [s * 1.02, 3.6, 1.2],
              [s * 1.12, 4.6, 0.9],
              [s * 1.14, 5.0, 0],
              [s * 1.12, 4.5, -0.95],
              [s * 1.02, 3.6, -1.2],
            ],
            0.24,
            18,
            8,
          ),
          { c: '#f3f1ea', s: [1, 1, 0.95] },
        );
      }
      k.add(
        'plaid',
        Geo.lathe(
          [
            [0, -1.3],
            [1.45, -1.2],
            [1.82, -0.3],
            [1.86, 0.3],
            [1.7, 0.4],
          ],
          36,
        ),
        { s: [1.06, 1, 0.78] },
      );
      k.add('cloth', Geo.torus(1.86, 0.11, 8, 40), { p: [0, 0.3, 0], r: [PI / 2, 0, 0], s: [1.06, 0.78, 1], c: '#f0e6cd' });
    });
    this.head = this.mk((k) => {
      k.add('skin', Geo.sph(1.5, 36, 26), { p: [0, 1.35, 0.1], s: [0.94, 1.08, 0.97], c: sk });
      k.add('skin', Geo.sph(0.95, 24, 16), { p: [0, 0.55, 0.5], s: [1, 0.75, 0.9], c: sk });
      k.add('skin', Geo.sph(0.27, 16, 12), { p: [0, 1.12, 1.62], s: [1, 1, 0.95], c: skd });
      for (const s of [-1, 1]) {
        k.add('skin', Geo.sph(0.36, 16, 12), { p: [s * 1.44, 1.25, 0], s: [0.5, 1.1, 0.85], c: skd });
        k.add('skin', Geo.sph(0.3, 14, 10), { p: [s * 0.82, 0.78, 1.12], s: [1, 0.75, 0.6], c: '#ef9d80' });
      }
      k.add(
        'matte',
        Geo.lathe(
          [
            [1.5, 1.5],
            [1.6, 2],
            [1.45, 2.5],
            [0.9, 3],
            [0, 3.1],
          ],
          30,
        ),
        { p: [0, -0.02, -0.14], c: '#241a17' },
      );
      const q = rng(9);
      for (let i = 0; i < 26; i++) {
        const a = PI * (1.02 + (i / 26) * 0.96) + PI,
          r = 1.36;
        k.add('matte', Geo.sph(0.36, 10, 8), {
          p: [cos(a) * r, 1 + abs(cos(a)) * 0.75 + q() * 0.7, -0.15 + (sin(a) > 0 ? -sin(a) : sin(a)) * r],
          s: [1, 1.5, 1],
          c: '#241a17',
        });
      }
      // 聖誕帽
      k.add('cloth', Geo.torus(1.42, 0.36, 12, 36), { p: [0, 2.35, -0.12], r: [PI / 2 - 0.12, 0, 0], c: '#fbf8f0' });
      const hat = Geo.lathe(
          [
            [1.46, 0],
            [1.34, 0.6],
            [1.05, 1.3],
            [0.68, 2],
            [0.34, 2.6],
            [0.1, 3],
          ],
          28,
        ),
        P = hat.attributes.position;
      for (let i = 0; i < P.count; i++) {
        const y = P.getY(i),
          u = y / 3;
        P.setX(i, P.getX(i) + u * u * 1.8);
        P.setY(i, y - u * u * 0.9);
      }
      hat.computeVertexNormals();
      k.add('cloth', hat, { p: [0, 2.4, -0.12], c: '#c01f2b' });
      k.add('cloth', Geo.lump(0.46, 0.05, 3, 3), { p: [1.95, 4.4, -0.12], c: '#fbf8f0' });
    });
    const face = (fn) => {
      const g = this.mk(fn);
      this.g.remove(g);
      this.head.add(g);
      return g;
    };
    this.eyes = [-1, 1].map((s) => {
      const e = face((k) => {
        k.add('gloss', Geo.sph(0.4, 20, 14), { c: '#fff', s: [1, 1.15, 0.7] });
      });
      e.position.set(s * 0.54, 1.6, 1.24);
      const p = face((k) => k.add('gloss', Geo.sph(0.17, 14, 10), { c: '#1c0f0a', s: [1, 1, 0.6] }));
      this.head.remove(p);
      e.add(p);
      e.userData.p = p;
      const l = face((k) =>
        k.add('skin', new THREE.SphereGeometry(0.44, 20, 10, 0, TAU, 0, PI / 2), { c: skd, s: [1, 1.12, 0.8] }),
      );
      this.head.remove(l);
      e.add(l);
      e.userData.l = l;
      return e;
    });
    this.brow = [-1, 1].map((s) => {
      const b = face((k) => k.add('matte', Geo.rbox(0.72, 0.17, 0.16, 0.07), { c: '#241a17' }));
      b.position.set(s * 0.56, 2.2, 1.36);
      return b;
    });
    this.mouth = face((k) => {
      k.add('matte', Geo.sph(0.5, 24, 16), { c: '#4a0f12', s: [1, 1, 0.35] });
      k.add('gloss', Geo.sph(0.32, 16, 10), { p: [0, -0.22, 0.06], s: [1, 0.6, 0.4], c: '#d9666b' });
      k.add('gloss', Geo.rbox(0.56, 0.15, 0.12, 0.04), { p: [0, 0.34, 0.1], c: '#fff' });
    });
    this.mouth.position.set(0, 0.5, 1.3);
    // 手腳
    this.th = [0, 1].map(() =>
      this.mk((k) => {
        k.add('plaid', Geo.limb(1.12, 1.05, 2.9, 22), {});
        k.add('skin', Geo.limb(0.8, 0.62, this.L1, 20), { c: sk });
      }),
    );
    this.sh = [0, 1].map(() =>
      this.mk((k) => {
        k.add('skin', Geo.limb(0.63, 0.4, this.L2, 20), { c: sk });
        k.add('skin', Geo.sph(0.62, 16, 12), { p: [0, -1.2, -0.22], s: [0.95, 1.7, 0.9], c: sk });
      }),
    );
    this.ft = [0, 1].map((i) => {
      const f = this.mk((k) => {
        const m = i ? 1 : -1;
        k.add('skin', Geo.sph(0.5, 20, 14), { p: [0, 0.5, -0.45], s: [0.95, 0.95, 1.1], c: sk });
        k.add('skin', Geo.rbox(0.98, 0.5, 1.9, 0.24, 4), { p: [0, 0.42, 0.4], c: sk });
        k.add('skin', Geo.sph(0.5, 18, 12), { p: [0, 0.62, 0.1], s: [0.86, 0.7, 1.7], c: sk });
        for (let j = 0; j < 5; j++) {
          const r = [0.23, 0.165, 0.155, 0.145, 0.13][j];
          k.add('skin', Geo.sph(r, 12, 10), {
            p: [m * (0.34 - j * 0.175), 0.3 + r * 0.3, 1.42 - j * j * 0.028],
            s: [1, 0.9, 1.35],
            c: sk,
          });
          k.add('gloss', Geo.sph(r * 0.6, 8, 6), {
            p: [m * (0.34 - j * 0.175), 0.3 + r * 0.95, 1.52 - j * j * 0.028],
            s: [1, 0.35, 1],
            c: '#f6cdb6',
          });
        }
      });
      const s = new THREE.Group(),
        k = new Kit();
      slipperKit(k);
      k.build(s);
      s.position.set(0, 0.22, 0.3);
      s.scale.setScalar(1.02);
      f.add(s);
      f.userData.s = s;
      return f;
    });
    this.ua = [0, 1].map(() => this.mk((k) => k.add('skin', Geo.limb(0.62, 0.46, this.A1, 18), { c: sk })));
    this.fa = [0, 1].map(() => this.mk((k) => k.add('skin', Geo.limb(0.47, 0.32, this.A2, 18), { c: sk })));
    this.ha = [0, 1].map(() =>
      this.mk((k) => {
        k.add('skin', Geo.rbox(0.72, 0.34, 0.8, 0.15, 3), { p: [0, 0, 0.3], c: sk });
        for (let j = 0; j < 4; j++)
          k.add('skin', Geo.limb(0.13, 0.11, 0.5, 10), { p: [-0.27 + j * 0.18, -0.02, 0.66], r: [-PI / 2 + 0.9, 0, 0], c: sk });
        k.add('skin', Geo.limb(0.14, 0.12, 0.4, 10), { p: [0.38, 0, 0.2], r: [-1.3, 0, 0.5], c: sk });
      }),
    );
    this.slip = makeSlipper();
    this.fly = makeSlipper();
    this.can = this.mk((k) => {
      k.add('gloss', Geo.cyl(0.42, 0.42, 1.9, 24), { p: [0, -0.6, 0], c: '#2f9a4e' });
      k.add('gloss', Geo.cyl(0.2, 0.4, 0.3, 20), { p: [0, 1.3, 0], c: '#eee' });
      k.add('gloss', Geo.rbox(0.25, 0.3, 0.4, 0.06), { p: [0, 1.7, 0.05], c: '#c22' });
      k.add(
        labelMat(
          Tex.label(256, 128, (g, w, h) => {
            g.fillStyle = '#f6e21c';
            g.fillRect(0, 0, w, h);
            g.fillStyle = '#c22';
            g.font = '900 78px ' + FONTD;
            g.textAlign = 'center';
            g.fillText('克蟑', w / 2, 92);
          }),
        ),
        Geo.cyl(0.43, 0.43, 1, 24, true),
        { p: [0, -0.2, 0] },
      );
    });
    this.tissue = this.mk((k) => {
      const g = Geo.lump(0.62, 0.12, 4, 3);
      k.add('cloth', g, { s: [1.1, 0.5, 1.1], c: '#fff' });
    });
    const dm = (t, c, o) => {
      const m = new THREE.Mesh(
        Geo.plane(1.5, 3.5),
        new THREE.MeshBasicMaterial({ color: c, alphaMap: t, transparent: true, depthWrite: false, opacity: 0 }),
      );
      m.material.userData.o = o;
      m.renderOrder = 4;
      m.layers.set(1);
      S.add(m);
      return m;
    };
    this.dec = dm(Tex.slipperShadow(), '#000000', 0.85);
    this.ring = dm(Tex.slipperRing(), new THREE.Color(4, 0.35, 0.2), 1);
    this.p = v3(-24.5, 0, 26);
    this.yaw = PI;
    this.reset();
  }
  reset() {
    this.st = 'away';
    this.p.set(-24.5, 0, 26);
    this.yaw = PI;
    this.ph = 0;
    this.sp = 0;
    this.bend = 0;
    this.sq = 0;
    this.det = 0;
    this.atk = null;
    this.path = [];
    this.t = 0;
    this.cd = 0;
    this.lost = 0;
    this.pan = 0;
    this.look = v3(0, 5, 0);
    this.scream = 0;
    this.ang = 0;
    this.armed = 0;
    this.proj = null;
    this.g.visible = false;
    this.slip.visible = this.fly.visible = false;
    this.stun = 0;
    this.lift = [0, 0];
    this.dec.material.opacity = this.ring.material.opacity = 0;
    this.wp = 0;
    this.sprayT = 0;
    W.doorA = 0;
    this.ins = 0;
    this.gone = 0;
  }
  get active() {
    return this.st !== 'away';
  }
  fwd() {
    return v3(sin(this.yaw), 0, cos(this.yaw));
  }
  visit() {
    if (this.st !== 'away') return;
    this.st = 'coming';
    this.t = 0;
    this.det = 0;
    this.steps = 0;
  }
  goto(x, z) {
    this.goal = [x, z];
    this.path = Nav.path(this.p.x, this.p.z, x, z);
    this.rp = 0.6;
  }
  walk(dt, sp, stop = 0.8) {
    this.rp -= dt;
    let tx, tz;
    if (this.path.length) {
      [tx, tz] = this.path[0];
      if (hypot(tx - this.p.x, tz - this.p.z) < (this.path.length > 1 ? 0.7 : stop)) {
        this.path.shift();
      }
    }
    if (!this.path.length) {
      this.sp = damp(this.sp, 0, 10, dt);
      return true;
    }
    [tx, tz] = this.path[0];
    const a = atan2(tx - this.p.x, tz - this.p.z),
      d = wrapPi(a - this.yaw);
    this.yaw += clamp(d, -6 * dt, 6 * dt);
    this.sp = damp(this.sp, sp * (abs(d) > 1 ? 0.25 : 1), 7, dt);
    const L = min(this.sp * dt, hypot(tx - this.p.x, tz - this.p.z));
    this.p.x += sin(a) * L;
    this.p.z += cos(a) * L;
    return false;
  }
  face(x, z, dt, k = 6) {
    const d = wrapPi(atan2(x - this.p.x, z - this.p.z) - this.yaw);
    this.yaw += d * (1 - exp(-k * dt));
    return abs(d);
  }
  eye() {
    return this.head.localToWorld(v3(0, 1.6, 1.3));
  }
  sees(P) {
    const e = this.eye(),
      p = P.pos.clone().addScaledVector(P.n, 0.3),
      d = v3().subVectors(p, e),
      L = d.length();
    d.multiplyScalar(1 / L);
    const f = v3(sin(this.yaw + this.scan), 0, cos(this.yaw + this.scan));
    const h = hypot(d.x, d.z);
    if (h > 0.25 && (d.x * f.x + d.z * f.z) / h < 0.3 && L > 6) return 0;
    const hit = Sdf.ray(e, d, L, (q) => q.small || q.tag === 'soft');
    return hit >= L - 0.5 ? L : 0;
  }
  update(dt, G) {
    const P = G.player,
      D = G.diff;
    this.t += dt;
    this.cd -= dt;
    this.scan = 0;
    const hd = hypot(P.pos.x - this.p.x, P.pos.z - this.p.z);
    if (this.st === 'away') {
      this.pose(dt, G);
      return;
    }
    if (this.st === 'coming') {
      // 門外的腳步聲
      const n = floor(this.t / 0.52);
      if (n > this.steps) {
        this.steps = n;
        Snd.step(v3(-24.5, 0, 24 + (6 - n) * 2), 0.5 + n * 0.12);
      }
      W.gap.material.color.setRGB(2.4, 1.7, 0.9).multiplyScalar(sstep(0.5, 1.8, this.t));
      if (this.t > 3) {
        this.st = 'enter';
        this.t = 0;
        this.g.visible = true;
        this.p.set(-24.5, 0, 25);
        this.yaw = PI;
        Snd.door();
      }
      this.pose(dt, G);
      return;
    }
    if (this.st === 'enter') {
      W.doorA = damp(W.doorA, 1.75, 6, dt);
      this.p.z -= 6.5 * dt;
      this.sp = 6.5;
      if (this.t > 0.45 && Lights.tgt === 0) {
        Lights.set(true);
        Snd.click();
        G.say(pick(SAY.enter));
        G.lightOn();
      }
      if (this.p.z < 15.5) {
        this.st = 'search';
        this.wp = 0;
        this.t = 0;
        this.next(G);
      }
      this.look.set(-15, 3, -5);
      this.pose(dt, G);
      return;
    }
    const see = this.sees(P);
    // 發現程度
    if (this.st === 'search' || this.st === 'leave') {
      if (see && !P.dead) {
        const mv = P.fake ? 0.12 : P.air ? 3 : P.speed > 12 ? 1.9 : P.speed > 1.5 ? 1.15 : 0.3;
        this.det += dt * mv * (see < 9 ? 2.2 : see < 20 ? 1.2 : 0.7) * D.sight * 0.8;
        if (this.det > 0.3) this.look.lerp(P.pos, 1 - exp(-3 * dt));
      } else this.det = max(0, this.det - dt * 0.35);
      if (this.det >= 1) {
        if (P.fake) this.inspect(G);
        else this.spot(G);
      }
    }
    switch (this.st) {
      case 'search': {
        this.scan = sin(this.t * 1.7) * 0.7;
        if (this.pauseT > 0) {
          this.pauseT -= dt;
          this.sp = damp(this.sp, 0, 8, dt);
          this.bend = damp(this.bend, this.peek ? 0.55 : 0, 3, dt);
          if (this.pauseT <= 0) {
            if (++this.wp >= D.wps) {
              this.st = 'leave';
              G.say(pick(SAY.leave));
              this.goto(-24.5, 17);
            } else this.next(G);
          }
        } else {
          this.bend = damp(this.bend, 0.05, 4, dt);
          if (this.walk(dt, D.walk)) {
            this.pauseT = rr(1.6, 3);
            this.peek = R() < 0.6;
          }
        }
        if (this.det < 0.3)
          this.look.lerp(
            v3(this.p.x + sin(this.yaw + this.scan) * 9, 3, this.p.z + cos(this.yaw + this.scan) * 9),
            1 - exp(-4 * dt),
          );
        break;
      }
      case 'hunt':
        this.hunt(dt, G, see, hd);
        break;
      case 'inspect': {
        // 裝死 → 拿衛生紙
        this.look.copy(P.pos);
        this.armed = 0;
        if (!P.fake) {
          if (hd < 8.5) this.panic(G, 'scare');
          else {
            this.st = 'hunt';
            this.lost = 0;
          }
          break;
        }
        const reach = hd < 5.6;
        if (!reach) {
          if (this.rp <= 0) this.goto(P.pos.x, P.pos.z);
          if (this.walk(dt, D.walk * 0.7, 5) && this.ins < 0.1) this.ins = 0.1;
        } else this.sp = damp(this.sp, 0, 10, dt);
        if (reach || this.ins > 0) {
          this.face(P.pos.x, P.pos.z, dt);
          this.ins += dt;
          this.bend = damp(this.bend, clamp(1.35 - P.pos.y * 0.1, 0.1, 1.35), 2, dt);
          if (this.ins > 3.2 && !P.dead) {
            if (P.pos.y < 12) G.kill('tissue');
            else {
              this.st = 'leave';
              this.goto(-24.5, 17);
            }
          }
        }
        break;
      }
      case 'stun':
        this.sp = damp(this.sp, 0, 10, dt);
        this.stun -= dt;
        this.scream = max(this.scream, 0.5);
        if (this.stun <= 0) {
          this.st = 'hunt';
          this.lost = 2;
        }
        break;
      case 'panic':
        this.scream = 1;
        this.bend = damp(this.bend, -0.08, 6, dt);
        this.look.set(this.p.x + sin(this.t * 13) * 8, 14, this.p.z + 9);
        if (this.t > 0.5) if (this.walk(dt, 15.5) || this.t > 9) this.out(dt, G, 15);
        break;
      case 'leave':
        this.scan = sin(this.t) * 0.4;
        this.bend = damp(this.bend, 0, 4, dt);
        this.armed = damp(this.armed, 0, 3, dt);
        if (this.walk(dt, D.walk)) this.out(dt, G, 8);
        break;
    }
    if (this.st === 'hunt' || this.st === 'panic') this.attackStep(dt, G);
    // 踩到積木
    this.pose(dt, G);
  }
  next(G) {
    const a = [
      [-12, -12],
      [-27, -11.5],
      [3.5, -3],
      [13, -9.5],
      [18, -6],
      [2.5, 12.5],
      [-9, 9.5],
      [-18, 6],
      [3, 3],
    ];
    let q = pick(a);
    if (R() < G.diff.near) {
      const p = G.player.pos;
      q = a.slice().sort((x, y) => hypot(x[0] - p.x, x[1] - p.z) - hypot(y[0] - p.x, y[1] - p.z))[floor(R() * 2)];
    }
    this.goto(...q);
    this.pauseT = 0;
  }
  spot(G) {
    this.st = 'hunt';
    this.t = 0;
    this.det = 1;
    this.lost = 0;
    this.cd = 0.75;
    this.last = G.player.pos.clone();
    this.rp = 0;
    G.say(pick(SAY.spot));
    Snd.gasp();
    G.onSpotted();
  }
  inspect(G) {
    this.st = 'inspect';
    this.t = 0;
    this.ins = 0;
    this.det = 1;
    this.atk = null;
    this.goto(G.player.pos.x, G.player.pos.z);
    G.say(pick(SAY.dead));
    G.tip('屋主以為你死了。等屋主彎腰靠近，再按一次裝死鍵嚇人！', 5);
  }
  panic(G, why) {
    if (this.st === 'panic' || this.st === 'away' || this.st === 'coming') return;
    this.st = 'panic';
    this.t = 0;
    this.atk = null;
    this.armed = 0;
    this.det = 0;
    if (this.slip.visible) {
      this.slip.visible = false;
    }
    G.say(pick(SAY[why]));
    Snd.scream();
    this.goto(-24.5, 17);
    G.onPanic(why);
  }
  out(dt, G, sp) {
    // 走出門
    this.goal = null;
    this.sp = sp;
    this.yaw += wrapPi(0 - this.yaw) * min(1, dt * 8);
    this.p.x = damp(this.p.x, -24.5, 6, dt);
    this.p.z += sp * dt;
    if (this.p.z > 24) {
      this.g.visible = false;
      this.slip.visible = false;
      const pn = this.st === 'panic';
      this.st = 'away';
      this.t = 0;
      this.det = 0;
      W.doorA = 0;
      Lights.set(false);
      Snd.click();
      Snd.doorShut();
      W.gap.material.color.set(0);
      G.onLeave(pn);
    } else W.doorA = 1.75;
  }
  hunt(dt, G, see, hd) {
    const P = G.player,
      D = G.diff;
    this.armed = damp(this.armed, 1, 6, dt);
    this.ang = 1;
    if (see) {
      this.lost = 0;
      this.last.copy(P.pos);
      this.look.lerp(P.pos, 1 - exp(-12 * dt));
      this.sprayT = 0;
      if (P.fake && !this.atk) {
        this.fk = (this.fk || 0) + dt;
        if (this.fk > 0.5) {
          this.fk = 0;
          this.inspect(G);
          return;
        }
      } else this.fk = 0;
    } else {
      this.lost += dt;
      this.look.lerp(this.last, 1 - exp(-6 * dt));
    }
    if (this.atk) {
      this.sp = damp(this.sp, 0, 12, dt);
      if (this.atk.k === 'slam') this.face(this.atk.g.x, this.atk.g.z, dt, 9);
      return;
    }
    const L = this.last,
      d = hypot(L.x - this.p.x, L.z - this.p.z);
    if (see && this.cd <= 0) {
      const sh = this.torso.localToWorld(v3(0, 4.4, 1));
      const reach = hd > 1.4 && hd < 8.2 && P.pos.y < 19;
      if (reach && Sdf.sees(sh, P.pos.clone().addScaledVector(P.n, 0.7), 0.7)) return this.slam(G);
      if (hd < 30 && (hd > 9 || P.pos.y >= 15) && R() < D.throwP) {
        this.cd = 0.5;
        return this.toss(G);
      }
      if (this.cd < -0.2) this.cd = 0.15;
    }
    if (!see) {
      this.bend = damp(this.bend, d < 8 ? 0.8 + sin(this.t * 1.4) * 0.15 : 0.2, 3, dt);
      if (d < 9 && this.lost > 1.6) {
        this.scan = sin(this.t * 2) * 0.8;
        if (D.spray && !this.sprayT && L.y < 3 && this.lost > 2.2) {
          this.sprayT = 1;
          return this.spray(G);
        }
      }
      if (this.lost > D.give) {
        this.st = 'leave';
        this.det = 0;
        G.say(pick(SAY.leave));
        G.onLost();
        this.goto(-24.5, 17);
        return;
      }
      if (this.lost > 2.4 && this.lost - dt <= 2.4) G.say(pick(SAY.lost));
    } else this.bend = damp(this.bend, 0.28, 4, dt);
    const want = see ? 6 : 5.5;
    if (d > want) {
      if (this.rp <= 0) this.goto(L.x, L.z);
      this.walk(dt, D.run, want);
    } else {
      this.sp = damp(this.sp, 0, 9, dt);
      this.face(L.x, L.z, dt);
      this.path = [];
      if (d < 3 && see) {
        const f = this.fwd(),
          c = Nav.cell(this.p.x - f.x * 1.2, this.p.z - f.z * 1.2);
        if (!Nav.g[c[0] + c[1] * Nav.X]) {
          this.p.x -= f.x * 4 * dt;
          this.p.z -= f.z * 4 * dt;
        }
      }
    }
  }
  aim(G, lead) {
    const P = G.player,
      p = P.pos.clone().addScaledVector(P.vel, lead * R());
    if (!P.air) {
      const l = Sdf.near(p.x, p.y, p.z, 1.2),
        n = v3();
      for (let i = 0; i < 4; i++) {
        const d = Sdf.d(l, p.x, p.y, p.z);
        Sdf.grad(l, p.x, p.y, p.z, n);
        p.addScaledVector(n, 0.02 - d);
      }
      return { g: p, n };
    }
    return { g: p, n: P.n.clone() };
  }
  slam(G) {
    const a = this.aim(G, 0.35 * G.diff.lead);
    this.atk = { k: 'slam', t: 0, ...a, T: 0.8 / G.diff.aspd, lock: 0, hit: 0 };
    this.slip.visible = true;
    Snd.whoosh(0.5);
    G.danger();
  }
  toss(G) {
    this.atk = { k: 'toss', t: 0, T: 0.55 / G.diff.aspd, hit: 0, ...this.aim(G, 0.5) };
    this.slip.visible = true;
    Snd.whoosh(0.35);
    G.danger();
  }
  spray(G) {
    this.atk = { k: 'spray', t: 0, T: 0.5, n: v3(0, 1, 0), g: this.last.clone() };
    G.say(pick(SAY.spray));
  }
  attackStep(dt, G) {
    const a = this.atk,
      P = G.player;
    if (this.proj) {
      const j = this.proj;
      j.t += dt;
      const u = min(1, j.t / j.T);
      this.fly.position.lerpVectors(j.a, j.b, u);
      this.fly.position.y += sin(u * PI) * j.h;
      this.fly.rotation.set(u * 17, j.yaw, u * 5);
      this.decal(j.b, j.n, j.yaw, u);
      if (u >= 1) {
        this.impact(G, j.b, j.n, v3(sin(j.yaw), 0, cos(j.yaw)), 0.9);
        this.proj = null;
        this.fly.visible = false;
        this.decal();
      }
    }
    if (!a) {
      if (!this.proj) this.decal();
      return;
    }
    a.t += dt;
    if (a.k === 'slam') {
      if (a.t < a.T - 0.2 / G.diff.aspd && !P.dead) {
        const b = this.aim(G, 0.3 * G.diff.lead),
          k = 1 - exp(-9 * dt);
        a.g.lerp(b.g, k);
        a.n.lerp(b.n, k).normalize();
      }
      const f = v3(a.g.x - this.p.x, 0, a.g.z - this.p.z).normalize();
      if (abs(a.n.y) < 0.5) f.set(0, sign(a.g.y - 8) || 1, 0);
      f.addScaledVector(a.n, -f.dot(a.n)).normalize();
      a.f = f;
      this.bend = damp(this.bend, a.t < a.T ? -0.12 : clamp((13 - a.g.y) / 9, 0, 1.5), a.t < a.T ? 5 : 26, dt);
      const yaw = atan2(f.x, f.z);
      this.decal(a.g, a.n, yaw, clamp(a.t / a.T, 0, 1), f);
      if (!a.hit && a.t > a.T + 0.1) {
        a.hit = 1;
        this.impact(G, a.g, a.n, f, 1);
        this.decal();
      }
      if (a.t > a.T + 0.62) {
        this.atk = null;
        this.cd = rr(0.35, 0.8) / G.diff.aspd;
      }
    } else if (a.k === 'toss') {
      if (!a.hit && a.t > a.T) {
        a.hit = 1;
        const b = this.aim(G, 0.55 * G.diff.lead),
          s = this.slip.position.clone(),
          L = s.distanceTo(b.g);
        this.proj = { a: s, b: b.g, n: b.n, t: 0, T: max(0.32, L / 40), h: L * 0.06, yaw: this.yaw };
        this.fly.visible = true;
        this.slip.visible = false;
        Snd.whoosh(0.4);
      }
      if (a.t > a.T + 0.5) {
        this.atk = null;
        this.cd = rr(0.9, 1.5) / G.diff.aspd;
      }
    } else if (a.k === 'spray') {
      this.bend = damp(this.bend, 1.1, 6, dt);
      if (a.t > a.T && a.t < a.T + 1.7) {
        if (!a.s) {
          a.s = 1;
          Snd.spray(1.7);
        }
        const n = this.can.localToWorld(v3(0, 1.7, 0.3)),
          d = v3().subVectors(a.g, n).normalize();
        for (let i = 0; i < 2; i++)
          Fx.smoke.add(
            n,
            d
              .clone()
              .multiplyScalar(rr(14, 20))
              .add(v3(rr(-2, 2), rr(-1, 1), rr(-2, 2))),
            [0.62, 0.95, 0.5, 0.3],
            rr(0.8, 1.4),
            1.1,
            3,
            2.2,
          );
        if (a.t > a.T + 0.5 && !a.c) {
          a.c = 1;
          G.clouds.push({ p: v3(a.g.x, 0.6, a.g.z), t: 6, r: 4.6 });
        }
      }
      if (a.t > a.T + 2) {
        this.atk = null;
        this.cd = 0.3;
      }
    }
  }
  decal(g, n, yaw, u, f) {
    const o = [this.dec, this.ring];
    if (!g) {
      o.forEach((m) => {
        m.visible = false;
      });
      return;
    }
    const F = f || v3(sin(yaw), 0, cos(yaw));
    const z = n,
      y = F.clone().addScaledVector(n, -F.dot(n)).normalize(),
      x = v3().crossVectors(y, z),
      q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    o.forEach((m, i) => {
      m.visible = true;
      m.position.copy(g).addScaledVector(n, 0.06 + i * 0.02);
      m.quaternion.copy(q);
      m.scale.setScalar(i ? lerp(1.5, 1, u) : lerp(2, 1, u));
      m.material.opacity = m.material.userData.o * (i ? 0.35 + 0.65 * u : u * u);
    });
  }
  impact(G, g, n, f, k) {
    const P = G.player,
      d = v3().subVectors(P.pos, g),
      u = d.dot(f),
      h = d.dot(n),
      v = sqrt(max(0, d.lengthSq() - u * u - h * h)),
      D = d.length();
    Snd.slap(g, k);
    G.shake(clamp(1.5 - D * 0.07, 0.1, 1.3));
    Fx.burst(g, n, 16, '#b8a992', 5);
    const s = v3().crossVectors(f, n);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU,
        o = f
          .clone()
          .multiplyScalar(cos(a) * 1.6)
          .addScaledVector(s, sin(a) * 0.8);
      Fx.smoke.add(
        g.clone().add(o).addScaledVector(n, 0.1),
        o.clone().multiplyScalar(3).addScaledVector(n, 0.6),
        [0.75, 0.7, 0.62, 0.2],
        0.5,
        0.7,
        1.8,
        3,
      );
    }
    if (abs(u) < 1.62 && v < 0.74 && abs(h) < 0.9 && !P.dead) {
      G.hurt(3, 'slipper', n);
      if (!P.dead) {
        G.say(pick(SAY.hit));
        P.launch(
          n
            .clone()
            .multiplyScalar(13)
            .add(v3(rr(-7, 7), 3, rr(-7, 7))),
        );
      }
    } else {
      if (D < 4.2 && !P.dead) G.nearMiss(D);
      if (R() < 0.5) G.say(pick(SAY.miss));
    }
  }
  pose(dt, G) {
    const d = W.door;
    d.rotation.y = -W.doorA;
    if (!this.g.visible) return;
    const P = G.player,
      T = G.time;
    // 步態
    const S = lerp(1.2, 2.7, clamp(this.sp / 13, 0, 1)),
      pv = this.ph;
    this.ph = (this.ph + (this.sp * dt) / (4 * S)) % 1;
    const f = this.fwd(),
      r = v3(f.z, 0, -f.x),
      mv = clamp(this.sp / 3, 0, 1),
      bd = max(0, this.bend);
    this.sq = damp(this.sq, bd * 1.9, 8, dt);
    const hy =
        8.55 - this.sq - mv * 0.28 + abs(sin(this.ph * TAU)) * 0.22 * mv + (this.st === 'stun' ? abs(sin(this.t * 11)) * 0.9 : 0),
      hx = v3(this.p.x, hy, this.p.z).addScaledVector(f, -bd * 1.1);
    const stp = (i) => {
      const u = (this.ph + i * 0.5) % 1;
      let z,
        y = 0,
        pt = 0;
      if (u < 0.5) z = S * (1 - 4 * u);
      else {
        const w = (u - 0.5) * 2;
        z = S * (-1 + 2 * w * w * (3 - 2 * w));
        y = sin(w * PI) * lerp(0.7, 2.3, clamp(this.sp / 13, 0, 1));
        pt = (w < 0.5 ? 0.7 : -0.4) * sin(w * PI);
      }
      return [z * mv, y * mv, pt * mv, u];
    };
    for (let i = 0; i < 2; i++) {
      const sd = i ? -1 : 1,
        [z, y0, pt, u] = stp(i);
      let y = y0;
      if (this.st === 'stun' && i === 1) y = 3.4;
      const a = v3(this.p.x, 0.25 + y, this.p.z)
          .addScaledVector(r, sd * (0.95 + bd * 0.3))
          .addScaledVector(f, z + (i ? bd * 0.6 : -bd * 0.6)),
        F = this.ft[i],
        w0 = (pv + i * 0.5) % 1;
      F.position.copy(a);
      F.position.y -= 0.25;
      F.rotation.set(pt, this.yaw - sd * -0.08, 0, 'YXZ');
      const ank = a
          .clone()
          .add(v3(0, 0.55, 0))
          .addScaledVector(f, -0.4),
        hip = hx.clone().addScaledVector(r, sd * 0.92),
        kn = ik2(hip, ank, this.L1, this.L2, f.clone().addScaledVector(r, sd * 0.25));
      aimLimb(this.th[i], hip, kn, this.L1);
      aimLimb(this.sh[i], kn, ank, this.L2);
      // 小腿肚朝後
      this.sh[i].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), this.yaw));
      this.th[i].quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), this.yaw));
      if (mv > 0.2 && w0 > 0.5 && u < 0.5) this.stomp(i, F.position, f, r, G);
      F.userData.s.visible = !(i === 1 && (this.armed > 0.3 || this.slip.visible || this.fly.visible));
    }
    const qy = new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), this.yaw + sin(this.ph * TAU) * 0.09 * mv),
      qb = new THREE.Quaternion().setFromAxisAngle(v3(1, 0, 0), this.bend);
    this.torso.position.copy(hx);
    this.torso.quaternion.copy(qy).multiply(qb);
    this.torso.updateMatrixWorld();
    // 頭部看向目標
    const nk = this.torso.localToWorld(v3(0, 5.75, 0.1)),
      lk = v3().subVectors(this.look, nk),
      ly = clamp(wrapPi(atan2(lk.x, lk.z) - this.yaw), -1.2, 1.2),
      lp = clamp(atan2(-(lk.y - 1.5), hypot(lk.x, lk.z)), -1, 1.15);
    this.hy_ = damp(this.hy_ || 0, ly, 9, dt);
    this.hp_ = damp(this.hp_ || 0, lp, 9, dt);
    this.head.position.copy(nk);
    this.head.rotation.set(
      max(this.hp_ * 0.8, this.bend * 0.3),
      this.yaw + this.hy_,
      sin(T * 1.3) * 0.03 + (this.st === 'panic' ? sin(this.t * 25) * 0.12 : 0),
      'YXZ',
    );
    this.head.updateMatrixWorld();
    this.scream = max(0, this.scream - dt * 0.7);
    const an = this.st === 'hunt' ? 1 : 0,
      sc = this.st === 'panic' || this.st === 'stun' ? 1 : this.scream;
    this.eyes.forEach((e, i) => {
      const o = 1 + sc * 0.3;
      e.scale.setScalar(o);
      e.userData.p.position.set(clamp(this.hy_ * -0.1, -0.1, 0.1) * -1, -clamp(this.hp_, -0.6, 0.6) * 0.22, 0.26);
      e.userData.p.scale.setScalar(sc ? 0.62 : 1);
      e.userData.l.rotation.x = sc ? -0.9 : an ? -0.1 : -0.32 + (sin(T * 0.9) > 0.985 ? 1.1 : 0);
    });
    this.brow.forEach((b, i) => {
      b.rotation.z = (i ? 1 : -1) * (sc ? -0.35 : an ? 0.42 : 0);
      b.position.y = 2.2 + sc * 0.32 - an * 0.1;
    });
    const talk = G.talkT > 0 ? 0.3 + 0.3 * abs(sin(T * 17)) : 0;
    this.mouth.scale.set(1 + sc * 0.25, max(0.14, sc * 1.5 + sin(T * 40) * 0.06 * sc, talk, an * 0.32), 1);
    // 手臂
    const sh = [1, -1].map((s) => this.torso.localToWorld(v3(s * -1.95, 4.45, 0))),
      a = this.atk;
    let rh, rq, lh;
    const up = v3(0, 1, 0),
      swing = sin(this.ph * TAU) * 2.1 * mv;
    const side = [r.clone().multiplyScalar(-1), r.clone()]; // 0:右手 1:左手（以人物朝向為準）
    if (this.st === 'panic') {
      rh = sh[0]
        .clone()
        .add(v3(sin(this.t * 21) * 1.3, 4.3 + sin(this.t * 26) * 0.7, 0))
        .addScaledVector(side[0], 1.8);
      lh = sh[1]
        .clone()
        .add(v3(cos(this.t * 23) * 1.3, 4.3 + cos(this.t * 27) * 0.7, 0))
        .addScaledVector(side[1], 1.8);
    } else {
      const rest = (i) =>
        sh[i]
          .clone()
          .add(v3(0, -5.1, 0))
          .addScaledVector(side[i], 0.7)
          .addScaledVector(f, (i ? 1 : -1) * swing + 0.5 + bd * 1.2);
      rh = rest(0);
      lh = rest(1);
      const up1 = sh[0]
        .clone()
        .add(v3(0, 2.1 + sin(T * 9) * 0.15, 0))
        .addScaledVector(side[0], 1.7)
        .addScaledVector(f, 1.2);
      rh.lerp(up1, this.armed);
    }
    const S1 = this.slip;
    if (this.armed > 0.3 && this.st === 'hunt' && !(a && a.k === 'toss' && a.hit)) S1.visible = true;
    else if (!a) S1.visible = false;
    if (S1.visible) {
      const zr = f
          .clone()
          .multiplyScalar(0.35)
          .add(v3(0, 0.95, 0))
          .normalize(),
        yr = v3().crossVectors(zr, v3().crossVectors(up, f)).normalize().negate();
      const bas = (z, y) =>
        new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(v3().crossVectors(y, z).normalize(), y, z));
      if (yr.dot(f) > 0) yr.negate();
      let q = bas(zr, yr),
        c = rh.clone().addScaledVector(zr, 1.15);
      if (a && a.k === 'slam') {
        const T0 = a.T,
          w = sstep(0, 0.5, a.t / T0),
          top_ = sh[0]
            .clone()
            .add(v3(0, 4.6, 0))
            .addScaledVector(f, -1.6),
          zt = v3(0, 0.72, 0).addScaledVector(f, -0.7).normalize(),
          qt = bas(zt, v3(0, -0.7, 0).addScaledVector(f, -0.72).normalize());
        c.lerp(top_.clone().addScaledVector(zt, 1.1), w);
        q.slerp(qt, w);
        const s = clamp((a.t - T0) / 0.1, 0, 1),
          e = clamp((a.t - T0 - 0.34) / 0.28, 0, 1),
          k = s * s * (1 - e * e * (3 - 2 * e));
        if (k > 0) {
          const qi = bas(a.f, a.n),
            gi = a.g.clone().addScaledVector(a.n, 0.3),
            mid = gi.clone().addScaledVector(a.n, 5).addScaledVector(a.f, -1.5);
          const p1 = c.clone().lerp(mid, k),
            p2 = mid.lerp(gi, k);
          c.copy(p1.lerp(p2, k));
          q.slerp(qi, sqrt(k));
        }
      }
      if (a && a.k === 'toss') {
        const w = clamp(a.t / a.T, 0, 1);
        c.add(v3(0, 1.8 * w, 0)).addScaledVector(f, -2.6 * w * w + (w >= 1 ? 6 : 0));
      }
      S1.position.copy(c);
      S1.quaternion.copy(q);
      rh = v3(0, 0.05, -1.1).applyQuaternion(q).add(c);
    }
    this.can.visible = !!(a && a.k === 'spray');
    if (this.can.visible) {
      const dir = v3().subVectors(a.g, sh[1]).normalize();
      lh = sh[1].clone().addScaledVector(dir, 4.9);
      this.can.position.copy(lh).add(v3(0, 0.4, 0));
      this.can.rotation.set(0.35, this.yaw, 0, 'YXZ');
    }
    this.tissue.visible = this.st === 'inspect';
    if (this.tissue.visible) {
      const k = sstep(0.4, 3.1, this.ins),
        g0 = sh[0]
          .clone()
          .add(v3(0, -2, 0))
          .addScaledVector(f, 3),
        g1 = P.pos.clone().addScaledVector(P.n, 0.35 + (1 - k) * 3.5);
      rh = g0.lerp(g1, sstep(0, 0.35, this.ins / 3.2));
      this.tissue.position.copy(rh).add(v3(0, -0.15, 0));
      rh.y += 0.3;
    }
    [rh, lh].forEach((h, i) => {
      const el = ik2(
        sh[i],
        h,
        this.A1,
        this.A2,
        side[i]
          .clone()
          .addScaledVector(f, -0.7)
          .add(v3(0, -0.6, 0)),
      );
      const wr = v3().subVectors(h, el).normalize();
      aimLimb(this.ua[i], sh[i], el, this.A1);
      aimLimb(this.fa[i], el, h, this.A2);
      this.ha[i].position.copy(h);
      this.ha[i].quaternion.setFromUnitVectors(v3(0, 0, 1), wr);
    });
  }
  stomp(i, p, f, r, G) {
    Snd.step(p, clamp(this.sp / 9, 0.5, 1.3));
    const P = G.player,
      d = v3().subVectors(P.pos, p),
      D = hypot(d.x, d.z);
    G.shake(clamp(0.5 - D * 0.035, 0, 0.45) * clamp(this.sp / 8, 0.5, 1.2));
    if (D < 26) Fx.burst(p.clone().add(v3(0, 0.1, 0)), v3(0, 1, 0), 5, '#a89a84', 2.5);
    if (!P.dead && !P.air && P.pos.y < 1.2 && abs(d.dot(r)) < 0.75 && abs(d.dot(f) - 0.35) < 1.65) {
      G.hurt(2, 'stomp', v3(0, 1, 0));
      if (!P.dead) P.launch(v3(d.x * 3 + rr(-6, 6), 11, d.z * 3 + rr(-6, 6)));
    }
    if (this.st === 'hunt' && !this.atk && i === 1)
      for (const b of W.bricks)
        if (hypot(b.x - p.x, b.z - p.z) < 2.3) {
          this.st = 'stun';
          this.stun = 3;
          this.t = 0;
          this.sp = 0;
          this.scream = 1;
          Snd.scream(0.7);
          G.say(pick(SAY.brick));
          G.onBrick();
        }
  }
}

/* ============================ 貓 ============================ */
const CatNav = Object.create(Nav); // 貓比屋主矮，可以走桌子底下
class Cat {
  constructor() {
    this.home = v3(-27.4, 0, 3.2);
    this.yaw0 = PI / 2 - 0.05;
    this.p = this.home.clone();
    const g = (this.g = new THREE.Group()),
      T = (this.T = new THREE.Group()),
      bed = new THREE.Group();
    bed.position.copy(this.home);
    bed.rotation.y = this.yaw0;
    g.add(T);
    Gfx.scene.add(g, bed);
    const lite = { cast: !Gfx.mobile }, // 手機上小零件不投影，省繪圖量
      mk = (fn, par = T, opt) => {
        const k = new Kit(),
          o = new THREE.Group();
        fn(k);
        k.build(o, opt);
        par.add(o);
        return o;
      },
      o = '#fff',
      w = '#fbeedb';
    mk((k) => {
      k.add('cloth', Geo.torus(3.1, 0.75, 14, 44), { p: [0, 0.6, 0], r: [PI / 2, 0, 0], s: [1, 1.12, 1], c: '#6c7f94' });
      k.add('cloth', Geo.cyl(3.1, 3.1, 0.4, 36), { s: [1, 1, 1.12], c: '#e4dac6' });
    }, bed);
    Sdf.cyl(this.p.x, 0.6, this.p.z, 3.7, 1.2, { r: 0.5 });
    // 睡著時身體是可以爬的；起來走動就關掉
    this.pr = Sdf.box(this.p.x, 2.2, this.p.z, 4.6, 2.6, 3.4, { r: 1.1, tag: 'cat' });
    this.body = mk((k) => {
      k.add('tabby', Geo.sph(1.95, 34, 24), { p: [0, 1.75, -0.55], s: [0.95, 0.82, 1.32], c: o });
      k.add('tabby', Geo.sph(1.45, 28, 20), { p: [0, 1.85, 1.1], s: [1, 0.95, 1], c: o });
      k.add('matte', Geo.sph(1.1, 24, 16), { p: [0, 1.55, 1.75], s: [0.9, 0.9, 0.75], c: w });
      for (const s of [-1, 1]) {
        k.add('tabby', Geo.sph(1, 20, 14), { p: [s * 1.25, 1.1, -1.3], s: [0.7, 0.9, 1.25], c: o });
      }
      // 紅項圈和鈴鐺
      k.add('cloth', Geo.torus(1.13, 0.13, 10, 36), { p: [0, 2.35, 1.72], r: [PI / 2 + 0.75, 0, 0], c: '#c01f2b' });
      k.add('chrome', Geo.sph(0.27, 16, 12), { p: [0, 1.62, 2.66], c: '#ffc13d' });
    });
    this.tail = mk((k) =>
      k.add(
        'tabby',
        Geo.tube(
          [
            [0, 1.1, -2.7],
            [1.5, 0.9, -2.9],
            [2.5, 0.85, -1.5],
            [2.4, 0.85, 0.2],
            [1.8, 0.9, 1.4],
          ],
          0.36,
          30,
          12,
        ),
        { c: o },
      ),
    );
    // 站起來時的尾巴：一節一節可以甩
    this.tl = [];
    let par = T;
    for (let i = 0; i < 7; i++) {
      const s = mk((k) => k.add('tabby', Geo.limb(0.37 - i * 0.025, 0.345 - i * 0.025, 0.66, 14), { c: o }), par, lite);
      s.position.set(0, i ? -0.66 : 2.1, i ? 0 : -2.75);
      this.tl.push(s);
      par = s;
    }
    this.head = mk((k) => {
      k.add('tabby', Geo.sph(1.35, 34, 24), { s: [1.08, 0.92, 0.96], c: o });
      for (const s of [-1, 1]) {
        k.add('tabby', new THREE.ConeGeometry(0.55, 1.05, 20), {
          p: [s * 0.82, 1.16, -0.1],
          r: [-0.1, 0, -s * 0.38],
          s: [1, 1, 0.5],
          c: o,
        });
        k.add('matte', new THREE.ConeGeometry(0.34, 0.75, 16), {
          p: [s * 0.8, 1.12, 0.1],
          r: [-0.1, 0, -s * 0.38],
          s: [1, 1, 0.4],
          c: '#e9a694',
        });
        k.add('matte', Geo.sph(0.42, 18, 12), { p: [s * 0.3, -0.35, 1.1], s: [1, 0.82, 0.8], c: w });
        for (let i = 0; i < 3; i++)
          k.add('matte', Geo.cyl(0.012, 0.02, 1.9, 5), {
            p: [s * 0.45, -0.3 - i * 0.1, 1.25],
            r: [0, -s * 0.45, -s * (PI / 2 - 0.12 + i * 0.14)],
            c: '#fff',
          });
      }
      k.add('matte', Geo.sph(0.26, 14, 10), { p: [0, -0.58, 1.05], c: w });
      k.add('gloss', Geo.sph(0.16, 14, 10), { p: [0, -0.08, 1.34], s: [1.25, 0.8, 0.7], c: '#d9776f' });
    });
    this.eyeM = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 2.6, 0.5) });
    this.lid = Gfx.mat({ color: '#c77d33', vertexColors: false, roughness: 0.85 });
    this.eyes = [-1, 1].map((s) => {
      const e = new THREE.Group(),
        b = new THREE.Mesh(Geo.sph(0.33, 20, 14), this.eyeM),
        p = new THREE.Mesh(Geo.sph(0.31, 14, 10), new THREE.MeshBasicMaterial({ color: 0x050505 }));
      p.scale.set(0.28, 0.85, 0.3);
      p.position.z = 0.26;
      b.scale.z = 0.75;
      const l1 = new THREE.Mesh(new THREE.SphereGeometry(0.37, 20, 10, 0, TAU, 0, PI / 2), this.lid),
        l2 = l1.clone();
      l1.scale.z = l2.scale.z = 0.85;
      e.add(b, p, l1, l2);
      e.position.set(s * 0.52, 0.2, 1.02);
      e.userData = { l1, l2, p };
      this.head.add(e);
      return e;
    });
    // 揮拍用的前腳
    this.paw = mk((k) => {
      k.add('tabby', Geo.limb(0.55, 0.62, 1, 18), { c: o });
      k.add('matte', Geo.sph(0.72, 22, 16), { p: [0, -1, 0.12], s: [1, 0.62, 1.18], c: w });
      for (let i = 0; i < 3; i++)
        k.add('gloss', new THREE.ConeGeometry(0.05, 0.32, 6), { p: [-0.35 + i * 0.35, -1.15, 0.9], r: [1.9, 0, 0], c: '#fff' });
    }, Gfx.scene);
    this.arm = mk((k) => k.add('tabby', Geo.limb(0.62, 0.55, 1, 16), { c: o }), Gfx.scene);
    this.paw2 = mk((k) => k.add('matte', Geo.sph(0.62, 20, 14), { p: [0, 0.5, 0], s: [1, 0.75, 1.4], c: w }));
    this.paw2.position.set(-0.75, 0.3, 2.9);
    // 走路的四條腿，順序：左前、右前、左後、右後
    this.legs = [
      [-0.85, 1.25, 1.5, 0.25, 0],
      [0.85, 1.25, 1.5, 0.75, 0.12],
      [-1.05, 1.05, -1.6, 0, 0.5],
      [1.05, 1.05, -1.6, 0.5, 0.62],
    ].map(([x, y, z, a, b], i) => ({
      hip: v3(x, y, z),
      a,
      b,
      hind: i > 1,
      f: v3(),
      U: mk((k) => k.add('tabby', Geo.limb(i > 1 ? 0.62 : 0.52, 0.42, 1.32, 16), { c: o }), Gfx.scene),
      L: mk((k) => k.add('tabby', Geo.limb(0.42, 0.36, 1.32, 14), { c: o }), Gfx.scene, lite),
      P: mk((k) => k.add('matte', Geo.sph(0.5, 18, 12), { s: [1, 0.64, 1.3], c: w }), Gfx.scene, lite),
    }));
    this.reset();
  }
  reset() {
    Object.assign(this, {
      al: 0,
      open: 0,
      st: 'sleep',
      t: 0,
      atk: null,
      mad: 0,
      det: 0,
      lost: 0,
      hits: 0,
      rest: 0,
      nap: null,
      out: 0,
      sp: 0,
      ph: 0,
      lift: 0,
      pit: 0,
      air: 0,
      path: [],
      rp: 0,
      low: false,
      vis: false,
      yaw: this.yaw0,
      hop: null,
      solid: 0,
      rec: 0,
    });
    this.p.copy(this.home);
    this.lk = v3();
    this.pr.off = false;
  }
  get up() {
    return this.st !== 'sleep' && this.st !== 'awake';
  }
  get hunting() {
    return ['chase', 'crouch', 'pounce', 'recover', 'swipe_', 'watch'].includes(this.st);
  }
  set(s) {
    this.st = s;
    this.t = 0;
    if (s === 'idle') this.wait = rr(1.2, 2.6);
  }
  goto(x, z) {
    this.path = CatNav.path(this.p.x, this.p.z, x, z);
    return this.path.length;
  }
  // 沿路徑走，走完回傳 true
  walk(dt, sp, stop = 0.6) {
    if (!this.path.length) {
      this.sp = damp(this.sp, 0, 10, dt);
      return true;
    }
    const p = this.p,
      [tx, tz] = this.path[0],
      L = hypot(tx - p.x, tz - p.z);
    if (L < (this.path.length > 1 ? 1 : stop)) {
      this.path.shift();
      return !this.path.length;
    }
    const e = this.face(dt, tx, tz, 3.5 + sp * 0.35);
    this.sp = damp(this.sp, sp * clamp(1.15 - abs(e) * 0.8, 0.12, 1), 8, dt);
    const D = this.sp * dt;
    let x = p.x + sin(this.yaw) * D,
      z = p.z + cos(this.yaw) * D;
    const c = CatNav.cell(x, z);
    if (CatNav.g[c[0] + c[1] * CatNav.X]) {
      x = p.x + ((tx - p.x) / L) * D;
      z = p.z + ((tz - p.z) / L) * D;
    }
    p.x = x;
    p.z = z;
    return false;
  }
  face(dt, x, z, w = 6) {
    const e = wrapPi(atan2(x - this.p.x, z - this.p.z) - this.yaw);
    this.yaw += clamp(e, -w * dt, w * dt);
    return e;
  }
  leap(x, z, T, h, next) {
    this.hop = { a: this.p.clone(), b: v3(x, 0, z), T, h, next };
    this.set('hopping');
  }
  // 挑一個地方逛：多半往蟑螂附近晃
  roam(G, far) {
    const P = G.player.pos;
    for (let i = 0; i < 12; i++) {
      const a = R() * TAU,
        r = rr(3, 13),
        n = !far && R() < 0.6,
        c = CatNav.free(...(n ? [P.x + sin(a) * r, P.z + cos(a) * r] : [rr(-24, 28), rr(-14, 19)])),
        x = c[0] - 32.5,
        z = c[1] - 22.5;
      if (far && hypot(x - far.x, z - far.z) < 14) continue;
      if (hypot(x - this.p.x, z - this.p.z) > 5 && this.goto(x, z)) return;
    }
  }
  // 貓看的是會動的東西
  see(dt, G) {
    const P = G.player,
      D = G.diff,
      mv = P.fake || P.stuck > 0 ? 0 : P.air ? 1.3 : P.speed > 12 ? 1.4 : P.speed > 1 ? 0.75 : 0,
      d = hypot(P.pos.x - this.p.x, P.pos.z - this.p.z);
    this.d = d;
    this.mv = mv;
    if ((this.vk = (this.vk || 0) - dt) < 0) {
      this.vk = 0.12;
      const e = this.head.getWorldPosition(v3()),
        a = abs(wrapPi(atan2(P.pos.x - this.p.x, P.pos.z - this.p.z) - this.yaw - this.hy)),
        t = P.pos.clone().addScaledVector(P.n, 0.25);
      this.vis = d < D.csee * 1.3 && a < (this.hunting ? 2 : 1.15) && Sdf.sees(e, t, 0.7);
      this.low = P.pos.y < 3 && !P.air && Sdf.ray(t, v3(0, 1, 0), 3.4) < 3.3;
      this.safe = hypot(P.pos.x - W.nest.x, P.pos.z - W.nest.z) < 3.3 && P.pos.y < 1.4;
    }
    const hear = (mv > 1 && d < 9) || (this.hunting && mv > 0 && d < 6.5);
    if (this.vis || hear) this.lk.copy(P.pos);
    if (this.hunting) {
      const seen = (this.vis || hear) && mv > 0 && !this.safe;
      this.lost = seen ? max(0, this.lost - dt * 2) : this.lost + dt * (this.safe ? 2 : P.fake ? 1.4 : this.vis ? 0.7 : 1);
    } else {
      const g = this.rest > 0 || this.safe ? 0 : (this.vis ? mv * sstep(D.csee, 4, d) * 2 : 0) + (hear ? 0.5 : 0);
      this.det = clamp(this.det + dt * (g > 0.05 ? g : -0.35), 0, 1);
    }
  }
  spot(G) {
    this.det = 1;
    this.lost = this.hits = this.rp = this.mws = 0;
    this.path = [];
    this.set('chase');
    Snd.meow();
    G.onCat();
  }
  lose(G, why) {
    this.det = 0;
    this.rest = G.diff.crest * (why === 'tired' ? 1 : 0.4);
    this.path = [];
    this.set('idle');
    G.offCat(why);
  }
  update(dt, G) {
    const P = G.player,
      D = G.diff,
      t = G.time,
      live = G.on && !P.dead,
      H = G.human;
    this.t += dt;
    this.rest -= dt;
    this.nap ??= D.cnap;
    if (this.st === 'sleep' || this.st === 'awake') this.bed(dt, G, live);
    else {
      this.see(dt, G);
      this.out += dt;
      const calm = !(H.active && G.night === 0); // 第一晚屋主在場時，貓只看戲
      if (!live && this.hunting && !this.atk && this.st !== 'pounce') this.set('idle');
      // 掃地機器人是天敵
      const B = G.robot;
      if (
        B.st === 'run' &&
        hypot(B.p.x - this.p.x, B.p.z - this.p.z) < 5.2 &&
        !this.atk &&
        ['prowl', 'idle', 'chase', 'watch', 'back'].includes(this.st)
      ) {
        const h = this.hunting;
        this.det = 0;
        this.rest = 5;
        Snd.hiss();
        this.roam(G, B.p);
        this.set('flee');
        if (h) {
          G.offCat('');
          G.pop('機器人把貓嚇跑了', 15, 'gold');
        }
      }
      // 別擋屋主的路
      if (H.active && hypot(H.p.x - this.p.x, H.p.z - this.p.z) < 4.5 && ['prowl', 'idle', 'back'].includes(this.st)) {
        this.roam(G, H.p);
        this.set('flee');
      }
      if (live && calm && this.det >= 1 && (this.st === 'prowl' || this.st === 'idle' || this.st === 'back')) this.spot(G);
      if (this.hunting && !this.atk && live && this.lost > D.cgiv && this.st !== 'pounce') this.lose(G, P.fake ? 'fake' : 'lost');
      this[this.st](dt, G, live);
    }
    this.pose(dt, G, t);
  }
  /* ---- 在床上 ---- */
  bed(dt, G, live) {
    const P = G.player,
      D = G.diff,
      d = P.pos.distanceTo(v3(this.p.x + 3, 0, this.p.z)),
      mv = P.fake ? 0 : P.air ? 1.4 : P.speed > 12 ? 1.5 : P.speed > 1 ? 0.55 : 0;
    if (d < 12 && live) this.al += dt * (mv * sstep(12, 3, d) * 1.15 * D.cat - 0.16);
    else this.al -= dt * 0.25;
    this.al = clamp(this.al, 0, 1.2);
    if (this.atk) return this.swipe(dt, G);
    if (this.st === 'sleep') {
      if (this.al >= 1) {
        this.set('awake');
        this.grace = 0.55;
        Snd.meow();
        G.tip('貓醒了！停下來別動！', 2.4);
      } else if (live && (this.nap -= dt) < 0 && !G.human.active) {
        this.rise(false);
        if (!G.tut.cat) {
          G.tut.cat = 1;
          G.tip('貓起床散步了。聽到鈴鐺聲就小心', 4);
        }
      } else if (G.on && R() < dt * 0.35 && d < 25) Snd.purr(d);
      return;
    }
    this.grace -= dt;
    if (mv > 0 && d < 9.5 && this.grace < 0 && live) {
      this.mad += dt;
      if (this.mad > 0.12) {
        this.mad = 0;
        if (d < 4.5) {
          this.atk = { t: 0, g: P.pos.clone(), reach: 5.5 };
          Snd.hiss();
        } else this.rise(true);
      }
    } else this.mad = 0;
    if (this.st === 'awake' && this.t > 3.2 && (mv === 0 || d > 11)) {
      this.set('sleep');
      this.al = d > 11 ? 0 : 0.35;
      G.catSleep(d < 9);
    }
  }
  rise(mad) {
    this.pr.off = true;
    this.out = 0;
    this.det = mad ? 1 : 0;
    this.set('stretch');
    if (mad) this.t = 0.5;
  }
  stretch(dt) {
    if (this.t < 1.1) return;
    const [i, j] = CatNav.free(this.home.x + 5.2, this.home.z);
    this.leap(i - 32.5, j - 22.5, 0.5, 1.6, 'idle');
  }
  arc(k) {
    const h = this.hop;
    this.p.lerpVectors(h.a, h.b, k);
    this.air = sin(k * PI) * h.h;
  }
  hopping() {
    const k = min(1, this.t / this.hop.T);
    this.arc(k);
    if (k < 1) return;
    this.air = 0;
    this.set(this.hop.next);
  }
  /* ---- 走動 ---- */
  idle(dt, G) {
    this.sp = damp(this.sp, 0, 8, dt);
    if (this.t < this.wait || this.det > 0.3) return;
    if (this.out > G.diff.cprowl) return this.goHome();
    this.roam(G);
    this.set('prowl');
  }
  prowl(dt, G) {
    if (this.walk(dt, G.diff.cwalk * (this.det > 0.3 ? 0.45 : 1))) this.set('idle');
    if (this.t > 14) this.set('idle');
    if (this.out > G.diff.cprowl && this.det < 0.3) this.goHome();
  }
  goHome() {
    this.goto(this.home.x + 5.2, this.home.z);
    this.set('back');
  }
  back(dt, G) {
    if (!this.walk(dt, G.diff.cwalk * 1.2)) return;
    if (this.t > 1 && abs(this.face(dt, this.home.x, this.home.z)) < 0.2) this.leap(this.home.x, this.home.z, 0.55, 2, 'curl');
  }
  curl(dt, G) {
    // 轉一圈再躺下
    const e = wrapPi(this.yaw0 - this.yaw);
    this.yaw += clamp(e, -5 * dt, 5 * dt);
    if (this.t > 0.9 && abs(e) < 0.02) {
      this.yaw = this.yaw0;
      this.p.copy(this.home);
      this.set('sleep');
      this.nap = G.diff.cnap * 0.6;
      this.al = 0;
      this.solid = 1;
    }
  }
  flee(dt, G) {
    if (this.walk(dt, G.diff.crun) || this.t > 4) this.set('idle');
  }
  /* ---- 狩獵 ---- */
  chase(dt, G) {
    const P = G.player,
      D = G.diff,
      y = P.pos.y,
      d = this.d,
      tx = this.lk.x,
      tz = this.lk.z,
      a = abs(wrapPi(atan2(tx - this.p.x, tz - this.p.z) - this.yaw));
    if (!P.air && !this.safe && this.lost < 0.6) {
      const c = CatNav.free(P.pos.x, P.pos.z),
        open = hypot(c[0] - 32.5 - P.pos.x, c[1] - 22.5 - P.pos.z) < 1.6;
      if (y < 2.2 && !this.low && open && d > 3.4 && d < 8.2 && this.vis) {
        if (a < 0.3 && CatNav.clear([this.p.x, this.p.z], [c[0] - 32.5, c[1] - 22.5])) return this.prep(G, 'pounce');
      } else if (y < 9.2) {
        // 伸手撈得到嗎
        const s = clamp(y - 1, 1.4, 5.4),
          r = hypot(d - 1.6, y - s);
        if (r < 4.2 && d < 5.6) {
          if (a < 0.4) return this.prep(G, 'swipe');
          this.sp = damp(this.sp, 0, 10, dt);
          this.face(dt, tx, tz, 7);
          return;
        }
      }
    }
    if ((this.rp -= dt) < 0) {
      this.rp = 0.35;
      this.goto(tx, tz);
    }
    if (this.walk(dt, D.crun * (d < 9 ? 1 : 0.8), 0.5)) {
      this.face(dt, tx, tz, 6);
      if (this.t > 0.6 && !P.air && !this.path.length && y > 3) this.set('watch');
    }
  }
  prep(G, m) {
    this.mode = m;
    this.set('crouch');
    this.path = [];
  }
  // 蹲低、扭屁股：給玩家的預告
  crouch(dt, G) {
    const P = G.player,
      D = G.diff,
      T = this.mode === 'pounce' ? D.ct : D.ct * 0.35;
    this.sp = damp(this.sp, 0, 14, dt);
    if (this.t < T - 0.12) {
      this.tg = v3()
        .copy(P.pos)
        .addScaledVector(P.vel, this.mode === 'pounce' ? 0.52 * D.clead : 0);
      this.face(dt, this.tg.x, this.tg.z, 8);
    }
    if (this.t < T) return;
    if (this.mode === 'swipe') {
      this.atk = { t: 0, g: P.pos.clone(), reach: 4.4 };
      this.set('swipe_');
      Snd.hiss();
      return;
    }
    const f = v3(sin(this.yaw), 0, cos(this.yaw)),
      L = clamp(hypot(this.tg.x - this.p.x, this.tg.z - this.p.z), 2.6, 9);
    this.tg.copy(this.p).addScaledVector(f, L).setY(0.2);
    this.hop = { a: this.p.clone(), b: this.p.clone().addScaledVector(f, L - 2.5), T: 0.4, h: 1.5 + L * 0.16 };
    const c = CatNav.free(this.hop.b.x, this.hop.b.z);
    if (hypot(c[0] - 32.5 - this.hop.b.x, c[1] - 22.5 - this.hop.b.z) > 0.8) this.hop.b.set(c[0] - 32.5, 0, c[1] - 22.5);
    this.set('pounce');
    Snd.leap(this.p);
  }
  pounce(dt, G) {
    const h = this.hop,
      P = G.player,
      k = min(1, this.t / h.T);
    this.arc(k);
    if (k < 1) return;
    this.air = 0;
    this.sp = 0;
    Snd.slap(this.tg, 0.7);
    G.shake(0.45);
    Fx.burst(this.tg, v3(0, 1, 0), 12, '#b8a992', 5);
    const d = P.pos.distanceTo(this.tg);
    this.struck(G, d, d < 1.55);
  }
  struck(G, d, hit) {
    const P = G.player;
    let r = 0.55 + G.diff.ct * 0.4;
    this.hits++;
    if (hit) {
      G.hurt(G.diff.chit, 'cat', v3(0, 1, 0));
      if (!P.dead) {
        const a = this.yaw + rr(-0.9, 0.9);
        P.launch(v3(sin(a) * 13, 10, cos(a) * 13));
      }
      r = 1.9;
    } else if (d < 3.6) G.nearMiss(d);
    this.rec = r;
    this.set('recover');
  }
  recover(dt, G) {
    this.sp = damp(this.sp, 0, 12, dt);
    if (this.t < this.rec) return;
    if (this.hits >= G.diff.cstam) this.lose(G, 'tired');
    else {
      this.rp = 0;
      this.set('chase');
    }
  }
  swipe_(dt, G) {
    this.sp = damp(this.sp, 0, 14, dt);
    this.swipe(dt, G);
  }
  // 抓不到就坐在下面叫，叫到屋主起床
  watch(dt, G) {
    const P = G.player;
    this.sp = damp(this.sp, 0, 10, dt);
    this.face(dt, P.pos.x, P.pos.z, 4);
    this.lost += dt * 0.45;
    if ((this.mw = (this.mw ?? 0.4) - dt) < 0) {
      this.mw = 2.4;
      if (++this.mws > 5) return this.lose(G, 'bored');
      Snd.meow();
      G.onMeow();
    }
    if (this.t > 0.8 && (P.pos.y < 8.5 || this.d > 6)) {
      this.rp = 0;
      this.set('chase');
    }
  }
  swipe(dt, G) {
    const a = this.atk,
      P = G.player,
      T = 0.5 / G.diff.cat,
      f = v3(sin(this.yaw), 0, cos(this.yaw)),
      s = this.T.localToWorld(v3(0.85, 1.3, 1.6)),
      h = s.clone().addScaledVector(f, 1.1);
    h.y = max(0.6, s.y - 0.6);
    a.t += dt;
    if (a.t < T - 0.2) a.g.lerp(P.pos, 1 - exp(-9 * dt));
    const g = a.g.clone(),
      dh = v3().subVectors(g, s),
      L = dh.length();
    if (L > a.reach) g.copy(s).addScaledVector(dh, a.reach / L);
    // 頭上有東西就貼地撈，沒有就舉高拍
    const low = this.low || a.g.y > 4,
      side = v3(f.z, 0, -f.x),
      upP = h
        .clone()
        .lerp(g, 0.5)
        .addScaledVector(side, low ? -1.6 : 0);
    upP.y = low ? max(0.6, g.y) : max(4.4, g.y + 3.5);
    let p;
    if (a.t < T) p = h.clone().lerp(upP, sstep(0, T * 0.8, a.t));
    else p = upP.clone().lerp(g, pow(clamp((a.t - T) / 0.08, 0, 1), 2));
    if (a.t > T + 0.4) p = g.clone().lerp(h, sstep(T + 0.4, T + 0.8, a.t));
    const v = v3().subVectors(p, s),
      len = v.length() || 1;
    v.multiplyScalar(1 / len);
    this.paw.quaternion.setFromUnitVectors(DOWN(), v);
    this.paw.position.copy(p).addScaledVector(v, -1);
    aimLimb(this.arm, s, this.paw.position, 1);
    if (!a.hit && a.t > T + 0.08) {
      a.hit = 1;
      Snd.slap(p, 0.5);
      G.shake(0.5);
      Fx.burst(p, v3(0, 1, 0), 10, '#b8a992', 4);
      const d = P.pos.distanceTo(p);
      a.d = d;
      if (d < 1.25) {
        G.hurt(this.up ? G.diff.chit : 2, 'cat', v3(0, 1, 0));
        a.got = 1;
        if (!P.dead) P.launch(v3(f.x * rr(5, 12) + rr(-5, 5), 10, f.z * rr(5, 12) + rr(-5, 5)));
      } else if (d < 3.2) G.nearMiss(d);
    }
    if (a.t > T + 0.85) {
      this.atk = null;
      if (this.up) {
        this.hits++;
        this.rec = a.got ? 1.4 : 0.35;
        this.set('recover');
      } else this.rise(true);
    }
  }
  /* ---- 姿勢 ---- */
  pose(dt, G, t) {
    const P = G.player,
      S = this.st,
      up = this.up,
      wig = S === 'crouch' && this.mode === 'pounce' ? sin(this.t * 30) * 0.09 : 0,
      jump = this.air > 0.05,
      high = this.atk && up ? clamp((this.atk.g.y - 2.5) / 6, 0, 1) : 0;
    // 高度與俯仰：站、蹲、坐、伸懶腰、撲、趴著牆搆
    let li = 1.5,
      pi = 0;
    if (!up || S === 'curl') li = 0;
    else if (S === 'stretch') {
      const k = sin(clamp(this.t / 1.1, 0, 1) * PI);
      li = 1.3 * sstep(0, 0.4, this.t) - k * 0.2;
      pi = k * 0.42;
    } else if (S === 'watch' || (S === 'idle' && this.t > 0.5)) {
      li = 0.45;
      pi = -0.4;
    } else if (S === 'crouch' || (S === 'swipe_' && !high)) {
      li = this.low ? 0.35 : 0.6;
      pi = 0.06;
    } else if (S === 'pounce' || S === 'hopping') {
      const k = this.t / this.hop.T;
      pi = lerp(-0.5, 0.45, clamp(k, 0, 1));
    }
    pi -= high * 1.1;
    this.lift = damp(this.lift, li, S === 'pounce' ? 20 : 8, dt);
    this.pit = damp(this.pit, pi, S === 'pounce' ? 22 : 8, dt);
    // 步伐
    const D = this.sp * dt,
      run = sstep(5, 8, this.sp),
      str = lerp(2.6, 5.6, run),
      p0 = this.ph;
    this.ph = (this.ph + D / str) % 1;
    if (this.ph < p0 || (p0 < 0.5 && this.ph >= 0.5)) if (this.sp > 0.6) Snd.bell(this.p, run);
    const gal = sin(this.ph * TAU) * 0.1 * run,
      br = sin(t * 1.5),
      th = this.pit + gal,
      py = 1.6,
      pz = -1.2;
    this.g.position.set(this.p.x, this.air + abs(sin(this.ph * TAU)) * 0.12 * min(1, this.sp / 4), this.p.z);
    this.g.rotation.set(0, this.yaw, 0);
    this.T.rotation.set(th, wig, wig * 0.5);
    this.T.position.set(wig * 1.4, this.lift + py - (py * cos(th) - pz * sin(th)), pz - (py * sin(th) + pz * cos(th)));
    if (this.solid && this.lift < 0.1) {
      // 躺好了才恢復可以爬的身體；蟑螂剛好在那裡就先等等
      if (P.pos.distanceTo(this.home) > 5 || P.air) {
        this.pr.off = false;
        this.solid = 0;
      }
    }
    this.open = damp(this.open, up || S === 'awake' ? 1 : this.al > 0.55 ? 0.22 : 0, 9, dt);
    this.body.scale.set(1 + br * 0.012, 1 + br * 0.022, 1);
    const st = this.lift > 0.3,
      k = clamp(this.lift / 1.2, 0, 1);
    this.tail.visible = this.paw2.visible = !st;
    this.tail.rotation.y = sin(t * 0.8) * 0.05 + (S === 'awake' ? sin(t * 6) * 0.07 : 0);
    // 尾巴：散步時翹高，狩獵時壓低只甩尾尖
    const lowT = S === 'crouch' || S === 'chase' || S === 'pounce' || S === 'swipe_',
      puff = S === 'flee' ? 1.5 : 1;
    this.tb = damp(this.tb ?? 1, lowT ? 0.1 : 1, 5, dt);
    this.tl.forEach((s, i) => {
      s.visible = st;
      s.rotation.x = i ? 0.17 * this.tb - 0.06 * (1 - this.tb) : PI / 2 + lerp(-0.15, 0.55, this.tb) - th;
      s.rotation.z = sin(t * (lowT ? 9 : 2.1) - i * 0.6) * (lowT ? 0.03 + i * 0.03 : 0.13);
      if (!i) s.scale.set(puff, 1, puff);
    });
    // 頭
    const hunt = this.hunting || this.det > 0.25 || S === 'awake' || (!up && this.open > 0.3),
      hb = lowT ? 2.65 : 3.2;
    this.head.position.set(
      0,
      damp(this.head.position.y, up ? hb : lerp(2.5, 3.2, this.open) + br * 0.03, 8, dt),
      lerp(2, 2.45, k),
    );
    const l = this.T.worldToLocal(P.pos.clone()).sub(this.head.position),
      scan = sin(t * 0.9 + 2) * 0.75 * (S === 'idle' ? 1 : 0.35),
      hy = hunt ? clamp(atan2(l.x, l.z), -1.1, 1.1) : up ? scan : 0,
      hp = hunt ? clamp(atan2(-l.y, hypot(l.x, l.z)), -0.95, 0.8) : up ? 0.18 - th * 0.8 : 0.42;
    this.hy = damp(this.hy || 0, hy, 6, dt);
    this.hp = damp(this.hp ?? 0.4, hp, 5, dt);
    this.head.rotation.set(this.hp, this.hy, sin(t * 0.5) * 0.03, 'YXZ');
    for (const e of this.eyes) {
      const a = (1 - this.open) * 1.5;
      e.userData.l1.rotation.x = a - PI / 2 + 0.05;
      e.userData.l2.rotation.x = PI - a + PI / 2 - 0.05;
      const w = lerp(0.7, 0.24, G.lampK || 0) * (S === 'crouch' ? 1.1 : 0.55);
      e.userData.p.scale.x = damp(e.userData.p.scale.x, w, 8, dt);
    }
    this.eyeM.color.setRGB(1.6, 2.6, 0.5).multiplyScalar(this.open * lerp(1.1, 0.4, G.lampK || 0) + 0.05);
    this.g.updateMatrixWorld(true);
    // 沒在揮拍時，床上的前腳擺好
    this.arm.visible = !!this.atk;
    this.paw.visible = !!this.atk || !st;
    if (!this.atk && !st) {
      const h = this.g.localToWorld(v3(0.75, 1.25, 2.6));
      this.paw.position.lerp(h, 1 - exp(-20 * dt));
      this.paw.rotation.set(-0.5, this.yaw, 0, 'YXZ');
      this.paw.scale.y = 1;
    }
    // 四條腿
    const duty = lerp(0.62, 0.42, run),
      A = (duty * str) / 2,
      mvk = min(1, this.sp / 1.2),
      fw = v3(sin(this.yaw), 0, cos(this.yaw));
    this.legs.forEach((L, i) => {
      const on = st && !(this.atk && i === 1);
      L.U.visible = L.L.visible = L.P.visible = on;
      if (!on) return;
      const hip = this.T.localToWorld(L.hip.clone()),
        s = i % 2 ? 1 : -1,
        f = v3();
      if (jump) f.copy(this.T.localToWorld(v3(s * 0.8, L.hind ? 0.1 : 0.3, L.hind ? -3.3 : 3.4)));
      else if (!L.hind && high > 0.05) f.copy(this.T.localToWorld(v3(s * 0.8, 0.2, 3.1)));
      else {
        const u = (this.ph + lerp(L.a, L.b, run)) % 1,
          sw = u > duty,
          q = sw ? (u - duty) / (1 - duty) : u / duty,
          z = (sw ? lerp(-A, A, q * q * (3 - 2 * q)) : lerp(A, -A, q)) * mvk;
        f.copy(
          this.g.localToWorld(
            v3(s * (L.hind ? 1 : 0.72), 0, (L.hind ? -1.5 : 1.75) + z + (S === 'stretch' && !L.hind ? 0.9 : 0)),
          ),
        );
        f.y = 0.36 + (sw ? sin(q * PI) * lerp(0.6, 1, run) * mvk : 0);
      }
      // 落腳點不要瞬移
      if (L.f.distanceTo(f) > 4) L.f.copy(f);
      L.f.lerp(f, 1 - exp(-32 * dt));
      const kn = ik2(hip, L.f, 1.32, 1.32, fw.clone().multiplyScalar(L.hind ? 1 : -1));
      aimLimb(L.U, hip, kn, 1.32);
      aimLimb(L.L, kn, L.f, 1.32);
      L.P.position.copy(L.f).addScaledVector(fw, 0.18);
      L.P.rotation.set(jump ? 0.6 : 0, this.yaw, 0, 'YXZ');
    });
  }
}

/* ============================ 掃地機器人 ============================ */
class Robot {
  constructor() {
    const k = new Kit(),
      g = (this.g = new THREE.Group());
    k.add(
      'gloss',
      Geo.lathe(
        [
          [0, 0.12],
          [1.62, 0.12],
          [1.72, 0.2],
          [1.72, 0.72],
          [1.6, 0.84],
          [0, 0.84],
        ],
        48,
      ),
      { c: '#eceae4' },
    );
    k.add(
      'rubber',
      Geo.lathe(
        [
          [1.73, 0.24],
          [1.78, 0.3],
          [1.78, 0.5],
          [1.73, 0.56],
        ],
        48,
      ),
      { c: '#2b2d31' },
    );
    k.add('gloss', Geo.cyl(0.5, 0.56, 0.22, 32), { p: [0, 0.84, -0.5], c: '#d9d6cd' });
    k.add('chrome', Geo.torus(0.5, 0.035, 8, 32), { p: [0, 1.05, -0.5], r: [PI / 2, 0, 0], c: '#e09c43' });
    for (const s of [-1, 1]) {
      k.add('rubber', Geo.cyl(0.3, 0.3, 0.3, 16), { p: [s * 1.1, 0.22, 0.15], r: [0, 0, PI / 2], c: '#1a1a1a' });
    }
    k.build(g);
    this.led = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.4, 3, 4) });
    const r = new THREE.Mesh(Geo.torus(0.95, 0.045, 8, 40), this.led);
    r.rotation.x = PI / 2;
    r.position.set(0, 0.86, -0.1);
    g.add(r);
    this.eye = [-1, 1].map((s) => {
      const m = new THREE.Mesh(Geo.rbox(0.34, 0.12, 0.06, 0.03), this.led);
      m.position.set(s * 0.5, 0.42, 1.72);
      m.rotation.y = s * 0.28;
      g.add(m);
      return m;
    });
    this.br = [-1, 1].map((s) => {
      const b = new THREE.Group(),
        q = new Kit();
      for (let i = 0; i < 3; i++)
        q.add('matte', Geo.rbox(0.05, 0.03, 0.95, 0.01, 1), {
          p: [sin((i * TAU) / 3) * 0.45, 0, cos((i * TAU) / 3) * 0.45],
          r: [0, (i * TAU) / 3, 0],
          c: '#333',
        });
      q.build(b);
      b.position.set(s * 1.15, 0.07, 1.2);
      g.add(b);
      return b;
    });
    Gfx.scene.add(g);
    K = new Kit();
    box('rubber', 30.8, 0, 16.4, 1.2, 1.5, 2.6, { c: '#e4e1d9' });
    K.build(W.root);
    this.pr = Sdf.cyl(29, 0.5, 16.4, 1.74, 0.74, { tag: 'dyn', r: 0.12 });
    this.reset();
  }
  reset() {
    this.p = v3(28.05, 0, 16.4);
    this.yaw = PI / 2;
    this.st = 'dock';
    this.t = 0;
    this.sp = 0;
    this.aim = null;
    this.d = v3();
    this.sync();
  }
  sync() {
    this.g.position.copy(this.p);
    this.g.rotation.y = this.yaw;
    Sdf.move(this.pr, this.p.x, 0.5, this.p.z);
  }
  room(x, z) {
    const l = Sdf.near(x, 0.5, z, 4).filter(
      (q) => q.tag !== 'dyn' && !(q.small && q.t !== 0) && q.tag !== 'floor' && q.tag !== 'ceil',
    );
    return min(Sdf.hard(l, x, 0.45, z), Sdf.hard(l, x, 0.95, z) + 0.05);
  }
  update(dt, G) {
    this.t += dt;
    const P = G.player,
      D = G.diff,
      o = this.p.clone();
    this.d.set(0, 0, 0);
    if (this.st === 'dock') {
      this.led.color.setRGB(0.25, 1.4, 1.8).multiplyScalar(0.5 + 0.5 * sin(G.time * 1.5));
      if (G.on && G.nightT > D.robot && this.t > (this.ran ? 34 : 0)) {
        this.st = 'run';
        this.t = 0;
        this.ran = 1;
        this.yaw = -PI / 2;
        Snd.beep();
        G.tip('掃地機器人啟動了。別站在它前面，但你可以爬到它背上。', 4.5);
      }
      this.sync();
      Snd.robot(0);
      return;
    }
    if (this.aim !== null) {
      const e = wrapPi(this.aim - this.yaw);
      this.yaw += clamp(e, -2.4 * dt, 2.4 * dt);
      this.sp = damp(this.sp, 0, 12, dt);
      if (abs(e) < 0.06) this.aim = null;
    } else {
      this.sp = damp(this.sp, D.rspd, 4, dt);
      this.yaw += sin(this.t * 0.6) * 0.1 * dt;
      const s = sin(this.yaw),
        c = cos(this.yaw),
        L = this.sp * dt,
        r0 = this.room(this.p.x, this.p.z),
        r1 = this.room(this.p.x + s * L, this.p.z + c * L);
      if (r1 > 1.82 || r1 > r0 + 1e-5) {
        this.p.x += s * L;
        this.p.z += c * L;
      } else {
        // 撞到就朝空曠的方向轉
        const e = 0.3,
          gx = this.room(this.p.x + e, this.p.z) - this.room(this.p.x - e, this.p.z),
          gz = this.room(this.p.x, this.p.z + e) - this.room(this.p.x, this.p.z - e);
        this.aim = atan2(gx, gz) + rr(-1.25, 1.25);
        if (P.pos.distanceTo(this.p) < 18) Snd.bump(this.p);
      }
    }
    if (this.t > 46) {
      this.st = 'dock';
      this.t = 0;
    }
    this.d.subVectors(this.p, o);
    this.sync();
    this.br.forEach((b, i) => {
      b.rotation.y += (i ? 1 : -1) * dt * 16;
    });
    const hot = P.pos.distanceTo(this.p) < 7;
    this.led.color.setRGB(...(hot ? [5, 0.5, 0.2] : [0.4, 3, 4]));
    const dist = P.pos.distanceTo(this.p);
    Snd.robot(clamp(1 - dist / 26, 0, 1));
    // 吸入判定
    if (!P.dead && !P.air && P.pos.y < 0.5 && dist < 2.55) {
      const dx = P.pos.x - this.p.x,
        dz = P.pos.z - this.p.z,
        a = (dx * sin(this.yaw) + dz * cos(this.yaw)) / (hypot(dx, dz) || 1);
      if (a > 0.45 && this.sp > 2) {
        G.hurt(2, 'robot', v3(0, 1, 0));
        if (!P.dead) P.launch(v3(dx * 4, 12, dz * 4));
      }
    }
    if (P.on === this.pr && !P.air) {
      G.ride += dt;
      if (G.ride > 3 && !G.rode) {
        G.rode = 1;
        G.pop('掃地機器人騎士', 30, 'gold');
      }
    }
  }
}

/* ============================ 小蟑螂 ============================ */
class Babies {
  constructor() {
    this.N = 70;
    this.m = new THREE.InstancedMesh(roachGeo(true), Mat.roachRun, this.N);
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    Gfx.scene.add(this.m);
    this.l = [];
    this.o = new THREE.Object3D();
    this.m.count = 0;
  }
  reset() {
    this.l = [];
    this.m.count = 0;
  }
  add(n) {
    for (let i = 0; i < n && this.l.length < this.N; i++)
      this.l.push({ x: -28 + rr(-1.6, 1.6), z: -18.6 + rr(-1, 1), a: R() * TAU, v: 0, t: R() * 2, s: 0, S: rr(0.16, 0.34) });
    this.m.count = this.l.length;
  }
  update(dt, G) {
    const o = this.o,
      lit = Lights.k > 0.5;
    this.l.forEach((b, i) => {
      b.s = damp(b.s, b.S, 3, dt);
      b.t -= dt;
      if (lit) {
        b.a = atan2(-(-28 - b.x), -(-18.6 - b.z)) + sin(G.time * 5 + i) * 0.4;
        b.v = hypot(-28 - b.x, -18.6 - b.z) > 2.6 ? 9 : 0;
      } else if (b.t < 0) {
        b.t = rr(0.3, 1.8);
        b.v = R() < 0.35 ? 0 : rr(2, 8);
        b.a += rr(-1.5, 1.5);
        if (hypot(b.x + 28, b.z + 18.6) > 26) b.a = atan2(b.x + 28, b.z + 18.6);
      }
      if (b.v) {
        const nx = b.x - sin(b.a) * b.v * dt,
          nz = b.z - cos(b.a) * b.v * dt;
        if (
          abs(nx) < 31.5 &&
          abs(nz) < 21.5 &&
          Sdf.hard(
            Sdf.near(nx, 0.12, nz, 0.6).filter((q) => q.tag !== 'floor'),
            nx,
            0.12,
            nz,
          ) >
            b.S * 0.35
        ) {
          b.x = nx;
          b.z = nz;
        } else b.a += PI * 0.6 + R();
      }
      o.position.set(b.x, 0, b.z);
      o.rotation.set(0, b.a, 0);
      o.scale.setScalar(b.s * 1.5);
      o.updateMatrix();
      this.m.setMatrixAt(i, o.matrix);
    });
    this.m.instanceMatrix.needsUpdate = true;
  }
}

/* ============================ 碎屑 ============================ */
class Crumbs {
  constructor() {
    this.N = 170;
    const g = Geo.lump(0.1, 0.13, 5, 2),
      c = new Float32Array(g.attributes.position.count * 3).fill(1);
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    this.m = new THREE.InstancedMesh(g, Gfx.mat({ roughness: 0.75 }), this.N);
    this.m.frustumCulled = false;
    this.m.castShadow = true;
    Gfx.scene.add(this.m);
    this.o = new THREE.Object3D();
    this.l = [];
    const P = new Float32Array(this.N * 3),
      k = new Float32Array(this.N);
    this.gp = new THREE.BufferGeometry();
    this.gp.setAttribute('position', new THREE.BufferAttribute(P, 3));
    this.gp.setAttribute('k', new THREE.BufferAttribute(k, 1));
    this.gm = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { t: Gfx.U.uTime, h: { value: 700 }, s: { value: 0 } },
      vertexShader:
        'attribute float k;uniform float t,h,s;varying float a;varying float g;void main(){vec4 v=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;float d=-v.z;g=step(1.5,k);a=step(.5,k)*(.3+.7*pow(.5+.5*sin(t*2.6+position.x*9.+position.z*5.),6.))*smoothstep(26.,9.,d)*smoothstep(.25,.9,d);gl_PointSize=clamp(h*(.42+g*.3)/d,2.,h*.1);}',
      fragmentShader:
        'varying float a,g;void main(){vec2 p=abs(gl_PointCoord-.5)*2.;float s=max(0.,1.-length(p));float c=s*s*s+.55*max(0.,1.-p.x*9.)*max(0.,1.-p.y)+.55*max(0.,1.-p.y*9.)*max(0.,1.-p.x);gl_FragColor=vec4(mix(vec3(1.3,.95,.5),vec3(1.8,1.2,.25),g),c*a);}',
    });
    const pts = new THREE.Points(this.gp, this.gm);
    pts.frustumCulled = false;
    pts.layers.set(1);
    pts.renderOrder = 6;
    Gfx.scene.add(pts);
  }
  place(b) {
    for (let q = 0; q < 60; q++) {
      if (R() < 0.58) {
        b.x = rr(-31, 31);
        b.z = rr(-21, 21);
        b.y = 0;
        if (R() < 0.5) {
          const c = pick([
            [-9, 0, 9, 6],
            [14, 3.5, 9, 6],
            [-10, -13, 12, 3],
            [-25, -12, 5, 5],
          ]);
          b.x = clamp(c[0] + rr(-c[2], c[2]), -31, 31);
          b.z = clamp(c[1] + rr(-c[3], c[3]), -21, 21);
        }
      } else {
        let s = 0;
        for (const t of W.tops) s += t.n;
        let u = R() * s,
          T = W.tops[0];
        for (const t of W.tops) {
          u -= t.n;
          if (u <= 0) {
            T = t;
            break;
          }
        }
        b.x = rr(T.x0, T.x1);
        b.z = rr(T.z0, T.z1);
        b.y = T.y;
      }
      const l = Sdf.near(b.x, b.y + 0.3, b.z, 1);
      if (Sdf.hard(l, b.x, b.y + 0.3, b.z) > 0.24 && W.glue.every((g) => hypot(g.x - b.x, g.z - b.z) > 2.6)) break;
    }
    b.gold = R() < 0.07;
    b.y += 0.07;
    b.a = 1;
    b.s = b.gold ? 1.7 : rr(0.7, 1.5);
    b.r = R() * 6;
    b.c = b.gold ? '#ffd257' : pick(['#e9c48a', '#d99a52', '#fff3d9', '#c9753a', '#f2ddb0', '#e2b06a']);
    b.vx = 0;
    b.rt = 0;
  }
  reset() {
    this.l = [];
    const c = new THREE.Color();
    for (let i = 0; i < this.N; i++) {
      const b = {};
      this.place(b);
      this.l.push(b);
      this.m.setColorAt(i, c.set(b.c));
    }
    if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true;
  }
  update(dt, G) {
    const P = G.player,
      o = this.o,
      A = this.gp.attributes.position,
      Q = this.gp.attributes.k,
      c = new THREE.Color();
    this.l.forEach((b, i) => {
      if (b.a) {
        const dx = P.pos.x - b.x,
          dy = P.pos.y - b.y,
          dz = P.pos.z - b.z,
          d = sqrt(dx * dx + dy * dy + dz * dz);
        if (G.on && !P.dead && !P.fake && P.stuck <= 0 && d < 1.35) {
          const k = min(1, dt * 11 * (1.5 - d));
          b.x += dx * k;
          b.y += dy * k;
          b.z += dz * k;
          if (d < 0.55) {
            b.a = 0;
            b.rt = rr(35, 80);
            G.crumb(b);
          }
        }
      } else if ((b.rt -= dt) < 0) {
        this.place(b);
        this.m.setColorAt(i, c.set(b.c));
        this.m.instanceColor.needsUpdate = true;
      }
      o.position.set(b.x, b.y, b.z);
      o.rotation.set(b.r, b.r * 2, 0);
      o.scale.setScalar(b.a ? b.s : 0);
      o.updateMatrix();
      this.m.setMatrixAt(i, o.matrix);
      A.setXYZ(i, b.x, b.y + 0.1, b.z);
      Q.setX(i, b.a ? (b.gold ? 2 : 1) : 0);
    });
    this.m.instanceMatrix.needsUpdate = A.needsUpdate = Q.needsUpdate = true;
  }
}

/* ============================ 粒子 ============================ */
class Pool {
  constructor(n, t, add) {
    this.n = n;
    this.i = 0;
    this.l = Array.from({ length: n }, () => ({ t: 0, T: 0 }));
    const g = (this.g = new THREE.BufferGeometry());
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('c', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
    g.setAttribute('s', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.m = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
      uniforms: { t: { value: t }, h: { value: 700 }, l: { value: 1 } },
      vertexShader:
        'attribute vec4 c;attribute float s;varying vec4 v;uniform float h;void main(){v=c;vec4 p=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*p;v.a*=smoothstep(.08,.7,-p.z);gl_PointSize=s*h/max(.05,-p.z);}',
      fragmentShader:
        'uniform sampler2D t;uniform float l;varying vec4 v;void main(){vec4 q=texture2D(t,gl_PointCoord);gl_FragColor=vec4(v.rgb*l,v.a*q.a);if(gl_FragColor.a<.003)discard;}',
    });
    const p = new THREE.Points(g, this.m);
    p.frustumCulled = false;
    p.layers.set(1);
    p.renderOrder = 7;
    Gfx.scene.add(p);
  }
  add(p, v, c, s, T, grow = 0, drag = 0, grav = 0) {
    const q = this.l[this.i++ % this.n];
    q.x = p.x;
    q.y = p.y;
    q.z = p.z;
    q.vx = v.x;
    q.vy = v.y;
    q.vz = v.z;
    q.c = c;
    q.s = s;
    q.T = T;
    q.t = T;
    q.g = grow;
    q.d = drag;
    q.gr = grav;
  }
  update(dt) {
    const P = this.g.attributes.position,
      C = this.g.attributes.c,
      S = this.g.attributes.s;
    for (let i = 0; i < this.n; i++) {
      const q = this.l[i];
      if (q.t <= 0) {
        S.array[i] = 0;
        continue;
      }
      q.t -= dt;
      const k = exp(-q.d * dt);
      q.vx *= k;
      q.vy = q.vy * k - q.gr * dt;
      q.vz *= k;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += q.vz * dt;
      if (q.y < 0.03) {
        q.y = 0.03;
        q.vy *= -0.3;
      }
      const u = 1 - q.t / q.T;
      P.setXYZ(i, q.x, q.y, q.z);
      C.setXYZW(i, q.c[0], q.c[1], q.c[2], q.c[3] * (1 - u) * min(1, u * 8));
      S.array[i] = max(0, q.t > 0 ? q.s * (1 + u * q.g) : 0);
    }
    P.needsUpdate = C.needsUpdate = S.needsUpdate = true;
  }
}
const Fx = {
  init() {
    this.smoke = new Pool(420, Tex.smoke());
    this.dot = new Pool(320, Tex.soft());
    this.glow = new Pool(260, Tex.soft(), true);
  },
  burst(p, n, k, col, sp) {
    const c = new THREE.Color(col);
    for (let i = 0; i < k; i++) {
      const v = v3(rr(-1, 1), rr(-1, 1), rr(-1, 1))
        .normalize()
        .multiplyScalar(sp * rr(0.3, 1))
        .addScaledVector(n, sp * 0.8);
      this.dot.add(p, v, [c.r, c.g, c.b, 0.9], rr(0.05, 0.13), rr(0.4, 0.9), -0.4, 1, 18);
    }
  },
  spark(p, k, col, sp = 3) {
    for (let i = 0; i < k; i++)
      this.glow.add(
        p,
        v3(rr(-1, 1), rr(0, 1.4), rr(-1, 1)).multiplyScalar(sp),
        [...col, 1],
        rr(0.1, 0.24),
        rr(0.4, 1),
        -0.6,
        2.4,
        3,
      );
  },
  update(dt, k) {
    this.smoke.m.uniforms.l.value = lerp(0.3, 1, k);
    this.dot.m.uniforms.l.value = lerp(0.3, 1, k);
    for (const p of [this.smoke, this.dot, this.glow]) {
      p.m.uniforms.h.value = Gfx.H * 0.55;
      p.update(dt);
    }
  },
};
