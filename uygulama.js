// Sayfa davranışı: paketler, konsol, yumuşak kaydırma, ışık düğmesi, son fiş. 3B sahne sahne.js'te.
let S = null;
const $ = (id) => document.getElementById(id);
const kok = document.documentElement, azHareket = matchMedia('(prefers-reduced-motion: reduce)').matches;
const bekle = (ms) => new Promise((r) => setTimeout(r, azHareket ? 0 : ms));

/* ---------- paketler: fiyatları buradan değiştir ---------- */
const PAKETLER = [
  { id: 'priv', ad: 'Priv Bot', one: true, rozet: 'En çok istenen', fiyat: '600 TL', birim: ' / ay',
    ne: 'Sadece senin sunucun için çalışan, kendi adın ve avatarınla gelen bot ailesi. Barındırma ve güncellemeler benden.',
    oz: ['Koruma: kanal, rol ve @everyone saldırısını durdurur, silineni geri kurar', 'Kayıt: resimli karşılama, kız/erkek kayıt, yetkili istatistiği', 'Ticket ve yetkili başvuru sistemi', 'Ses ve mesaj istatistiği, seviye kartları', 'Yetkili merdiveni, terfi ve görev takibi', 'Özel oda, rol ve booster panelleri', 'Web panelinden tüm ayarlar'] },
  { id: 'public', ad: 'Public Bot', fiyat: '500 TL', birim: ' / ay',
    ne: 'Herkese açık topluluk sunucuları için hepsi bir arada bot.',
    oz: ['Kayıt ve hoş geldin', 'Oto-rol ve buton menüleri', 'Moderasyon ve log kanalları', 'Ticket ve temel koruma'] },
  { id: 'oyun', ad: 'Oyun sunucusu botları', fiyat: '700 TL', birim: ' / ay',
    ne: 'FiveM, MTA, Minecraft ve Metin2 sunucularına özel.',
    oz: ['Whitelist başvurusu, yetkili onayı, otomatik rol', 'Sunucu durumu ve canlı oyuncu sayısı', 'Açılış geri sayımı, bakım ve duyurular', 'İtiraz ve şikayet sistemi'] },
  { id: 'ekonomi', ad: 'Ekonomi ve eğlence botu', fiyat: '900 TL', birim: ' / ay',
    ne: 'Mirae\'nin altyapısıyla, sunucuna özel oyun ve ekonomi.',
    oz: ['Günlük ödül, cüzdan, market', 'Koleksiyon, savaş ve sıralamalar', 'Çekiliş ve etkinlikler', 'Resimli kartlar ve profiller'] },
  { id: 'ozel', ad: 'Özel bot', fiyat: '900 TL\'den', birim: ' / ay',
    ne: 'Listede olmayan bir şey mi? Sıfırdan, sunucuna göre yazarım. İstenen özelliklere göre fiyat artabilir.',
    oz: ['Önce yazılı plan, net fiyat ve tarih', 'İş bitmeden test sunucusunda demo', 'Kurulum ve hata desteği'], link: '#ozel', linkYazi: 'Nasıl çalışıyoruz' },
];
$('paket-listesi').innerHTML = PAKETLER.map((p) => `<article class="paket${p.one ? ' one' : ''}">${p.rozet ? `<span class="rozet">${p.rozet}</span>` : ''}<h3>${p.ad}</h3><p class="ne">${p.ne}</p><ul>${p.oz.map((o) => `<li>${o}</li>`).join('')}</ul><div class="alt"><span class="tutar">${p.fiyat}<small>${p.birim}</small></span><a class="btn ${p.one ? 'btn-ana' : 'btn-ince'}" href="${p.link || '#iletisim'}">${p.linkYazi || 'Bilgi al'}</a></div></article>`).join('');

/* ---------- konsol ---------- */
const YANIT = {
  mirae: { k: '/mirae', y: 'Mirae 70 sunucuda oynanan anime koleksiyon botu. Av, savaş, silahlar, festivaller.', r: 'img/mirae-hunt.webp', a: 'Mirae\'nin bir avı', l: '#mirae', lt: 'Mirae\'yi incele' },
  guard: { k: '/guard', y: 'Yetkisiz biri rol sildi. Engelledim, rolleri geri kurdum, kişinin yetkisini aldım ve sunucu sahibine haber verdim.', r: 'img/sb-guard-saldiri.webp', a: 'Koruma sisteminin saldırı logu', l: '#paketler', lt: 'Paketlere bak' },
  kayit: { k: '/kayıt', y: 'Yeni üye geldi: hesap güveni, eski isimleri ve sicili kartta. Yetkili tek tuşla kız ya da erkek olarak kaydeder.', r: 'img/sb-kayit-hosgeldin.webp', a: 'Kayıt hoş geldin kartı', l: '#paketler', lt: 'Paketlere bak' },
  ticket: { k: '/ticket', y: 'Destek merkezi hazır. Üye konusunu seçer, ona özel kanal açılır, kapanınca konuşmanın dökümü kaydedilir.', r: 'img/sb-ticket-panel.webp', a: 'Destek merkezi paneli', l: '#paketler', lt: 'Paketlere bak' },
  ozel: { k: '/özel-bot', y: 'Listede olmayan bir şey mi istiyorsun? Anlat, fiyat ve süre çıkarayım. Özel botlar aylık 900 TL\'den başlıyor.', l: '#ozel', lt: 'Nasıl çalışıyoruz' },
  fiyat: { k: '/fiyat', y: 'Aylık fiyatlar: Priv Bot 600 TL, Public Bot 500 TL, oyun sunucusu botu 700 TL, ekonomi ve eğlence botu 900 TL. Özel bot 900 TL\'den başlıyor. Tam kurulum hizmeti için Discord\'dan yaz.', l: '#paketler', lt: 'Paketleri gör' },
};
const akis = $('akis'), yaziyor = $('yaziyor'); let sira = 0, denendi = false;
function mesaj(bot, ic) { const m = document.createElement('div'); m.className = 'msj'; m.innerHTML = `<div class="av${bot ? ' av-bot' : ''}" aria-hidden="true">${bot ? 'sn' : 'sen'}</div><div><div class="ad">${bot ? 'snhss bot' : 'sen'}</div></div>`; m.lastElementChild.append(ic); akis.append(m); }
async function calistir(ad) {
  const id = ++sira, v = YANIT[ad]; denendi = true;
  document.querySelectorAll('#komutlar button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === ad)));
  akis.textContent = ''; const k = document.createElement('div'); k.className = 'komut'; mesaj(false, k);
  for (const ch of v.k) { if (id !== sira) return; k.append(ch); await bekle(48); }
  yaziyor.textContent = 'yazıyor…'; await bekle(600); if (id !== sira) return; yaziyor.textContent = '';
  const y = document.createElement('div'); y.className = 'yanit'; const p = document.createElement('p'); p.textContent = v.y; y.append(p);
  if (v.r) { const b = document.createElement('button'); b.type = 'button'; b.dataset.buyuk = v.r; b.setAttribute('aria-label', 'Büyüt: ' + v.a); const i = new Image(); i.src = v.r; i.alt = v.a; b.append(i); y.append(b); }
  if (v.l) { const a = document.createElement('a'); a.href = v.l; a.textContent = v.lt; const q = document.createElement('p'); q.style.marginTop = '10px'; q.append(a); y.append(q); }
  mesaj(true, y);
}
$('komutlar').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { $('akis').parentElement.classList.add('acik'); calistir(b.dataset.k); } });

/* ---------- gerçek görüntüler: listeden seç, ekranda açılsın ---------- */
const liste = [...document.querySelectorAll('#liste button')], galeri = $('galeri'); let gi = 0;
function goster(i, sessiz) {
  gi = (i + liste.length) % liste.length; const b = liste[gi]; liste.forEach((x, j) => x.setAttribute('aria-pressed', String(j === gi)));
  galeri.dataset.buyuk = b.dataset.resim; galeri.setAttribute('aria-label', 'Büyüt: ' + b.textContent); galeri.firstElementChild.src = b.dataset.resim; galeri.firstElementChild.alt = b.dataset.alt;
  $('sayac').textContent = `${gi + 1} / ${liste.length}`; S?.galeri(b.dataset.resim, sessiz);
}
liste.forEach((b, i) => b.addEventListener('click', () => goster(i))); $('geri').addEventListener('click', () => goster(gi - 1)); $('ileri').addEventListener('click', () => goster(gi + 1));

/* ---------- büyütme ---------- */
const buyut = $('buyut');
document.addEventListener('click', (e) => { const b = e.target.closest('[data-buyuk]'); if (!b) return; $('buyut-img').src = b.dataset.buyuk; const y = (b.getAttribute('aria-label') || '').replace('Büyüt: ', ''); $('buyut-img').alt = y; $('buyut-yazi').textContent = y.charAt(0).toLocaleUpperCase('tr') + y.slice(1); buyut.showModal(); });
buyut.addEventListener('click', () => buyut.close());

/* ---------- kopyalama ---------- */
const bildirim = $('bildirim'); let bz;
const bildir = (t) => { bildirim.textContent = t; bildirim.classList.add('goster'); clearTimeout(bz); bz = setTimeout(() => bildirim.classList.remove('goster'), 2400); };
async function kopyala() { try { await navigator.clipboard.writeText('snhss.'); bildir('Kopyalandı: snhss.'); } catch { bildir('Kopyalanamadı. Kullanıcı adım: snhss.'); } }
$('kopyala').addEventListener('click', kopyala); $('kopyala2').addEventListener('click', kopyala);

/* ---------- ışık düğmesi ---------- */
const isikD = $('isik'); const acikMi = () => kok.dataset.theme === 'light';
const isikYaz = () => { isikD.setAttribute('aria-pressed', String(acikMi())); isikD.lastElementChild.textContent = acikMi() ? 'Işıkları kapat' : 'Işıkları aç'; };
isikD.addEventListener('click', () => { kok.dataset.theme = acikMi() ? 'dark' : 'light'; try { localStorage.setItem('snhss-isik', kok.dataset.theme); } catch {} S?.gun(acikMi()); isikYaz(); }); isikYaz();

/* ---------- yumuşak kaydırma (fare tekerleği ve bağlantılar) ---------- */
const enAlt = () => kok.scrollHeight - innerHeight; let hedef = 0, yer = 0, akiyor = false, hizK = 8;
const git = (y, h) => { hedef = Math.max(0, Math.min(enAlt(), y)); if (azHareket) { scrollTo(0, hedef); return; } if (!akiyor) yer = scrollY; akiyor = true; hizK = h; };
const ince = matchMedia('(pointer: fine)').matches;
if (ince && !azHareket) addEventListener('wheel', (e) => { if (e.ctrlKey || e.shiftKey || buyut.open) return; e.preventDefault(); git((akiyor ? hedef : scrollY) + e.deltaY * (e.deltaMode === 1 ? 36 : e.deltaMode === 2 ? innerHeight : 1), 7.5); }, { passive: false });
for (const t of ['keydown', 'pointerdown', 'touchstart']) addEventListener(t, () => { akiyor = false; }, { passive: true });
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#"]'); if (!a) return; const h = $(a.getAttribute('href').slice(1)); if (!h) return; e.preventDefault(); const pay = h.classList.contains('durak') ? 60 : h.id === 'bas' ? 0 : 20; git(h.getBoundingClientRect().top + scrollY + pay, 3.4); history.replaceState(null, '', a.getAttribute('href')); const b = h.querySelector('h1,h2'); if (b) { b.tabIndex = -1; b.focus({ preventScroll: true }); b.style.outline = 'none'; } });

/* ---------- döngü ---------- */
let onceki = performance.now();
function kare(z) {
  const dt = Math.min(0.1, (z - onceki) / 1000); onceki = z;
  if (akiyor) { yer += (hedef - yer) * (1 - Math.exp(-hizK * dt)); if (Math.abs(hedef - yer) < 0.4) { yer = hedef; akiyor = false; } scrollTo(0, yer); }
  if (S) { S.ciz(dt, akiyor ? yer : scrollY); yuzeyIsigi(S.isikYeri()); fisKoy(); }
  requestAnimationFrame(kare);
}

/* ---------- kartların üstündeki ışık: sadece ekrandaki yüzeyler, önce hepsini oku sonra yaz ---------- */
const gorunen = new Set();
const yuzeyGozcu = new IntersectionObserver((l) => { for (const g of l) g.isIntersecting ? gorunen.add(g.target) : gorunen.delete(g.target); }, { rootMargin: '300px 0px' });
for (const el of document.querySelectorAll('.ust,.yuzey,.paket,.sistemler,.adimlar li,.secenek')) yuzeyGozcu.observe(el);
function yuzeyIsigi(i) {
  const l = []; for (const el of gorunen) { const r = el.getBoundingClientRect(); l.push(el, i.x - r.left, i.y - r.top); }
  for (let n = 0; n < l.length; n += 3) { const el = l[n], x = l[n + 1], y = l[n + 2], o = el._isik;
    if (o && Math.abs(o[0] - x) < 0.3 && Math.abs(o[1] - y) < 0.3) continue; el._isik = [x, y];
    el.style.setProperty('--ex', x.toFixed(1) + 'px'); el.style.setProperty('--ey', y.toFixed(1) + 'px'); }
}

/* ---------- son fiş ---------- */
const fis = $('fis'); let tut = false, bx = 0, by = 0;
function fisKoy() { const f = S.fisYeri(); if (!f) return; const y = f.y - scrollY; if (y > -200 && y < innerHeight + 200) fis.style.transform = `translate(${f.x.toFixed(1)}px,${y.toFixed(1)}px)`; else fis.style.transform = 'translate(-400px,-400px)'; }
fis.addEventListener('pointerdown', (e) => { tut = true; bx = e.clientX; by = e.clientY; fis.setPointerCapture(e.pointerId); S?.tut(e.clientX, e.clientY); });
fis.addEventListener('pointermove', (e) => { if (tut) S?.tasi(e.clientX, e.clientY); });
fis.addEventListener('pointerup', (e) => { if (tut && Math.hypot(e.clientX - bx, e.clientY - by) < 8) S?.bagla(); tut = false; S?.birak(); }); // dokunmak da yeter
fis.addEventListener('pointercancel', () => { tut = false; S?.birak(); });
fis.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); S?.bagla(); } });

function olay(tur, hat) {
  if (hat === 'dene') { document.querySelector('.konsol').classList.toggle('acik', tur === 'bagli'); if (tur === 'bagli' && !denendi) calistir('mirae'); }
  if (hat === 'sen' && tur === 'bagli') { fis.hidden = true; kopyala(); }
}

/* ---------- sahneyi başlat; açılmazsa sayfa resimlerle aynen çalışır ---------- */
(async () => {
  try {
    const { sahneKur } = await import('./sahne.js');
    const s = sahneKur({ tuval: $('sahne'), azHareket, gun: acikMi(), olay });
    kok.classList.add('gl'); s.yerles(); await s.derle(); S = s; goster(0, true); $('sahne').classList.add('hazir'); if (new URLSearchParams(location.search).has('test')) window.__S = s;
    document.fonts.load('500 40px Unbounded').then(() => document.fonts.ready).then(() => { s.yaziHazir(); s.yerles(); });
    let zk; const yenile = () => { clearTimeout(zk); zk = setTimeout(() => s.yerles(), 120); }; addEventListener('resize', yenile); new ResizeObserver(yenile).observe(document.querySelector('main'));
    addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch' || e.isPrimary) s.imlec(e.clientX, e.clientY); }, { passive: true });
    addEventListener('pointerdown', (e) => s.imlec(e.clientX, e.clientY), { passive: true });
    if (scrollY > innerHeight * 0.5) s.atla();
  } catch (e) { console.error('3B sahne açılamadı, sade sürüm gösteriliyor:', e); kok.classList.remove('gl'); $('sahne').remove(); calistir('mirae'); }
  requestAnimationFrame(kare);
})();
