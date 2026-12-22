'use strict';
/* 遊戲流程、輸入、介面 */
const $ = (i) => document.getElementById(i);
const TOUCH = matchMedia('(pointer:coarse)').matches;
/* 貓的參數（c 開頭）：cnap 睡多久、cprowl 巡邏多久、cwalk／crun 走跑速度、csee 看多遠、
   ct 撲之前蹲多久、clead 預判、chit 傷害、cstam 撲幾次會累、crest 休息多久、cgiv 跟丟多久放棄 */
const NIGHTS = [
  {
    name: '平安夜',
    sub: '屋主剛睡著，但貓半夜會起來散步。',
    sight: 0.75,
    lead: 0.55,
    aspd: 0.82,
    walk: 6.4,
    run: 9.2,
    throwP: 0.2,
    spray: false,
    give: 6.5,
    cnap: 40,
    cprowl: 45,
    cwalk: 3.4,
    crun: 7.6,
    csee: 13,
    ct: 0.85,
    clead: 0.35,
    chit: 1,
    cstam: 3,
    crest: 10,
    cgiv: 2.2,
    wps: 3,
    near: 0.35,
    cat: 0.85,
    robot: 95,
    rspd: 5,
    alert: 0.92,
    slap: 2,
  },
  {
    name: '聖誕夜',
    sub: '屋主買了殺蟲劑，貓也睡不著。',
    sight: 1,
    lead: 0.8,
    aspd: 1,
    walk: 7.4,
    run: 11,
    throwP: 0.5,
    spray: true,
    give: 9,
    cnap: 24,
    cprowl: 95,
    cwalk: 4,
    crun: 9.4,
    csee: 16,
    ct: 0.65,
    clead: 0.8,
    chit: 2,
    cstam: 5,
    crest: 7,
    cgiv: 3,
    wps: 4,
    near: 0.55,
    cat: 1,
    robot: 40,
    rspd: 6.4,
    alert: 1.2,
    slap: 3,
  },
  {
    name: '跨年夜',
    sub: '屋主決定守夜，貓整晚都醒著。',
    sight: 1.3,
    lead: 1,
    aspd: 1.18,
    walk: 8.6,
    run: 12.6,
    throwP: 0.75,
    spray: true,
    give: 11,
    cnap: 8,
    cprowl: 130,
    cwalk: 4.6,
    crun: 11.4,
    csee: 19,
    ct: 0.5,
    clead: 1.05,
    chit: 2,
    cstam: 8,
    crest: 4,
    cgiv: 4,
    wps: 5,
    near: 0.75,
    cat: 1.2,
    robot: 12,
    rspd: 7.6,
    alert: 1.5,
    slap: 3,
  },
];
const LEN = 340; // 一晚的秒數
const RANKS = [
  [0, '迷路的小蟲'],
  [80, '廚房過客'],
  [200, '角落居民'],
  [380, '小強'],
  [600, '強哥'],
  [900, '一家之主'],
  [1300, '蟑螂王'],
];
const DEATH = {
  slipper: ['你被拍扁了', '42 號藍白拖，左右腳都有可能。'],
  stomp: ['你被踩到了', '屋主甚至沒有發現。'],
  tissue: ['你被衛生紙包走了', '裝死裝太久，就真的死了。'],
  cat: ['你變成貓的玩具', '牠玩了十分鐘，然後就睡著了。'],
  robot: ['你被吸進集塵盒', '裡面有三根頭髮和一顆鈕扣。'],
  glue: ['你住進了溫馨小屋', '免費入住，沒有退房。'],
  poison: ['你中毒了', '最後看到的是檸檬香味。'],
};
const FACTS = [
  '蟑螂每秒能跑約 50 個身長，換算成人大約時速 300 公里。',
  '美洲蟑螂能鑽進約 3 公釐高的縫隙，大概兩枚硬幣疊起來的厚度。',
  '蟑螂沒有頭還能活上好幾天，因為牠用身體側面的氣孔呼吸。',
  '蟑螂斷掉的腳，下次蛻皮時會長回來。',
  '蟑螂能憋氣大約 40 分鐘。',
  '全世界有四千多種蟑螂，會住進人家裡的只有大約三十種。',
  '蟑螂的祖先在三億年前就出現了，比恐龍還早。',
];
const store = {
  get(k, d) {
    try {
      return JSON.parse(localStorage.getItem('roach.' + k)) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('roach.' + k, JSON.stringify(v));
    } catch {
      /* 無痕模式 */
    }
  },
};

const In = {
  k: {},
  dx: 0,
  dy: 0,
  jx: 0,
  jy: 0,
  fly: false,
  eat: false,
  sense: false,
  sens: store.get('sens', 1),
  comfy: store.get('comfy', TOUCH), // 防暈
  fov: store.get('fov', 0),
  full: store.get('full', TOUCH),
  drag: null,
  stick: null,
  locked: false,
};
// 全螢幕（iPhone 的瀏覽器不支援，會自動略過）
const Full = {
  ok: !!(document.fullscreenEnabled || document.webkitFullscreenEnabled),
  get on() {
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  },
  async enter() {
    if (!this.ok || !In.full || this.on) return;
    const e = document.documentElement;
    try {
      await (e.requestFullscreen ? e.requestFullscreen({ navigationUI: 'hide' }) : e.webkitRequestFullscreen());
      if (TOUCH) await screen.orientation?.lock?.('landscape');
    } catch {
      /* 被瀏覽器拒絕就照原本大小玩 */
    }
  },
  exit() {
    if (this.on) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
  },
};
const Gm = {
  st: 'load',
  on: false,
  time: 0,
  nightT: 0,
  night: 0,
  al: 0,
  slow: 0,
  shk: 0,
  talkT: 0,
  clouds: [],
  ride: 0,
  sense: 0,
  lampK: 0,
  fx: { hurt: 0, poison: 0 },
  stat: {},
  tut: {},
  tipT: 0,
  popN: 0,
  combo: 0,
  comboT: 0,
  frame: 0,
  get diff() {
    return NIGHTS[min(this.night, 2)];
  },
  /* ---- 啟動 ---- */
  async boot() {
    const prog = (p, t) => {
        $('bar').style.width = p + '%';
        if (t) $('loadt').textContent = t;
      },
      tick = () => new Promise((r) => setTimeout(r, 20));
    $('fact').textContent = pick(FACTS);
    try {
      prog(8, '正在載入 3D 引擎');
      // 先用專案自帶的；直接雙擊 index.html（file://）時瀏覽器不准載入本機模組，才改走 CDN
      const urls = [
        new URL('vendor/three.module.min.js', document.baseURI).href,
        'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js',
        'https://unpkg.com/three@0.170.0/build/three.module.min.js',
      ];
      let e;
      for (const u of urls) {
        try {
          THREE = await import(u);
          break;
        } catch (x) {
          e = x;
        }
      }
      if (!THREE) throw e;
      prog(30, '正在準備字型');
      const txt =
        '廚房有蟑螂記得買黏蟑屋！十二月珍奶半糖少冰鹽酥雞趁熱吃小心燙・鳳梨酥聖誕快樂給老公辛苦了溫馨歡迎光臨免費入住回家克醬油香米酒變形斷捨離昆蟲小強求生指南台灣大全睡眠革命如何克服恐懼拖鞋的歷史貓心事居收納術0123456789';
      await Promise.race([
        Promise.all(
          ['900 40px "WD XL Lubrifont TC"', '700 40px "Chiron GoRound TC"', '900 40px "Chiron GoRound TC"'].map((f) =>
            document.fonts.load(f, txt).catch(() => 0),
          ),
        ),
        new Promise((r) => setTimeout(r, 4500)),
      ]);
      prog(42, '正在關燈');
      await tick();
      Gfx.init($('c'), TOUCH || min(screen.width, screen.height) < 700);
      makeMats();
      makeActorMats();
      await tick();
      prog(56, '正在佈置房間');
      await tick();
      buildWorld2();
      prog(74, '正在叫醒貓');
      await tick();
      this.human = new Human();
      this.cat = new Cat();
      this.robot = new Robot();
      this.babies = new Babies();
      this.crumbs = new Crumbs();
      Fx.init();
      this.player = new Player();
      this.hero();
      await tick();
      prog(84, '正在計算陰影');
      await tick();
      const c = 0.5;
      Gfx.U.uSdf.value = (() => {
        const nx = 132,
          ny = 56,
          nz = 92,
          t = new THREE.Data3DTexture(Sdf.bake(-33, -0.5, -23, c, nx, ny, nz), nx, ny, nz);
        t.format = THREE.RedFormat;
        t.type = THREE.UnsignedByteType;
        t.minFilter = t.magFilter = THREE.LinearFilter;
        t.unpackAlignment = 1;
        t.needsUpdate = true;
        return t;
      })();
      Nav.build();
      CatNav.build([0.6, 1.5, 3, 4.6], 1.2);
      this.resize();
      Lights.init();
      prog(92, '正在點亮聖誕樹');
      await tick();
      this.player.vm.visible = this.player.head.visible = false;
      Lights.update(0, 1);
      Gfx.scene.environment = null;
      Gfx.r.shadowMap.needsUpdate = true;
      Gfx.env.night = Gfx.capture(v3(-1, 9, 1));
      Lights.tgt = 1;
      Lights.update(0, 1);
      Gfx.scene.environment = null;
      Gfx.r.shadowMap.needsUpdate = true;
      Gfx.env.day = Gfx.capture(v3(-1, 9, 1));
      Lights.tgt = 0;
      Lights.update(0, 1);
      Lights.moon.shadow.autoUpdate = false;
      Lights.moon.shadow.needsUpdate = true;
      this.crumbs.reset();
      Gfx.scene.environment = Gfx.env.night;
      Gfx.r.setRenderTarget(Gfx.rtMain);
      Gfx.r.compile(Gfx.scene, Gfx.cam);
      prog(100, '好了');
      await tick();
      this.title();
      this.last = performance.now();
      requestAnimationFrame((t) => this.loop(t));
      this.loaded = true;
    } catch (err) {
      console.error(err);
      $('loadt').textContent = !THREE ? '3D 引擎載入失敗，請檢查網路後重新整理。' : '這個瀏覽器無法啟動 3D 畫面（需要 WebGL2）。';
      $('bar').parentNode.style.display = 'none';
      this.err = err;
    }
  },
  resize() {
    const w = innerWidth,
      h = innerHeight;
    if (w > 4 && h > 4) {
      Gfx.resize(w, h);
      for (const m of [W.dust, this.crumbs.gm]) m.uniforms.h.value = Gfx.H;
    }
  },
  // 標題畫面的主角
  hero() {
    const g = (this.hr = new THREE.Group()),
      k = new Kit();
    k.add('roach', roachGeo(), { uv: 1 });
    const o = K;
    k.add('cloth', Geo.torus(0.082, 0.024, 10, 24), { p: [0, 0.2, -0.4], r: [PI / 2 - 0.35, 0, 0], c: '#fbf8f0' });
    const h = Geo.lathe(
        [
          [0.084, 0],
          [0.07, 0.05],
          [0.045, 0.11],
          [0.018, 0.17],
          [0, 0.19],
        ],
        20,
      ),
      P = h.attributes.position;
    for (let i = 0; i < P.count; i++) {
      const y = P.getY(i);
      P.setX(i, P.getX(i) + y * y * 3.2);
      P.setY(i, y - y * y * 1.4);
    }
    h.computeVertexNormals();
    k.add('cloth', h, { p: [0, 0.2, -0.4], r: [0.35, 0, 0], c: '#c01f2b' });
    k.add('cloth', Geo.sph(0.028, 12, 8), { p: [0.115, 0.325, -0.355], c: '#fff' });
    k.build(g);
    K = o;
    this.hant = [-1, 1].map((s) => new Antenna(g, s, 1.05, 0.0075, 24));
    Gfx.scene.add(g);
  },
  title() {
    this.st = 'title';
    this.on = false;
    this.player.vm.visible = this.player.head.visible = false;
    this.hr.visible = true;
    this.human.reset();
    this.cat.reset();
    this.robot.reset();
    Lights.set(false);
    Lights.fl = 0;
    document.body.dataset.s = 'title';
    const b = store.get('best', 0),
      n = store.get('open', 0);
    $('best').textContent = b ? `最高紀錄：${b} 隻子孫` : '';
    [...$('nights').children].forEach((e, i) => {
      e.disabled = i > n;
      e.setAttribute('aria-pressed', i === this.night);
    });
    Snd.play('title');
  },
  start(n = this.night) {
    this.night = n;
    Full.enter();
    Snd.init();
    Snd.play('sneak');
    this.hr.visible = false;
    this.player.vm.visible = this.player.head.visible = true;
    this.player.reset();
    this.human.reset();
    this.cat.reset();
    this.robot.reset();
    this.robot.ran = 0;
    this.babies.reset();
    this.crumbs.reset();
    W.foods.forEach((f) => {
      f.eaten = false;
      f.prog = 0;
      f.g.visible = true;
      f.g.scale.setScalar(f.g.userData.s);
    });
    Object.assign(this, {
      st: 'play',
      on: true,
      nightT: 0,
      al: n ? 30 : 22,
      slow: 0,
      shk: 0,
      clouds: [],
      ride: 0,
      rode: 0,
      kids: 0,
      nut: 0,
      combo: 0,
      comboT: 0,
      visits: 0,
      eggT: 0,
      pop0: 0,
      spotted: 0,
      tut: { t: 0, i: 0 },
      stat: {},
      near_: 0,
      fly_: 0,
      laid: 0,
      done: false,
    });
    Object.assign(this.fx, { hurt: 0, poison: 0 });
    Lights.set(false);
    Lights.fl = 0;
    Lights.k = 0;
    document.body.dataset.s = 'play';
    this.lock();
    this.banner(this.diff.name, this.diff.sub);
    this.foodList();
    this.hudHp();
    this.wake = 1;
    $('pops').textContent = '';
  },
  lock() {
    if (TOUCH) return;
    try {
      const p = $('c').requestPointerLock?.();
      p?.catch?.(() => {
        In.nolock = !In.had;
      });
    } catch {
      In.nolock = !In.had;
    }
  },
  pause(v) {
    if (v && this.st === 'play') {
      this.st = 'pause';
      document.body.dataset.s = 'pause';
      Snd.c?.suspend?.();
      document.exitPointerLock?.();
      $('resume').focus({ preventScroll: true });
    } else if (!v && this.st === 'pause') {
      this.st = 'play';
      document.body.dataset.s = 'play';
      Snd.c?.resume?.();
      In.k = {};
      Full.enter();
      this.lock();
    }
  },
  /* ---- 事件 ---- */
  pop(t, n = 0, c = '') {
    const e = document.createElement('div');
    e.className = 'pop ' + c;
    const b = document.createElement('b');
    b.textContent = t;
    e.append(b);
    if (n) {
      const s = document.createElement('i');
      s.textContent = '+' + n;
      e.append(s);
      this.nut += n;
    }
    $('pops').prepend(e);
    while ($('pops').children.length > 4) $('pops').lastChild.remove();
    setTimeout(() => e.remove(), 2300);
  },
  tip(t, s = 4) {
    $('tip').innerHTML = t.replace(/\[(.+?)\]/g, '<kbd>$1</kbd>');
    $('tip').classList.add('on');
    this.tipT = s;
  },
  say(t) {
    $('say').lastElementChild.textContent = t;
    $('say').classList.add('on');
    this.talkT = 1.1 + t.length * 0.11;
    if (this.human.st !== 'panic' && this.human.st !== 'stun') Snd.talk(ceil(t.length * 0.8));
  },
  banner(a, b) {
    $('ban').firstElementChild.textContent = a;
    $('ban').lastElementChild.textContent = b;
    $('ban').classList.remove('on');
    void $('ban').offsetWidth;
    $('ban').classList.add('on');
  },
  alert(v) {
    if (!this.human.active) this.al += v * this.diff.alert;
  },
  shake(k) {
    this.shk = max(this.shk, k);
  },
  danger() {},
  crumb(b) {
    this.combo = this.comboT > 0 ? this.combo + 1 : 1;
    this.comboT = 2.6;
    const v = b.gold ? 5 : 1;
    this.nut += v;
    this.player.energy = min(100, this.player.energy + (b.gold ? 45 : 5));
    Snd.crumb(this.combo - 1, b.gold);
    Fx.spark(v3(b.x, b.y, b.z), b.gold ? 14 : 5, b.gold ? [2, 1.3, 0.3] : [1.2, 0.85, 0.4], b.gold ? 3 : 1.6);
    if (b.gold) this.pop('糖粒！翅膀充電', 0, 'gold');
    if (this.combo % 8 === 0) this.pop(`連吃 ${this.combo} 口`, this.combo / 4, 'gold');
    this.bump('nut');
  },
  bump(i) {
    const e = $(i);
    e.classList.remove('bump');
    void e.offsetWidth;
    e.classList.add('bump');
  },
  hurt(n, why, dir) {
    const P = this.player;
    if (!this.on || P.dead || P.inv > 0 || this.st !== 'play') return;
    if (why === 'slipper') n = this.diff.slap;
    P.hp -= n;
    P.inv = 1.4;
    P.fake = false;
    this.fx.hurt = 1;
    this.shake(1.2);
    navigator.vibrate?.(60);
    Snd.hurt();
    this.hudHp();
    if (P.hp <= 0) this.kill(why);
    else {
      this.pop(n > 1 ? `斷了 ${n} 隻腳` : '斷了一隻腳', 0, 'bad');
      if (!this.tut.heal) {
        this.tut.heal = 1;
        this.tip('帶著食物回巢產卵，斷掉的腳就會長回來', 5);
      }
    }
  },
  kill(why) {
    const P = this.player;
    if (P.dead) return;
    P.hp = 0;
    P.dead = true;
    P.deadT = 0;
    P.fake = false;
    P.flying = false;
    P.squash = why === 'slipper' || why === 'stomp' ? 1 : 0;
    this.hudHp();
    this.fx.hurt = 1;
    Snd.squash();
    Snd.lose();
    Snd.play('none');
    this.slow = 0.9;
    this.over = { why, t: 0 };
    document.exitPointerLock?.();
  },
  nearMiss(d) {
    if (this.nmT > this.time) return;
    this.nmT = this.time + 0.8;
    this.slow = 0.55;
    Snd.near();
    this.near_++;
    this.pop(d < 1.9 ? '極限閃避' : '驚險閃避', d < 1.9 ? 12 : 6, 'gold');
  },
  onSpotted() {
    this.spotted++;
    Snd.play('hunt');
    if (!this.tut.hunt) {
      this.tut.hunt = 1;
      this.tip(TOUCH ? '被發現了！躲進家具底下，或按 [裝死]' : '被發現了！躲進家具底下，或按 [F] 裝死', 5);
    }
  },
  onClimb() {
    if (this.tut.climb) return;
    this.tut.climb = 1;
    if (this.tipT <= 0) this.tip('繼續往前推，就會爬上去', 2.5);
  },
  onLost() {
    Snd.play('sneak');
    this.pop('成功躲過', 8);
  },
  onPanic(w) {
    Snd.play('sneak');
    this.shake(0.4);
    this.slow = 0.7;
  },
  onLeave(p) {
    Snd.play('sneak');
    this.visits++;
    this.al = p ? 0 : 8;
    if (!this.spotted0) this.spotted0 = 1;
  },
  onBrick() {
    this.pop('屋主踩到積木', 25, 'gold');
  },
  onGlue() {
    this.tip(TOUCH ? '黏住了！連點 [跳] 掙脫' : '黏住了！連按 [空白鍵] 掙脫', 4);
  },
  lightOn() {
    this.wakeL = 1;
    if (!this.tut.light) {
      this.tut.light = 1;
      this.tip('燈亮了！快躲進冰箱、沙發或櫃子底下', 5);
    } else if (Sdf.ray(this.player.pos, v3(0, 1, 0), 14) > 12) this.pop('燈亮了，快躲', 0, 'bad');
  },
  onCat() {
    if (this.human.st !== 'hunt') Snd.play('hunt');
    if (!this.tut.meow1) {
      this.tut.meow1 = 1;
      this.tip('貓盯上你了！蹲低扭屁股就是要撲了，快往旁邊閃', 5);
    } else this.pop('貓盯上你了', 0, 'bad');
  },
  offCat(why) {
    if (this.human.st !== 'hunt') Snd.play('sneak');
    const s = { lost: '甩掉貓了', fake: '貓玩膩了', tired: '貓跑累了', bored: '貓叫累了' }[why];
    if (s) this.pop(s, 8);
  },
  onMeow() {
    if (this.human.active) return;
    this.al += 7;
    if (!this.tut.meow2) {
      this.tut.meow2 = 1;
      this.tip('貓一直對著你叫，屋主快被吵醒了', 4);
    }
  },
  catSleep(c) {
    if (c) this.pop('一二三木頭人', 10, 'gold');
  },
  /* ---- 主迴圈 ---- */
  loop(now) {
    requestAnimationFrame((t) => this.loop(t));
    const rd = (now - this.last) / 1000;
    this.last = now;
    if (document.hidden) return;
    const dt = clamp(rd, 0.001, 0.05);
    if (this.st !== 'pause') {
      this.step(dt);
      Gfx.tune(min(rd, 0.2));
    }
    if (this.st !== 'pause' || this.frame % 10 === 0) Gfx.render();
    this.frame++;
  },
  step(rdt) {
    let k = 1;
    if (this.slow > 0) {
      this.slow -= rdt;
      k = 0.28;
    }
    const dt = rdt * k;
    this.time += dt;
    Gfx.U.uTime.value = this.time;
    this.shk = max(0, this.shk - rdt * 2.6 * max(0.4, this.shk));
    const P = this.player,
      H = this.human;
    this.lampK = Lights.k;
    if (this.st === 'play') {
      this.play(dt, rdt);
    } else if (this.st === 'title') this.titleCam(rdt);
    else if (this.st === 'over') {
      P.update(dt, { x: 0, y: 0, dx: 0, dy: 0 });
      H.update(dt, this);
    }
    this.cat.update(dt, this);
    this.robot.update(dt, this);
    this.babies.update(dt, this);
    this.crumbs.update(dt, this);
    Lights.update(rdt, this.time);
    if ((H.active || W.doorA > 0 || this.cat.up) && this.frame % (Gfx.mobile ? 6 : 2) === 0)
      Lights.moon.shadow.needsUpdate = true;
    Fx.update(dt, Lights.k);
    this.steam(dt);
    const c = Gfx.cam,
      w = v3().setFromMatrixPosition(c.matrixWorld);
    if (this.st === 'title') {
      Lights.eyeP = this.key;
      Lights.eyeK = 5.5;
    } else {
      Lights.eyeP = (Lights.eyeP_ = Lights.eyeP_ || v3()).copy(P.pos).addScaledVector(P.n, 0.75).addScaledVector(P.f, -0.25);
      Lights.eyeK = Lights.k > 0.5 ? 0.12 : 1.05;
    }
    W.dust.uniforms.uC.value.copy(w);
    W.rugU.uPl.value.copy(this.st === 'title' ? v3(0, -9, 0) : P.pos);
    const hr = this.st === 'play' ? (this.nightT / LEN) * 6 : 2.6;
    W.hands[0].rotation.set(-0, 0, 0);
    W.hands.forEach((h, i) => {
      h.rotation.x = (i ? hr : hr / 12) * TAU;
    });
    // 自動對焦
    if (this.st !== 'title' && this.frame % 3 === 0) {
      const f = v3(0, 0, -1).applyQuaternion(c.quaternion);
      let d = Sdf.ray(w, f, 40);
      if (H.g.visible) {
        const q = H.torso.position
            .clone()
            .add(v3(0, 2, 0))
            .sub(w),
          L = q.length();
        if (q.dot(f) / L > 0.8) d = min(d, L);
      }
      this.fd = max(2.2, d);
    }
    this.foc = damp(this.foc || 5, this.st === 'title' ? this.tf : this.fd || 6, 6, rdt);
    Gfx.set(Gfx.mPre, 'foc', this.foc);
    Gfx.set(Gfx.mPre, 'ap', this.st === 'title' ? 0.95 : this.slow > 0 ? 0.75 : 0.34);
    const F = Gfx.F,
      U = Gfx.mFin.uniforms;
    this.fx.hurt = max(0, this.fx.hurt - rdt * 1.1);
    this.sense = damp(this.sense, this.st === 'play' && In.sense && !P.dead ? 1 : 0, 9, rdt);
    U.time.value = this.time;
    U.hurt.value = max(this.fx.hurt, P.hp <= 2 && this.st === 'play' ? 0.22 + 0.1 * sin(this.time * 5) : 0);
    U.poison.value = this.fx.poison;
    U.fxk.value = In.comfy ? 0 : 1;
    U.tun.value = this.st === 'title' || P.tun < 0.01 ? 0 : P.tun;
    U.sense.value = this.sense < 0.01 ? 0 : this.sense;
    U.slow.value = damp(U.slow.value, this.slow > 0 && !P.dead ? 1 : 0, 10, rdt);
    this.wake = damp(this.wake || 0, 0, 1.6, rdt);
    U.wake.value = this.wake < 0.02 ? 0 : this.wake;
    U.fade.value = damp(U.fade.value, this.fadeT ?? 1, 4, rdt);
    U.bloom.value = Lights.k > 0.5 ? 0.22 : 0.5;
  },
  play(dt, rdt) {
    const P = this.player,
      H = this.human,
      I = this.input(rdt);
    if (!P.dead) this.nightT += dt;
    this.talkT -= dt;
    if (this.talkT <= 0) $('say').classList.remove('on');
    this.tipT -= rdt;
    if (this.tipT <= 0) $('tip').classList.remove('on');
    if ((this.comboT -= dt) <= 0) this.combo = 0;
    this.eating(dt, I);
    P.update(dt, I);
    H.update(dt, this);
    // 警戒：時間 + 噪音
    if (!H.active) {
      this.al += dt * (0.82 + (P.dash > 0.5 ? 1.1 : 0)) * this.diff.alert;
      if (this.al >= 100) {
        this.al = 100;
        H.visit();
        this.tip('腳步聲接近了…', 3);
      }
    }
    // 飛撲屋主
    if (P.air && !P.dead && H.g.visible && H.st !== 'panic' && P.airT > 0.15) {
      const h = H.head.localToWorld(v3(0, 1.4, 0.3)),
        b = H.torso.localToWorld(v3(0, 2.4, 0));
      const dh = P.pos.distanceTo(h),
        db = P.pos.distanceTo(b);
      if (dh < 2.5 || db < 2.7) {
        const face = dh < 2.5;
        this.pop(face ? '臉部著陸' : '飛撲成功', face ? 50 : 25, 'gold');
        this.fly_++;
        H.panic(this, 'fly');
        const v = v3()
          .subVectors(P.pos, face ? h : b)
          .setY(0)
          .normalize()
          .multiplyScalar(12);
        v.y = 5;
        P.vel.copy(v);
        this.shake(0.8);
      }
    }
    // 毒霧
    let po = 0;
    this.clouds = this.clouds.filter((c) => (c.t -= dt) > 0);
    for (const c of this.clouds) {
      if (R() < dt * 26)
        Fx.smoke.add(
          c.p.clone().add(v3(rr(-1, 1), rr(-0.1, 0.6), rr(-1, 1)).multiplyScalar(c.r * 0.75)),
          v3(rr(-0.5, 0.5), rr(0, 0.3), rr(-0.5, 0.5)),
          [0.5, 0.95, 0.35, 0.3],
          rr(1.4, 2.6),
          2.2,
          0.8,
          0.5,
        );
      if (P.pos.distanceTo(c.p) < c.r && !P.dead) po = 1;
    }
    this.fx.poison = damp(this.fx.poison, po, 3, dt);
    if (po) {
      this.pt = (this.pt || 0) + dt;
      if (this.pt > 1.3) {
        this.pt = 0;
        this.hurt(1, 'poison');
      }
    } else this.pt = 0.4;
    // 回巢產卵
    const nd = hypot(P.pos.x - W.nest.x, P.pos.z - W.nest.z),
      home = nd < 3.3 && P.pos.y < 1.4 && !P.dead;
    if (home && this.nut >= 10) {
      if ((this.eggT -= dt) < 0) {
        this.eggT = 0.3;
        this.nut -= 10;
        this.kids += 16;
        this.laid++;
        Snd.hatch(min(this.laid % 9, 8));
        this.babies.add(4);
        Fx.spark(W.nest.clone().setY(0.5), 9, [1.6, 0.9, 0.3], 2.4);
        if (P.hp < 6) {
          P.hp++;
          this.hudHp();
        }
        this.bump('kids');
        if (this.nut < 10) {
          this.nut = floor(this.nut);
          this.pop(`孵出 ${this.laid * 16 - (this.laid0 || 0)} 隻小蟑螂`, 0, 'gold');
          this.laid0 = this.laid * 16;
        }
      }
    } else this.eggT = 0.25;
    const left = W.foods.filter((f) => !f.eaten).length;
    if (!left && home && this.nut < 10 && !P.dead) this.finish('all');
    if (this.nightT >= LEN && !P.dead) this.finish('dawn');
    if (P.dead) {
      this.over.t += rdt;
      if (this.over.t > 2.1) this.finish('dead');
    }
    // 危險心跳
    const C = this.cat,
      hp = H.st === 'hunt' ? H.p : C.hunting ? C.p : null;
    if (hp && !P.dead) {
      if ((this.hb = (this.hb || 0) - rdt) < 0) {
        this.hb = clamp(hypot(hp.x - P.pos.x, hp.z - P.pos.z) / 24, 0.42, 1);
        Snd.heart();
      }
    }
    Snd.loops(P, 1 - clamp(nd / 14, 0, 1));
    this.tutor(dt, P, nd);
    if (this.frame % 2 === 0) this.hud(P, H);
  },
  eating(dt, I) {
    const P = this.player;
    let t = null,
      bd = 1e9;
    if (!P.dead && !P.air && !P.fake && P.stuck <= 0)
      for (const f of W.foods) {
        if (f.eaten) continue;
        const d = f.pos.distanceTo(P.pos);
        if (d < 1.55 && d < bd) {
          bd = d;
          t = f;
        }
      }
    const want = t && (I.eat || (TOUCH && P.speed < 2.4));
    this.target = t;
    $('eat').classList.toggle('on', !!t);
    if (t) {
      $('eatn').textContent = t.name;
      $('eatp').style.width = t.prog * 100 + '%';
    }
    P.eat = damp(P.eat, want ? 1 : 0, 12, dt);
    if (P.eat < 0.02) P.eat = 0;
    if (!want) return;
    const p0 = floor(t.prog * 9);
    t.prog += dt / 2.1;
    this.alert(dt * 3.5);
    t.g.scale.setScalar(t.g.userData.s * (1 - t.prog * 0.85));
    if (floor(t.prog * 9) !== p0) {
      Snd.chomp();
      this.shake(0.09);
      Fx.burst(t.pos, v3(0, 1, 0), 5, '#e2b06a', 2);
    }
    if (t.prog >= 1) {
      t.eaten = true;
      t.g.visible = false;
      this.pop(t.name, 20, 'food');
      P.energy = 100;
      Snd.feast();
      Fx.spark(t.pos, 26, [2, 1.2, 0.4], 4);
      this.foodList();
      const l = W.foods.filter((f) => !f.eaten).length;
      if (l) this.tip(`${t.line}。還剩 ${l} 道美食`, 3.6);
      else {
        this.tip('八大美食全部吃到了！帶回冰箱底下的巢', 7);
        this.banner('全部吃到了', '現在活著回家');
      }
    }
  },
  steam(dt) {
    if (R() < dt * 9) {
      const f = W.foods.filter((f) => f.id === 'xlb' || f.id === 'lurou' || f.id === 'chicken'),
        q = pick(f),
        o = { xlb: [2, 1.6, -1.6], lurou: [0, 1.2, -2], chicken: [0, 2.4, -1.6] }[q.id];
      Fx.smoke.add(
        q.pos.clone().add(v3(o[0] + rr(-0.6, 0.6), o[1], o[2] + rr(-0.6, 0.6))),
        v3(rr(-0.2, 0.2), rr(0.8, 1.6), rr(-0.2, 0.2)),
        [0.8, 0.8, 0.85, 0.13],
        rr(0.5, 0.9),
        2.4,
        1.6,
        0.1,
      );
    }
  },
  tutor(dt, P, nd) {
    const T = this.tut;
    if (this.night || T.i > 5 || this.human.active) return;
    T.t += dt;
    const K_ = TOUCH;
    const S = [
      [
        2.6,
        () =>
          K_
            ? '左邊拖曳移動，拖出圈外才衝刺；右邊滑動看四周'
            : `[W][A][S][D] 移動，[Shift] 衝刺，${In.nolock ? '按住滑鼠拖曳' : '滑鼠'}看四周`,
        () => T.t > 5 && P.speed > 3,
      ],
      [0.4, () => '亮晶晶的碎屑走過去就能吃', () => this.nut >= 3],
      [
        0.4,
        () => (In.comfy ? '對著牆壁或櫃子一直往前推，就會爬上去' : '往牆壁或櫃子直接跑過去，就會爬上去'),
        () => abs(P.n.y) < 0.5 && !P.air,
      ],
      [0.4, () => (K_ ? '點 [跳] 跳躍，按住就能飛' : '[空白鍵] 跳躍，按住就能飛'), () => this.stat.fly],
      [0.4, () => (K_ ? '按住 [聞] 用觸角聞出八大美食的位置' : '按住 [Q] 用觸角聞出八大美食的位置'), () => this.sense > 0.8],
      [3, () => '吃飽後回冰箱底下產卵，天亮前吃遍八大美食', () => T.t > 8],
    ];
    const s = S[T.i];
    if (!s) return;
    if (T.t > s[0] && !T.shown) {
      T.shown = 1;
      this.tip(s[1](), 60);
    }
    if (T.shown && s[2]()) {
      T.i++;
      T.t = 0;
      T.shown = 0;
      this.tipT = min(this.tipT, 0.3);
    }
  },
  finish(why) {
    if (this.done) return;
    this.done = true;
    this.on = false;
    this.st = 'over';
    const P = this.player,
      dead = why === 'dead',
      eaten = W.foods.filter((f) => f.eaten).length;
    document.exitPointerLock?.();
    Snd.loops({ flying: 0, vel: v3() }, 0);
    Snd.robot(0);
    this.talkT = 0;
    $('say').classList.remove('on');
    $('tip').classList.remove('on');
    if (!dead) {
      Snd.play('title');
      Snd.win();
    }
    const bonus = why === 'all' ? 160 + round((LEN - this.nightT) * 0.8) : 0;
    this.kids += bonus;
    const best = store.get('best', 0),
      rec = this.kids > best;
    if (rec) store.set('best', this.kids);
    if (!dead && this.night < 2) store.set('open', max(store.get('open', 0), this.night + 1));
    let rank = RANKS[0][1];
    for (const [n, r] of RANKS) if (this.kids >= n) rank = r;
    $('rt').textContent = dead ? DEATH[this.over.why][0] : why === 'all' ? '美食全制霸' : '天亮了';
    $('rs').textContent = dead
      ? DEATH[this.over.why][1]
      : why === 'all'
        ? `你在天亮前吃遍八大美食，還平安回到家。提早收工多孵了 ${bonus} 隻。`
        : '屋主起床了，你躲回冰箱底下睡覺。';
    $('rk').textContent = this.kids;
    $('rr').textContent = rank + (rec && this.kids ? '，新紀錄' : '');
    const m = floor((this.nightT / LEN) * 360);
    $('rows').innerHTML = [
      ['吃到的美食', `${eaten} / 8`],
      ['活到凌晨', `${floor(m / 60)}:${String(m % 60).padStart(2, '0')}`],
      ['驚險閃避', this.near_ + ' 次'],
      ['飛撲屋主', this.fly_ + ' 次'],
    ]
      .map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`)
      .join('');
    $('rf').textContent = pick(FACTS);
    const nx = !dead && this.night < 2;
    $('next').hidden = !nx;
    $('next').textContent = nx ? `前往${NIGHTS[this.night + 1].name}` : '';
    $('again').className = nx ? 'b2' : 'b1';
    document.body.dataset.s = 'over';
    (nx ? $('next') : $('again')).focus({ preventScroll: true });
  },
  titleCam(dt) {
    const t = this.time,
      c = Gfx.cam,
      p = innerWidth / innerHeight < 0.9,
      o = v3(1.5, 0, -5.2);
    this.hr.position.copy(o);
    this.hr.rotation.set(0, p ? -2.5 : -2.25, 0);
    this.hr.scale.setScalar(1.6);
    this.hant.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.update(t, v3(s * 0.035, 0.13, -0.48), s * 0.46, 0.74, sin(t * 0.7) * 0.25, 0, 1.4);
    });
    const a = sin(t * 0.13) * 0.3;
    if (p) {
      c.position.set(o.x - 0.2 + a * 0.3, 1.35, o.z + 3.9);
      c.lookAt(o.x + 0.3, 1.72, o.z - 1);
    } else {
      c.position.set(o.x - 1.55 + a, 0.92 + sin(t * 0.2) * 0.08, o.z + 2.25);
      c.lookAt(o.x - 0.15 + a * 0.4, 0.66, o.z - 0.7);
    }
    c.fov = damp(c.fov, p ? 62 : 54, 5, dt);
    c.updateProjectionMatrix();
    c.updateMatrixWorld();
    this.tf = c.position.distanceTo(o) - 0.25;
    this.key = o.clone().add(v3(-0.6, 1.9, 1.6));
  },
  /* ---- 輸入 ---- */
  input(dt) {
    const k = In.k,
      s = 0.0021 * In.sens;
    const I = {
      x: (k.KeyD || 0) - (k.KeyA || 0) + In.jx,
      y: (k.KeyW || k.ArrowUp || 0) - (k.KeyS || k.ArrowDown || 0) + In.jy,
      dash: !!(k.ShiftLeft || k.ShiftRight) || In.jd,
      fly: !!k.Space || In.fly,
      eat: !!k.KeyE || In.eat,
      dx: In.dx * s + ((k.ArrowRight || 0) - (k.ArrowLeft || 0)) * dt * 2.4,
      dy: In.dy * s,
    };
    In.dx = In.dy = 0;
    return I;
  },
  fake() {
    const P = this.player;
    if (this.st !== 'play' || P.dead || P.air || P.stuck > 0) return;
    P.fake = !P.fake;
    if (P.fake) {
      Snd.land();
      if (!this.tut.fake) {
        this.tut.fake = 1;
        this.tip('裝死中。屋主會以為你死了，靠近時再突然醒來', 4.5);
      }
    } else this.human.fk = 0;
  },
  /* ---- 介面 ---- */
  foodList() {
    $('foods').innerHTML = W.foods.map((f) => `<li class="${f.eaten ? 'x' : ''}">${f.name}</li>`).join('');
    $('fc').textContent = W.foods.filter((f) => f.eaten).length + ' / 8';
    if (!this.mk)
      this.mk = W.foods
        .map((f) => {
          const e = document.createElement('div');
          e.className = 'mk';
          e.innerHTML = `<b>${f.name}</b><i></i>`;
          $('marks').append(e);
          return e;
        })
        .concat(
          (() => {
            const e = document.createElement('div');
            e.className = 'mk nest';
            e.innerHTML = '<b>回巢</b><i></i>';
            $('marks').append(e);
            return e;
          })(),
        );
  },
  hudHp() {
    const h = this.player.hp;
    document.querySelectorAll('#roach .l').forEach((e, i) => e.classList.toggle('off', i >= h));
    $('roach').classList.toggle('low', h <= 2);
    this.bump('roach');
  },
  hud(P, H) {
    const m = floor((this.nightT / LEN) * 360);
    $('clk').textContent = `${floor(m / 60)}:${String(m % 60).padStart(2, '0')}`;
    $('nut').textContent = floor(this.nut);
    $('kids').textContent = this.kids;
    $('en').style.width = P.energy + '%';
    const hu = H.active,
      ct = !hu && this.cat.hunting; // 只有貓在追
    $('al').style.width = (hu ? clamp(H.st === 'hunt' || H.st === 'inspect' ? 1 : H.det, 0, 1) * 100 : ct ? 100 : this.al) + '%';
    $('alt').textContent = ct
      ? '貓在追你'
      : !hu
        ? '屋主警覺'
        : {
            coming: '有人來了',
            enter: '屋主進來了',
            search: H.det > 0.15 ? '好像看到你了' : '屋主正在巡視',
            hunt: '屋主在追你',
            inspect: '屋主以為你死了',
            panic: '屋主嚇跑了',
            stun: '踩到積木了',
            leave: '屋主要走了',
          }[H.st] || '';
    $('top').className = ct ? 'hot' : hu ? (H.st === 'hunt' ? 'hot' : 'warn') : this.al > 80 ? 'warn' : '';
    // 屋主方位；屋主不在時指向追你的貓
    const c = Gfx.cam,
      l = c.worldToLocal(ct ? this.cat.p.clone().setY(2.5) : H.p.clone().setY(8)),
      a = atan2(l.x, -l.z),
      seen = l.z < 0 && abs(l.x / -l.z) < Math.tan((c.fov * PI) / 360) * c.aspect * 0.8,
      sh = (ct || (hu && H.st !== 'panic')) && !P.dead && !seen;
    $('dir').style.opacity = sh ? (ct || H.st === 'hunt' ? 1 : 0.55) : 0;
    if (sh) {
      $('dir').style.transform = `rotate(${a}rad)`;
      $('dir').classList.toggle('hot', ct || H.st === 'hunt');
    }
    // 目標標記
    let nr = null,
      nd = 1e9;
    W.foods.forEach((f) => {
      if (!f.eaten) {
        const d = f.pos.distanceTo(P.pos);
        if (d < nd) {
          nd = d;
          nr = f;
        }
      }
    });
    const W_ = innerWidth,
      H_ = innerHeight,
      v = v3();
    const put = (e, p, on, y = 0.9) => {
      if (!on || P.dead) {
        e.style.opacity = 0;
        return;
      }
      v.copy(p).setY(p.y + y);
      const d = P.pos.distanceTo(p);
      v.applyMatrix4(c.matrixWorldInverse);
      const back = v.z > -0.1;
      v.applyMatrix4(c.projectionMatrix);
      let x = v.x,
        z = v.y;
      if (back) {
        x = -x;
        z = -abs(z) - 1;
      }
      const k = max(abs(x) / (1 - (2 * clamp(W_ * 0.16, 44, 110)) / W_), abs(z) / 0.72, 1);
      x /= k;
      z /= k;
      e.style.opacity = this.sense > 0.5 ? 1 : 0.8;
      e.style.transform = `translate(${(x * 0.5 + 0.5) * W_}px,${(0.5 - z * 0.5) * H_}px) translate(-50%,-50%)`;
      e.lastChild.textContent = d < 10 ? round(d * 10) + ' 公分' : (d / 10).toFixed(1) + ' 公尺';
    };
    W.foods.forEach((f, i) =>
      put(this.mk[i], f.pos, !f.eaten && f !== this.target && (this.sense > 0.5 || (f === nr && !hu && this.nut < 40))),
    );
    put(
      this.mk[8],
      W.nest,
      hypot(P.pos.x - W.nest.x, P.pos.z - W.nest.z) > 4 &&
        (this.sense > 0.5 || this.nut >= 40 || !nr || (P.hp <= 2 && this.nut >= 10)),
      1,
    );
  },
};
function buildWorld2() {
  W.moonDir = v3(0.84, 0.5, 0.16).normalize();
  buildWorld();
}

/* 事件綁定 */
addEventListener('resize', () => Gm.loaded && Gm.resize());
addEventListener('keydown', (e) => {
  if (e.code === 'Tab' || e.metaKey || e.ctrlKey) return;
  if (Gm.st === 'play') {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return;
    In.k[e.code] = 1;
    if (e.code === 'Space') Gm.player.jump();
    if (e.code === 'KeyF') Gm.fake();
    if (e.code === 'KeyQ') In.sense = true;
    if (e.code === 'Escape' || e.code === 'KeyP') Gm.pause(true);
  } else if (Gm.st === 'pause' && e.code === 'KeyP') Gm.pause(false);
});
addEventListener('keyup', (e) => {
  In.k[e.code] = 0;
  if (e.code === 'KeyQ') In.sense = false;
});
addEventListener('blur', () => {
  In.k = {};
  In.sense = In.eat = In.fly = false;
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) Gm.pause(true);
});
document.addEventListener('pointerlockchange', () => {
  const l = document.pointerLockElement === $('c');
  if (In.locked && !l && Gm.st === 'play' && !Gm.player.dead) Gm.pause(true);
  In.locked = l;
  if (l) {
    In.had = true;
    In.nolock = false;
  }
});
document.addEventListener('pointerlockerror', () => {
  In.nolock = !In.had;
});
{
  // 滑鼠與觸控
  const c = $('c');
  addEventListener('mousemove', (e) => {
    if (Gm.st !== 'play') return;
    if (In.locked) {
      if (abs(e.movementX) < 400 && abs(e.movementY) < 400) {
        In.dx += e.movementX;
        In.dy += e.movementY;
      }
    } else if (In.mdrag) {
      In.dx += e.movementX * 1.6;
      In.dy += e.movementY * 1.6;
    }
  });
  c.addEventListener('mousedown', (e) => {
    if (TOUCH) return;
    if (Gm.st === 'play') {
      if (!In.locked && !In.nolock) Gm.lock();
      In.mdrag = true;
      if (e.button === 0) In.eat = true;
      if (e.button === 2) In.sense = true;
    }
  });
  addEventListener('mouseup', (e) => {
    In.mdrag = false;
    if (e.button === 0) In.eat = false;
    if (e.button === 2) In.sense = false;
  });
  c.addEventListener('contextmenu', (e) => e.preventDefault());
  const ts = (e) => {
    if (Gm.st !== 'play') return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (t.clientX < innerWidth * 0.45 && !In.stick) {
        In.stick = { id: t.identifier, x: t.clientX, y: t.clientY };
        $('joy').style.cssText = `left:${t.clientX}px;top:${t.clientY}px;opacity:1`;
      } else if (!In.drag) In.drag = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  };
  const tm = (e) => {
    if (Gm.st !== 'play') return;
    e.preventDefault();
    for (const t of e.changedTouches) {
      if (In.stick?.id === t.identifier) {
        let x = (t.clientX - In.stick.x) / 52,
          y = (t.clientY - In.stick.y) / 52;
        const l = hypot(x, y);
        if (l > 1) {
          x /= l;
          y /= l;
        }
        In.jx = x;
        In.jy = -y;
        $('joy').firstElementChild.style.transform = `translate(${x * 42}px,${y * 42}px)`;
        In.jd = l > (In.jd ? 1.4 : 1.75);
        $('joy').classList.toggle('max', In.jd);
      }
      if (In.drag?.id === t.identifier) {
        In.dx += (t.clientX - In.drag.x) * 2.1;
        In.dy += (t.clientY - In.drag.y) * 1.6;
        In.drag.x = t.clientX;
        In.drag.y = t.clientY;
      }
    }
  };
  const te = (e) => {
    for (const t of e.changedTouches) {
      if (In.stick?.id === t.identifier) {
        In.stick = null;
        In.jx = In.jy = 0;
        In.jd = false;
        $('joy').classList.remove('max');
        $('joy').style.opacity = 0;
        $('joy').firstElementChild.style.transform = '';
      }
      if (In.drag?.id === t.identifier) In.drag = null;
    }
  };
  c.addEventListener('touchstart', ts, { passive: false });
  c.addEventListener('touchmove', tm, { passive: false });
  c.addEventListener('touchend', te);
  c.addEventListener('touchcancel', te);
  const hold = (id, d, u) => {
    const b = $(id);
    b.addEventListener(
      'touchstart',
      (e) => {
        e.preventDefault();
        b.classList.add('dn');
        d();
      },
      { passive: false },
    );
    const f = (e) => {
      e.preventDefault();
      b.classList.remove('dn');
      u?.();
    };
    b.addEventListener('touchend', f);
    b.addEventListener('touchcancel', f);
  };
  hold(
    'bj',
    () => {
      In.fly = true;
      Gm.player.jump();
    },
    () => {
      In.fly = false;
    },
  );
  hold('bf', () => Gm.fake());
  hold(
    'bs',
    () => {
      In.sense = true;
    },
    () => {
      In.sense = false;
    },
  );
}
$('go').onclick = () => {
  Snd.init();
  Snd.ui();
  Gm.start();
};
$('again').onclick = () => {
  Snd.ui();
  Gm.start(Gm.night);
};
$('next').onclick = () => {
  Snd.ui();
  Gm.start(Gm.night + 1);
};
$('home').onclick = $('quit').onclick = () => {
  Snd.c?.resume?.();
  Snd.ui();
  Gm.title();
};
$('resume').onclick = () => Gm.pause(false);
$('pb').onclick = () => Gm.pause(true);
$('nights').onclick = (e) => {
  const b = e.target.closest('button');
  if (!b || b.disabled) return;
  Gm.night = [...$('nights').children].indexOf(b);
  Snd.init();
  Snd.ui();
  Gm.title();
};
{
  const s = $('sens'),
    v = $('vol'),
    m = $('mus'),
    q = $('qual'),
    z = $('comfy'),
    f = $('fov'),
    fs = $('full'),
    comfy = () => document.body.classList.toggle('comfy', In.comfy);
  z.checked = In.comfy;
  comfy();
  z.onchange = () => {
    In.comfy = z.checked;
    store.set('comfy', In.comfy);
    comfy();
  };
  f.value = In.fov;
  f.oninput = () => {
    In.fov = +f.value;
    store.set('fov', In.fov);
  };
  fs.checked = In.full;
  fs.parentNode.hidden = !Full.ok;
  fs.onchange = () => {
    In.full = fs.checked;
    store.set('full', In.full);
    In.full ? Full.enter() : Full.exit();
  };
  for (const n of ['fullscreenchange', 'webkitfullscreenchange'])
    document.addEventListener(n, () => {
      if (!Full.on && Gm.st === 'play' && !Gm.player.dead) Gm.pause(true);
    });
  s.value = In.sens;
  v.value = Snd.vol = store.get('vol', 0.8);
  m.value = Snd.mvol = store.get('mus', 0.7);
  s.oninput = () => {
    In.sens = +s.value;
    store.set('sens', In.sens);
  };
  v.oninput = () => {
    Snd.setVol(+v.value);
    store.set('vol', +v.value);
  };
  m.oninput = () => {
    Snd.setMus(+m.value);
    store.set('mus', +m.value);
  };
  q.onchange = () => {
    const t = {
      auto: [Gfx.q.refl, Gfx.q.dof, Gfx.q.sh, Gfx.q.scale],
      high: [true, true, true, 1.25],
      mid: [true, true, true, 0.85],
      low: [false, false, false, 0.7],
    }[q.value];
    [Gfx.q.refl, Gfx.q.dof, Gfx.q.sh, Gfx.q.scale] = t;
    Gfx.manual = q.value !== 'auto';
    Gfx.U.uQ.value = Gfx.q.sh ? 1 : 0;
    Gm.resize();
  };
}
Gm.boot();
