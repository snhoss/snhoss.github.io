// Kod yağmurundan seçilen kelimeler 3B bir kalbe dizilir. Metinler ayar.js'te.
import { AD, TARIH, KELIMELER, KOD_KELIMELER, NOTLAR } from './ayar.js';
const $ = (id) => document.getElementById(id);
const AZ = matchMedia('(prefers-reduced-motion: reduce)').matches, uyu = (ms) => new Promise((r) => setTimeout(r, AZ ? 0 : ms));
const sevgi = [...KELIMELER, ...(AD ? [AD, AD, `${AD} ♥`, `seni seviyorum ${AD}`] : [])];

/* ---------- alttaki not ---------- */
let notNo = -1, yazNo = 0;
async function yaz(metin) { const id = ++yazNo, e = $('not'); e.className = 'yaz'; e.textContent = ''; for (const h of metin) { if (id !== yazNo) return; e.textContent += h; await uyu(38); } await uyu(900); if (id === yazNo) e.className = ''; }
const siradaki = () => yaz(NOTLAR[(notNo = (notNo + 1) % NOTLAR.length)]);
function gunYaz() { const g = TARIH ? Math.floor((Date.now() - new Date(TARIH + 'T00:00:00')) / 864e5) : 0; if (g > 0) $('gun').textContent = `${g.toLocaleString('tr')} gündür birlikteyiz`; }

/* ---------- kalp yüzeyi (Taubin) : F < 0 içerisi ---------- */
const F = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1; return a * a * a - (x * x + 0.1125 * z * z) * y * y * y; };
const egim = (x, y, z) => { const a = x * x + 2.25 * z * z + y * y - 1, k = 6 * a * a, b = x * x + 0.1125 * z * z; const g = [k * x - 2 * x * y ** 3, k * y - 3 * b * y * y, k * 2.25 * z - 0.225 * z * y ** 3], l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
const kok = (f, ic, dis) => { for (let i = 0; i < 26; i++) { const o = (ic + dis) / 2; f(o) < 0 ? (ic = o) : (dis = o); } return (ic + dis) / 2; };
function halka(y, x0) { // y yüksekliğindeki kesit; arkadan başlar, dışarıdan bakınca soldan sağa döner
  const N = 420, p = []; for (let i = 0; i <= N; i++) { const t = -Math.PI / 2 - (i / N) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), f = (r) => F(x0 + c * r, y, s * r); let r = 0.004; while (f(r) < 0 && r < 2) r += 0.012; const R = kok(f, Math.max(0, r - 0.012), r); p.push([x0 + c * R, y, s * R]); } return p;
}

/* ---------- 3B ---------- */
async function kur() {
  const THREE = await import('three'); const al = (y) => import('three/addons/postprocessing/' + y + '.js');
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }] = await Promise.all(['EffectComposer', 'RenderPass', 'UnrealBloomPass', 'OutputPass'].map(al));
  await Promise.race([document.fonts.load('600 40px "JetBrains Mono"', 'aşğİ'), uyu(2500)]);
  const tuval = $('sahne'), mobil = matchMedia('(pointer: coarse)').matches, rd = new THREE.WebGLRenderer({ canvas: tuval, alpha: false, powerPreference: 'high-performance' });
  rd.toneMapping = THREE.ACESFilmicToneMapping; rd.toneMappingExposure = 1.1;
  const sahne = new THREE.Scene(), FOV = 32, UZAK = 13, H = 2 * UZAK * Math.tan((FOV * Math.PI) / 360), kam = new THREE.PerspectiveCamera(FOV, 1, 1, 40); kam.position.z = UZAK;

  /* harf levhası */
  const KOD = 'アウエオカキケコサシスセソタツテナニヌネハヒホマミムメモヤヨラリワ0123456789{}[]<>/;=+*#$&|'; const harfler = [...new Set(KOD + [...sevgi, ...KOD_KELIMELER].join('') + '♥')].filter((h) => h !== ' ');
  const SU = 16, SA = Math.ceil(harfler.length / SU), HB = 128, lv = document.createElement('canvas'); lv.width = SU * HB; lv.height = SA * HB; const lx = lv.getContext('2d'); lx.fillStyle = '#fff'; lx.textAlign = 'center'; lx.textBaseline = 'alphabetic'; lx.font = '600 92px "JetBrains Mono", "Yu Gothic", monospace';
  harfler.forEach((h, i) => lx.fillText(h, (i % SU) * HB + HB / 2, Math.floor(i / SU) * HB + 94)); const harfNo = new Map(harfler.map((h, i) => [h, i]));
  const levha = new THREE.CanvasTexture(lv); levha.anisotropy = 8; levha.minFilter = THREE.LinearMipmapLinearFilter;
  const HARF = `uniform sampler2D uLevha; float harf(float no, vec2 q, vec2 dx, vec2 dy){ vec2 h = vec2(mod(no, ${SU}.), floor(no/${SU}.)); vec2 o = vec2(${SU}., ${SA}.); return textureGrad(uLevha, vec2(h.x+q.x, o.y-h.y-1.+q.y)/o, dx/o, dy/o).r; } float rast(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }`;

  const U = { uLevha: { value: levha }, uZaman: { value: 0 }, uAsk: { value: 0 }, uKalp: { value: new THREE.Matrix4() }, uVur: { value: 0 }, uHit: { value: new THREE.Vector3(0, 0, 9) }, uDalga: { value: new THREE.Vector4(0, 0, 0, 99) }, uAtim: { value: 0 }, uFare: { value: new THREE.Vector2(99, 99) }, uKilit: { value: null }, uIzgara: { value: new THREE.Vector4() }, uTam: { value: 0 }, uDolu: { value: -2 } };
  const HC = 0.235, YZ = -0.8, grup = new THREE.Group(); sahne.add(grup);
  let S = 1, bitis = 0, t = 0, kilitler = [], kilitTex = null, vw = 0, vh = 0, bitti = false, kalite = 1;

  function diz() { // her yükseklikte bir satır; satır yüzeyi dolaşır
    const satirH = 0.168, ADV = 0.098, rows = []; let y = -0.985; const maxY = 1.215, havuz = []; let arka = [];
    const cek = (sig) => { for (let d = 0; d < 40; d++) { const kod = Math.random() < 0.2, l = kod ? KOD_KELIMELER : sevgi, w = l[(Math.random() * l.length) | 0]; if (w.length <= sig && !arka.includes(w)) { arka.push(w); if (arka.length > 7) arka.shift(); return { w, kod }; } } return { w: sig >= 3 ? 'sen' : '♥', kod: false }; };
    while (y < maxY) {
      const merkez = []; if (y < 0.985) merkez.push(0); else { let en = 1, x0 = 0; for (let x = 0.1; x < 1.1; x += 0.01) { const f = F(x, y, 0); if (f < en) { en = f; x0 = x; } } if (en < 0) merkez.push(-x0, x0); }
      let egik = 0, say = 0;
      for (const x0 of merkez) { const p = halka(y, x0).map((v) => v.map((k) => k * S)), L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][2] - p[i - 1][2])); const boy = L.at(-1);
        for (let i = 0; i < p.length; i += 12) { egik += Math.sqrt(Math.max(0, 1 - egim(p[i][0] / S, y, p[i][2] / S)[1] ** 2)); say++; }
        const yuva = Math.floor(boy / ADV); if (yuva < 2) continue; const liste = []; let k = yuva; while (k >= 2) { const c = cek(k - 1); liste.push({ ...c, i: yuva - k }); k -= [...c.w].length + 1; } const adim = boy / (yuva - Math.max(0, k)); let a = 0;
        const yer = (u) => { while (a < L.length - 2 && L[a + 1] < u) a++; while (a > 0 && L[a] > u) a--; const f = (u - L[a]) / (L[a + 1] - L[a] || 1); return p[a].map((v, j) => v + (p[a + 1][j] - v) * f); };
        for (const c of liste) { const h = [...c.w].map((ch, j) => ({ ch, p: yer((c.i + j + 0.5) * adim) })); havuz.push({ ...c, h, y, orta: yer((c.i + h.length / 2) * adim) }); } }
      y += (satirH / S) * Math.max(0.36, say ? egik / say : 1);
    }
    return havuz;
  }

  function kurulum() {
    vw = innerWidth; vh = innerHeight; const W = (H * vw) / vh; S = Math.min(2.2, W * 0.405); kam.aspect = vw / vh; kam.updateProjectionMatrix();
    grup.traverse((o) => o.geometry?.dispose()); grup.clear();
    /* yağmur */
    const kol = Math.ceil((W * 1.25) / HC), sat = Math.ceil((H * 0.62) / HC), x0 = -Math.floor(kol / 2), y0 = -Math.ceil((H * 0.56) / HC); const kv = new Uint8Array(kol * sat); kilitTex = new THREE.DataTexture(kv, kol, sat, THREE.RedFormat); kilitTex.needsUpdate = true; U.uKilit.value = kilitTex; U.uIzgara.value.set(x0, y0, kol, sat);
    for (const [z, c, g, no] of [[-5, 0.36, 0.3, 1], [YZ, HC, 1, 0]]) { const m = new THREE.Mesh(new THREE.PlaneGeometry(W * 1.8, H * 1.6), new THREE.ShaderMaterial({ uniforms: { ...U, uC: { value: c }, uG: { value: g }, uNo: { value: no }, uH: { value: H } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec2 vP; void main(){ vec4 w = modelMatrix*vec4(position,1.); vP = w.xy; gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec2 vP; uniform float uC,uG,uNo,uH,uZaman,uAsk; uniform vec2 uFare; uniform sampler2D uKilit; uniform vec4 uIzgara; ${HARF}
        void main(){ vec2 s = vP/uC + .5, i = floor(s), q = fract(s); float r = rast(vec2(i.x, 3.+uNo)), boy = 9. + 12.*r, hiz = 3.2 + 5.*rast(vec2(i.x, 8.+uNo));
          float u = fract((i.y + floor(uZaman*hiz) + r*90.)/boy), b = exp(-u*4.2); float bas = step(u, 1./boy);
          float deg = floor(uZaman*(1.+6.*rast(i+2.)) + rast(i)*40.); float a = harf(floor(rast(i + deg*.37)*${[...KOD].length}.), q, dFdx(s), dFdy(s));
          float m = smoothstep(uH*.06, -uH*.42, vP.y); m *= .35+.65*m; float f = exp(-dot(vP-uFare, vP-uFare)/1.1);
          if (uNo < .5) { ivec2 k = ivec2(i - uIzgara.xy); if (k.x>=0 && k.y>=0 && k.x<int(uIzgara.z) && k.y<int(uIzgara.w)) a *= 1. - texelFetch(uKilit, k, 0).r; }
          vec3 yes = mix(vec3(.10,.62,.36), vec3(.6,1.,.75), bas), pem = mix(vec3(.50,.10,.24), vec3(1.,.5,.62), bas);
          gl_FragColor = vec4(mix(yes, pem, uAsk*.85)*a*(b*(.62-.25*uAsk) + f*.7)*m*uG, 1.); }` })); m.position.z = z; m.renderOrder = -1; grup.add(m); }
    /* kalbin içi: koyu, yumuşak, kenarı hafif parlar */
    const kg = new THREE.SphereGeometry(1, 96, 72), kp = kg.attributes.position, kn = kg.attributes.normal; for (let i = 0; i < kp.count; i++) { const d = [kp.getX(i), kp.getY(i), kp.getZ(i)]; const f = (r) => F(d[0] * r, d[1] * r, d[2] * r); let r = 1.6; while (f(r) > 0 && r > 0.2) r -= 0.01; const R = kok(f, r, r + 0.01), v = d.map((q) => q * R), n = egim(...v); kp.setXYZ(i, ...v.map((q) => q * S * 0.965)); kn.setXYZ(i, ...n); }
    const ic = new THREE.Mesh(kg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, vertexShader: 'uniform mat4 uKalp; varying vec3 vN, vW, vL; void main(){ vL = position; vec4 w = uKalp*vec4(position,1.); vW = w.xyz; vN = normalize(mat3(uKalp)*normal); gl_Position = projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'varying vec3 vN, vW, vL; uniform float uTam, uVur, uAtim, uDolu; uniform vec3 uHit; uniform vec4 uDalga; void main(){ vec3 n = normalize(vN), v = normalize(cameraPosition-vW); float k = max(dot(n,v),0.), fr = pow(1.-k, 2.6); float h = exp(-dot(vL-uHit,vL-uHit)/.55)*uVur; float dl = distance(vL,uDalga.xyz)-uDalga.w*4.2; h += exp(-dl*dl*6.)*exp(-uDalga.w*1.6); vec3 c = vec3(.055,.012,.034)*(.5+.8*max(dot(n,normalize(vec3(-.4,.8,.6))),0.)) + vec3(.62,.08,.22)*fr*(.55+uAtim*.9) + vec3(.55,.07,.2)*h*.5; gl_FragColor = vec4(c, .94*smoothstep(uDolu+.45, uDolu-.45, vL.y)); }' })); ic.frustumCulled = false; ic.renderOrder = 1; grup.add(ic);
    /* kelimeler */
    const kel = diz(); const ust = 1.22; kel.forEach((k) => (k.s = 0.72 * ((k.y + 1) / (ust + 1)) + 0.28 * Math.random())); kel.sort((a, b) => a.s - b.s);
    const SURE = 13, gk = Math.floor(W / HC), slot = []; for (let i = 0; i < gk; i++) slot.push(i - (gk >> 1)); slot.sort(() => Math.random() - 0.5); const n = kel.reduce((s, k) => s + k.h.filter((h) => h.ch !== ' ').length, 0);
    const D = { aSon: new Float32Array(n * 3), aNor: new Float32Array(n * 3), aSag: new Float32Array(n * 3), aBas: new Float32Array(n * 3), aOrta: new Float32Array(n * 3), aZ: new Float32Array(n * 4), aR: new Float32Array(n * 3) }; let j = 0; kilitler = [];
    kel.forEach((k, w) => { const t0 = 1.4 + SURE * (w / kel.length), kx = slot[w % gk], boy = k.h.length, dip = Math.round((-H * 0.46) / HC), ky = Math.min(dip + boy + ((Math.random() * Math.max(1, (H * 0.36) / HC - boy)) | 0), dip + Math.round((H * 0.5) / HC)), uc = t0 + 1.25, ton = Math.random();
      k.h.forEach((h, i) => { if (h.ch === ' ') return; const nn = egim(...h.p.map((v) => v / S)); const s = k.h[Math.min(boy - 1, i + 1)].p, o = k.h[Math.max(0, i - 1)].p; let sg = [s[0] - o[0], 0, s[2] - o[2]]; if (boy === 1) sg = [nn[2], 0, -nn[0]]; const l = Math.hypot(...sg) || 1;
        D.aSon.set(h.p, j * 3); D.aNor.set(nn, j * 3); D.aSag.set(sg.map((v) => v / l), j * 3); D.aBas.set([kx * HC, (ky - i) * HC, YZ], j * 3); D.aOrta.set(k.orta, j * 3); D.aZ.set([t0 + i * 0.035, uc + i * 0.045, harfNo.get(h.ch), ton], j * 4); D.aR.set([Math.random(), k.kod ? 1 : 0, Math.random()], j * 3);
        const gx = kx - x0, gy = ky - i - y0; if (gx >= 0 && gy >= 0 && gx < kol && gy < sat) kilitler.push([t0 + i * 0.035, uc + i * 0.045 + 0.15, gy * kol + gx]); j++; }); });
    bitis = 1.4 + SURE + 4.2;
    const g = new THREE.InstancedBufferGeometry(); const pl = new THREE.PlaneGeometry(1, 1); g.index = pl.index; g.attributes.position = pl.attributes.position; g.attributes.uv = pl.attributes.uv; for (const [a, v] of Object.entries(D)) g.setAttribute(a, new THREE.InstancedBufferAttribute(v, a === 'aZ' ? 4 : 3)); g.instanceCount = n;
    const ym = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `attribute vec3 aSon,aNor,aSag,aBas,aOrta,aR; attribute vec4 aZ; uniform mat4 uKalp; uniform float uZaman,uVur,uAtim; uniform vec3 uHit; uniform vec4 uDalga; varying vec2 vUv; varying vec3 vRenk; varying float vNo; float rs(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
        void main(){ vUv = uv; float ge = uZaman-aZ.x, u = clamp((uZaman-aZ.y)/(1.7+.7*aR.x), 0., 1.), e = u<.5 ? 4.*u*u*u : 1.-pow(-2.*u+2.,3.)/2.;
          vec3 d = aOrta-uHit; float h = exp(-dot(d,d)/.42)*uVur; float dl = distance(aOrta,uDalga.xyz)-uDalga.w*4.2; h += 1.1*exp(-dl*dl*6.)*exp(-uDalga.w*1.6); h *= e;
          float otur = exp(-max(uZaman-aZ.y-2.1,0.)*2.2)*step(.999,u);
          vec3 son = (uKalp*vec4(aSon + aNor*(.015+.17*h),1.)).xyz; mat3 k = mat3(uKalp); vec3 n = k*aNor, sag = k*aSag, ust = cross(n, sag);
          vec3 p = mix(aBas, son, e); float y = sin(3.14159*u); p.z += y*(1.5+1.3*aR.z); p.x += y*(aR.x-.5)*1.5;
          vec3 R = mix(vec3(1.,0.,0.), sag, e), Y = mix(vec3(0.,1.,0.), ust, e); float b = mix(.235, .165, e)*(1.+.38*h);
          p += (R*position.x + Y*position.y)*b*step(0., ge);
          vNo = ge < .38 ? floor(rs(vec2(aR.x*91., floor(uZaman*22.)))*60.) : aZ.z;
          vec3 yes = vec3(.45,1.,.66), pem = mix(mix(vec3(1.,.20,.42), vec3(1.,.42,.40), smoothstep(.2,.7,aZ.w)), vec3(1.,.74,.72), smoothstep(.8,1.,aZ.w)); pem = mix(pem, vec3(.35,.95,.66), aR.y*.5);
          float on = clamp(dot(normalize(n), normalize(cameraPosition-p)), 0., 1.); float guc = mix(.8, (.2+.72*on)*(1.+.35*uAtim) + otur*1.1, e) + y*.55;
          vRenk = mix(yes, pem, smoothstep(.1,.7,e))*(guc + h*2.6) + vec3(1.,.75,.8)*h*.55;
          gl_Position = projectionMatrix*viewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec2 vUv; varying vec3 vRenk; varying float vNo; ${HARF} void main(){ float a = harf(floor(vNo+.5), vUv, dFdx(vUv), dFdy(vUv)); if (a < .02) discard; gl_FragColor = vec4(vRenk*a, 1.); }` })); ym.frustumCulled = false; ym.renderOrder = 2; grup.add(ym);
    boyutla(); if (bitti || AZ) t = bitis;
  }

  sahne.background = (() => { const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d'), g = x.createRadialGradient(256, 210, 10, 256, 230, 370); g.addColorStop(0, '#3a1330'); g.addColorStop(0.5, '#1f0b1b'); g.addColorStop(1, '#0d050c'); x.fillStyle = g; x.fillRect(0, 0, 512, 512); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; return tx; })();
  const zincir = new EffectComposer(rd, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: mobil ? 0 : 4 })); zincir.addPass(new RenderPass(sahne, kam)); const parla = new UnrealBloomPass(new THREE.Vector2(4, 4), 0.6, 0.75, 0.55); zincir.addPass(parla); zincir.addPass(new OutputPass());
  function boyutla() { const p = Math.min(devicePixelRatio || 1, mobil ? 1.75 : 2) * kalite; rd.setPixelRatio(p); rd.setSize(vw, vh, false); zincir.setPixelRatio(p); zincir.setSize(vw, vh); }

  /* ---------- fare, sürükleme, tıklama ---------- */
  let fx = 0, fy = 0, fareVar = false, sonHareket = -1e9, bas = null, yaw = 0, pit = 0, vy = 0, vp = 0, hiz = 1, gezT = 0; const gez = new THREE.Vector3(), M = new THREE.Matrix4(), ters = new THREE.Matrix4(), o = new THREE.Vector3(), yon = new THREE.Vector3();
  const kondu = (e) => { fx = (e.clientX / vw) * 2 - 1; fy = 1 - (e.clientY / vh) * 2; fareVar = true; sonHareket = performance.now(); };
  tuval.addEventListener('pointerdown', (e) => { kondu(e); bas = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY }; tuval.setPointerCapture(e.pointerId); });
  tuval.addEventListener('pointermove', (e) => { kondu(e); if (bas) { vy = (e.clientX - bas.x) * 0.0075; vp = (e.clientY - bas.y) * 0.005; yaw += vy; pit += vp; bas.x = e.clientX; bas.y = e.clientY; } });
  tuval.addEventListener('pointerleave', () => { fareVar = false; });
  const birak = (e) => { if (bas && e.type === 'pointerup' && Math.hypot(e.clientX - bas.sx, e.clientY - bas.sy) < 8) dokun(); bas = null; if (e.pointerType !== 'mouse') fareVar = false; }; tuval.addEventListener('pointerup', birak); tuval.addEventListener('pointercancel', birak);
  addEventListener('keydown', (e) => { if (e.key === ' ' || e.key === 'Enter') dokun(); });
  function dokun() { if (!bitti) { hiz = 3.5; return; } const h = vurus() ?? new THREE.Vector3(0, 0, S * 0.66); U.uDalga.value.set(h.x, h.y, h.z, 0); siradaki(); }
  function vurus() { // farenin kalpte değdiği nokta, kalbin kendi ekseninde
    ters.copy(M).invert(); o.copy(kam.position).applyMatrix4(ters); yon.set(fx, fy, 0.5).unproject(kam).applyMatrix4(ters).sub(o).normalize(); const f = (r) => F((o.x + yon.x * r) / S, (o.y + yon.y * r) / S, (o.z + yon.z * r) / S); for (let r = UZAK - 4; r < UZAK + 4; r += 0.05) if (f(r) < 0) { const R = kok((q) => -f(q), r - 0.05, r); return o.clone().addScaledVector(yon, R); } return null; }

  let once = performance.now(), top = 0, say = 0;
  function kare(z) {
    requestAnimationFrame(kare); const ham = (z - once) / 1000, dt = Math.min(0.05, ham); once = z; t += dt * (bitti ? 1 : hiz); U.uZaman.value = t;
    for (const k of kilitler) { const v = t > k[0] && t < k[1] ? 255 : 0; if (k[3] !== v) { if (v) kilitTex.image.data[k[2]] = 255; else if (k[3]) kilitTex.image.data[k[2]] = 0; k[3] = v; kilitTex.needsUpdate = true; } }
    const ilerle = Math.min(1, Math.max(0, (t - 3) / (bitis - 5))); U.uDolu.value = (-1.6 + 3.6 * ilerle) * S; U.uTam.value = ilerle * ilerle * (3 - 2 * ilerle); U.uAsk.value += ((t > bitis - 2 ? 1 : 0) - U.uAsk.value) * (1 - Math.exp(-dt * 0.9));
    if (!bitti && t >= bitis) { bitti = true; gunYaz(); siradaki(); U.uDalga.value.set(0, 0, S * 0.66, 0); }
    /* atış: tık-tık */
    const a = (t % 1.35) / 1.35, at = AZ ? 0 : (Math.exp(-(((a - 0.1) / 0.05) ** 2)) + 0.6 * Math.exp(-(((a - 0.3) / 0.06) ** 2))) * U.uTam.value; U.uAtim.value = at;
    if (!bas) { yaw += vy; pit += vp; vy *= Math.exp(-dt * 3); vp *= Math.exp(-dt * 3); const tam = Math.round(yaw / 6.28318) * 6.28318; yaw += (tam - yaw) * (1 - Math.exp(-dt * 0.5)); pit *= Math.exp(-dt * 0.9); } pit = Math.max(-0.9, Math.min(0.9, pit));
    const sal = AZ ? 0 : 0.42 * Math.sin(t * 0.42), e = new THREE.Euler(pit + (AZ ? 0 : 0.07 * Math.sin(t * 0.6)) - (fareVar ? fy * 0.08 : 0), yaw + sal + (fareVar ? fx * 0.12 : 0), 0, 'XYZ'); const b = 1 + at * 0.035; M.compose(o.set(0, 0.42 * (S / 2.2) + (vw < vh ? 0.35 : 0), 0), new THREE.Quaternion().setFromEuler(e), yon.set(b, b, b)); U.uKalp.value.copy(M);
    /* parlama: fare kalpteyse orada, boştaysa kendi gezer */
    let h = fareVar ? vurus() : null, g = h ? 1 : 0; if (!h && bitti && (!fareVar || performance.now() - sonHareket > 4000)) { gezT += dt; gez.set(Math.sin(gezT * 0.7) * 0.75 * S, (0.1 + Math.sin(gezT * 1.1) * 0.6) * S, 0.55 * S); h = gez; g = 0.55; }
    if (h) { U.uVur.value < 0.05 ? U.uHit.value.copy(h) : U.uHit.value.lerp(h, 1 - Math.exp(-dt * 9)); } U.uVur.value += (g - U.uVur.value) * (1 - Math.exp(-dt * 6)); U.uDalga.value.w += dt;
    if (fareVar) { const u = (H / 2) * ((UZAK - YZ) / UZAK); U.uFare.value.set(fx * u * (vw / vh), fy * u); } else U.uFare.value.set(99, 99);
    parla.strength = 0.6 + at * 0.12; zincir.render(dt);
    top += ham; if (++say === 60) { if (top / say > 0.026 && kalite > 0.5) { kalite *= 0.82; boyutla(); } top = say = 0; }
  }
  while (!innerWidth || !innerHeight) await new Promise((r) => setTimeout(r, 120)); // gizli pencerede açılırsa görünene kadar bekle
  kurulum(); once = performance.now(); tuval.classList.add('hazir'); requestAnimationFrame(kare);
  let zk; addEventListener('resize', () => { clearTimeout(zk); zk = setTimeout(() => { if (!innerWidth || !innerHeight) return; if (innerWidth !== vw || Math.abs(innerHeight - vh) > 140) kurulum(); else { vh = innerHeight; kam.aspect = vw / vh; kam.updateProjectionMatrix(); boyutla(); } }, 150); });
  if (new URLSearchParams(location.search).has('test')) window.__K = { atla: () => (t = bitis - 0.1), bilgi: () => ({ t: +t.toFixed(1), bitis, harf: grup.children.at(-1).geometry.instanceCount, kalite, vur: +U.uVur.value.toFixed(2), bitti }) };
}

/* 3B açılmazsa yazılardan düz bir kalp */
function sade() { document.body.classList.add('yok'); const s = []; let k = 0; const akis = sevgi.join(' ') + ' ', G = 64; for (let i = 0; i < 26; i++) { const y = 1.25 - (i / 25) * 2.25; let r = ''; for (let x = 0; x < G; x++) r += F(((x + 0.5) / G - 0.5) * 2.5, y, 0) < 0 ? akis[k++ % akis.length] : ' '; s.push(r); } $('sade').textContent = s.join('\n'); gunYaz(); siradaki(); addEventListener('click', siradaki); }
kur().catch((e) => { console.error('3B açılamadı:', e); sade(); });
