import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
export { THREE, mergeGeometries };
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
export const easeOut = (t) => 1 - Math.pow(1 - clamp(t), 3);
export const easeBack = (t) => { t = clamp(t); const c = 1.35; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
export function rng(seed) { let s = seed >>> 0; return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
export const env = { k: { value: 0 }, time: { value: 0 }, sun: { value: new THREE.Vector3(-0.78, 0.27, -0.56).normalize() } };
export const pairs = (a) => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
export const lin = (hex) => new THREE.Color(hex);

export function paint(geo, color) {
  const c = color.isColor ? color : new THREE.Color(color), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}
const bare = (g) => { const h = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(h.attributes)) if (!['position', 'normal', 'color'].includes(k)) h.deleteAttribute(k); return h; };
export const box = (w, h, d, x, y, z, color, ry = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (ry) g.rotateY(ry); g.translate(x, y, z); return bare(paint(g, color)); };
export const cyl = (r1, r2, h, x, y, z, color, seg = 12) => { const g = new THREE.CylinderGeometry(r1, r2, h, seg); g.translate(x, y, z); return bare(paint(g, color)); };
export function beam(a, b, r, color, seg = 5) {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r, r, d.length(), seg);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  const m = A.add(B).multiplyScalar(0.5); g.translate(m.x, m.y, m.z); return bare(paint(g, color));
}
export const merge = (list) => mergeGeometries(list.map(bare), false);
export const vcMat = (o = {}) => new THREE.MeshLambertMaterial({ vertexColors: true, ...o });
export function mesh(geo, mat, cast = true, recv = true) { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = recv; return m; }

/** Triangle soup builder: quads with a colour, flat normals. */
export class Soup {
  constructor() { this.p = []; this.c = []; this.u = []; }
  quad(a, b, c, d, col, uv) {
    for (const v of [a, b, c, a, c, d]) this.p.push(...v);
    const k = col.isColor ? col : new THREE.Color(col);
    for (let i = 0; i < 6; i++) this.c.push(k.r, k.g, k.b);
    if (uv) for (const i of [0, 1, 2, 0, 2, 3]) this.u.push(...uv[i]);
  }
  tri(a, b, c, col, uv) {
    this.p.push(...a, ...b, ...c); const k = col.isColor ? col : new THREE.Color(col);
    for (let i = 0; i < 3; i++) this.c.push(k.r, k.g, k.b);
    if (uv) for (const i of [0, 1, 2]) this.u.push(...uv[i]);
  }
  geo() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3));
    if (this.u.length) g.setAttribute('aw', new THREE.Float32BufferAttribute(this.u, this.u.length / (this.p.length / 3)));
    g.computeVertexNormals(); return g;
  }
}

export function canvasTex(w, h, draw, mip = true) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); if (draw) draw(x, w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  t.generateMipmaps = mip; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
  t.ctx = x; return t;
}
export const F = (px, w = 900) => `${w} ${px}px "Sofia Sans Extra Condensed", sans-serif`;
/** Draw text shrunk to fit maxW. */
export function fit(x, s, px, maxW, cx, cy, w = 900) {
  x.font = F(px, w); const m = x.measureText(s).width; if (m > maxW) x.font = F(px * maxW / m, w);
  x.fillText(s, cx, cy);
}
export const NOISE = /* glsl */`
float h21(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y); }
float fbm(vec2 p){ float s=0.,a=.5; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+17.1; a*=.5; } return s; }`;
export const SKY = /* glsl */`
uniform float uK; uniform vec3 uSun;
vec3 skyBase(vec3 d){
  float y=max(d.y,0.0);
  vec3 z0=vec3(.10,.27,.56), m0=vec3(.42,.58,.74), h0=vec3(.98,.68,.42);
  vec3 z1=vec3(.022,.060,.19), m1=vec3(.10,.17,.36), h1=vec3(.78,.36,.22);
  vec3 z2=vec3(.004,.010,.030), m2=vec3(.010,.026,.070), h2=vec3(.040,.070,.15);
  float a=smoothstep(0.,.5,uK), b=smoothstep(.45,1.,uK);
  vec3 z=mix(mix(z0,z1,a),z2,b), m=mix(mix(m0,m1,a),m2,b), h=mix(mix(h0,h1,a),h2,b);
  vec2 az=normalize(d.xz+1e-4); float s=max(dot(az,normalize(uSun.xz)),0.);
  vec3 cool=mix(m,m0*.0+m*1.25,.5);
  h=mix(cool,h,.35+.65*pow(s,1.6));
  vec3 c=mix(h,m,smoothstep(0.,.20,y)); c=mix(c,z,smoothstep(.10,.75,y));
  c+=vec3(1.,.55,.25)*pow(max(dot(d,uSun),0.),24.)*.55*(1.-smoothstep(.1,.6,uK));
  return c;
}`;
