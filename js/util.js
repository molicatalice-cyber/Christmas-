'use strict';
/* 共用工具：數學、幾何、合併網格 */
let THREE; // 由 game.js 動態載入後指定
const { PI, sin, cos, abs, min, max, sqrt, floor, ceil, hypot, atan2, pow, exp, sign, round, acos, asin } = Math;
const TAU = PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, t) => a + (b - a) * t;
const sstep = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
const damp = (a, b, k, dt) => lerp(a, b, 1 - exp(-k * dt));
const wrapPi = (a) => {
  a = (a + PI) % TAU;
  if (a < 0) a += TAU;
  return a - PI;
};
function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const R = Math.random;
const rr = (a, b) => a + (b - a) * R();
const pick = (a) => a[floor(R() * a.length)];
const v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);

/* 幾何 ---------------------------------------------------------- */
const Geo = {
  // 圓角方塊（置中）
  rbox(w, h, d, r = 0.08, seg = 2) {
    r = min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4);
    const n = seg * 2 + 1,
      g = new THREE.BoxGeometry(1, 1, 1, n, n, n),
      P = g.attributes.position,
      N = g.attributes.normal;
    const hs = 0.5 / n,
      bx = w / 2 - r,
      by = h / 2 - r,
      bz = d / 2 - r,
      v = v3();
    for (let i = 0; i < P.count; i++) {
      const x = P.getX(i),
        y = P.getY(i),
        z = P.getZ(i);
      v.set(x - sign(x) * hs, y - sign(y) * hs, z - sign(z) * hs);
      if (abs(v.x) < 1e-5) v.x = 0;
      if (abs(v.y) < 1e-5) v.y = 0;
      if (abs(v.z) < 1e-5) v.z = 0;
      v.normalize();
      // 中段頂點攤平在面上
      P.setXYZ(i, bx * sign(x) + v.x * r, by * sign(y) + v.y * r, bz * sign(z) + v.z * r);
      N.setXYZ(i, v.x, v.y, v.z);
    }
    return g;
  },
  cyl(rt, rb, h, seg = 24, open = false) {
    const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, open);
    g.translate(0, h / 2, 0);
    return g;
  },
  sph(r, a = 20, b = 14) {
    return new THREE.SphereGeometry(r, a, b);
  },
  lathe(pts, seg = 32) {
    return new THREE.LatheGeometry(
      pts.map((p) => new THREE.Vector2(max(p[0], 1e-4), p[1])),
      seg,
    );
  },
  torus(R, r, a = 10, b = 32, arc = TAU) {
    return new THREE.TorusGeometry(R, r, a, b, arc);
  },
  tube(pts, r, seg = 24, rad = 8) {
    return new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v3(...p))), seg, r, rad);
  },
  // 沿 -Y 方向的錐形膠囊，起點在原點
  limb(r0, r1, len, seg = 16) {
    const p = [],
      n = 6;
    for (let i = 0; i <= n; i++) {
      const a = ((PI / 2) * i) / n;
      p.push([sin(a) * r1, -len - cos(a) * r1]);
    }
    for (let i = 0; i <= n; i++) {
      const a = ((PI / 2) * i) / n;
      p.push([cos(a) * r0, sin(a) * r0]);
    }
    return Geo.lathe(p, seg);
  },
  plane(w, h, a = 1, b = 1) {
    return new THREE.PlaneGeometry(w, h, a, b);
  },
  // 凹凸不平的塊狀物（炸雞、碎屑）
  lump(r, amt, seed, det = 3) {
    const g = new THREE.IcosahedronGeometry(r, det),
      P = g.attributes.position,
      v = v3();
    const q = rng(seed),
      k = Array.from({ length: 9 }, () => [q() * 6 - 3, q() * 6 - 3, q() * 6 - 3, q() * TAU]);
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).normalize();
      let s = 0;
      k.forEach((a, j) => (s += sin((a[0] * v.x + a[1] * v.y + a[2] * v.z) * (1 + j * 0.45) + a[3]) / (1 + j * 0.5)));
      v.multiplyScalar(r * (1 + s * amt));
      P.setXYZ(i, v.x, v.y, v.z);
    }
    const w = weld(g);
    w.computeVertexNormals();
    return w;
  },
};
// 依位置合併頂點，讓 Icosahedron 能有平滑法線
function weld(g) {
  const P = g.attributes.position,
    m = new Map(),
    pos = [],
    idx = [];
  for (let i = 0; i < P.count; i++) {
    const k = P.getX(i).toFixed(4) + ',' + P.getY(i).toFixed(4) + ',' + P.getZ(i).toFixed(4);
    let j = m.get(k);
    if (j === undefined) {
      j = pos.length / 3;
      m.set(k, j);
      pos.push(P.getX(i), P.getY(i), P.getZ(i));
    }
    idx.push(j);
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  o.setIndex(idx);
  o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return o;
}
// 合併多個幾何成一個，附頂點色；boxUV > 0 時依世界座標做箱型貼圖
function mergeGeos(list, boxUV) {
  let nv = 0,
    ni = 0;
  for (const q of list) {
    nv += q.g.attributes.position.count;
    ni += q.g.index ? q.g.index.count : q.g.attributes.position.count;
  }
  const pos = new Float32Array(nv * 3),
    nor = new Float32Array(nv * 3),
    uv = new Float32Array(nv * 2),
    col = new Float32Array(nv * 3),
    idx = new (nv > 65535 ? Uint32Array : Uint16Array)(ni);
  let a = 0,
    b = 0;
  const v = v3(),
    n = v3(),
    N3 = new THREE.Matrix3();
  for (const q of list) {
    const G = q.g,
      P = G.attributes.position,
      N = G.attributes.normal,
      T = G.attributes.uv,
      C = G.attributes.color,
      c = q.c;
    N3.getNormalMatrix(q.m);
    const flip = q.m.determinant() < 0;
    for (let i = 0; i < P.count; i++) {
      v.fromBufferAttribute(P, i).applyMatrix4(q.m);
      n.fromBufferAttribute(N, i).applyMatrix3(N3).normalize();
      const o = (a + i) * 3,
        u = (a + i) * 2;
      pos[o] = v.x;
      pos[o + 1] = v.y;
      pos[o + 2] = v.z;
      nor[o] = n.x;
      nor[o + 1] = n.y;
      nor[o + 2] = n.z;
      if (boxUV && !q.uv) {
        const X = abs(n.x),
          Y = abs(n.y),
          Z = abs(n.z),
          s = 1 / boxUV;
        if (Y >= X && Y >= Z) {
          uv[u] = v.x * s;
          uv[u + 1] = v.z * s;
        } else if (X >= Z) {
          uv[u] = v.z * s;
          uv[u + 1] = v.y * s;
        } else {
          uv[u] = v.x * s;
          uv[u + 1] = v.y * s;
        }
      } else if (T) {
        uv[u] = T.getX(i);
        uv[u + 1] = T.getY(i);
      }
      col[o] = c.r * (C ? C.getX(i) : 1);
      col[o + 1] = c.g * (C ? C.getY(i) : 1);
      col[o + 2] = c.b * (C ? C.getZ(i) : 1);
    }
    const cnt = G.index ? G.index.count : P.count;
    for (let i = 0; i < cnt; i += 3) {
      const A = G.index ? G.index.getX(i) : i,
        B = G.index ? G.index.getX(i + 1) : i + 1,
        D = G.index ? G.index.getX(i + 2) : i + 2;
      idx[b + i] = a + A;
      idx[b + i + 1] = a + (flip ? D : B);
      idx[b + i + 2] = a + (flip ? B : D);
    }
    a += P.count;
    b += cnt;
  }
  const o = new THREE.BufferGeometry();
  o.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  o.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  o.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  o.setAttribute('color', new THREE.BufferAttribute(col, 3));
  o.setIndex(new THREE.BufferAttribute(idx, 1));
  return o;
}
/* Kit：把很多小零件依材質合併，減少繪製次數 */
class Kit {
  constructor() {
    this.m = new Map();
    this.st = [new THREE.Matrix4()];
  }
  get base() {
    return this.st[this.st.length - 1];
  }
  at(p, ry, s, fn) {
    if (typeof ry === 'function') {
      fn = ry;
      ry = 0;
      s = 1;
    } else if (typeof s === 'function') {
      fn = s;
      s = 1;
    }
    this.st.push(
      this.base
        .clone()
        .multiply(
          new THREE.Matrix4().compose(
            v3(...p),
            Array.isArray(ry)
              ? new THREE.Quaternion().setFromEuler(new THREE.Euler(...ry))
              : new THREE.Quaternion().setFromAxisAngle(v3(0, 1, 0), ry),
            v3(s, s, s),
          ),
        ),
    );
    fn(this);
    this.st.pop();
    return this;
  }
  add(mat, g, o = {}) {
    const s = o.s === undefined ? [1, 1, 1] : typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s;
    const m = new THREE.Matrix4()
      .compose(
        v3(...(o.p || [0, 0, 0])),
        o.q || new THREE.Quaternion().setFromEuler(new THREE.Euler(...(o.r || [0, 0, 0]))),
        v3(...s),
      )
      .premultiply(this.base);
    if (!this.m.has(mat)) this.m.set(mat, []);
    this.m.get(mat).push({ g, m, c: new THREE.Color(o.c || '#fff'), uv: o.uv });
    return this;
  }
  build(parent, o = {}) {
    const out = [];
    for (const [k, l] of this.m) {
      const mat = typeof k === 'string' ? Mat[k] : k;
      if (!mat) throw Error('沒有材質 ' + k);
      const me = new THREE.Mesh(mergeGeos(l, mat.userData.box), mat);
      me.castShadow = o.cast !== false && !mat.transparent;
      me.receiveShadow = o.recv !== false;
      if (mat.transparent) me.renderOrder = 2;
      me.name = String(k);
      parent.add(me);
      out.push(me);
    }
    return out;
  }
}
/* 兩段骨骼反向運動：回傳關節位置 */
function ik2(a, b, l1, l2, pole, out) {
  const d = v3().subVectors(b, a);
  let L = d.length();
  const M = (l1 + l2) * 0.999;
  if (L > M) L = M;
  d.normalize();
  const k = clamp((l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), -1, 1),
    h = l1 * sqrt(max(0, 1 - k * k));
  const p = v3().copy(pole).addScaledVector(d, -pole.dot(d));
  if (p.lengthSq() < 1e-6) p.set(0, 0, 1);
  p.normalize();
  return (out || v3())
    .copy(a)
    .addScaledVector(d, l1 * k)
    .addScaledVector(p, h);
}
const DOWN = () => v3(0, -1, 0);
function aimLimb(mesh, a, b, len) {
  const d = v3().subVectors(b, a),
    L = d.length() || 1e-4;
  mesh.position.copy(a);
  mesh.quaternion.setFromUnitVectors(DOWN(), d.multiplyScalar(1 / L));
  if (len) mesh.scale.y = L / len;
}
