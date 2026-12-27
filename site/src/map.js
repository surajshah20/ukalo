// A survey map drawn live from real elevation data. Ground below `level` is inked in; ground above stays snow.
import ROUTES from './routes.json';
const N = 640;
const VS = `#version 300 es
in vec2 p;void main(){gl_Position=vec4(p,0.,1.);}`;
const FS = `#version 300 es
precision highp float;precision highp sampler2D;
uniform sampler2D H;uniform vec2 res,mid;uniform float s,level,step_,dpr,km;out vec4 o;
float t(ivec2 i){return texelFetch(H,clamp(i,ivec2(0),ivec2(${N - 1})),0).r;}
vec4 w(float a){float b=1.-a;return vec4(b*b*b,3.*a*a*a-6.*a*a+4.,3.*b*b*b-6.*b*b+4.,a*a*a)/6.;}
float hgt(vec2 u){vec2 q=u*${N}.-.5;ivec2 i=ivec2(floor(q));vec2 f=q-floor(q);vec4 a=w(f.x),b=w(f.y);float r=0.;
 for(int y=0;y<4;y++)for(int x=0;x<4;x++)r+=t(i+ivec2(x-1,y-1))*a[x]*b[y];return r;}
void main(){
 vec2 px=vec2(gl_FragCoord.x,res.y-gl_FragCoord.y)/dpr,u=mid+(px-res/dpr*.5)/s;
 float e=1./s,h=hgt(u),hx=hgt(u+vec2(e,0.))-h,hy=hgt(u+vec2(0.,e))-h,g=length(vec2(hx,hy))+1e-3;
 vec3 snow=vec3(.961,.973,.976),ink=vec3(.075,.16,.45),lo=vec3(.56,.74,.17),hi=vec3(.85,.91,.36);
 float mpp=km*1000./s,shade=clamp(dot(normalize(vec3(-hx/mpp,-hy/mpp,1.)),normalize(vec3(-.55,-.6,.75))),0.,1.);
 float under=smoothstep(-.7,.7,(level-h)/g);
 vec3 fill=mix(lo,hi,clamp(floor((h-1000.)/500.)/8.,0.,1.));
 vec3 c=mix(snow,fill,under);c=mix(c,ink,(1.-smoothstep(.12,.92,shade))*mix(.2,.34,under));
 float a=abs(fract(h/step_-.5)-.5)*step_/g,b=abs(fract(h/(step_*5.)-.5)-.5)*step_*5./g;
 float thin=(1.-smoothstep(.25,.95,a))*smoothstep(1.6,5.,step_/g)*.42,thick=(1.-smoothstep(.55,1.4,b))*smoothstep(3.,9.,step_*5./g)*.8;
 c=mix(c,ink,max(thin,thick)*mix(.62,1.,under));
 float l=abs(h-level)/g;c=mix(c,vec3(.86,.17,.09),(1.-smoothstep(.7,1.6,l))*.95);
 vec2 ed=min(u,1.-u)*s;c=mix(snow,c,clamp(min(ed.x,ed.y),0.,1.));
 o=vec4(c,1.);}`;
const cache = {};
function load(region) {
  return cache[region] ||= (async () => {
    const i = new Image(); i.src = `./terrain/${region}.webp`; await i.decode();
    const c = document.createElement('canvas'); c.width = c.height = N; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(i, 0, 0);
    const d = x.getImageData(0, 0, N, N).data, h = new Float32Array(N * N); for (let k = 0; k < h.length; k++) h[k] = ((d[k * 4] << 4) + (d[k * 4 + 1] >> 4)) * 3; return h;
  })();
}
export const route = (r) => ROUTES[r];
export class Relief {
  constructor(box, { calm }) {
    this.box = box; this.calm = calm; this.gl = null; this.region = null; this.v = { x: 0.5, y: 0.5, z: 1, level: 2600 }; this.to = { ...this.v }; this.here = null; this.pad = [0, 0];
    this.c = document.createElement('canvas'); this.o = document.createElement('canvas'); this.c.setAttribute('aria-hidden', 'true'); this.o.setAttribute('aria-hidden', 'true'); box.append(this.c, this.o); this.x = this.o.getContext('2d');
    this.start(); this.c.addEventListener('webglcontextlost', (e) => e.preventDefault()); this.c.addEventListener('webglcontextrestored', () => { this.start(); this.upload(); });
    new ResizeObserver(() => this.size()).observe(box); this.size();
    new IntersectionObserver(([e]) => { this.seen = e.isIntersecting; if (this.seen) this.kick(); }, { rootMargin: '100px' }).observe(box);
  }
  start() {
    const gl = this.gl = this.c.getContext('webgl2', { antialias: false }); if (!gl) { this.box.classList.add('no-gl'); return; }
    const p = gl.createProgram(); for (const [k, s] of [[gl.VERTEX_SHADER, VS], [gl.FRAGMENT_SHADER, FS]]) { const h = gl.createShader(k); gl.shaderSource(h, s); gl.compileShader(h); if (!gl.getShaderParameter(h, gl.COMPILE_STATUS) && !gl.isContextLost()) console.error(gl.getShaderInfoLog(h)); gl.attachShader(p, h); }
    gl.linkProgram(p); gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const l = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['res', 'mid', 's', 'level', 'step_', 'dpr', 'km'].map((k) => [k, gl.getUniformLocation(p, k)])); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); for (const k of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, k, gl.NEAREST);
  }
  async show(region) {
    if (this.want === region) return; this.want = region; const h = await load(region); if (this.want !== region) return;
    this.h = h; this.region = region; this.r = ROUTES[region]; this.upload(); this.box.dataset.region = region;
    if (!this.calm()) this.c.animate([{ opacity: 0.15 }, { opacity: 1 }], { duration: 500, easing: 'ease-out' }); this.kick();
  }
  upload() { const { gl, h } = this; if (!gl || !h) return; gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, N, N, 0, gl.RED, gl.FLOAT, h); this.kick(); }
  size() { const w = this.box.clientWidth, h = this.box.clientHeight; if (!w || !h) return; this.w = w; this.hh = h; this.d = Math.min(devicePixelRatio || 1, w * h > 9e5 ? 1.5 : 2); for (const c of [this.c, this.o]) { c.width = w * this.d; c.height = h * this.d; } this.kick(); }
  aim(o, now) { Object.assign(this.to, o); if (now || this.calm()) Object.assign(this.v, this.to); this.kick(); }
  kick() { if (!this.raf) this.raf = requestAnimationFrame((t) => this.tick(t)); }
  tick(t) {
    this.raf = 0; if (this.seen === false) { Object.assign(this.v, this.to); return; } const k = 1 - Math.exp(-Math.min(50, t - (this.t || t - 16)) / 170); this.t = t; let more = false;
    for (const i in this.to) { const d = this.to[i] - this.v[i], e = i === 'level' ? 0.6 : 0.0004; if (Math.abs(d) > e) { this.v[i] += d * k; more = true; } else this.v[i] = this.to[i]; }
    this.draw(); if (more) this.kick(); else this.t = 0;
  }
  beside(s, w) { // phones: the height ruler covers the left edge, so centre the route in what is left and never hide its top stop
    const p = this.r.main.map((q) => q[0]), mid = (Math.min(...p) + Math.max(...p)) / 2 - 34 / s, top = this.r.stops[this.key.find((n) => this.r.stops[n])][0];
    return Math.min(top + (w / 2 - 88) / s, Math.max(top - (w / 2 - 30) / s, mid));
  }
  draw() {
    if (!this.r || !this.w) return; const { w, hh, v, d, gl, u } = this, s = Math.max(w, hh) * v.z, lim = (c, n) => { const m = n / 2 / s; return Math.min(1 - m, Math.max(m, c)); }, mx = lim(this.brief && w < 520 ? this.beside(s, w) : v.x, w), my = lim(v.y, hh);
    if (gl && !gl.isContextLost()) { gl.viewport(0, 0, w * d, hh * d); gl.uniform2f(u.res, w * d, hh * d); gl.uniform2f(u.mid, mx, my); gl.uniform1f(u.s, s); gl.uniform1f(u.level, v.level); gl.uniform1f(u.step_, this.r.km * 1000 / s > 26 ? 200 : 100); gl.uniform1f(u.dpr, d); gl.uniform1f(u.km, this.r.km); gl.drawArrays(gl.TRIANGLES, 0, 3); }
    const x = this.x, P = ([a, b]) => [(a - mx) * s + w / 2, (b - my) * s + hh / 2]; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, hh); x.lineJoin = x.lineCap = 'round';
    const line = (l, c, n) => { x.beginPath(); l.forEach((q, i) => x[i ? 'lineTo' : 'moveTo'](...P(q))); x.strokeStyle = c; x.lineWidth = n; x.stroke(); };
    for (const l of this.r.side) { line(l, '#fff', 5); line(l, '#d42713', 1.8); } line(this.r.main, '#fff', 8); line(this.r.main, '#d42713', 4);
    const small = w < 520; x.font = `600 ${small ? 15 : 17}px Khand, sans-serif`; x.textBaseline = 'middle'; const used = [], labels = [];
    const all = Object.entries(this.r.stops).sort((a, b) => (b[0] === this.here) - (a[0] === this.here) || (this.key || []).indexOf(b[0]) - (this.key || []).indexOf(a[0]));
    for (const [n, q] of all) {
      const [a, b] = P(q), on = n === this.here, quiet = small && this.brief, up = q[2] <= v.level + 30; x.beginPath(); x.arc(a, b, on ? 9 : 5.5, 0, 7); x.fillStyle = on ? '#d42713' : up ? '#13296f' : '#fff'; x.strokeStyle = on || up ? '#fff' : '#13296f'; x.lineWidth = 2.5; x.fill(); x.stroke();
      if (quiet) continue; labels.push([n, a, b, on]);
    }
    for (const [n, a, b, on] of labels) {
      const tw = x.measureText(n).width + 14, left = a + tw + 16 > w, bx = left ? a - tw - 13 : a + 13, by = b - 12; if (bx < 4 || by < 4 || by > hh - 28 || used.some((r) => bx < r[0] + r[2] && bx + tw > r[0] && Math.abs(by - r[1]) < 25)) continue; used.push([bx, by, tw]);
      x.fillStyle = on ? '#d42713' : '#13296f'; x.fillRect(bx, by, tw, 24); x.fillStyle = '#fff'; x.fillText(n, bx + 7, b + 1.5);
    }
    for (const [n, a, b, m] of this.r.peaks) { // summits, only where there is room
      const [i, j] = P([a, b]), t = `${n} ${m.toLocaleString('en-US')}`, tw = x.measureText(t).width; if (i < 80 || i + tw / 2 > w - 6 || j < 20 || j > hh - 34 || used.some((r) => i - tw / 2 < r[0] + r[2] && i + tw / 2 > r[0] && Math.abs(j + 8 - r[1]) < 28)) continue; used.push([i - tw / 2, j + 8, tw]);
      x.beginPath(); x.moveTo(i, j - 10); x.lineTo(i + 9, j + 5); x.lineTo(i - 9, j + 5); x.closePath(); x.fillStyle = '#13296f'; x.fill(); x.textAlign = 'center'; x.strokeStyle = '#f5f8f9'; x.lineWidth = 5; x.strokeText(t, i, j + 19); x.fillText(t, i, j + 19); x.textAlign = 'left';
    }
  }
}
