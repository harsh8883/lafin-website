/*
  LA FIN glass engine (WebGL2, no libraries)
  GlassStage: full-screen photo scenes, glass lettering behind the bottle, the change
              through fluted glass, and the panel that fills with perfume.
  GlassDoors: the sliding fluted-glass doors of the cabinet.
  If WebGL2 is missing, both report false and the page uses its plain CSS version.
*/
(() => {
  "use strict";

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a), 0, 1); return v * v * (3 - 2 * v); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255);

  // Images come from img/, or from js/offline.js when the page is opened straight from a folder.
  function loadImage(path) {
    return new Promise((ok, no) => {
      const im = new Image();
      im.onload = () => (im.decode ? im.decode().catch(() => 0) : Promise.resolve()).then(() => ok(im));
      im.onerror = no;
      im.src = (window.LAFIN_OFFLINE && window.LAFIN_OFFLINE[path]) || path;
    });
  }

  // Some hosts do not let WebGL read image files. The packed copy in js/offline.js always works.
  let packed;
  const usePacked = () => packed ||= new Promise((ok, no) => {
    if (window.LAFIN_OFFLINE) return ok();
    const s = document.createElement("script"); s.src = "js/offline.js"; s.onload = ok; s.onerror = no; document.head.append(s);
  });

  const VERT = `#version 300 es
in vec2 p; out vec2 st;
void main(){ st = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;

  // One scene: photo, glass letters, then the bottle in front of the letters.
  const SCENE = `#version 300 es
precision highp float;
in vec2 st; out vec4 o;
uniform sampler2D uPhoto,uLate,uMatte,uText;
uniform vec4 uCover,uBox;
uniform vec2 uRes,uLight;
uniform float uPx,uNight,uOn,uBevel,uDark;
vec2 im(vec2 s){ vec2 u=uCover.xy + s*uCover.zw; return vec2(u.x,abs(u.y)); }
vec3 pic(vec2 s,float l){
  vec3 c=textureLod(uPhoto,im(s),l).rgb;
  return uNight>.001 ? mix(c,textureLod(uLate,im(s),l).rgb,uNight) : c;
}
vec2 tx(vec2 p){
  vec2 t=(p-uBox.xy)/uBox.zw;
  if(t.x<=0.||t.y<=0.||t.x>=1.||t.y>=1.) return vec2(-60.*uPx,0.);
  vec2 v=texture(uText,t).rg; return vec2(v.r*uPx,v.g);
}
float sd(vec2 p){ return tx(p).x; }
void main(){
  vec3 base=texture(uPhoto,im(st)).rgb;
  if(uNight>.001) base=mix(base,texture(uLate,im(st)).rgb,uNight);
  vec3 c=base;
  if(uOn>.001){
    vec2 p=st*uRes; float d=sd(p);
    float sh=smoothstep(-20.*uPx,14.*uPx,sd(p-vec2(7.,12.)*uPx));
    c*=1.-sh*(uDark>.5?.34:.15)*uOn;
    float a=smoothstep(-.8,.8,d)*uOn;
    if(a>.001){
      float e=1.25*uPx;
      vec2 g=vec2(tx(p+vec2(e,0.)).y-tx(p-vec2(e,0.)).y,tx(p+vec2(0.,e)).y-tx(p-vec2(0.,e)).y)/(2.*e)*uBevel;
      float sl=length(g); g*=min(1.,2.2/max(sl,1e-3));
      vec2 off=(g*21.+vec2(-5.,9.))*uPx/uRes;
      off*=1.-smoothstep(.0,.25,texture(uMatte,im(st+off)).r);
      float bl=1.+uNight*1.6;
      vec3 r=vec3(pic(st+off,bl).r,pic(st+off*1.07,bl).g,pic(st+off*1.14,bl).b);
      vec3 N=normalize(vec3(-g,1.15));
      vec2 dir=normalize(uLight-p);
      vec3 L=normalize(vec3(dir,.62)), S=normalize(vec3(-.25,-1.,.75));
      float key=pow(max(dot(reflect(-L,N),vec3(0.,0.,1.)),0.),16.);
      float sky=pow(max(dot(reflect(-S,N),vec3(0.,0.,1.)),0.),9.);
      float edge=1.-N.z, lit=dot(N.xy,dir);
      float line=exp(-pow((d-1.1*uPx)/(1.1*uPx),2.));
      r=mix(r,vec3(1.),uDark>.5?.085:.11);
      r*=1.-.34*edge*clamp(.35-lit,0.,1.);
      r+=key*(uDark>.5?.62:.80)+sky*(uDark>.5?.16:.24);
      r+=max(-lit,0.)*edge*(uDark>.5?.20:.16);
      r+=line*(.17+.52*clamp(lit,0.,1.))*(uDark>.5?.95:1.);
      c=mix(c,r,a);
    }
  }
  float m=texture(uMatte,im(st)).r;
  o=vec4(mix(c,base,m),1.);
}`;

  // The screen: scene A turns into scene B through fluted glass, with the perfume panel on top.
  const FINAL = `#version 300 es
precision highp float;
in vec2 st; out vec4 o;
uniform sampler2D uA,uB;
uniform vec2 uRes,uLight;
uniform vec4 uSlab;
uniform vec3 uJuice,uLit;
uniform float uPx,uT,uRib,uPlain,uRad,uWall,uSlabOn,uMix,uLevel,uAmp,uPhase,uTone;
vec3 A(vec2 s,float l){ return textureLod(uA,vec2(s.x,1.-s.y),l).rgb; }
vec3 B(vec2 s,float l){ return textureLod(uB,vec2(s.x,1.-s.y),l).rgb; }
vec3 world(vec2 s,float l){
  if(uT<=.0005) return A(s,l);
  if(uT>=.9995) return B(s,l);
  if(uPlain>.5) return mix(A(s,l),B(s,l),smoothstep(.2,.8,uT));
  float x=s.x*uRes.x/uRib,i=floor(x),f=fract(x)-.5;
  float r=fract(sin(i*12.9898)*43758.5453);
  float q=clamp(uT*1.75-(1.-s.y)*.6-r*.15,0.,1.); q=q*q*(3.-2.*q);
  float env=smoothstep(0.,.28,q)*(1.-smoothstep(.72,1.,q));
  vec2 z=vec2((i+.5+f*(1.-1.75*env))*uRib/uRes.x,s.y);
  z.x+=env*f*uRib*2.2/uRes.x;
  float open=smoothstep(-.03,.03,q*1.06-.03-(f+.5));
  vec3 c=mix(A(z,l),B(z,l),open);
  float n=f*2.;
  c*=1.-env*.34*pow(abs(n),5.);
  c+=env*.17*pow(max(0.,1.-abs(n+.42)*1.9),3.);
  return c;
}
float rbox(vec2 p,vec2 b,float r){ vec2 q=abs(p)-b+r; return min(max(q.x,q.y),0.)+length(max(q,0.))-r; }
void main(){
  vec3 c=world(st,0.);
  if(uSlabOn>.001){
    vec2 p=st*uRes, h=uSlab.zw*.5, m=uSlab.xy+h, v=p-m;
    float d=-rbox(v,h,uRad);
    float sh=smoothstep(-46.*uPx,30.*uPx,-rbox(v-vec2(0.,16.)*uPx,h,uRad));
    if(d<0.) c*=1.-.34*sh*uSlabOn;
    float a=smoothstep(-.7,.7,d)*uSlabOn;
    if(a>.001){
      float e=1.;
      vec2 g=vec2(rbox(v-vec2(e,0.),h,uRad)-rbox(v+vec2(e,0.),h,uRad),rbox(v-vec2(0.,e),h,uRad)-rbox(v+vec2(0.,e),h,uRad));
      g/=max(length(g),1e-4);
      vec2 dir=normalize(uLight-p);
      float lit=dot(-g,dir);
      vec3 k;
      float inner=d-uWall;
      if(inner<0.){
        float t=d/uWall, w=1.-2.*t;
        vec2 off=(g*(w>0.?w*w*34.:-w*w*16.)+g*8.)*uPx/uRes;
        k=vec3(world(st+off,0.).r,world(st+off*1.07,0.).g,world(st+off*1.14,0.).b);
        k=mix(k,vec3(1.),.10);
        k*=1.-.22*pow(abs(w),3.)*clamp(.5-lit,0.,1.);
      }else{
        vec3 f=vec3(0.); float aa=2.399963, R=26.*uPx;
        for(int i=0;i<10;i++){ float fi=float(i)+.5; float rr=sqrt(fi/10.)*R; vec2 q=vec2(cos(fi*aa),sin(fi*aa))*rr; f+=world(st+q/uRes,3.6+log2(max(uPx,1.))); }
        f*=.1;
        float top=uSlab.y+uWall, H=uSlab.w-2.*uWall;
        float y=top+H*(1.-uLevel)+uAmp*uPx*(sin(p.x/uPx*.017+uPhase)+.55*sin(p.x/uPx*.031-uPhase*1.4));
        float wet=smoothstep(-.8*uPx,.8*uPx,p.y-y);
        vec3 air=mix(f,vec3(1.),uTone>.5?.07:.22);
        float side=exp(-inner/(17.*uPx)), yy=clamp((p.y-y)/H,0.,1.), xx=(p.x-uSlab.x)/uSlab.z;
        float glow=exp(-2.6*length(vec2((xx-.16)*1.25,yy*1.1)))*(uTone>.5?.34:.62);
        float wav=.5+.5*sin(p.x/uPx*.021+2.2*sin(p.y/uPx*.016+uPhase*.22)+uPhase*.18);
        glow+=pow(wav,6.)*yy*(uTone>.5?.055:.10);
        vec3 thru=f*mix(vec3(1.),uJuice*1.3,.78)+uJuice*.16;
        vec3 liq=mix(thru,uJuice,uMix);
        liq=mix(liq,uLit,clamp(glow,0.,.75));
        liq*=1.-side*(uTone>.5?.34:.15);
        liq*=1.-.12*yy*yy;
        k=mix(air,liq,wet);
        float men=exp(-pow((p.y-y-1.2*uPx)/(1.3*uPx),2.)), und=exp(-pow((p.y-y-5.*uPx)/(3.6*uPx),2.));
        k+=men*(uTone>.5?.34:.50); k*=1.-und*.13;
        k*=1.-.16*exp(-inner/(2.2*uPx));
      }
      float r1=exp(-pow((d-1.1*uPx)/(1.05*uPx),2.)), r2=exp(-pow((inner+1.4*uPx)/(1.1*uPx),2.));
      float hot=pow(clamp(lit,0.,1.),1.6), back=pow(clamp(-lit,0.,1.),2.2);
      k+=r1*(.22+.75*hot+.30*back)+r2*(.10+.34*back+.22*hot);
      c=mix(c,k,a);
    }
  }
  o=vec4(c,1.);
}`;

  // One cabinet door: ribs of glass in front of the bottle.
  const DOOR = `#version 300 es
precision highp float;
in vec2 st; out vec4 o;
uniform sampler2D uImg; uniform vec2 uRes; uniform float uEdge,uPx,uRib;
vec3 t(vec2 p){ return textureLod(uImg,clamp(p/uRes,vec2(.002),vec2(.998)),.8+log2(max(uPx,1.))*.5).rgb; }
void main(){
  vec2 p=st*uRes; float x=p.x-uEdge;
  if(x<0.){ float s=exp(x/(9.*uPx))*.32; o=vec4(vec3(.10,.03,.01)*s,s); return; }
  float w=8.*uPx;
  if(x<w){
    float q=x/w; vec3 c=t(p+vec2((q-.5)*70.*uPx+26.*uPx,0.));
    c=mix(c,vec3(1.),.30); c+=.50*exp(-pow((q-.14)/.09,2.))+.26*exp(-pow((q-.88)/.08,2.)); o=vec4(c,1.); return;
  }
  float u=(x-w)/uRib,f=fract(u)-.5,n=f*2.;
  float off=-n*uRib*1.45-sign(n)*n*n*uRib*.8;
  vec2 q=vec2(p.x+off,p.y); vec2 ca=vec2(n*1.6*uPx,0.);
  vec3 c=vec3(t(q+ca).r,t(q).g,t(q-ca).b);
  c=mix(c,vec3(1.),.07);
  c*=1.-.30*pow(abs(n),5.);
  c+=.20*pow(max(0.,1.-abs(n+.45)*2.1),3.);
  o=vec4(c,1.);
}`;

  function program(gl, frag) {
    const pr = gl.createProgram();
    for (const [type, text] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
      const s = gl.createShader(type);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s) || "shader");
      gl.attachShader(pr, s);
    }
    gl.bindAttribLocation(pr, 0, "p");
    gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr) || "link");
    const u = {}, n = gl.getProgramParameter(pr, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < n; i++) { const a = gl.getActiveUniform(pr, i); u[a.name] = gl.getUniformLocation(pr, a.name); }
    return { pr, u };
  }

  function context(canvas, alpha) {
    const gl = canvas.getContext("webgl2", { alpha: !!alpha, antialias: false, depth: false, stencil: false, premultipliedAlpha: true, powerPreference: "high-performance" });
    if (!gl) return null;
    const b = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, b);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.disable(gl.BLEND);
    return gl;
  }

  function imageTexture(gl, image, mips) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    if (mips) gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, mips ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  }

  // Exact distance transform, used to give the letters a real bevel.
  function edt(g, w, h) {
    const N = Math.max(w, h), f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
    const pass = (o, step, n) => {
      for (let q = 0; q < n; q++) f[q] = g[o + q * step];
      v[0] = 0; z[0] = -1e20; z[1] = 1e20;
      for (let q = 1, k = 0; q < n; q++) {
        let s;
        do { const r = v[k]; s = (f[q] - f[r] + q * q - r * r) / (q - r) / 2; } while (s <= z[k] && --k > -1);
        k++; v[k] = q; z[k] = s; z[k + 1] = 1e20;
      }
      for (let q = 0, k = 0; q < n; q++) { while (z[k + 1] < q) k++; const r = q - v[k]; g[o + q * step] = f[v[k]] + r * r; }
    };
    for (let x = 0; x < w; x++) pass(x, w, h);
    for (let y = 0; y < h; y++) pass(y * w, 1, w);
  }

  const FACE = "Ysabeau, Optima, Candara, 'Gill Sans', sans-serif";
  const pen = document.createElement("canvas").getContext("2d", { willReadFrequently: true });

  // Draws lines of capitals as large as the box allows and returns a distance field in CSS pixels.
  function letters(lines, box, align, valign) {
    const W = 800;
    pen.canvas.width = pen.canvas.height = 8;
    pen.font = `${W} 200px ${FACE}`;
    const cap = pen.measureText("H").actualBoundingBoxAscent / 200;
    const widest = Math.max(...lines.map(l => pen.measureText(l).width / 200));
    const gap = 0.26;
    const rows = lines.length * cap + (lines.length - 1) * cap * gap;
    const size = Math.min(box.w / widest, box.h / rows, 420);
    if (!(size > 8)) return null;
    const capPx = cap * size, tall = rows * size, pad = 34;
    const x0 = align === "center" ? box.x + box.w / 2 : box.x;
    const y0 = box.y + (valign === "end" ? box.h - tall : valign === "start" ? 0 : (box.h - tall) / 2);
    const full = widest * size;
    const out = { x: (align === "center" ? x0 - full / 2 : x0) - pad, y: y0 - pad, w: Math.ceil(full + pad * 2), h: Math.ceil(tall + pad * 2) };
    const q = out.w * out.h > 520000 ? 0.75 : 1;
    const w = Math.round(out.w * q), h = Math.round(out.h * q);
    pen.canvas.width = w; pen.canvas.height = h;
    pen.setTransform(q, 0, 0, q, 0, 0);
    pen.font = `${W} ${size}px ${FACE}`;
    pen.fillStyle = "#000"; pen.textBaseline = "alphabetic"; pen.textAlign = align === "center" ? "center" : "left";
    lines.forEach((l, i) => pen.fillText(l, align === "center" ? out.w / 2 : pad, pad + capPx + i * capPx * (1 + gap)));
    const px = pen.getImageData(0, 0, w, h).data, n = w * h;
    const a = new Float64Array(n), b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const v = px[i * 4 + 3] / 255;
      if (v === 0) { a[i] = 1e20; b[i] = 0; }
      else if (v === 1) { a[i] = 0; b[i] = 1e20; }
      else { const d = 0.5 - v; a[i] = d > 0 ? d * d : 0; b[i] = d < 0 ? d * d : 0; }
    }
    edt(a, w, h); edt(b, w, h);
    // Red: distance to the edge. Green: a rounded, slightly softened height, like cast glass.
    const data = new Float32Array(n * 2), bevel = clamp(size * 0.074, 4, 22), H = new Float32Array(n), K = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      const d = clamp((Math.sqrt(b[i]) - Math.sqrt(a[i])) / q, -60, 60), t = 1 - clamp(d / bevel, 0, 1);
      data[i * 2] = d; H[i] = d > 0 ? Math.sqrt(1 - t * t) : 0;
    }
    const rad = Math.max(1, Math.round(bevel * 0.13 * q)), div = 1 / (rad * 2 + 1);
    for (let k = 0; k < 2; k++) {
      for (let y = 0; y < h; y++) {
        let m = 0; const o = y * w;
        for (let x = -rad; x < w; x++) { m += (x + rad < w ? H[o + x + rad] : 0) - (x - rad - 1 >= 0 ? H[o + x - rad - 1] : 0); if (x >= 0) K[o + x] = m * div; }
      }
      for (let x = 0; x < w; x++) {
        let m = 0;
        for (let y = -rad; y < h; y++) { m += (y + rad < h ? K[(y + rad) * w + x] : 0) - (y - rad - 1 >= 0 ? K[(y - rad - 1) * w + x] : 0); if (y >= 0) H[y * w + x] = m * div; }
      }
    }
    for (let i = 0; i < n; i++) data[i * 2 + 1] = H[i];
    return { box: out, data, w, h, size, bevel };
  }

  /*
    options.scenes: [{ photo, late, matte, text, colour:{juice,mix,deep,lit,tone}, kind }]
      photo, late, matte are names without "-wide.webp" or "-tall.webp".
    options.sunset: true makes scroll fade photo into late (the closing scene).
  */
  class GlassStage {
    constructor(root, options) {
      this.root = root; this.opt = options; this.scenes = options.scenes;
      this.pin = root.querySelector(".stage__pin");
      this.canvas = root.querySelector("canvas");
      this.slab = root.querySelector(".slab");
      this.p = 0; this.goal = 0; this.vel = 0; this.phase = 0; this.amp = 0; this.dirty = true; this.active = -1;
      this.mouse = { x: 0.2, y: -0.1, tx: 0.2, ty: -0.1 };
      this.visible = true; this.quality = 1; this.slow = 0;
      this.tick = this.tick.bind(this);
    }

    start() {
      let gl;
      try {
        gl = this.gl = context(this.canvas);
        if (!gl) return false;
        this.scenePass = program(gl, SCENE); this.finalPass = program(gl, FINAL);
      } catch (e) { console.warn("Glass engine off:", e.message); return false; }
      this.blank = imageTexture(gl, new ImageData(1, 1));
      this.targets = [this.target(), this.target()];
      this.canvas.addEventListener("webglcontextlost", e => { e.preventDefault(); this.fail(new Error("graphics context lost")); });
      this.layout();
      new ResizeObserver(() => { this.layout(); }).observe(this.pin);
      if (this.slab) new ResizeObserver(() => { this.placeSlab(); this.dirty = true; }).observe(this.slab);
      new IntersectionObserver(e => { this.visible = e[0].isIntersecting; if (this.visible) this.wake(); }, { rootMargin: "120px" }).observe(this.pin);
      addEventListener("scroll", () => { this.read(); this.wake(); }, { passive: true });
      const again = () => { if (!document.hidden) { this.dirty = true; this.wake(); } };
      document.addEventListener("visibilitychange", again); addEventListener("pageshow", again);
      if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", e => {
        if (!this.visible) return;
        this.mouse.tx = e.clientX / innerWidth; this.mouse.ty = e.clientY / innerHeight; this.wake();
      }, { passive: true });
      document.fonts?.load?.(`800 100px Ysabeau`, "LAFIN").catch(() => 0).finally(() => { this.scenes.forEach(s => { s.sdf = null; }); this.dirty = true; this.wake(); });
      this.read(); this.p = this.goal;
      this.queue();
      this.wake();
      return true;
    }

    // First the scene on screen, then its neighbours, then the rest.
    async queue() {
      const at = Math.round(this.goal * (this.scenes.length - 1));
      const order = this.scenes.map((s, i) => i).sort((a, b) => Math.abs(a - at) - Math.abs(b - at));
      for (const i of order) {
        const s = this.scenes[i];
        try { await this.fetch(s); }
        catch {
          s.loading = null;
          try { await usePacked(); await this.fetch(s); }
          catch (e) { s.loading = null; if (!this.shown) return this.fail(e); }
        }
        await this.rest();
      }
      this.warm();
    }

    fail(e) {
      if (this.dead) return;
      console.warn("Glass engine off:", (e && e.message) || "photos could not be read");
      this.dead = true; this.root.classList.remove("has-glass"); this.root.classList.add("no-glass"); this.opt.onfail?.();
    }

    // Letters are shaped one scene at a time while the page is idle, so scrolling never waits for them.
    rest() { return new Promise(r => window.requestIdleCallback ? requestIdleCallback(r, { timeout: 400 }) : setTimeout(r, 60)); }
    async warm() {
      if (this.warming) return; this.warming = true;
      for (const s of this.scenes) if (!s.sdf && s.photoTex) { await this.rest(); if (this.dead) break; if (!s.sdf && s.photoTex && this.W) this.text(s); }
      this.warming = false;
    }

    async fetch(s) {
      const v = this.tall ? "tall" : "wide";
      if (s.variant === v || s.loading === v) return;
      s.loading = v;
      const [a, b, m] = await Promise.all([loadImage(`img/${s.photo}-${v}.webp`), s.late ? loadImage(`img/${s.late}-${v}.webp`) : null, loadImage(`img/matte-${s.matte}-${v}.png`)]);
      if (s.loading !== v || this.dead) return;
      const gl = this.gl;
      for (const t of [s.photoTex, s.lateTex, s.matteTex]) if (t) gl.deleteTexture(t);
      s.photoTex = imageTexture(gl, a, true); s.lateTex = b ? imageTexture(gl, b, true) : null; s.matteTex = imageTexture(gl, m, true);
      s.aspect = a.naturalWidth / a.naturalHeight; s.variant = v; s.loading = null; s.sdf = null;
      this.dirty = true;
      if (!this.shown && this.scenes.indexOf(s) === Math.round(this.goal * (this.scenes.length - 1))) { this.shown = true; this.draw(); this.root.classList.add("has-glass"); }
      this.wake();
    }

    target() {
      const gl = this.gl, tex = gl.createTexture(), fb = gl.createFramebuffer();
      return { tex, fb, scene: -1 };
    }

    layout() {
      const r = this.pin.getBoundingClientRect();
      if (!r.width) return;
      this.W = r.width; this.H = r.height;
      const tall = this.W / this.H < 1.12, flipped = tall !== this.tall;
      this.tall = tall;
      let px = Math.min(devicePixelRatio || 1, 2) * this.quality;
      const cap = tall ? 2.6e6 : 4.2e6;
      if (this.W * this.H * px * px > cap) px = Math.sqrt(cap / (this.W * this.H));
      px = Math.max(px, this.W * this.H > 2.2e6 ? 0.7 : Math.min(1, devicePixelRatio || 1));
      this.px = px;
      const w = Math.round(this.W * px), h = Math.round(this.H * px), gl = this.gl;
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w; this.canvas.height = h;
        const levels = Math.min(7, Math.floor(Math.log2(Math.max(w, h))) + 1);
        for (const t of this.targets) {
          gl.deleteTexture(t.tex); t.tex = gl.createTexture(); t.scene = -1;
          gl.bindTexture(gl.TEXTURE_2D, t.tex);
          gl.texStorage2D(gl.TEXTURE_2D, levels, gl.RGBA8, w, h);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
          gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
          gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
          gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t.tex, 0);
        }
      }
      this.scenes.forEach(s => { s.sdf = null; });
      this.placeSlab(); this.read(); this.dirty = true;
      if (flipped && this.shown !== undefined) this.queue();
      this.wake();
    }

    placeSlab() {
      if (!this.slab) { this.box = null; return; }
      const a = this.pin.getBoundingClientRect(), b = this.slab.getBoundingClientRect();
      this.box = { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height };
      this.scenes.forEach(s => { s.sdf = null; });
    }

    read() {
      const travel = this.root.offsetHeight - this.pin.offsetHeight;
      this.goal = travel > 4 ? clamp(-this.root.getBoundingClientRect().top / travel, 0, 1) : 0;
    }

    // Which part of the photo is visible (like object-fit: cover), as offsets in the image.
    cover(s) {
      const A = s.aspect || (this.tall ? 0.5625 : 1.7778), V = this.W / this.H;
      let w = 1, h = 1;
      if (V > A) h = A / V; else w = V / A;
      let x = (1 - w) / 2, y = (1 - h) / 2;
      if (this.tall) { y = (1 - h) * (s.kind === "scene" ? 0.22 : 0.14); if (s.kind !== "scene") x = clamp(0.517 - w / 2, 0, 1 - w); }
      else if (s.kind === "scene") x = clamp(Math.max(x, 0.83 - w), 0, 1 - w);
      else x = clamp(0.522 - w / 2, 0, 1 - w);
      if (!this.tall && h < 1) y = (1 - h) * 0.42;
      // Slide the photo down so the top bar never covers the cap; the sky is mirrored above it.
      if (!this.tall && s.kind === "scene") y = clamp(0.07 - (this.clear() + 6) / this.H * h, -0.064, y);
      return { x, y, w, h };
    }

    clear() { return this.opt.top ? this.opt.top() : 88; }

    // Space the glass letters may use, in CSS pixels.
    room(s, c) {
      const X = u => (u - c.x) / c.w * this.W, Y = v => (v - c.y) / c.h * this.H;
      const top = this.clear();
      if (this.tall) {
        const m = Math.max(18, this.W * 0.05);
        if (s.kind === "scene") { const y1 = Y(0.227) + this.H * 0.022; return [{ x: m, y: top, w: this.W - m * 2, h: Math.max(60, y1 - top) }, "center", "end"]; }
        const y1 = Y(0.226); return [{ x: m, y: top, w: this.W - m * 2, h: Math.max(48, y1 - top) }, "center", "middle"];
      }
      if (s.kind === "scene") {
        const x = this.box ? this.box.x : this.W * 0.04, y1 = (this.box ? this.box.y : this.H * 0.6) - this.H * 0.035;
        return [{ x, y: top + this.H * 0.015, w: Math.max(200, X(0.597) + this.W * 0.012 - x), h: Math.max(80, y1 - top - this.H * 0.015) }, "left", "middle"];
      }
      const x = X(0.262), x1 = Math.min(X(0.862), this.W - 28), y = Math.max(top + 6, Y(0.098));
      return [{ x, y, w: x1 - x, h: Math.max(90, Y(0.352) - y) }, "left", "start"];
    }

    text(s) {
      if (s.sdf || !s.text) return s.sdf;
      const [box, al, va] = this.room(s, this.cover(s));
      const lines = this.tall && s.kind === "scene" && s.text.join(" ").length <= 6 ? [s.text.join(" ")] : s.text;
      const r = letters(lines, box, al, va);
      const gl = this.gl;
      if (s.textTex) gl.deleteTexture(s.textTex);
      if (!r) { s.sdf = { none: true }; return s.sdf; }
      s.textTex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, s.textTex);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RG16F, r.w, r.h, 0, gl.RG, gl.FLOAT, r.data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      s.sdf = r;
      return r;
    }

    bind(u, unit, tex) { const gl = this.gl; gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, tex || this.blank); gl.uniform1i(u, unit); }

    paintScene(i, t) {
      const s = this.scenes[i], gl = this.gl, { pr, u } = this.scenePass;
      if (!s.photoTex) return false;
      const T = this.text(s), c = this.cover(s), quiet = still.matches ? 0 : 1;
      const dx = (this.mouse.x - 0.5) * quiet, dy = (this.mouse.y - 0.5) * quiet;
      const z = 0.012, night = this.opt.sunset ? this.p : 0;
      gl.useProgram(pr);
      gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      this.bind(u.uPhoto, 0, s.photoTex); this.bind(u.uLate, 1, s.lateTex); this.bind(u.uMatte, 2, s.matteTex); this.bind(u.uText, 3, s.textTex);
      gl.uniform4f(u.uCover, c.x + c.w * z / 2 + dx * c.w * z * 0.9, c.y + c.h * z / 2 + dy * c.h * z * 0.9, c.w * (1 - z), c.h * (1 - z));
      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(u.uPx, this.px);
      gl.uniform1f(u.uNight, s.lateTex ? smooth(0.08, 0.92, night) : 0);
      const on = T && !T.none ? 1 : 0;
      gl.uniform1f(u.uOn, on);
      if (on) {
        gl.uniform4f(u.uBox, (T.box.x + dx * 9) * this.px, (T.box.y + dy * 7) * this.px, T.box.w * this.px, T.box.h * this.px);
        gl.uniform1f(u.uBevel, T.bevel * this.px);
      }
      gl.uniform2f(u.uLight, (this.mouse.x * 1.1 - 0.05) * this.canvas.width, (this.mouse.y * 1.1 - 0.25) * this.canvas.height);
      gl.uniform1f(u.uDark, s.colour.tone === "dark" || night > 0.5 ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, t.tex); gl.generateMipmap(gl.TEXTURE_2D);
      t.scene = i;
      return true;
    }

    draw() {
      const gl = this.gl, n = this.scenes.length - 1, at = this.opt.sunset ? 0 : this.p * n;
      let i = Math.min(Math.floor(at), Math.max(0, n - 1)), f = n > 0 ? at - i : 0;
      if (n === 0) i = 0;
      let t = smooth(0.2, 0.8, f);
      let j = Math.min(i + 1, n);
      const A = this.scenes[i], B = this.scenes[j];
      let a = this.targets[0], b = this.targets[1];
      if (a.scene === j || b.scene === i) [a, b] = [b, a];
      this.targets = [a, b];
      let okA = t < 0.9995 ? this.paintScene(i, a) : A.photoTex;
      let okB = t > 0.0005 && j !== i ? this.paintScene(j, b) : B.photoTex;
      if (!okA && !okB) return;
      if (!okB) t = 0;
      if (!okA) t = 1;
      const { pr, u } = this.finalPass;
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.viewport(0, 0, this.canvas.width, this.canvas.height);
      gl.useProgram(pr);
      this.bind(u.uA, 0, a.tex); this.bind(u.uB, 1, j !== i ? b.tex : a.tex);
      gl.uniform2f(u.uRes, this.canvas.width, this.canvas.height);
      gl.uniform1f(u.uPx, this.px);
      gl.uniform1f(u.uT, t);
      gl.uniform1f(u.uPlain, still.matches ? 1 : 0);
      gl.uniform1f(u.uRib, (this.tall ? 19 : 27) * this.px);
      gl.uniform2f(u.uLight, (this.mouse.x * 1.1 - 0.05) * this.canvas.width, (this.mouse.y * 1.1 - 0.25) * this.canvas.height);
      gl.uniform1f(u.uSlabOn, this.box ? 1 : 0);
      if (this.box) {
        const half = t < 0.5 ? A : B, ca = half.colour, drop = still.matches ? 0 : 1 - Math.abs(t * 2 - 1);
        const level = 0.925 - 0.80 * smooth(0, 1, drop);
        const wall = this.tall ? 7 : 12, rad = this.tall ? 26 : 30;
        gl.uniform4f(u.uSlab, this.box.x * this.px, this.box.y * this.px, this.box.w * this.px, this.box.h * this.px);
        gl.uniform1f(u.uRad, rad * this.px); gl.uniform1f(u.uWall, wall * this.px);
        gl.uniform3fv(u.uJuice, rgb(ca.juice)); gl.uniform3fv(u.uLit, rgb(ca.lit));
        gl.uniform1f(u.uMix, ca.mix); gl.uniform1f(u.uTone, ca.tone === "dark" ? 1 : 0);
        gl.uniform1f(u.uLevel, level); gl.uniform1f(u.uAmp, this.amp); gl.uniform1f(u.uPhase, this.phase);
      }
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    wake() { if (!this.running && !this.dead) { this.running = true; this.last = 0; requestAnimationFrame(this.tick); } }

    tick(now) {
      const dt = this.last ? Math.min(0.05, (now - this.last) / 1000) : 0.016;
      // Only a steady run of slow frames lowers the resolution, never a paused or hidden tab.
      const gap = this.last ? now - this.last : 0;
      if (gap > 36 && gap < 130 && this.shown && !document.hidden) this.slow++; else this.slow = Math.max(0, this.slow - 1);
      this.last = now;
      if (this.slow > 50 && this.quality > 0.6) { this.quality *= 0.8; this.slow = 0; this.layout(); }
      const quiet = still.matches;
      const before = this.p, k = quiet ? 1 : 1 - Math.exp(-dt * 9);
      this.p += (this.goal - this.p) * k;
      if (Math.abs(this.goal - this.p) < 0.00004) this.p = this.goal;
      const moved = Math.abs(this.p - before) * (this.scenes.length);
      const m = this.mouse, mx = m.x, my = m.y;
      m.x += (m.tx - m.x) * (1 - Math.exp(-dt * 6)); m.y += (m.ty - m.y) * (1 - Math.exp(-dt * 6));
      const nudge = Math.hypot(m.x - mx, m.y - my);
      if (!quiet) {
        this.amp = Math.min(9, this.amp + moved * 70 + nudge * 9);
        this.amp *= Math.exp(-dt * 1.15);
        this.phase += dt * (2.1 + this.amp * 0.22);
        if (this.amp < 0.06) this.amp = 0;
      } else this.amp = 0;
      const busy = moved > 0 || nudge > 0.00015 || this.amp > 0 || this.dirty;
      if (busy && this.visible) { this.dirty = false; this.draw(); }
      this.opt.onframe?.(this.p * Math.max(1, this.scenes.length - 1), this);
      if ((busy || this.p !== this.goal) && this.visible) requestAnimationFrame(this.tick);
      else { this.running = false; this.warm(); }
    }
  }

  /* Cabinet doors. One hidden WebGL canvas paints each door, then it is copied into the cell. */
  class GlassDoors {
    constructor(cells) { this.cells = cells; }

    start() {
      this.canvas = document.createElement("canvas");
      let gl;
      try { gl = this.gl = context(this.canvas, true); if (!gl) return false; this.pass = program(gl, DOOR); }
      catch (e) { console.warn("Glass doors off:", e.message); return false; }
      const ro = new ResizeObserver(es => es.forEach(e => this.paint(e.target._door, true)));
      this.cells.forEach(async el => {
        const d = el._door = { el, out: el.querySelector("canvas"), x: 0.5, goal: 0.5, juice: el.dataset.juice, lit: el.dataset.lit, deep: el.dataset.deep };
        d.ctx = d.out.getContext("2d");
        const set = v => { d.goal = v; this.run(); };
        const host = el.closest("[data-cell]") || el;
        host.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") set(0.965); });
        host.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") set(0.5); });
        host.addEventListener("focusin", () => set(0.965));
        host.addEventListener("focusout", () => set(0.5));
        if (matchMedia("(hover: none)").matches) new IntersectionObserver(e => set(e[0].intersectionRatio > 0.9 ? 0.86 : 0.5), { threshold: [0, 0.9, 1], rootMargin: "-12% 0px -12% 0px" }).observe(el);
        try { d.image = await loadImage(el.dataset.bottle); } catch (e) { return; }
        ro.observe(el);
      });
      return true;
    }

    // Same light and bottle as the CSS cell, so the glass bends what is really behind it.
    backdrop(d, w, h) {
      const c = document.createElement("canvas"); c.width = w; c.height = h;
      const g = c.getContext("2d"), s = w / d.el.clientWidth;
      const L = g.createLinearGradient(0, 0, 0, h);
      L.addColorStop(0, d.lit); L.addColorStop(0.55, d.juice); L.addColorStop(1, d.deep);
      g.fillStyle = L; g.fillRect(0, 0, w, h);
      const im = d.el.querySelector("img"), a = im.getBoundingClientRect(), b = d.el.getBoundingClientRect();
      const floor = (a.bottom - b.top) * s;
      const F = g.createLinearGradient(0, floor - 2 * s, 0, h);
      F.addColorStop(0, "rgba(255,255,255,.34)"); F.addColorStop(1, "rgba(255,255,255,.04)");
      g.fillStyle = F; g.fillRect(0, floor - 2 * s, w, h);
      g.drawImage(d.image, (a.left - b.left) * s, (a.top - b.top) * s, a.width * s, a.height * s);
      return c;
    }

    paint(d, resized) {
      if (!d || !d.image) return;
      const gl = this.gl, px = Math.min(devicePixelRatio || 1, 2);
      const w = Math.round(d.el.clientWidth * px), h = Math.round(d.el.clientHeight * px);
      if (!w || !h) return;
      if (resized || !d.tex) {
        d.out.width = w; d.out.height = h;
        if (d.tex) gl.deleteTexture(d.tex);
        try { d.tex = imageTexture(gl, this.backdrop(d, w, h), true); }
        catch {
          d.image = null; d.tex = null;
          if (!d.retried) { d.retried = true; usePacked().then(() => loadImage(d.el.dataset.bottle)).then(im => { d.image = im; this.paint(d, true); }).catch(() => 0); }
          return;
        }
      }
      if (this.canvas.width !== w || this.canvas.height !== h) { this.canvas.width = w; this.canvas.height = h; }
      const { pr, u } = this.pass;
      gl.viewport(0, 0, w, h); gl.useProgram(pr);
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, d.tex); gl.uniform1i(u.uImg, 0);
      gl.uniform2f(u.uRes, w, h); gl.uniform1f(u.uPx, px);
      gl.uniform1f(u.uEdge, d.x * w); gl.uniform1f(u.uRib, 15 * px);
      gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      d.ctx.clearRect(0, 0, w, h); d.ctx.drawImage(this.canvas, 0, 0);
      d.el.style.setProperty("--door", d.x);
      d.el.classList.add("has-door");
    }

    run() {
      if (this.on) return; this.on = true; let last = 0;
      const step = now => {
        const dt = last ? Math.min(0.05, (now - last) / 1000) : 0.016; last = now;
        let more = false;
        for (const el of this.cells) {
          const d = el._door; if (!d || d.x === d.goal) continue;
          d.x += (d.goal - d.x) * (still.matches ? 1 : 1 - Math.exp(-dt * 7.5));
          if (Math.abs(d.goal - d.x) < 0.0008) d.x = d.goal; else more = true;
          this.paint(d);
        }
        if (more) requestAnimationFrame(step); else this.on = false;
      };
      requestAnimationFrame(step);
    }
  }

  /* Bent edges for ordinary glass bars. Chromium only; other browsers keep the plain blur. */
  let lensId = 0;
  function lens(el, { radius = 18, rim = 16, power = 26, blur = 7 } = {}) {
    if (!CSS.supports("backdrop-filter", "url(#a)") || !/Chrom(e|ium)\//.test(navigator.userAgent)) return;
    const id = `lens${++lensId}`, NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("aria-hidden", "true"); svg.style.cssText = "position:absolute;width:0;height:0;overflow:hidden";
    svg.innerHTML = `<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB" filterUnits="objectBoundingBox" primitiveUnits="userSpaceOnUse"><feImage preserveAspectRatio="none" x="0" y="0" result="m"/><feDisplacementMap in="SourceGraphic" in2="m" scale="${power * 2}" xChannelSelector="R" yChannelSelector="G"/></filter>`;
    document.body.append(svg);
    const im = svg.querySelector("feImage"), c = document.createElement("canvas");
    const build = () => {
      const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
      if (!w || !h || (c.width === w && c.height === h)) return;
      c.width = w; c.height = h;
      const g = c.getContext("2d"), D = g.createImageData(w, h), r = Math.min(radius, h / 2, w / 2);
      const box = (x, y) => { const qx = Math.abs(x - w / 2) - w / 2 + r, qy = Math.abs(y - h / 2) - h / 2 + r; return -(Math.min(Math.max(qx, qy), 0) + Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) - r); };
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
        const d = box(x + 0.5, y + 0.5); let dx = 0, dy = 0;
        if (d < rim) {
          const gx = box(x + 1.5, y + 0.5) - box(x - 0.5, y + 0.5), gy = box(x + 0.5, y + 1.5) - box(x + 0.5, y - 0.5), l = Math.hypot(gx, gy) || 1;
          const s = 1 - Math.max(0, d) / rim, a = s * s * (1.5 - 0.5 * s); dx = gx / l * a; dy = gy / l * a;
        }
        D.data[i] = 128 + dx * 127; D.data[i + 1] = 128 + dy * 127; D.data[i + 2] = 128; D.data[i + 3] = 255;
      }
      g.putImageData(D, 0, 0);
      im.setAttribute("width", w); im.setAttribute("height", h); im.setAttribute("href", c.toDataURL());
      el.style.backdropFilter = `blur(${blur}px) url(#${id}) saturate(1.5)`;
    };
    new ResizeObserver(build).observe(el);
  }

  window.LafinGlass = { GlassStage, GlassDoors, lens, loadImage };
})();
