'use strict';
/* 渲染：自訂光源 + 距離場柔影/環境遮蔽、地板平面反射、景深、光暈、調色 */
const NL = 5; // 樹、電視、廚房燈串、蟑螂窩、玩家身邊的微光
const Gfx = {
  q: { refl: true, dof: true, sh: true, msaa: 4, scale: 1 },
  U: null,
  layerView: 1,
  init(canvas, mobile) {
    const r = (this.r = new THREE.WebGLRenderer({
      canvas,
      antialias: false,
      powerPreference: 'high-performance',
      stencil: false,
    }));
    r.shadowMap.enabled = true;
    r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.shadowMap.autoUpdate = false;
    r.toneMapping = THREE.NoToneMapping;
    r.info.autoReset = false;
    r.setClearColor(0x05070d, 1);
    this.mobile = mobile;
    if (mobile) Object.assign(this.q, { refl: true, dof: false, sh: false, msaa: 0, scale: 1 });
    const N = (n) => Array.from({ length: n }, () => v3());
    this.U = {
      uSdf: { value: null },
      uSMin: { value: v3(-33, -0.5, -23) },
      uSInv: { value: v3(1 / 66, 1 / 28, 1 / 46) },
      uTime: { value: 0 },
      uLp: { value: N(NL) },
      uLc: { value: N(NL) },
      uQ: { value: this.q.sh ? 1 : 0 },
      uRefl: { value: null },
      uReflM: { value: new THREE.Matrix4() },
      uReflOn: { value: 1 },
      uAO: { value: 1 },
    };
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(84, 1, 0.03, 160);
    this.cam.layers.enable(1);
    this.scene.add(this.cam);
    this.vcam = new THREE.PerspectiveCamera();
    this.vcam.layers.set(0);
    const o = (extra = {}) => ({
      type: THREE.HalfFloatType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: false,
      ...extra,
    });
    this.rtMain = new THREE.WebGLRenderTarget(4, 4, o({ depthBuffer: true, samples: this.q.msaa }));
    this.rtMain.depthTexture = new THREE.DepthTexture(4, 4, THREE.UnsignedIntType);
    this.rtRefl = new THREE.WebGLRenderTarget(
      4,
      4,
      o({ depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }),
    );
    this.U.uRefl.value = this.rtRefl.texture;
    this.rtPre = new THREE.WebGLRenderTarget(4, 4, o());
    this.rtDof = new THREE.WebGLRenderTarget(4, 4, o());
    this.rtDof0 = new THREE.WebGLRenderTarget(4, 4, o());
    this.dn = [];
    this.up = [];
    for (let i = 0; i < 6; i++) {
      this.dn.push(new THREE.WebGLRenderTarget(4, 4, o()));
      this.up.push(new THREE.WebGLRenderTarget(4, 4, o()));
    }
    this.fsScene = new THREE.Scene();
    this.fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
    this.fsq.frustumCulled = false;
    this.fsScene.add(this.fsq);
    const sh = (u, f) =>
      new THREE.ShaderMaterial({
        uniforms: Object.fromEntries(Object.entries(u).map(([k, v]) => [k, { value: v }])),
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}',
        fragmentShader: 'varying vec2 vUv;\n' + f,
        depthTest: false,
        depthWrite: false,
      });
    const V2 = () => new THREE.Vector2();
    this.mPre = sh(
      { t: null, tD: null, nf: V2(), foc: 3, ap: 1 },
      `uniform sampler2D t,tD;uniform vec2 nf;uniform float foc,ap;
      void main(){vec3 c=min(texture2D(t,vUv).rgb,vec3(14.));float d=texture2D(tD,vUv).x;float z=nf.x*nf.y/(nf.y-d*(nf.y-nf.x));float k=(z-foc)/z*ap;gl_FragColor=vec4(c,clamp(k,0.,1.));}`,
    );
    this.mDof = sh(
      { t: null, px: V2(), rad: 9 },
      `uniform sampler2D t;uniform vec2 px;uniform float rad;
      void main(){vec4 c=texture2D(t,vUv);float cc=abs(c.a);vec3 s=c.rgb;float w=1.;
      for(int i=0;i<30;i++){float f=float(i)+.5;float r=sqrt(f/30.);float a=f*2.39996;vec2 o=vec2(cos(a),sin(a))*r;vec4 q=texture2D(t,vUv+o*px*rad);float k=abs(q.a);if(q.a>c.a)k=min(k,cc*1.6);float m=smoothstep(r-.16,r+.08,k);s+=q.rgb*m;w+=m;}
      gl_FragColor=vec4(s/w,cc);}`,
    );
    this.mDof2 = sh(
      { t: null, px: V2(), rad: 2 },
      `uniform sampler2D t;uniform vec2 px;uniform float rad;
      void main(){vec4 c=texture2D(t,vUv);vec4 s=c;float w=1.;for(int i=0;i<12;i++){float a=float(i)*2.0944+(i>5?1.05:0.)+(mod(float(i),6.)>2.5?.52:0.);float r=i>5?1.:.55;vec4 q=texture2D(t,vUv+vec2(cos(a),sin(a))*px*rad*r*c.a);float m=q.a>.05?1.:.0;s+=q*m;w+=m;}gl_FragColor=vec4(s.rgb/w,c.a);}`,
    );
    this.mDn = sh(
      { t: null, px: V2(), th: 0 },
      `uniform sampler2D t;uniform vec2 px;uniform float th;
      void main(){vec3 c=texture2D(t,vUv).rgb*4.;c+=texture2D(t,vUv+px).rgb+texture2D(t,vUv-px).rgb+texture2D(t,vUv+vec2(px.x,-px.y)).rgb+texture2D(t,vUv+vec2(-px.x,px.y)).rgb;c*=.125;if(th>0.){c=min(c,vec3(24.));float l=max(c.r,max(c.g,c.b));c*=smoothstep(th,th*3.,l);}gl_FragColor=vec4(c,1.);}`,
    );
    this.mUp = sh(
      { t: null, b: null, px: V2(), k: 0.8 },
      `uniform sampler2D t,b;uniform vec2 px;uniform float k;
      void main(){vec3 c=texture2D(t,vUv).rgb*2.;for(int i=0;i<8;i++){float a=float(i)*.7854;c+=texture2D(t,vUv+vec2(cos(a),sin(a))*px).rgb*(mod(float(i),2.)<.5?1.:.75);}c/=9.;gl_FragColor=vec4(texture2D(b,vUv).rgb+c*k,1.);}`,
    );
    this.F = {
      t: null,
      tDof: null,
      tB: null,
      dofOn: 1,
      exp: 1,
      time: 0,
      asp: 1.7,
      hurt: 0,
      poison: 0,
      sense: 0,
      slow: 0,
      fade: 1,
      wake: 0,
      sat: 1.06,
      tun: 0,
      fxk: 1,
      res: V2(),
      bloom: 0.5,
    };
    this.mFin = sh(
      this.F,
      `uniform sampler2D t,tDof,tB;uniform float dofOn,exp,time,asp,hurt,poison,sense,slow,fade,wake,sat,bloom,tun,fxk;uniform vec2 res;
      vec3 aces(vec3 v){v=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777)*v;vec3 a=v*(v+.0245786)-.000090537,b=v*(.983729*v+.432951)+.238081;return clamp(mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602)*(a/b),0.,1.);}
      vec3 get(vec2 u){vec3 c=texture2D(t,u).rgb;if(dofOn>.5){vec4 d=texture2D(tDof,u);c=mix(c,d.rgb,smoothstep(.07,.34,d.a));}return c;}
      float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
      void main(){vec2 u=vUv,c=u-.5;float r2=dot(c*vec2(min(asp,1.5),1.),c*vec2(min(asp,1.5),1.));
      if(poison>0.)u+=vec2(sin(u.y*13.+time*3.),cos(u.x*11.+time*2.6))*.007*poison*mix(.2,1.,fxk);
      vec2 hx=vec2(0.);float edge=0.;
      if(sense>0.){vec2 p=c*vec2(asp,1.)*17.;vec2 s=vec2(1.,1.732);vec2 a=mod(p,s)-s*.5,b=mod(p-s*.5,s)-s*.5;vec2 g=dot(a,a)<dot(b,b)?a:b;float e=max(dot(abs(g),normalize(s)),abs(g.x));float k=sense*smoothstep(.1,.42,r2);u-=g/vec2(asp,1.)/17.*k*.75;edge=smoothstep(.43,.5,e)*k;}
      float ca=(.0004+.0036*r2)*(1.+hurt*3.+slow*2.5)*fxk;vec3 col=vec3(get(u+c*ca).r,get(u).g,get(u-c*ca).b);
      col+=texture2D(tB,u).rgb*bloom;col*=exp;
      float l=dot(col,vec3(.2126,.7152,.0722));
      if(sense>0.)col=mix(col,vec3(.30,.56,.82)*pow(l,.8)*1.05+max(col-vec3(l*1.15),0.)*1.1,sense*.82)*(1.-edge*.55);
      if(poison>0.)col=mix(col,vec3(.55,1.05,.35)*(l+.04),poison*.5);
      col=mix(vec3(l),col,mix(1.,.45,slow)*sat);col*=mix(vec3(1.),vec3(.8,.95,1.18),slow*.6);
      col*=1.-smoothstep(.16,.92,r2)*(.8+hurt*.2);col=mix(col,vec3(.62,.03,.01)*(.25+l),hurt*smoothstep(.02,.5,r2)*.9);
      if(tun>0.)col*=1.-smoothstep(.07,.5,r2)*.85*tun;
      col=aces(col);col=mix(col*12.92,1.055*pow(col,vec3(1./2.4))-.055,step(.0031308,col));
      col+=(h1(gl_FragCoord.xy+fract(time)*91.7)-.5)*.028;
      if(wake>0.){float y=abs(c.y)*2.+c.x*c.x*.6;col*=1.-smoothstep((1.-wake)*1.25,(1.-wake)*1.25+.12,y);}
      gl_FragColor=vec4(col*fade,1.);}`,
    );
    this.env = {};
    this.ms = 16;
    this.acc = 0;
    this.nfr = 0;
  },
  // 建立材質；所有材質共用距離場遮蔽與四盞自訂光
  mat(p, o = {}) {
    const box = p.box;
    delete p.box;
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0, ...p });
    m.userData.box = box || 0;
    const U = this.U;
    m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, U, o.u || {});
      s.vertexShader = s.vertexShader
        .replace(
          '#include <common>',
          `#include <common>\nvarying vec3 vWP;uniform float uTime;${o.floor ? 'uniform mat4 uReflM;varying vec4 vRf;' : ''}${o.vh || ''}`,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.v || ''))
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>\nvec4 w_=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw_=instanceMatrix*w_;\n#endif\nw_=modelMatrix*w_;vWP=w_.xyz;${o.floor ? 'vRf=uReflM*w_;' : ''}`,
        );
      s.fragmentShader = s.fragmentShader
        .replace(
          '#include <common>',
          `#include <common>
        varying vec3 vWP;uniform highp sampler3D uSdf;uniform vec3 uSMin,uSInv;uniform vec3 uLp[${NL}],uLc[${NL}];uniform float uQ,uTime,uAO;
        ${o.floor ? 'uniform sampler2D uRefl;uniform float uReflOn;varying vec4 vRf;' : ''}${o.fh || ''}
        float sdf_(vec3 p){return texture(uSdf,(p-uSMin)*uSInv).r*6.;}
        float ssh_(vec3 o,vec3 l,float D){float t=.75,r=1.;for(int i=0;i<11;i++){float h=sdf_(o+l*t);r=min(r,4.5*max(h-.04,0.)/t);t+=clamp(h,.4,3.4);if(r<.03||t>D-1.8)break;}return r*r*(3.-2.*r);}`,
        )
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\n' + (o.up ? '#ifdef DOUBLE_SIDED\nnormal*=faceDirection;\n#endif' : ''),
        )
        .replace('#include <map_fragment>', '#include <map_fragment>\n' + (o.fc || ''))
        .replace(
          '#include <lights_fragment_end>',
          `
        vec3 wn_=inverseTransformDirection(normal,viewMatrix);float ao_=0.;
        {float s=.45,w=.5;for(int i=0;i<4;i++){ao_+=w*clamp((s-sdf_(vWP+wn_*s))/s,0.,1.);s*=1.9;w*=.72;}}ao_=mix(1.,clamp(1.-ao_*.94,.05,1.),uAO);
        {IncidentLight il;il.visible=true;for(int i=0;i<${NL};i++){vec3 L=uLp[i]-vWP;float d2=dot(L,L),d=sqrt(d2);L/=d;float a=1./(1.+d2*.035);vec3 c=uLc[i]*a;if(max(c.r,max(c.g,c.b))<.002)continue;
        if(uQ>.5&&i<2&&dot(L,wn_)>0.)c*=ssh_(vWP+wn_*.42,L,d);else c*=ao_;il.color=c;il.direction=normalize((viewMatrix*vec4(L,0.)).xyz);RE_Direct(il,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);}}
        #include <lights_fragment_end>`,
        )
        .replace(
          '#include <aomap_fragment>',
          `reflectedLight.indirectDiffuse*=ao_;reflectedLight.indirectSpecular*=mix(ao_,1.,.12);reflectedLight.directDiffuse*=mix(1.,ao_,.22);
        ${o.floor ? `if(uReflOn>.5){vec2 ru=vRf.xy/vRf.w+normal.xz*.0;float ndv=clamp(dot(normal,geometryViewDir),0.,1.);float rg=material.roughness;float lod=rg*6.2+.2;vec3 rc=textureLod(uRefl,ru,lod).rgb*.6+textureLod(uRefl,ru,lod+1.4).rgb*.4;float F=.045+.75*pow(1.-ndv,4.2);reflectedLight.indirectSpecular=rc*F*(1.-rg*.55);}` : ''}`,
        )
        .replace(
          '#include <opaque_fragment>',
          (o.fe || '') +
            '\nif(!(outgoingLight.r+outgoingLight.g+outgoingLight.b<1e4))outgoingLight=vec3(0.);outgoingLight=min(outgoingLight,vec3(30.));\n#include <opaque_fragment>',
        );
    };
    m.customProgramCacheKey = () => (o.key || 'std') + (o.up ? 'U' : '') + (o.floor ? 'F' : '');
    return m;
  },
  resize(w, h) {
    this.w = w;
    this.h = h;
    const cap = sqrt((this.mobile ? 0.85e6 : 2.6e6) / (w * h)),
      dpr = min(window.devicePixelRatio || 1, this.mobile ? 2 : 1.5, cap) * this.q.scale,
      W = max(2, round(w * dpr)),
      H = max(2, round(h * dpr));
    this.W = W;
    this.H = H;
    this.r.setPixelRatio(1);
    this.r.setSize(W, H, false);
    this.cam.aspect = w / h;
    this.cam.updateProjectionMatrix();
    this.rtMain.setSize(W, H);
    const h2 = [max(2, W >> 1), max(2, H >> 1)];
    this.rtRefl.setSize(max(2, floor(W * 0.5)), max(2, floor(H * 0.5)));
    this.rtPre.setSize(...h2);
    this.rtDof.setSize(...h2);
    this.rtDof0.setSize(...h2);
    for (let i = 0; i < 6; i++) {
      const a = max(2, W >> (i + 1)),
        b = max(2, H >> (i + 1));
      this.dn[i].setSize(a, b);
      this.up[i].setSize(a, b);
    }
    this.F.res.set(W, H);
    this.set(this.mFin, 'asp', w / h);
  },
  set(m, k, v) {
    m.uniforms[k].value = v;
  },
  pass(m, rt) {
    this.fsq.material = m;
    this.r.setRenderTarget(rt);
    this.r.render(this.fsScene, this.fsCam);
  },
  reflect() {
    const c = this.cam,
      v = this.vcam,
      p = v3().setFromMatrixPosition(c.matrixWorld),
      rot = new THREE.Matrix4().extractRotation(c.matrixWorld),
      f = v3(0, 0, -1).applyMatrix4(rot),
      u = v3(0, 1, 0).applyMatrix4(rot);
    v.position.set(p.x, -p.y, p.z);
    v.up.set(u.x, -u.y, u.z);
    v.lookAt(p.x + f.x, -p.y - f.y, p.z + f.z);
    v.updateMatrixWorld();
    v.projectionMatrix.copy(c.projectionMatrix);
    v.projectionMatrixInverse.copy(c.projectionMatrixInverse);
    this.U.uReflM.value
      .set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1)
      .multiply(v.projectionMatrix)
      .multiply(v.matrixWorldInverse);
    this.hideRefl.forEach((o) => {
      o.visible = false;
    });
    this.U.uReflOn.value = 0;
    const q = this.U.uQ.value;
    this.U.uQ.value = 0;
    this.r.setRenderTarget(this.rtRefl);
    this.r.render(this.scene, v);
    this.hideRefl.forEach((o) => {
      o.visible = true;
    });
    this.U.uReflOn.value = 1;
    this.U.uQ.value = q;
  },
  hideRefl: [],
  render() {
    const r = this.r,
      q = this.q;
    r.info.reset();
    this.cam.updateMatrixWorld();
    r.setRenderTarget(this.rtMain);
    r.shadowMap.needsUpdate = true;
    if (q.refl) this.reflectOn();
    else this.U.uReflOn.value = 0;
    r.setRenderTarget(this.rtMain);
    r.render(this.scene, this.cam);
    const px = (m, t) => m.uniforms.px.value.set(1 / t.width, 1 / t.height);
    let src = this.rtMain;
    if (q.dof) {
      this.set(this.mPre, 't', this.rtMain.texture);
      this.set(this.mPre, 'tD', this.rtMain.depthTexture);
      this.mPre.uniforms.nf.value.set(this.cam.near, this.cam.far);
      this.pass(this.mPre, this.rtPre);
      this.set(this.mDof, 't', this.rtPre.texture);
      px(this.mDof, this.rtPre);
      this.set(this.mDof, 'rad', (this.H / 2) * 0.021 * (this.dofK || 1));
      this.pass(this.mDof, this.rtDof0);
      this.set(this.mDof2, 't', this.rtDof0.texture);
      px(this.mDof2, this.rtDof0);
      this.set(this.mDof2, 'rad', (this.H / 2) * 0.0052);
      this.pass(this.mDof2, this.rtDof);
      src = this.rtDof;
    }
    for (let i = 0; i < 6; i++) {
      const s = i ? this.dn[i - 1] : src;
      this.set(this.mDn, 't', s.texture);
      px(this.mDn, s);
      this.set(this.mDn, 'th', i ? 0 : this.bloomTh || 0.85);
      this.pass(this.mDn, this.dn[i]);
    }
    let u = this.dn[5];
    for (let i = 4; i >= 0; i--) {
      this.set(this.mUp, 't', u.texture);
      this.set(this.mUp, 'b', this.dn[i].texture);
      px(this.mUp, u);
      this.pass(this.mUp, this.up[i]);
      u = this.up[i];
    }
    this.set(this.mFin, 't', this.rtMain.texture);
    this.set(this.mFin, 'tDof', this.rtDof.texture);
    this.set(this.mFin, 'tB', this.up[0].texture);
    this.set(this.mFin, 'dofOn', q.dof ? 1 : 0);
    this.pass(this.mFin, null);
  },
  reflectOn() {
    this.U.uReflOn.value = 1;
    this.reflect();
  },
  // 從場景中央拍一張環境圖當間接光
  capture(pos) {
    const rt = new THREE.WebGLCubeRenderTarget(128, {
        type: THREE.HalfFloatType,
        generateMipmaps: true,
        minFilter: THREE.LinearMipmapLinearFilter,
      }),
      cc = new THREE.CubeCamera(0.1, 200, rt);
    cc.position.copy(pos);
    this.scene.add(cc);
    this.U.uReflOn.value = 0;
    cc.update(this.r, this.scene);
    this.scene.remove(cc);
    const p = new THREE.PMREMGenerator(this.r),
      e = p.fromCubemap(rt.texture).texture;
    rt.dispose();
    return e;
  },
  // 依實際幀率自動調整畫質
  tune(dt) {
    if (this.manual || document.hidden) return;
    this.acc += dt;
    this.nfr++;
    if (this.acc < 1.5) return;
    const ms = (this.acc / this.nfr) * 1000;
    this.acc = this.nfr = 0;
    const q = this.q;
    if (ms > (this.mobile ? 20 : 24)) {
      this.bad = (this.bad || 0) + 1;
      if (this.bad < 2) return;
      this.bad = 0;
      if (q.scale > 0.72) q.scale -= 0.14;
      else if (q.dof) q.dof = false;
      else if (q.sh) {
        q.sh = false;
        this.U.uQ.value = 0;
      } else if (q.refl) q.refl = false;
      else if (q.scale > 0.45) q.scale -= 0.1;
      else return;
      this.resize(this.w, this.h);
    } else this.bad = 0;
  },
};
