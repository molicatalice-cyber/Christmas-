'use strict';
/* 玩家：在距離場表面爬行、跳躍、飛行、裝死 */
const HOVER = 0.16,
  EYE = 0.15;
class Player {
  constructor() {
    this.pos = v3();
    this.vel = v3();
    this.n = v3(0, 1, 0);
    this.f = v3(0, 0, 1);
    this.q = new THREE.Quaternion();
    this.lv = new THREE.Vector2();
    this.near = [];
    this.eye = v3();
    this.look = v3();
    // 第一人稱的身體：前腳、中腳、觸角、口器
    const vm = (this.vm = new THREE.Group());
    Gfx.scene.add(vm);
    this.head = new THREE.Group();
    Gfx.cam.add(this.head);
    this.legs = [];
    const part = (r0, r1, len, c, sp) => {
      const k = new Kit(),
        g = new THREE.Group();
      k.add('roach', Geo.limb(r0, r1, len, 12), { c });
      if (sp)
        for (let i = 1; i < 9; i++)
          for (const s of [-1, 1])
            k.add('roach', new THREE.ConeGeometry(0.0034, 0.042, 5), {
              p: [s * 0.012, (-len * i) / 9, -0.006],
              r: [0.5, 0, s * 2.1],
              c: '#2e0f05',
            });
      k.build(g, { cast: false });
      vm.add(g);
      return g;
    };
    for (const [hx, hz, fx, fz, a, b, ph] of [
      [0.075, -0.04, 0.2, -0.55, 0.3, 0.34, 0],
      [0.11, 0.1, 0.47, -0.3, 0.32, 0.38, 0.5],
    ])
      for (const s of [-1, 1])
        this.legs.push({
          s,
          hip: v3(s * hx, -0.13, hz),
          ft: v3(s * fx, -0.295, fz),
          a,
          b,
          ph: (ph + (s > 0 ? 0.5 : 0)) % 1,
          A: part(0.0165, 0.0125, a, '#7a3212'),
          B: part(0.0115, 0.0065, b, '#93461c', 1),
          C: part(0.006, 0.0035, 0.1, '#a9652e'),
        });
    this.ant = [-1, 1].map((s) => new Antenna(this.head, s, 1.75, 0.0029, 40));
    this.palp = [-1, 1].map((s) => {
      const k = new Kit(),
        g = new THREE.Group();
      k.add('roach', Geo.limb(0.007, 0.011, 0.085, 10), { c: '#8f431a' });
      k.build(g, { cast: false });
      this.head.add(g);
      g.userData.s = s;
      return g;
    });
    this.vm.traverse((o) => o.layers.set(1));
    this.head.traverse((o) => o.layers.set(1));
    this.reset();
  }
  reset() {
    this.pos.set(-27.2, HOVER, -17.4);
    this.vel.set(0, 0, 0);
    this.n.set(0, 1, 0);
    this.f.set(0.42, 0, 0.9).normalize();
    this.pitch = 0.06;
    this.air = false;
    this.airT = 0;
    this.flying = false;
    this.speed = 0;
    this.lv.set(0, 0);
    this.energy = 60;
    this.hp = 6;
    this.inv = 0;
    this.stuck = 0;
    this.imm = 0;
    this.fake = false;
    this.fk = 0;
    this.dead = false;
    this.deadT = 0;
    this.ph = 0;
    this.eat = 0;
    this.squash = 0;
    this.fov = 84;
    this.dash = 0;
    this.roll = 0;
    this.on = null;
    this.basis(this.q);
    this.yv = this.pv = 0;
    this.skt = 0;
    this.cam(0);
  }
  basis(q) {
    const r = v3().crossVectors(this.f, this.n).normalize();
    q.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, this.n, this.f.clone().negate()));
    return q;
  }
  // 把方向從舊法線平行移動到新法線
  turn(n) {
    const q = new THREE.Quaternion().setFromUnitVectors(this.n, n);
    this.f.applyQuaternion(q);
    this.n.copy(n);
    this.f.addScaledVector(n, -this.f.dot(n));
    if (this.f.lengthSq() < 1e-6) this.f.set(0, 1, 0).addScaledVector(n, -n.y);
    this.f.normalize();
  }
  launch(v) {
    if (this.fake) this.fake = false;
    this.air = true;
    this.airT = 0;
    this.vel.copy(v);
    this.pos.addScaledVector(this.n, 0.12);
    this.stuck = 0;
    const f = this.f.clone();
    if (abs(this.n.y) < 0.7) f.addScaledVector(this.n, f.y > 0.3 || f.y < -0.3 ? 2 : 0);
    f.y = 0;
    if (f.lengthSq() < 0.01) f.copy(this.n).setY(0);
    if (f.lengthSq() < 0.01) f.set(0, 0, 1);
    this.f.copy(f.normalize());
    this.n.set(0, 1, 0);
    this.on = null;
  }
  jump() {
    if (this.dead || this.fake) return;
    if (this.stuck > 0) {
      this.stuck -= 0.125;
      Snd.unstick();
      Gm.shake(0.12);
      Fx.burst(this.pos, v3(0, 1, 0), 3, '#e0bc4a', 1.5);
      if (this.stuck <= 0) {
        this.imm = 3;
        const g = this.gl,
          s = sign((this.pos.x - g.x) * g.c - (this.pos.z - g.z) * g.s) || 1;
        this.launch(v3(g.c * s * 9, 9, -g.s * s * 9));
        Gm.pop('掙脫了！', 5);
      }
      return;
    }
    if (this.air) return;
    const n = this.n.clone(),
      d = this.world();
    this.launch(
      n
        .clone()
        .multiplyScalar(n.y < -0.5 ? 2 : 13)
        .addScaledVector(d, 1)
        .add(v3(0, abs(n.y) < 0.5 ? 5 : 0, 0)),
    );
    Snd.jump();
    Gm.stat.jump = 1;
  }
  world() {
    const r = v3().crossVectors(this.f, this.n);
    return v3().addScaledVector(this.f, this.lv.y).addScaledVector(r, this.lv.x);
  }
  update(dt, I) {
    this.inv -= dt;
    this.imm -= dt;
    if (this.dead) {
      this.deadT += dt;
      if (this.air) this.airStep(dt, { x: 0, y: 0 });
      this.fk = damp(this.fk, this.squash ? 0 : 1, 5, dt);
      this.cam(dt);
      return;
    }
    // 視角
    const yaw = -I.dx,
      a = new THREE.Quaternion().setFromAxisAngle(this.n, yaw);
    if (!this.fake) {
      this.f.applyQuaternion(a).normalize();
      this.q.premultiply(a);
      this.pitch = clamp(this.pitch - I.dy, -1.35, 1.35);
    }
    this.yv = damp(this.yv, clamp((yaw / max(dt, 0.004)) * 0.25, -3, 3), 9, dt);
    this.pv = damp(this.pv, clamp((-I.dy / max(dt, 0.004)) * 0.25, -3, 3), 9, dt);
    if (this.stuck > 0) {
      this.lv.multiplyScalar(exp(-20 * dt));
      this.speed = 0;
      this.stT -= dt;
      if (this.stT < 0) {
        this.stT = 2.8;
        Gm.hurt(1, 'glue', this.n);
      }
      this.cam(dt);
      return;
    }
    const sp = this.fake ? 0 : I.dash ? 16.5 : 8.2,
      L = hypot(I.x, I.y) || 1,
      m = min(1, L) / L;
    this.dash = damp(this.dash, I.dash && hypot(I.x, I.y) > 0.3 && !this.air ? 1 : 0, 7, dt);
    this.lv.x = damp(this.lv.x, I.x * m * sp * 0.9, 13, dt);
    this.lv.y = damp(this.lv.y, I.y * m * sp * (I.y < 0 ? 0.7 : 1), 13, dt);
    if (this.air) this.airStep(dt, I);
    else this.crawl(dt);
    this.speed = this.air ? this.vel.length() : this.lv.length();
    this.fk = damp(this.fk, this.fake ? 1 : 0, 7, dt);
    if (!this.air) this.energy = min(100, this.energy + dt * 4.5);
    for (const g of W.glue)
      if (this.imm <= 0 && !this.air && this.pos.y < 0.5) {
        const x = this.pos.x - g.x,
          z = this.pos.z - g.z,
          lx = x * g.c - z * g.s,
          lz = x * g.s + z * g.c;
        if (abs(lx) < 1.45 && abs(lz) < 1) {
          this.stuck = 1;
          this.stT = 2.4;
          this.gl = g;
          this.fake = false;
          Snd.unstick();
          Gm.onGlue();
        }
      }
    this.cam(dt);
  }
  crawl(dt) {
    const l = Sdf.near(this.pos.x, this.pos.y, this.pos.z, 2.2, this.near);
    if (this.on && this.on.tag === 'dyn') {
      this.pos.add(Gm.robot.d);
    }
    const D = this.lv.length() * dt,
      N = max(1, ceil(D / 0.07)),
      n = v3(),
      p = this.pos,
      p0 = p.clone();
    for (let i = 0; i < N; i++) {
      const w = this.world().multiplyScalar(dt / N);
      p.add(w);
      for (let k = 0; k < 3; k++) {
        const d = Sdf.d(l, p.x, p.y, p.z);
        if (abs(d - HOVER) < 0.002) break;
        Sdf.grad(l, p.x, p.y, p.z, n);
        p.addScaledVector(n, clamp(HOVER - d, -0.25, 0.25));
      }
      Sdf.grad(l, p.x, p.y, p.z, n);
      this.turn(n);
    }
    const d = Sdf.d(l, p.x, p.y, p.z);
    if (d > HOVER + 0.4) {
      this.air = true;
      this.airT = 0;
      this.vel.copy(this.world());
      return;
    }
    this.vel.subVectors(p, p0).multiplyScalar(1 / max(dt, 0.001));
    this.on = Sdf.closest(l, p.x, p.y, p.z);
    const s = this.lv.length();
    this.ph = (this.ph + s * dt * 0.62) % 1;
    if (s > 1 && (this.skt -= s * dt) < 0) {
      this.skt = 0.55;
      Snd.skit();
    }
  }
  airStep(dt, I) {
    this.airT += dt;
    const v = this.vel,
      lk = this.look,
      r = v3().crossVectors(this.f, this.n);
    this.flying = !this.dead && I.fly && this.airT > 0.16 && this.energy > 0;
    if (this.flying) {
      this.energy = max(0, this.energy - dt * 21);
      const w = lk
        .clone()
        .multiplyScalar(13 + 4 * (I.y || 0))
        .addScaledVector(r, (I.x || 0) * 9);
      w.y += 3.2;
      v.lerp(w, 1 - exp(-4.5 * dt));
      Gm.alert(dt * 2.2);
      Gm.stat.fly = 1;
      if (this.energy === 0) Gm.pop('翅膀沒力了', 0, 'bad');
    } else {
      v.y -= 40 * dt;
      const w = this.world();
      v.x += (w.x - v.x) * dt * 2.2;
      v.z += (w.z - v.z) * dt * 2.2;
    }
    const D = v.length() * dt,
      N = max(1, ceil(D / 0.1)),
      p = this.pos,
      n = v3();
    const l = Sdf.near(p.x, p.y, p.z, 1.5 + D, this.near);
    for (let i = 0; i < N; i++) {
      p.addScaledVector(v, dt / N);
      const d = Sdf.d(l, p.x, p.y, p.z);
      if (d < HOVER && (this.airT > 0.09 || v.dot(Sdf.grad(l, p.x, p.y, p.z, n)) < 0)) {
        Sdf.grad(l, p.x, p.y, p.z, n);
        if (v.dot(n) > 2 && this.airT < 0.25) continue;
        p.addScaledVector(n, HOVER - d);
        const into = this.f.dot(n);
        this.air = false;
        this.flying = false;
        if (abs(n.y) < 0.6 && into < -0.35) {
          this.f.set(0, 1, 0).addScaledVector(n, -n.y).normalize();
          this.n.copy(n);
        } else {
          if (into < -0.8) this.f.add(v3(0, 0.3, 0));
          this.turnTo(n);
        }
        this.lv.multiplyScalar(0.6);
        if (v.length() > 6) {
          Snd.land();
          Fx.burst(p.clone().addScaledVector(n, -0.1), n, 4, '#a89a84', 1.6);
        }
        v.set(0, 0, 0);
        this.on = Sdf.closest(l, p.x, p.y, p.z);
        break;
      }
    }
  }
  turnTo(n) {
    this.n.copy(n);
    this.f.addScaledVector(n, -this.f.dot(n));
    if (this.f.lengthSq() < 1e-4) this.f.set(0, 1, 0).addScaledVector(n, -n.y);
    this.f.normalize();
  }
  cam(dt) {
    const c = Gfx.cam,
      T = Gm.time,
      tq = this.basis(new THREE.Quaternion()),
      an = this.q.angleTo(tq);
    this.q.slerp(tq, 1 - exp(-(this.air ? 6 : 10 + min(an, 1) * 4) * dt));
    if (dt === 0) this.q.copy(tq);
    const up = v3(0, 1, 0).applyQuaternion(this.q),
      s = this.lv.length(),
      b = this.air ? 0 : clamp(s / 16, 0, 1),
      fk = this.fk;
    const ey = EYE * (1 - fk * 0.6) * (this.squash ? max(0.08, 1 - this.deadT * 9) : 1);
    this.eye.copy(this.pos).addScaledVector(up, ey + sin(this.ph * TAU * 2) * 0.011 * b);
    // 低矮縫隙裡壓低頭
    const l = Sdf.near(this.eye.x, this.eye.y, this.eye.z, 0.6),
      d = Sdf.hard(l, this.eye.x, this.eye.y, this.eye.z);
    if (d < 0.07) {
      const g = Sdf.grad(l, this.eye.x, this.eye.y, this.eye.z, v3());
      this.eye.addScaledVector(g, 0.07 - d);
    }
    this.vm.position.copy(this.eye);
    this.vm.quaternion.copy(this.q);
    const sh = Gm.shk,
      z = new THREE.Quaternion().setFromEuler(
        new THREE.Euler(
          this.pitch * (1 - fk * 0.7) + sh * sin(T * 71) * 0.035 + (this.squash ? 0.5 * min(1, this.deadT * 4) : 0),
          sh * sin(T * 57) * 0.03,
          fk * PI * 0.93 +
            this.lv.x * -0.0035 +
            sin(this.ph * TAU) * 0.007 * b +
            sh * sin(T * 63) * 0.04 +
            sin(T * 1.2) * fk * 0.05,
          'YXZ',
        ),
      );
    c.position.copy(this.eye).addScaledVector(up, sh * sin(T * 83) * 0.02);
    c.quaternion.copy(this.q).multiply(z);
    c.updateMatrixWorld();
    this.look.set(0, 0, -1).applyQuaternion(c.quaternion);
    let fv = 84 + this.dash * 9 + (this.flying ? 11 : 0) - (Gm.slow > 0 ? 9 : 0);
    const asp = c.aspect;
    if (asp < 1) fv = min(104, (2 * atan(tan_(66 / 2) / asp) * 180) / PI + (fv - 84) * 0.6);
    this.fov = damp(this.fov, fv, 6, dt || 1);
    if (abs(c.fov - this.fov) > 0.02) {
      c.fov = this.fov;
      c.updateProjectionMatrix();
    }
    this.body(dt, T);
  }
  body(dt, T) {
    const b = this.air ? 0 : clamp(this.lv.length() / 6, 0, 1),
      tw = this.fk;
    const st = this.stuck > 0 ? 1 : 0;
    for (const L of this.legs) {
      const u = (this.ph + L.ph) % 1,
        sw = u < 0.5 ? 1 - 4 * u : -1 + 4 * (u - 0.5),
        lf = u > 0.5 ? sin((u - 0.5) * TAU) : 0;
      const f = L.ft.clone();
      f.z -= sw * 0.13 * b * (this.lv.y < -0.5 ? -1 : 1);
      f.y += lf * 0.085 * b;
      if (this.air) {
        f.y += 0.13 + sin(T * 30 + L.ph * 9) * 0.008;
        f.z += 0.1;
        f.x *= 0.85;
      }
      if (tw > 0.05) {
        f.y += tw * 0.17;
        f.x *= 1 - tw * 0.35;
        f.z += tw * 0.1 + sin(T * 9 + L.ph * 20) * 0.012 * tw * (sin(T * 0.9) > 0.5 ? 1 : 0.15);
      }
      if (st) {
        f.x += sin(T * 24 + L.ph * 12) * 0.012;
      }
      if (this.eat > 0 && L.ph !== undefined && abs(L.hip.x) < 0.1) {
        f.y += 0.1 + sin(T * 17 + L.s) * 0.025;
        f.x *= 0.55;
        f.z += 0.16;
      }
      const vis = this.hp > [2, 3, 4, 5][this.legs.indexOf(L)] - 2 || true;
      const k = ik2(L.hip, f, L.a, L.b, v3(L.s * 1.1, 0.8, 0.1));
      aimLimb(L.A, L.hip, k, L.a);
      aimLimb(L.B, k, f, L.b);
      const e = f.clone().add(v3(L.s * 0.035, -0.004, -0.095));
      aimLimb(L.C, f, e, 0.1);
      L.A.visible = L.B.visible = L.C.visible = vis;
    }
    // 斷掉的腳：少一隻就真的少一隻
    const lost = [3, 2, 1, 0];
    this.legs.forEach((L, i) => {
      if (this.hp <= [4, 5, 2, 3][i] - 0 && this.hp < 6) {
        const on = this.hp > [3, 4, 1, 2][i];
        if (!on) L.A.visible = L.B.visible = L.C.visible = false;
      }
    });
    this.ant.forEach((a, i) => {
      const s = i ? 1 : -1,
        w = this.air ? 0.25 : 0;
      a.update(
        T,
        v3(s * 0.045, -0.07, -0.085),
        s * (0.46 - this.dash * 0.16),
        0.4 - this.dash * 0.18 - w,
        this.yv * 0.5,
        -this.pv * 0.5 + (this.flying ? 0.5 : 0),
        this.dead ? 0.1 : 1 + this.dash,
      );
    });
    this.palp.forEach((p) => {
      const s = p.userData.s,
        e = this.eat;
      p.visible = e > 0;
      p.position.set(s * 0.03, -0.105 + e * 0.012, -0.13);
      p.rotation.set(-2.15 + sin(T * 21 + s) * 0.25, 0, s * (0.35 + sin(T * 18) * 0.3), 'YXZ');
    });
  }
}
const atan = Math.atan,
  tan_ = (d) => Math.tan((d * PI) / 180);
