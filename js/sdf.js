'use strict';
/* 距離場碰撞：蟑螂沿著「距離 = 身高」的等值面爬行，地板、牆、天花板、家具都能無縫走上去 */
const Sdf = {
  p: [],
  K: 0.34,
  reset() {
    this.p = [];
  },
  _add(q, x0, y0, z0, x1, y1, z1) {
    q.b = [x0, y0, z0, x1, y1, z1];
    q.id = this.p.length;
    this.p.push(q);
    return q;
  },
  plane(nx, ny, nz, d, tag) {
    return this._add({ t: 4, nx, ny, nz, d, tag }, -1e3, -1e3, -1e3, 1e3, 1e3, 1e3);
  },
  box(x, y, z, w, h, d, o = {}) {
    const ry = o.ry || 0,
      c = cos(ry),
      s = sin(ry),
      hx = w / 2,
      hy = h / 2,
      hz = d / 2,
      ex = abs(c) * hx + abs(s) * hz,
      ez = abs(s) * hx + abs(c) * hz;
    return this._add(
      { t: 0, x, y, z, hx, hy, hz, c, s, r: min(o.r ?? 0.06, hx * 0.9, hy * 0.9, hz * 0.9), tag: o.tag, small: o.small },
      x - ex,
      y - hy,
      z - ez,
      x + ex,
      y + hy,
      z + ez,
    );
  },
  cyl(x, y, z, R, h, o = {}) {
    return this._add(
      { t: 1, x, y, z, R, hy: h / 2, r: min(o.r ?? 0.05, h * 0.4, R * 0.9), tag: o.tag, small: o.small },
      x - R,
      y - h / 2,
      z - R,
      x + R,
      y + h / 2,
      z + R,
    );
  },
  sph(x, y, z, R, o = {}) {
    return this._add({ t: 2, x, y, z, R, tag: o.tag, small: o.small }, x - R, y - R, z - R, x + R, y + R, z + R);
  },
  cap(a, b, R, o = {}) {
    return this._add(
      { t: 3, a, d: [b[0] - a[0], b[1] - a[1], b[2] - a[2]], R, tag: o.tag, small: o.small },
      min(a[0], b[0]) - R,
      min(a[1], b[1]) - R,
      min(a[2], b[2]) - R,
      max(a[0], b[0]) + R,
      max(a[1], b[1]) + R,
      max(a[2], b[2]) + R,
    );
  },
  move(q, x, y, z) {
    const dx = x - q.x,
      dy = y - q.y,
      dz = z - q.z,
      b = q.b;
    q.x = x;
    q.y = y;
    q.z = z;
    b[0] += dx;
    b[3] += dx;
    b[1] += dy;
    b[4] += dy;
    b[2] += dz;
    b[5] += dz;
  },
  prim(q, x, y, z) {
    switch (q.t) {
      case 0: {
        x -= q.x;
        y -= q.y;
        z -= q.z;
        const X = x * q.c - z * q.s,
          Z = x * q.s + z * q.c;
        const a = abs(X) - q.hx + q.r,
          b = abs(y) - q.hy + q.r,
          c = abs(Z) - q.hz + q.r,
          A = a > 0 ? a : 0,
          B = b > 0 ? b : 0,
          C = c > 0 ? c : 0;
        return sqrt(A * A + B * B + C * C) + min(max(a, b, c), 0) - q.r;
      }
      case 1: {
        x -= q.x;
        z -= q.z;
        const a = sqrt(x * x + z * z) - q.R + q.r,
          b = abs(y - q.y) - q.hy + q.r,
          A = a > 0 ? a : 0,
          B = b > 0 ? b : 0;
        return sqrt(A * A + B * B) + min(max(a, b), 0) - q.r;
      }
      case 2:
        x -= q.x;
        y -= q.y;
        z -= q.z;
        return sqrt(x * x + y * y + z * z) - q.R;
      case 3: {
        const d = q.d;
        x -= q.a[0];
        y -= q.a[1];
        z -= q.a[2];
        const h = clamp((x * d[0] + y * d[1] + z * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), 0, 1);
        x -= d[0] * h;
        y -= d[1] * h;
        z -= d[2] * h;
        return sqrt(x * x + y * y + z * z) - q.R;
      }
      default:
        return q.nx * x + q.ny * y + q.nz * z + q.d;
    }
  },
  near(x, y, z, r, out = []) {
    out.length = 0;
    for (const q of this.p) {
      if (q.off) continue;
      const b = q.b;
      if (x > b[0] - r && x < b[3] + r && y > b[1] - r && y < b[4] + r && z > b[2] - r && z < b[5] + r) out.push(q);
    }
    return out;
  },
  // 平滑聯集：凹角自然變成圓弧，走到牆邊就會爬上去
  d(l, x, y, z) {
    let m = 1e3;
    const K = this.K;
    for (let i = 0; i < l.length; i++) {
      const d = this.prim(l[i], x, y, z),
        h = K - abs(m - d);
      m = m < d ? m : d;
      if (h > 0) m -= (h * h) / (4 * K);
    }
    return m;
  },
  hard(l, x, y, z) {
    let m = 1e3;
    for (let i = 0; i < l.length; i++) {
      const d = this.prim(l[i], x, y, z);
      if (d < m) m = d;
    }
    return m;
  },
  closest(l, x, y, z) {
    let m = 1e3,
      r = null;
    for (const q of l) {
      const d = this.prim(q, x, y, z);
      if (d < m) {
        m = d;
        r = q;
      }
    }
    return r;
  },
  grad(l, x, y, z, out) {
    const e = 0.02,
      a = this.d(l, x + e, y - e, z - e),
      b = this.d(l, x - e, y - e, z + e),
      c = this.d(l, x - e, y + e, z - e),
      d = this.d(l, x + e, y + e, z + e);
    out.set(a - b - c + d, -a - b + c + d, -a + b - c + d);
    const n = out.length();
    return n > 1e-6 ? out.multiplyScalar(1 / n) : out.set(0, 1, 0);
  },
  // 球面追蹤，回傳命中距離（沒打到就回傳 maxd）
  ray(o, dir, maxd, skip) {
    const x1 = o.x + dir.x * maxd,
      y1 = o.y + dir.y * maxd,
      z1 = o.z + dir.z * maxd,
      l = [];
    for (const q of this.p) {
      if (q.off || q.tag === 'dyn' || (skip && skip(q))) continue;
      const b = q.b;
      if (
        max(o.x, x1) > b[0] &&
        min(o.x, x1) < b[3] &&
        max(o.y, y1) > b[1] &&
        min(o.y, y1) < b[4] &&
        max(o.z, z1) > b[2] &&
        min(o.z, z1) < b[5]
      )
        l.push(q);
    }
    let t = 0.02;
    for (let i = 0; i < 90 && t < maxd; i++) {
      const d = this.hard(l, o.x + dir.x * t, o.y + dir.y * t, o.z + dir.z * t);
      if (d < 0.01) return t;
      t += max(d, 0.02);
    }
    return maxd;
  },
  sees(a, b, slack = 0.35) {
    const d = v3().subVectors(b, a),
      L = d.length();
    d.multiplyScalar(1 / L);
    return this.ray(a, d, L) >= L - slack;
  },
  // 烘成 3D 貼圖，給 shader 算環境遮蔽和柔和陰影
  bake(x0, y0, z0, cell, nx, ny, nz, R = 6) {
    const D = new Uint8Array(nx * ny * nz),
      B = 8,
      l = [],
      S = this.p.filter((q) => q.tag !== 'dyn' && q.tag !== 'cat' && !q.small);
    for (let bz = 0; bz < nz; bz += B)
      for (let by = 0; by < ny; by += B)
        for (let bx = 0; bx < nx; bx += B) {
          const h = (B * cell) / 2,
            cx = x0 + bx * cell + h,
            cy = y0 + by * cell + h,
            cz = z0 + bz * cell + h,
            r = R + h;
          l.length = 0;
          for (const q of S) {
            const b = q.b;
            if (cx > b[0] - r && cx < b[3] + r && cy > b[1] - r && cy < b[4] + r && cz > b[2] - r && cz < b[5] + r) l.push(q);
          }
          for (let k = bz; k < min(bz + B, nz); k++)
            for (let j = by; j < min(by + B, ny); j++)
              for (let i = bx; i < min(bx + B, nx); i++)
                D[i + nx * (j + ny * k)] =
                  clamp(this.hard(l, x0 + (i + 0.5) * cell, y0 + (j + 0.5) * cell, z0 + (k + 0.5) * cell) / R, 0, 1) * 255;
        }
    return D;
  },
};
/* 屋主走路用的格狀尋路 */
const Nav = {
  X: 66,
  Z: 46,
  g: null,
  build(ys = [0.6, 1.5, 3, 4.4, 5.6, 7.2, 8.5, 12, 15], r = 1.15) {
    this.g = new Uint8Array(this.X * this.Z);
    const l = Sdf.p.filter((q) => q.tag !== 'dyn' && !q.small && !(q.t === 4 && q.ny));
    for (let j = 0; j < this.Z; j++)
      for (let i = 0; i < this.X; i++) {
        let b = 0;
        for (const y of ys)
          if (Sdf.hard(l, i - 32.5, y, j - 22.5) < (y > 9 ? 0.5 : r)) {
            b = 1;
            break;
          }
        this.g[i + j * this.X] = b;
      }
  },
  cell(x, z) {
    return [clamp(round(x + 32.5), 0, this.X - 1), clamp(round(z + 22.5), 0, this.Z - 1)];
  },
  free(x, z) {
    // 找最近的可站格
    const [a, b] = this.cell(x, z);
    if (!this.g[a + b * this.X]) return [a, b];
    let best = null,
      bd = 1e9;
    for (let r = 1; r < 14; r++) {
      for (let j = max(0, b - r); j <= min(this.Z - 1, b + r); j++)
        for (let i = max(0, a - r); i <= min(this.X - 1, a + r); i++)
          if (!this.g[i + j * this.X]) {
            const d = hypot(i - a, j - b);
            if (d < bd) {
              bd = d;
              best = [i, j];
            }
          }
      if (best && bd <= r) break;
    }
    return best || [a, b];
  },
  path(x0, z0, x1, z1) {
    const X = this.X,
      s = this.free(x0, z0),
      e = this.free(x1, z1),
      S = s[0] + s[1] * X,
      E = e[0] + e[1] * X,
      G = new Float32Array(X * this.Z).fill(1e9),
      F = new Int32Array(X * this.Z).fill(-1),
      C = new Uint8Array(X * this.Z),
      open = [[0, S]];
    G[S] = 0;
    while (open.length) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i;
      const c = open[bi][1];
      open[bi] = open[open.length - 1];
      open.pop();
      if (C[c]) continue;
      C[c] = 1;
      if (c === E) break;
      const cx = c % X,
        cz = floor(c / X);
      for (let dz = -1; dz < 2; dz++)
        for (let dx = -1; dx < 2; dx++) {
          if (!dx && !dz) continue;
          const a = cx + dx,
            b = cz + dz;
          if (a < 0 || b < 0 || a >= X || b >= this.Z) continue;
          const n = a + b * X;
          if (this.g[n] || C[n]) continue;
          if (dx && dz && (this.g[cx + dx + cz * X] || this.g[cx + (cz + dz) * X])) continue;
          const g = G[c] + (dx && dz ? 1.414 : 1);
          if (g < G[n]) {
            G[n] = g;
            F[n] = c;
            open.push([g + hypot(a - e[0], b - e[1]), n]);
          }
        }
    }
    const out = [];
    let c = E;
    if (F[E] < 0 && E !== S) return [];
    while (c >= 0 && c !== S) {
      out.push([(c % X) - 32.5, floor(c / X) - 22.5]);
      c = F[c];
    }
    out.reverse();
    // 拉直
    const o = [];
    let p = [x0, z0],
      i = 0;
    while (i < out.length) {
      let j = out.length - 1;
      while (j > i && !this.clear(p, out[j])) j--;
      o.push(out[j]);
      p = out[j];
      i = j + 1;
    }
    return o;
  },
  clear(a, b) {
    const L = hypot(b[0] - a[0], b[1] - a[1]),
      n = ceil(L * 2.5);
    for (let i = 1; i <= n; i++) {
      const [x, z] = this.cell(lerp(a[0], b[0], i / n), lerp(a[1], b[1], i / n));
      if (this.g[x + z * this.X]) return false;
    }
    return true;
  },
};
