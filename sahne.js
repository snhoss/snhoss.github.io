// 3B sahne: yumuşak duvar, elde gezen ışık, "snhss." yazan ve sayfa boyunca akan kablolar, ekranlar.
// Yerleşim tamamen sayfadan (DOM) okunur: .yol işaretleri kablonun geçtiği noktalar, .ekran kutuları ekranların yeri.
// 1 ekran yüksekliği = 10 birim. Duvar z = 0 düzlemidir, kamera ona dik bakar; böylece yazı ve 3B birlikte kayar.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

const BIRIM = 10, FOV = 28, UZAK = BIRIM / 2 / Math.tan((FOV * Math.PI) / 360), ISIK_Z = 3.1;
export const RENK = { priv: '#7a5cff', sen: '#2fcf9c', dene: '#f7ab3c', mirae: '#f5684f' };
const SIRA = ['mirae', 'sen', 'priv', 'dene']; // aşağı inerken soldan sağa
const V3 = THREE.Vector3;
const sikistir = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const yumusak = (a, b, x) => { const t = sikistir((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const yaklas = (a, b, hiz, dt) => a + (b - a) * (1 - Math.exp(-hiz * dt));

/* ------------------------------------------------------------------ kablo: ortak köşe kodu */
const KABLO_BAS = /* glsl */`
  attribute vec3 aMerkez; attribute vec3 aBilgi; // x: sıra, y: yarıçap, z: esneklik
  uniform float uBuyu; uniform vec3 uIsik; uniform vec2 uHiz; uniform float uZaman;
  varying float vSira;
  vec3 kabloYeri(vec3 n) {
    vec3 c = aMerkez; float kalan = uBuyu - aBilgi.x; vSira = aBilgi.x;
    float e = aBilgi.z * smoothstep(0.0, 1.4, kalan);
    vec2 d = c.xy - uIsik.xy; float m = exp(-dot(d, d) / 1.5) * e;
    c.xy += normalize(d + vec2(1e-4)) * m * 0.13 + uHiz * m * 0.45;
    c.z += m * 0.07;
    c.xy += e * 0.014 * vec2(sin(uZaman * 0.7 + c.y * 1.3), cos(uZaman * 0.6 + c.x * 1.1));
    return c + n * aBilgi.y * smoothstep(0.0, 0.11, kalan);
  }`;

function kabloGeo(nokta, radyal = 14) {
  const N = nokta.length, K = radyal + 1;
  const poz = new Float32Array(N * K * 3), nor = new Float32Array(N * K * 3), mer = new Float32Array(N * K * 3), bil = new Float32Array(N * K * 3), uv = new Float32Array(N * K * 2);
  const ind = []; const T = new V3(), S = new V3(), U = new V3(), Z = new V3(0, 0, 1); let boy = 0;
  for (let i = 0; i < N; i++) {
    const p = nokta[i], o = i && !p.yeni ? nokta[i - 1] : p, s = i < N - 1 && !nokta[i + 1].yeni ? nokta[i + 1] : p;
    T.set(s.x - o.x, s.y - o.y, s.z - o.z); if (T.lengthSq() < 1e-12) T.set(1, 0, 0); T.normalize();
    S.crossVectors(Z, T); if (S.lengthSq() < 1e-6) S.set(0, 1, 0); S.normalize(); U.crossVectors(T, S);
    if (i && !p.yeni) boy += Math.hypot(p.x - o.x, p.y - o.y, p.z - o.z);
    for (let a = 0; a < K; a++) {
      const f = (a / radyal) * Math.PI * 2, c = Math.cos(f), q = Math.sin(f), j = (i * K + a) * 3;
      const nx = S.x * c + U.x * q, ny = S.y * c + U.y * q, nz = S.z * c + U.z * q;
      nor[j] = nx; nor[j + 1] = ny; nor[j + 2] = nz; mer[j] = p.x; mer[j + 1] = p.y; mer[j + 2] = p.z;
      poz[j] = p.x + nx * p.r; poz[j + 1] = p.y + ny * p.r; poz[j + 2] = p.z + nz * p.r;
      bil[j] = p.t; bil[j + 1] = p.r; bil[j + 2] = p.e ?? 1;
      uv[(i * K + a) * 2] = boy / (p.r * 6.2832); uv[(i * K + a) * 2 + 1] = a / radyal;
      if (i && !p.yeni && a < radyal) { const A = (i - 1) * K + a, B = i * K + a; ind.push(A, A + 1, B, B, A + 1, B + 1); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(poz, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3));
  g.setAttribute('aMerkez', new THREE.BufferAttribute(mer, 3)); g.setAttribute('aBilgi', new THREE.BufferAttribute(bil, 3));
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(ind);
  return g;
}

/* yuvarlak köşeli, yumuşak kenarlı plaka; normaller hesapla değil formülle (kenarlar faset yapmasın) */
function plakaGeo(w, h, R, b, t, seg = 14) {
  R = Math.min(R, w / 2, h / 2); b = Math.min(b, R * 0.98);
  const dis = []; const ic = R - b, kx = w / 2 - R, ky = h / 2 - R;
  for (const [cx, cy, a0] of [[kx, ky, 0], [-kx, ky, 90], [-kx, -ky, 180], [kx, -ky, 270]])
    for (let i = 0; i <= seg; i++) { const a = ((a0 + (90 * i) / seg) * Math.PI) / 180; dis.push([cx, cy, Math.cos(a), Math.sin(a)]); }
  const M = 10, poz = [], nor = [], uv = [], ind = [], n = dis.length;
  const ekle = (x, y, z, nx, ny, nz) => { poz.push(x, y, z); nor.push(nx, ny, nz); uv.push(x / w + 0.5, y / h + 0.5); };
  for (let j = -1; j <= M; j++) {
    const f = (Math.max(0, j) / M) * Math.PI / 2, c = Math.cos(f), s = Math.sin(f);
    for (const [cx, cy, nx, ny] of dis) ekle(cx + nx * (ic + b * c), cy + ny * (ic + b * c), j < 0 ? 0 : t - b + b * s, nx * c, ny * c, s);
  }
  for (let j = 0; j <= M; j++) for (let i = 0; i < n; i++) { const a = j * n + i, d = j * n + ((i + 1) % n); ind.push(a, d, a + n, d, d + n, a + n); }
  const o = poz.length / 3; ekle(0, 0, t, 0, 0, 1);
  for (let i = 0; i < n; i++) ind.push((M + 1) * n + i, (M + 1) * n + ((i + 1) % n), o);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(poz, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ind);
  return g;
}

/* profil çizgisini yumuşatıp döndürür (fiş parçaları) */
const tornaGeo = (nokta) => new THREE.LatheGeometry(new THREE.SplineCurve(nokta.map(([x, y]) => new THREE.Vector2(x, y))).getPoints(40), 40);

/* ------------------------------------------------------------------ dokular */
const PERIYODIK = /* glsl */`
  float kar(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float gur(vec2 p, float per){ vec2 i = floor(p), f = fract(p); f = f*f*f*(f*(f*6.-15.)+10.);
    float a = kar(mod(i, per)), b = kar(mod(i + vec2(1,0), per)), c = kar(mod(i + vec2(0,1), per)), d = kar(mod(i + vec2(1,1), per));
    return mix(mix(a,b,f.x), mix(c,d,f.x), f.y); }`;

function kabartmaPisir(rd) { // duvarın yumuşak dalgaları: rg = eğim, b = yükseklik (kesintisiz tekrar eder)
  const rt = new THREE.WebGLRenderTarget(1024, 1024, { type: THREE.HalfFloatType, wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, depthBuffer: false });
  const q = new FullScreenQuad(new THREE.ShaderMaterial({
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `varying vec2 vUv; ${PERIYODIK}
      float yuk(vec2 p){
        float w = gur(p*3., 3.)*1.25 + gur(p*6.+vec2(7.,2.), 6.)*.35;
        float s = sin(6.28318*(p.x*2. + p.y*4. + w));
        float sirt = pow(.5+.5*s, 1.35);
        float m = smoothstep(.2,.8, gur(p*2.+vec2(1.,3.), 2.));
        return sirt*(.22+.78*m) + .30*gur(p*5., 5.);
      }
      void main(){ vec2 e = vec2(1./512., 0.); float h = yuk(vUv);
        gl_FragColor = vec4((yuk(vUv+e)-yuk(vUv-e))/(2.*e.x), (yuk(vUv+e.yx)-yuk(vUv-e.yx))/(2.*e.x), h, 1.); }`,
  }));
  rd.setRenderTarget(rt); q.render(rd); rd.setRenderTarget(null); q.dispose();
  return rt.texture;
}

function veriDoku(boy, fn) { // fn(u, v) → yükseklik; normal haritasına çevrilir
  const h = new Float32Array(boy * boy), d = new Uint8Array(boy * boy * 4);
  for (let y = 0; y < boy; y++) for (let x = 0; x < boy; x++) h[y * boy + x] = fn(x / boy, y / boy, x, y);
  const al = (x, y) => h[((y + boy) % boy) * boy + ((x + boy) % boy)];
  for (let y = 0; y < boy; y++) for (let x = 0; x < boy; x++) {
    const dx = al(x - 1, y) - al(x + 1, y), dy = al(x, y - 1) - al(x, y + 1), l = Math.hypot(dx, dy, 1), i = (y * boy + x) * 4;
    d[i] = (dx / l * 0.5 + 0.5) * 255; d[i + 1] = (dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
  }
  const t = new THREE.DataTexture(d, boy, boy); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function taneDoku() { // ince sıva dokusu
  const B = 512; let a = new Float32Array(B * B).map(() => Math.random());
  for (let k = 0; k < 2; k++) { const b = new Float32Array(B * B); for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { let s = 0; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) s += a[((y + j + B) % B) * B + ((x + i + B) % B)]; b[y * B + x] = s / 9; } a = b; }
  return veriDoku(B, (u, v, x, y) => a[y * B + x] * 4.2);
}
const orguDoku = () => veriDoku(128, (u, v) => { // kumaş kablo örgüsü: çapraz giden iki iplik ailesi
  const a = (u + v) * 4, b = (u - v) * 4, A = Math.abs(Math.sin(Math.PI * a)), C = Math.abs(Math.sin(Math.PI * b)), ust = (Math.floor(a) + Math.floor(b)) & 1;
  return (ust ? Math.pow(A, 0.5) * (0.75 + 0.25 * C) : Math.pow(C, 0.5) * (0.75 + 0.25 * A)) * 1.5;
});

/* yansıma için stüdyo: karanlık oda + birkaç büyük yumuşak ışık kutusu */
function studyo(rd) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0d0a18);
  const kutu = (renk, guc, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(renk).multiplyScalar(guc), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  kutu('#fff1df', 9, 9, 3.2, -2, 8, 5); kutu('#cdbcff', 5, 3, 9, -9, 0, 4); kutu('#ffc9a3', 4, 2.4, 7, 9, 1, 5); kutu('#8f7bd8', 1.6, 14, 5, 0, -9, 3);
  const p = new THREE.PMREMGenerator(rd), t = p.fromScene(s, 0.035).texture; p.dispose(); return t;
}

/* ------------------------------------------------------------------ "snhss." yazısı (x yüksekliği = 1) */
function adYaz() {
  const parca = []; const RX = 0.33, RY = 0.25;
  const yay = (cx, cy, rx, ry, a0, a1, n = 26) => Array.from({ length: n + 1 }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; return [cx + rx * Math.cos(a), cy + ry * Math.sin(a)]; });
  const duz = (x0, y0, x1, y1, n = 16) => Array.from({ length: n + 1 }, (_, i) => [x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n]);
  const es = (x) => parca.push({ p: [...yay(x, 0.75, RX, RY, 14, 270), ...yay(x, 0.25, RX, RY, 90, -166).slice(1)], dal: [1, 1] });
  const kemer = (x) => parca.push({ p: [...duz(x, 0.3, x, 0.68, 8), ...yay(x + 0.31, 0.68, 0.31, 0.32, 180, 0).slice(1), ...duz(x + 0.62, 0.68, x + 0.62, -0.02).slice(1)], dal: [1, 1] });
  es(0.33);
  parca.push({ p: duz(1.1, 1.02, 1.1, -0.02), dal: [1, 1], ust: true }); kemer(1.1);
  parca.push({ p: duz(2.2, 1.74, 2.2, -0.02, 26), dal: [1, 1], ust: true }); kemer(2.2);
  es(3.6);
  es(4.7);
  return { parca, kuyruk: [[5.38, 0.1], [5.385, -0.08], [5.4, -0.4]], nokta: [5.38, 0.1], en: 5.66 };
}

/* ================================================================== */
export function sahneKur({ tuval, azHareket = false, gun = false, olay = () => {} }) {
  const mobil = matchMedia('(pointer: coarse)').matches;
  const rd = new THREE.WebGLRenderer({ canvas: tuval, antialias: false, powerPreference: 'high-performance' });
  rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.05;
  rd.shadowMap.enabled = true; rd.shadowMap.type = THREE.VSMShadowMap;
  const sahne = new THREE.Scene(), kam = new THREE.PerspectiveCamera(FOV, 1, 1, 60);
  sahne.environment = studyo(rd);
  const giSahne = new THREE.Scene(), giKam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 30); giKam.position.z = 12;

  /* ortak değerler */
  const U = { uIsik: { value: new V3(0, 0, ISIK_Z) }, uHiz: { value: new THREE.Vector2() }, uZaman: { value: 0 }, uGun: { value: gun ? 1 : 0 }, uGuc: { value: 0 } };

  /* ışıklar */
  const isik = new THREE.SpotLight('#ffd2a1', 0, 0, (74 * Math.PI) / 180, 1, 1.7); isik.castShadow = true;
  isik.shadow.mapSize.setScalar(mobil ? 768 : 1280); isik.shadow.radius = mobil ? 6 : 9; isik.shadow.blurSamples = mobil ? 10 : 16; isik.shadow.camera.near = 0.6; isik.shadow.camera.far = 12; isik.shadow.bias = -0.0006; isik.shadow.normalBias = 0.015;
  sahne.add(isik, isik.target);
  const gok = new THREE.HemisphereLight('#dcb8f2', '#8a4a78', 0.5); sahne.add(gok);
  const pencere = new THREE.DirectionalLight('#fff4e6', 0); sahne.add(pencere, pencere.target);
  const ampul = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd9ad').multiplyScalar(5) })); sahne.add(ampul);

  /* ---------- renk sıçraması: sahne yukarıdan küçük bir resme çizilir, bulanıklaştırılır, duvara geri yansır ---------- */
  const GB = mobil ? 160 : 288; const rtAyar = { type: THREE.HalfFloatType, depthBuffer: true };
  const giHam = new THREE.WebGLRenderTarget(GB, GB, rtAyar), gi1 = new THREE.WebGLRenderTarget(GB, GB, { ...rtAyar, depthBuffer: false }), gi2 = gi1.clone(), gi3 = new THREE.WebGLRenderTarget(GB / 2, GB / 2, { ...rtAyar, depthBuffer: false }), gi4 = gi3.clone();
  const bulanik = new FullScreenQuad(new THREE.ShaderMaterial({
    uniforms: { t: { value: null }, d: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D t; uniform vec2 d; void main(){ vec4 s = vec4(0.); float w = 0.; for (int i = -8; i <= 8; i++) { float f = float(i)/8., g = exp(-f*f*3.2); s += texture2D(t, vUv + d*f)*g; w += g; } gl_FragColor = s/w; }',
  }));
  const bul = (kay, hed, x, y) => { bulanik.material.uniforms.t.value = kay.texture; bulanik.material.uniforms.d.value.set(x, y); rd.setRenderTarget(hed); bulanik.render(rd); };
  const giM = { value: new THREE.Vector2() }, giS = { value: new THREE.Vector2(1, 1) };

  /* ---------- duvar ---------- */
  const kab = kabartmaPisir(rd), tane = taneDoku(), orgu = orguDoku();
  const duvarRenk = { koyu: new THREE.Color('#5c4585'), acik: new THREE.Color('#ddcff5') };
  const gokRenk = [['#dcb8f2', '#f0e2ff'], ['#8a4a78', '#d4b4e6']].map((c) => c.map((x) => new THREE.Color(x)));
  const duvarMat = new THREE.MeshStandardMaterial({ color: duvarRenk.koyu.clone(), roughness: 0.7, envMapIntensity: 0.0 });
  duvarMat.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { uKab: { value: kab }, uTane: { value: tane }, uGiA: { value: gi2.texture }, uGiB: { value: gi4.texture }, giM, giS, ...U });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vW; uniform sampler2D uKab, uTane, uGiA, uGiB; uniform vec2 giM, giS; uniform vec3 uIsik; uniform float uGun, uGuc;
      const float OLC = 17.; const float DER = 1.5;
      float yuk(vec2 p){ return texture2D(uKab, p/OLC).b * DER; }`)
      .replace('#include <roughnessmap_fragment>', `float roughnessFactor = roughness + (texture2D(uTane, vW.xy*.21).x-.5)*.35;`)
      .replace('#include <normal_fragment_maps>', `
        vec2 egim = texture2D(uKab, vW.xy/OLC).rg * DER / OLC;
        vec2 ince = (texture2D(uTane, vW.xy*.2).xy-.5)*.06 + (texture2D(uTane, vW.xy*.9+.37).xy-.5)*.022;
        normal = normalize((viewMatrix * vec4(normalize(vec3(-egim + ince, 1.)), 0.)).xyz);`)
      .replace('#include <lights_fragment_maps>', '')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        // dalgaların kendi üstüne düşürdüğü yumuşak gölge
        vec2 yon = uIsik.xy - vW.xy; float uz = length(yon) + 1e-3; yon /= uz; float egik = uIsik.z / uz, h0 = yuk(vW.xy), kap = 0.;
        for (int i = 1; i <= 6; i++) { float t = float(i)*float(i)*.052; kap = max(kap, (yuk(vW.xy + yon*t) - h0 - egik*t) / (t*.55+.12)); }
        float golge = 1. - .8*smoothstep(0., .55, kap);
        reflectedLight.directDiffuse *= mix(golge, 1., uGun*.55); reflectedLight.directSpecular *= golge;
        // temas gölgesi + renk sıçraması
        vec2 guv = (vW.xy - giM)/giS + .5; vec4 ya = texture2D(uGiA, guv), uzk = texture2D(uGiB, guv);
        float ao = (1. - .62*clamp(ya.a*1.15, 0., 1.)) * (1. - .30*clamp(uzk.a, 0., 1.)) * mix(.72, 1., smoothstep(0., .34, h0));
        reflectedLight.directDiffuse *= mix(1., ao, .55); reflectedLight.indirectDiffuse *= ao; reflectedLight.indirectSpecular *= ao;
        reflectedLight.indirectDiffuse += (uzk.rgb*1.15 + ya.rgb*.35) * (diffuseColor.rgb*.7 + .075);`);
  };
  const duvar = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), duvarMat); duvar.receiveShadow = true; sahne.add(duvar);

  /* ---------- kablo malzemeleri ---------- */
  const acikRenk = (h, k) => new THREE.Color(h).lerp(new THREE.Color('#fff'), k);
  const kabloUni = {}, kabloMat = {}, kabloGiMat = {}, kabloGolge = {};
  for (const ad of SIRA) {
    const u = (kabloUni[ad] = { uBuyu: { value: 0 }, uIsik: U.uIsik, uHiz: U.uHiz, uZaman: U.uZaman });
    const enjekte = (s) => { Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + KABLO_BAS).replace('#include <begin_vertex>', 'vec3 transformed = kabloYeri(normal);');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSira; uniform float uBuyu;').replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (vSira > uBuyu) discard;'); };
    const m = (kabloMat[ad] = new THREE.MeshPhysicalMaterial({ color: RENK[ad], roughness: 0.5, sheen: 1, sheenRoughness: 0.42, sheenColor: acikRenk(RENK[ad], 0.35).multiplyScalar(0.38), clearcoat: 0.22, clearcoatRoughness: 0.45, normalMap: orgu, normalScale: new THREE.Vector2(0.42, 0.42), envMapIntensity: 0.5 }));
    m.onBeforeCompile = enjekte;
    const g = (kabloGolge[ad] = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking })); g.onBeforeCompile = enjekte;
    kabloGiMat[ad] = new THREE.ShaderMaterial({ uniforms: { ...u, uRenk: { value: new THREE.Color(RENK[ad]) }, uGun: U.uGun, uGuc: U.uGuc }, side: THREE.DoubleSide,
      vertexShader: KABLO_BAS + 'varying vec2 vP; void main(){ vec3 p = kabloYeri(normal); vP = p.xy; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); }',
      fragmentShader: 'varying float vSira; varying vec2 vP; uniform float uBuyu, uGun, uGuc; uniform vec3 uRenk, uIsik; void main(){ if (vSira > uBuyu) discard; vec2 d = vP - uIsik.xy; gl_FragColor = vec4(uRenk*(.10 + .75*uGun + .95*uGuc*exp(-dot(d,d)/13.)), 1.); }' });
  }
  const metal = new THREE.MeshPhysicalMaterial({ color: '#f0ddc6', metalness: 1, roughness: 0.24, envMapIntensity: 1.3, clearcoat: 0.3 });

  function fisYap(renk, r) { // kablo ucundaki yumuşak fiş; y ekseni boyunca, dibi 0'da
    const g = new THREE.Group(), L = r * 11;
    const gov = new THREE.Mesh(tornaGeo([[r * 0.96, 0], [r * 1.12, L * 0.07], [r * 1.62, L * 0.2], [r * 1.92, L * 0.36], [r * 1.9, L * 0.5], [r * 1.66, L * 0.58], [r * 0.9, L * 0.6]]), new THREE.MeshPhysicalMaterial({ color: renk, roughness: 0.42, sheen: 1, sheenRoughness: 0.5, sheenColor: acikRenk(renk, 0.5).multiplyScalar(0.5), clearcoat: 0.35, clearcoatRoughness: 0.4, envMapIntensity: 0.6, side: THREE.DoubleSide }));
    const bil = new THREE.Mesh(tornaGeo([[r * 0.8, L * 0.56], [r * 1.34, L * 0.575], [r * 1.4, L * 0.62], [r * 1.38, L * 0.7], [r * 1.18, L * 0.725], [r * 0.6, L * 0.73]]), metal);
    const uc = new THREE.Mesh(tornaGeo([[r * 0.78, L * 0.7], [r * 0.8, L * 0.86], [r * 0.6, L * 0.95], [r * 0.5, L * 0.97], [r * 0.34, L * 1.0], [0, L * 1.01]]), metal);
    for (const m of [gov, bil, uc]) { m.castShadow = true; g.add(m); } g.userData.L = L; return g;
  }
  const yonlen = (g, x, y, z = 0) => g.quaternion.setFromUnitVectors(new V3(0, 1, 0), new V3(x, y, z).normalize());

  /* ---------- durum ---------- */
  let vw = 1, vh = 1, k = 1, kaydirma = 0, t0 = performance.now(), tAd = 1, acilis = azHareket ? 1 : 0, gunHedef = gun ? 1 : 0, kalite = 1, hazir = false;
  let kayYum = 0, hizY = 0; const grup = new THREE.Group(); sahne.add(grup); const giGrup = new THREE.Group(); giSahne.add(giGrup);
  let hatlar = {}, ekranlar = [], lamba = null, son = null; const doku = new Map(), yukleyici = new THREE.TextureLoader();
  const imlec = { x: 0, y: 0, var: false, an: -1e9 }; const isikYer = new V3(-9, 2, ISIK_Z), isikOnce = new THREE.Vector2();
  const wx = (px) => (px - vw / 2) * k, wy = (py) => -(py - vh / 2) * k;
  const dokuAl = (url) => { if (!doku.has(url)) { const t = yukleyici.load(url); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; doku.set(url, t); } return doku.get(url); };
  const kutu = (el) => { const b = el.getBoundingClientRect(), y = b.top + scrollY; return { x: wx(b.left + b.width / 2), y: wy(y + b.height / 2), w: b.width * k, h: b.height * k, sol: wx(b.left), sag: wx(b.right), ust: wy(y), alt: wy(y + b.height) }; };

  function temizle(g) { g.traverse((o) => { o.geometry?.dispose(); }); g.clear(); }

  function ekranYap(el, hat) {
    const b = kutu(el), g = new THREE.Group(), kalin = 0.34, cer = Math.min(0.17, b.w * 0.045), R = Math.min(0.46, b.h * 0.2), renk = RENK[hat];
    const govde = new THREE.Mesh(plakaGeo(b.w, b.h, R, 0.15, kalin), new THREE.MeshPhysicalMaterial({ color: renk, roughness: 0.46, sheen: 0.8, sheenRoughness: 0.5, sheenColor: acikRenk(renk, 0.5).multiplyScalar(0.4), clearcoat: 0.25, clearcoatRoughness: 0.5, envMapIntensity: 0.55 }));
    govde.castShadow = govde.receiveShadow = true;
    const t = el.id === 'sen-ekran' ? senDoku() : 'galeri' in el.dataset ? galeriDoku() : el.dataset.doku ? dokuAl(el.dataset.doku) : bosDoku; const sabit = 'sabit' in el.dataset;
    const camMat = new THREE.MeshPhysicalMaterial({ color: '#06040d', roughness: 0.85, specularIntensity: 0.3, clearcoat: 0.45, clearcoatRoughness: 0.1, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0, envMapIntensity: 0.55 });
    const cam = new THREE.Mesh(plakaGeo(b.w - cer * 2, b.h - cer * 2, Math.max(0.08, R - cer), 0.035, 0.045), camMat); cam.position.z = kalin - 0.015; cam.receiveShadow = true;
    g.add(govde, cam); const on = Number(el.dataset.on || 0); g.position.set(b.x, b.y, 0.05 + on * 0.42);
    const giMat = new THREE.ShaderMaterial({ uniforms: { t: { value: t }, a: { value: 0 }, r: { value: new THREE.Color(renk) }, uIsik: U.uIsik, uGun: U.uGun, uGuc: U.uGuc }, vertexShader: 'varying vec2 vUv, vP; void main(){ vUv = uv; vec4 w = modelMatrix*vec4(position,1.); vP = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }', fragmentShader: 'varying vec2 vUv, vP; uniform sampler2D t; uniform float a, uGun, uGuc; uniform vec3 r, uIsik; void main(){ vec2 d = vP-uIsik.xy; vec3 kenar = r*(.10+.6*uGun+.8*uGuc*exp(-dot(d,d)/13.)); gl_FragColor = vec4(kenar*.6 + (textureLod(t, vUv, 3.).rgb*1.7 + r*.55)*a, 1.); }' });
    const gi = new THREE.Mesh(govde.geometry, giMat); gi.position.copy(g.position); giGrup.add(gi); grup.add(g);
    const e = { el, hat, g, b, camMat, gi, giMat, ac: 0, z: g.position.z, faz: Math.random() * 6, parlak: Number(el.dataset.parlak || 1), sabit }; ekranlar.push(e); return e;
  }

  const bosDoku = new THREE.DataTexture(new Uint8Array([24, 20, 38, 255]), 1, 1); bosDoku.colorSpace = THREE.SRGBColorSpace; bosDoku.needsUpdate = true;
  let galC = null, galSira = 0;
  function galeriDoku() { if (!galC) { const c = document.createElement('canvas'); c.width = 1148; c.height = 1008; galC = new THREE.CanvasTexture(c); galC.colorSpace = THREE.SRGBColorSpace; galC.anisotropy = 8; const x = c.getContext('2d'); x.fillStyle = '#313338'; x.fillRect(0, 0, c.width, c.height); } return galC; }
  async function galeri(url, sessiz) { // görüntü değişirken ekran bir an kararır
    const no = ++galSira, im = new Image(); im.src = url; try { await im.decode(); } catch { return; } if (no !== galSira) return;
    const e = ekranlar.find((q) => 'galeri' in q.el.dataset); if (e && !sessiz) e.ac *= 0.12; const t = galeriDoku(), c = t.image, x = c.getContext('2d'), tam = Math.min(c.width / im.width, c.height / im.height), f = tam < 1 ? Math.min(c.width / im.width, tam * 1.35) : tam, w = im.width * f, h = im.height * f;
    x.fillStyle = '#313338'; x.fillRect(0, 0, c.width, c.height); x.imageSmoothingQuality = 'high'; x.drawImage(im, (c.width - w) / 2, Math.max(0, (c.height - h) / 2), w, h); t.needsUpdate = true; }
  let senC = null;
  function senDoku() { // son ekran: kullanıcı adı, tuvale yazılır
    if (!senC) { const c = document.createElement('canvas'); c.width = 1024; c.height = 640; senC = new THREE.CanvasTexture(c); senC.colorSpace = THREE.SRGBColorSpace; senC.anisotropy = 8; }
    const c = senC.image, x = c.getContext('2d'); const gr = x.createRadialGradient(300, 120, 40, 512, 320, 760); gr.addColorStop(0, '#1fae83'); gr.addColorStop(0.55, '#0e5a48'); gr.addColorStop(1, '#06251f'); x.fillStyle = gr; x.fillRect(0, 0, 1024, 640);
    x.fillStyle = '#eafff6'; x.textBaseline = 'alphabetic'; x.font = '500 168px Unbounded, sans-serif'; const en = x.measureText('snhss.').width; x.fillText('snhss.', (1024 - en) / 2, 356);
    x.font = '500 36px Onest, sans-serif'; x.fillStyle = '#a5efd3'; const y = 'çevrimiçi', e2 = x.measureText(y).width; x.beginPath(); x.arc((1024 - e2) / 2 - 8, 447, 10, 0, 7); x.fill(); x.fillText(y, (1024 - e2) / 2 + 18, 460);
    senC.needsUpdate = true; return senC;
  }

  /* ---------- yerleşim: sayfadan oku, kabloları dik ---------- */
  function yerles() {
    vw = tuval.clientWidth; vh = tuval.clientHeight; k = BIRIM / vh; if (!vw || !vh) return;
    temizle(grup); for (const c of [...giGrup.children]) giGrup.remove(c); ekranlar = []; hatlar = {}; son = null;
    const dar = vw < 900;
    /* ad */
    const A = adYaz(), ab = kutu(document.getElementById('ad')), X = ab.w / A.en, ax = ab.sol + 0.11 * X, ay = ab.alt + 0.14 * X;
    const rAd = 0.0352 * X, gAd = 0.0755 * X, rY = Math.max(rAd, 3.1 * k), gY = Math.max(gAd, 6.7 * k);
    const merkez = []; let t = 0; // ortak merkez çizgisi: her nokta x, y, z, t + kenar yönü
    const DALIS = 0.2 * X;
    const ekle = (pts, o) => { // pts: dünya noktaları [x, y, z?]
      let boy = 0; const u = pts.map((p, i) => (i ? (boy += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1])) : 0));
      pts.forEach((p, i) => { const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        let z = o.z(u[i], boy, p); merkez.push({ x: p[0], y: p[1], z, nx: -(b[1] - a[1]) / l, ny: (b[0] - a[0]) / l, t: t + u[i], g: o.g(u[i]), r: o.r(u[i]), e: o.e(u[i], boy), yeni: i === 0 && !o.devam }); });
      t += boy;
    };
    const ornekle = (pts, adim) => { // eşit aralıkla yeniden örnekle
      const c = [pts[0]]; let kalan = adim; for (let i = 1; i < pts.length; i++) { let a = pts[i - 1]; const b = pts[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]); while (l >= kalan) { const f = kalan / l; a = a.map((v, j) => v + (b[j] - v) * f); c.push(a); l -= kalan; kalan = adim; } kalan -= l; } c.push(pts.at(-1)); return c; };
    for (const p of A.parca) {
      const pts = ornekle(p.p.map(([x, y]) => [ax + x * X, ay + y * X]), 0.022 * X);
      ekle(pts, { z: (u, L) => { const d = Math.max(p.dal[0] ? 1 - u / DALIS : 0, p.dal[1] ? 1 - (L - u) / DALIS : 0, 0); return rAd * (p.ust ? 1.15 + 2.05 * yumusak(0, 0.35, 1 - u / L) : 1.15) - d * d * rAd * 7; }, g: () => gAd, r: () => rAd, e: (u, L) => 0.55 * yumusak(0, 0.5 * X, Math.min(u, L - u)) });
    }
    /* kuyruk + sayfa yolu */
    const isaret = [...document.querySelectorAll('.yol')].filter((e) => e.offsetParent !== null).map((e) => { const b = kutu(e); return new V3(b.x, b.y, Number(e.dataset.z || 0)); });
    const egri = new THREE.CatmullRomCurve3([...A.kuyruk.map(([x, y]) => new V3(ax + x * X, ay + y * X, 0)), ...isaret], false, 'centripetal');
    const ham = egri.getPoints((isaret.length + 4) * 40).map((p) => [p.x, p.y, p.z]);
    tAd = t; const yolBas = merkez.length;
    ekle(ornekle(ham, 0.085), { z: (u, L, p) => rY * 1.15 + (p[2] || 0), g: (u) => gY * (0.42 + 0.58 * yumusak(0.1, 1.5, u)), r: () => rY, e: (u) => yumusak(0, 1.6, u) }); // kablolar adın noktasındaki lambadan çıkar

    /* ekranlar */
    document.querySelectorAll('.ekran').forEach((el) => { if (el.offsetParent !== null) ekranYap(el, el.dataset.hat); });

    /* her renk: ortak yolu kendi şeridinden izler, durağında ayrılıp ekranına girer */
    SIRA.forEach((ad, j) => {
      const o = j - 1.5; const pts = merkez.map((m) => ({ x: m.x + m.nx * o * m.g, y: m.y + m.ny * o * m.g, z: m.z + Math.sin(m.t * 0.9 + j * 2) * m.r * 0.12, t: m.t, r: m.r, e: m.e, yeni: m.yeni }));
      const hedef = ekranlar.find((e) => e.hat === ad && 'ana' in e.el.dataset); const fis = fisYap(RENK[ad], rY); const L = fis.userData.L; let liste = pts, yuva = null, kel = null;
      if (hedef) {
        const sag = dar || hedef.el.dataset.yon !== 'sol' ? 1 : -1; // fiş hangi yöne girer
        yuva = new V3(sag > 0 ? hedef.b.sol : hedef.b.sag, hedef.b.y + (ad === 'sen' ? 0 : hedef.b.h * 0.16), 0.2);
        const uc = new V3(yuva.x - sag * L * 0.74, yuva.y, 0.2);
        let kes;
        if (ad === 'sen') { const c = kutu(document.getElementById('kelepce')); kel = new V3(c.x, c.y, rY); kes = pts.length - 1; let en = 1e9; for (let i = yolBas; i < pts.length; i++) { const d = Math.hypot(pts[i].x - c.x, pts[i].y - c.y); if (d < en) { en = d; kes = i; } } kel.set(pts[kes].x, pts[kes].y, rY * 1.2); liste = pts.slice(0, kes + 1); liste.slice(-30).forEach((p, i, a) => (p.e *= 1 - i / (a.length - 1))); }
        else {
          const pay = dar ? 0.75 : 1.7; kes = yolBas; while (kes < pts.length - 2 && pts[kes].y > uc.y + pay) kes++;
          const a = pts[kes], a1 = pts[kes - 1], l = Math.hypot(a.x - a1.x, a.y - a1.y), tx = (a.x - a1.x) / l, ty = (a.y - a1.y) / l, uz = Math.hypot(uc.x - a.x, uc.y - a.y), h1 = uz * 0.52, h2 = Math.min(uz * 0.55, 2.4);
          const bz = new THREE.CubicBezierCurve3(new V3(a.x, a.y, a.z), new V3(a.x + tx * h1, a.y + ty * h1, a.z + 0.22), new V3(uc.x - sag * h2, uc.y, 0.3), uc).getSpacedPoints(60);
          liste = pts.slice(0, kes + 1); let tt = a.t; for (let i = 1; i < bz.length; i++) { tt += bz[i].distanceTo(bz[i - 1]); liste.push({ x: bz[i].x, y: bz[i].y, z: bz[i].z, t: tt, r: rY, e: 0.7 * (1 - yumusak(0.25, 0.95, i / 60)) }); }
        }
        const halka = new THREE.Mesh(tornaGeo([[rY * 1.5, 0], [rY * 2.2, 0], [rY * 2.45, rY * 0.35], [rY * 2.3, rY * 0.8], [rY * 1.6, rY * 0.95], [rY * 1.35, rY * 0.6]]), metal); yonlen(halka, -sag, 0); halka.position.copy(yuva); halka.castShadow = true; hedef.g.attach ? hedef.g.add(halka) : 0; halka.position.sub(new V3(hedef.b.x, hedef.b.y, hedef.g.position.z));
        if (ad === 'sen') son = { yuva, uc: uc.clone(), kel, sag, L, ekran: hedef };
      }
      const geo = kabloGeo(liste, mobil ? 10 : 14), m = new THREE.Mesh(geo, kabloMat[ad]); m.customDepthMaterial = kabloGolge[ad]; m.castShadow = m.receiveShadow = true; m.frustumCulled = false; grup.add(m);
      const gm = new THREE.Mesh(geo, kabloGiMat[ad]); gm.frustumCulled = false; giGrup.add(gm); grup.add(fis); fis.visible = false;
      /* kaydırma → kablonun ulaştığı yer */
      const yol = liste.filter((p) => p.t >= tAd), er = new Float32Array(yol.length); let e = -1e9;
      yol.forEach((p, i) => { const py = vh / 2 - p.y / k; if (i) e += (Math.max(0, p.t - yol[i - 1].t) / k) * 0.42; er[i] = e = Math.max(e, py - vh * 0.7); });
      const bit = yol.at(-1).t, enCok = document.documentElement.scrollHeight - vh; if (er.at(-1) > enCok - 8) { const a = er[0], o2 = (enCok - 8 - a) / (er.at(-1) - a); for (let i = 0; i < er.length; i++) er[i] = a + (er[i] - a) * o2; }
      let onUc = null; if (ad === 'sen') { onUc = fisYap(RENK.sen, rY); grup.add(onUc); }
      hatlar[ad] = { liste, yol, er, bit, fis, onUc, hedef, yuva, g: hatEski[ad]?.g ?? (azHareket ? 1e9 : 0), bagli: false };
      hatEski[ad] = hatlar[ad];
    });

    /* adın noktası: küçük yeşil lamba */
    const lr = 0.145 * X; lamba = new THREE.Mesh(new THREE.SphereGeometry(lr, 48, 32), new THREE.MeshPhysicalMaterial({ color: RENK.sen, emissive: RENK.sen, emissiveIntensity: 0, roughness: 0.25, clearcoat: 1, envMapIntensity: 0.8 })); lamba.position.set(ax + A.nokta[0] * X, ay + A.nokta[1] * X, lr * 0.8); lamba.castShadow = true; grup.add(lamba);
    const lg = new THREE.Mesh(new THREE.CircleGeometry(lr * 1.6, 32), new THREE.MeshBasicMaterial({ color: new THREE.Color(RENK.sen) })); lg.position.copy(lamba.position); giGrup.add(lg); lamba.userData.gi = lg;

    /* son hat: kelepçe ve sürüklenen kablo */
    if (son) {
      const y = kutu(document.getElementById('fis-yer')); son.dinlen = new V3(y.x, y.y, rY * 2.1); son.r = rY; son.fis = hatlar.sen.fis; son.fis.visible = true;
      const n = 44; son.n = n; son.geo = kabloGeo(Array.from({ length: n }, (_, i) => ({ x: i * 0.1, y: 0, z: 0, t: 0, r: rY, e: 0 })), 14);
      const mt = kabloMat.sen.clone(); mt.onBeforeCompile = () => {}; mt.normalMap = orgu; son.mesh = new THREE.Mesh(son.geo, mt); son.mesh.castShadow = son.mesh.receiveShadow = true; son.mesh.frustumCulled = false; grup.add(son.mesh);
      const gmm = new THREE.Mesh(son.geo, new THREE.MeshBasicMaterial({ color: RENK.sen })); gmm.frustumCulled = false; gmm.material.color.multiplyScalar(0.3); giGrup.add(gmm);
      const kp = new THREE.Mesh(plakaGeo(rY * 7, rY * 6, rY * 2, rY * 0.9, rY * 3), new THREE.MeshPhysicalMaterial({ color: '#f2e6d8', roughness: 0.4, clearcoat: 0.4, envMapIntensity: 0.6 })); kp.position.set(son.kel.x, son.kel.y, 0); kp.castShadow = true; grup.add(kp);
      son.p = sonDurum.bagli ? son.uc.clone() : son.dinlen.clone(); son.v = new V3(); son.yon = new V3(1, 0.1, 0);
    }
    const ks = rd.getPixelRatio(); boyutla(ks); hazir = true;
  }
  const hatEski = {}, sonDurum = { bagli: false, tutuldu: false, hx: 0, hy: 0 };

  /* ---------- son işlem zinciri ---------- */
  const zincir = new EffectComposer(rd, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobil ? 2 : 4 }));
  zincir.addPass(new RenderPass(sahne, kam)); const parla = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.42, 0.85, 0.82); zincir.addPass(parla);
  { const ps = parla.setSize.bind(parla); parla.setSize = (w, h) => ps(Math.max(1, Math.round(w / 2)), Math.max(1, Math.round(h / 2))); } // parlama zaten bulanık: yarım çözünürlükte aynı görünür, yükü dörtte bir zincir.addPass(new OutputPass());
  const film = new ShaderPass({ uniforms: { tDiffuse: { value: null }, z: { value: 0 }, g: U.uGun, o: { value: 1 } }, vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: 'varying vec2 vUv; uniform sampler2D tDiffuse; uniform float z, g, o; float k(vec2 p){ p = fract(p*vec2(443.897, 441.423)); p += dot(p, p.yx+19.19); return fract((p.x+p.y)*p.x); } void main(){ vec4 c = texture2D(tDiffuse, vUv); vec2 d = (vUv-.5)*vec2(min(o,1.6),1.); c.rgb *= 1. - mix(.34,.06,g)*smoothstep(.35,1.05,length(d)); float n = k(gl_FragCoord.xy/1024. + fract(z)) + k(gl_FragCoord.yx/977. + fract(z*1.7)) - 1.; c.rgb += n*(.011-.005*g); gl_FragColor = c; }' });
  zincir.addPass(film);

  function boyutla(pr) { rd.setPixelRatio(pr); rd.setSize(vw, vh, false); zincir.setPixelRatio(pr); zincir.setSize(vw, vh); kam.aspect = vw / vh; kam.updateProjectionMatrix(); film.uniforms.o.value = vw / vh; duvar.scale.set(BIRIM * (vw / vh) * 1.25, BIRIM * 1.35, 1); const en = BIRIM * (vw / vh) * 1.3, boy = BIRIM * 1.5; giS.value.set(en, boy); Object.assign(giKam, { left: -en / 2, right: en / 2, top: boy / 2, bottom: -boy / 2 }); giKam.updateProjectionMatrix(); }
  const enIyiPr = () => Math.min(devicePixelRatio || 1, mobil ? 1.6 : 1.75);
  rd.setPixelRatio(enIyiPr());

  /* ---------- kare ---------- */
  const ucBul = (h, g) => { // kablonun g uzunluğundaki yeri ve yönü
    const a = h.liste; let l = 0, r = a.length - 1; while (l < r) { const m = (l + r + 1) >> 1; a[m].t <= g ? (l = m) : (r = m - 1); } const p = a[l], q = a[Math.min(a.length - 1, l + 1)], f = q.t > p.t ? sikistir((g - p.t) / (q.t - p.t)) : 0, o = a[Math.max(0, l - 3)];
    return { x: p.x + (q.x - p.x) * f, y: p.y + (q.y - p.y) * f, z: p.z + (q.z - p.z) * f, dx: q.x - o.x, dy: q.y - o.y, dz: (q.z - o.z) * 0.6 }; };
  const gBul = (h, s) => { const e = h.er; if (s <= e[0]) return tAd; let l = 0, r = e.length - 1; while (l < r) { const m = (l + r + 1) >> 1; e[m] <= s ? (l = m) : (r = m - 1); } const n = Math.min(e.length - 1, l + 1), f = e[n] > e[l] ? sikistir((s - e[l]) / (e[n] - e[l])) : 0; return h.yol[l].t + (h.yol[n].t - h.yol[l].t) * f; };
  const _b = new THREE.CubicBezierCurve3(new V3(), new V3(), new V3(), new V3());

  let sayac = 0, toplam = 0, takilma = 0;
  function ciz(dt, kay) {
    if (!hazir) return; if (acilis >= 1 && dt > 0.034) takilma++; const simdi = (performance.now() - t0) / 1000; dt = Math.min(dt, 0.05);
    hizY = yaklas(hizY, (kay - kaydirma) / Math.max(dt, 0.001), 8, dt); kaydirma = kay; const camY = -kay * k; U.uZaman.value = azHareket ? 0 : simdi;
    U.uGun.value = yaklas(U.uGun.value, gunHedef, 3.2, dt); const G = U.uGun.value;

    /* açılış: ışık yazıyla birlikte gezer */
    if (acilis < 1) acilis = kay > vh * 0.5 ? 1 : Math.min(1, acilis + dt / 2.9); const ak = acilis < 1 ? 1 - Math.pow(1 - acilis, 1.7) : 1;
    const bas = hatlar.dene; let hx, hy; const bosta = performance.now() - imlec.an;
    if (acilis < 1 && !imlec.var) { const u = ucBul(bas, Math.max(0.01, ak * tAd)); hx = u.x + 0.5; hy = u.y + 0.9; }
    else if (imlec.var && (!mobil || bosta < 2600)) { const f = (UZAK - ISIK_Z) / UZAK; hx = wx(imlec.x) * f; hy = camY + wy(imlec.y) * f; }
    else { const en = BIRIM * (vw / vh) * 0.5; hx = mobil ? Math.tanh(3.2 * Math.sin(simdi * 0.34)) * en * 0.93 : Math.sin(simdi * 0.42) * en * 0.55; hy = camY + 1.4 + Math.sin(simdi * 0.63 + 1) * 2.1; }
    const hizli = acilis < 1 ? 3 : mobil ? 3 : 7.5; isikYer.x = yaklas(isikYer.x, hx, hizli, dt); isikYer.y = yaklas(isikYer.y, hy, hizli, dt); isikYer.z = ISIK_Z;
    const vx = (isikYer.x - isikOnce.x) / Math.max(dt, 0.004), vy = (isikYer.y - isikOnce.y) / Math.max(dt, 0.004); isikOnce.set(isikYer.x, isikYer.y);
    U.uHiz.value.x = yaklas(U.uHiz.value.x, sikistir(vx * 0.02, -0.3, 0.3), 5, dt); U.uHiz.value.y = yaklas(U.uHiz.value.y, sikistir(vy * 0.02, -0.3, 0.3), 5, dt);
    U.uIsik.value.copy(isikYer); U.uGuc.value = yaklas(U.uGuc.value, 1, 1.6, dt); const P = U.uGuc.value;
    isik.position.copy(isikYer); isik.target.position.set(isikYer.x, isikYer.y, 0); isik.intensity = P * (50 - 25 * G) * (mobil ? 0.8 : 1); ampul.position.copy(isikYer); ampul.scale.setScalar((mobil ? 0.7 : 1) * P * (1 + 0.03 * Math.sin(simdi * 2.2)));
    gok.intensity = 1.25 + 2.15 * G; gok.position.set(0, 1, 0.6); gok.color.lerpColors(gokRenk[0][0], gokRenk[0][1], G); gok.groundColor.lerpColors(gokRenk[1][0], gokRenk[1][1], G); pencere.intensity = 1.5 * G; pencere.position.set(-6, camY + 8, 9); pencere.target.position.set(0, camY, 0);
    sahne.environmentIntensity = 0.55 + 0.55 * G; duvarMat.color.lerpColors(duvarRenk.koyu, duvarRenk.acik, G); parla.strength = 0.42 - 0.26 * G; parla.threshold = 0.82 + 0.5 * G;

    /* kablolar */
    for (const ad of SIRA) { const h = hatlar[ad]; if (!h) continue;
      const hed = acilis < 1 ? ak * tAd : Math.min(h.bit, Math.max(tAd, gBul(h, kay))); h.g = azHareket ? hed : h.g > h.bit + 1 ? hed : acilis < 1 ? hed : yaklas(h.g, hed, 6.5, dt); kabloUni[ad].uBuyu.value = h.g >= h.bit - 0.02 ? h.bit + 1 : h.g;
      const fg = h.g - 0.1 * yumusak(0, 0.3, h.bit - h.g); // fiş, kablonun incelen ucunu örter
      if (ad === 'sen') { const u = ucBul(h, fg), o = yumusak(0, 1.2, h.bit - h.g); h.onUc.visible = acilis >= 1 && o > 0.01; h.onUc.scale.setScalar(Math.max(o, 0.01)); h.onUc.position.set(u.x, u.y, u.z); yonlen(h.onUc, u.dx, u.dy, u.dz); continue; } const u = ucBul(h, fg); h.fis.visible = acilis >= 1; h.fis.position.set(u.x, u.y, u.z); yonlen(h.fis, u.dx, u.dy, u.dz);
      const b = h.g >= h.bit - 0.12; if (b !== h.bagli) { h.bagli = b; olay(b ? 'bagli' : 'koptu', ad); } }

    /* son fiş */
    if (son) { const h = hatlar.sen; let hp, hd;
      if (sonDurum.bagli) { hp = son.uc; hd = new V3(son.sag, 0, 0); } else if (sonDurum.tutuldu) { const f = (UZAK - 0.5) / UZAK; hp = new V3(wx(sonDurum.hx) * f - son.sag * son.L * 0.4, camY + wy(sonDurum.hy) * f, 0.5); hd = son.yuva.clone().sub(hp).setZ(0); if (hd.length() > 3.5) hd.lerp(new V3(son.sag, 0, 0), 0.4); if (Math.hypot(hp.x + son.sag * son.L * 0.6 - son.yuva.x, hp.y - son.yuva.y) < 0.85) bagla(); }
      else { hp = son.dinlen; hd = new V3(son.sag, 0.22 + (azHareket ? 0 : 0.05 * Math.sin(simdi * 1.1)), 0); }
      const s = sonDurum.tutuldu ? 22 : sonDurum.bagli ? 15 : 9; son.v.addScaledVector(hp.clone().sub(son.p), s * s * dt).multiplyScalar(Math.exp(-s * 1.5 * dt)); son.p.addScaledVector(son.v, dt); son.yon.lerp(hd.normalize(), 1 - Math.exp(-9 * dt));
      son.fis.position.copy(son.p); yonlen(son.fis, son.yon.x, son.yon.y, son.yon.z); son.fis.visible = true;
      const u0 = h.liste.at(-1), u1 = h.liste.at(-6) ?? u0, l = Math.hypot(u0.x - u1.x, u0.y - u1.y) || 1, uz = son.p.distanceTo(son.kel), sark = Math.max(0.5, 2.6 - uz * 0.22);
      _b.v0.set(u0.x, u0.y, u0.z); _b.v1.set(u0.x + ((u0.x - u1.x) / l) * uz * 0.35, u0.y + ((u0.y - u1.y) / l) * uz * 0.35 - sark * 0.4, 0.22); _b.v2.copy(son.p).addScaledVector(son.yon, -uz * 0.38); _b.v2.y -= sark * 0.55; _b.v3.copy(son.p);
      const pts = _b.getPoints(son.n - 1).map((p) => ({ x: p.x, y: p.y, z: Math.max(son.r * 1.1, p.z), t: 0, r: son.r, e: 0 })); const yg = kabloGeo(pts, 14); for (const a of ['position', 'normal', 'uv']) { son.geo.attributes[a].copy(yg.attributes[a]); son.geo.attributes[a].needsUpdate = true; } yg.dispose();
    }

    /* ekranlar ve lamba */
    for (const e of ekranlar) { const h = hatlar[e.hat], ac = e.hat === 'sen' ? (sonDurum.bagli ? 1 : 0) : h?.bagli ? 1 : 0; e.ac = yaklas(e.ac, ac, ac ? 4.2 : 6, dt);
      const tit = ac && e.ac < 0.9 && !azHareket ? 0.82 + 0.18 * Math.sin(simdi * 46) : 1; e.camMat.emissiveIntensity = (0.035 + 1.02 * e.ac * tit) * e.parlak * (1 + 0.12 * G); e.giMat.uniforms.a.value = e.ac * tit * (0.95 - 0.55 * G);
      const dx = sikistir((isikYer.x - e.b.x) / 7, -1, 1), dy = sikistir((isikYer.y - e.b.y) / 6, -1, 1); if (!azHareket && !e.sabit) { e.g.rotation.y = yaklas(e.g.rotation.y, dx * 0.085, 4, dt); e.g.rotation.x = yaklas(e.g.rotation.x, -dy * 0.07, 4, dt); e.g.position.z = e.z + 0.035 * Math.sin(simdi * 0.8 + e.faz); } }
    if (lamba) { const yan = yumusak(0.96, 1, acilis) * (0.92 + 0.08 * Math.sin(simdi * 1.7)); lamba.material.emissiveIntensity = yan * 0.95; lamba.scale.setScalar(0.001 + yumusak(0.9, 1, acilis)); lamba.userData.gi.material.color.set(RENK.sen).multiplyScalar(0.15 + yan * 2.4); lamba.userData.gi.scale.setScalar(0.001 + yan); }

    /* kamera: duvarın ortasına bakarak hafifçe yana kayar */
    const kx = azHareket ? 0 : isikYer.x * 0.085, ky = azHareket ? 0 : (isikYer.y - camY) * 0.06; kam.position.set(kx, camY + ky, UZAK); kam.lookAt(0, camY, 0); if (!azHareket) kam.rotateX(sikistir(hizY * 0.000006, -0.02, 0.02)); duvar.position.set(0, camY, 0);

    /* renk sıçraması */
    giM.value.set(0, camY); giKam.position.set(0, camY, 12); rd.setRenderTarget(giHam); rd.setClearColor(0, 0); rd.clear(); rd.render(giSahne, giKam); const or = giS.value.y / giS.value.x;
    const y1 = 0.36 / giS.value.y, y2 = 2.2 / giS.value.y; bul(giHam, gi1, y1 * or, 0); bul(gi1, gi2, 0, y1); bul(gi2, gi3, y2 * or, 0); bul(gi3, gi4, 0, y2); bul(gi4, gi3, y2 * 0.6 * or, 0); bul(gi3, gi4, 0, y2 * 0.6); rd.setRenderTarget(null);

    film.uniforms.z.value = simdi % 1; film.uniforms.g.value = G; zincir.render(dt);

    /* yavaş bilgisayarda çözünürlüğü kendisi düşürür */
    // ortalama 50 FPS'in altı ya da sık takılma (60 karede 6+ kez 30 FPS altı) → çözünürlüğü %15 indir; parlama kapanmaz
    if (acilis >= 1) { toplam += dt; if (++sayac === 60) { const ms = (toplam / sayac) * 1000, tk = takilma; sayac = toplam = takilma = 0; if ((ms > 21 || tk >= 6) && kalite > 0.5) { kalite *= 0.85; boyutla(enIyiPr() * kalite); } } }
  }

  function bagla() { if (sonDurum.bagli || !son) return; sonDurum.bagli = true; sonDurum.tutuldu = false; olay('bagli', 'sen'); }

  return {
    yerles, ciz, bagla, galeri, derle: () => rd.compileAsync(sahne, kam),
    imlec: (x, y) => { imlec.x = x; imlec.y = y; imlec.var = true; imlec.an = performance.now(); },
    gun: (v) => { gunHedef = v ? 1 : 0; },
    yaziHazir: () => { if (senC) senDoku(); },
    tut: (x, y) => { if (!sonDurum.bagli) { sonDurum.tutuldu = true; sonDurum.hx = x; sonDurum.hy = y; } }, tasi: (x, y) => { sonDurum.hx = x; sonDurum.hy = y; }, birak: () => { sonDurum.tutuldu = false; },
    fisYeri: () => { if (!son) return null; const c = son.p.clone().addScaledVector(son.yon, son.L * 0.45); return { x: c.x / k + vw / 2, y: vh / 2 - c.y / k }; },
    isikYeri: () => ({ x: isikYer.x / k * (UZAK / (UZAK - ISIK_Z)) + vw / 2, y: vh / 2 - (isikYer.y + kaydirma * k) / k * (UZAK / (UZAK - ISIK_Z)) }),
    atla: () => { acilis = 1; }, bilgi: () => ({ kalite, pr: rd.getPixelRatio(), cizim: rd.info.render.calls, g: Object.fromEntries(Object.entries(hatlar).map(([a, h]) => [a, [+h.g.toFixed(1), +h.bit.toFixed(1), h.bagli]])) }),
  };
}
