import { HLS_PROXY_URL } from '../config.js';

// Video poster: video ke niche wahi banner; download par dono ek video me jud jate hain
export const isVideo = (u) => /\.(mp4|webm|mov|m3u8)(\?|#|$)/i.test(u);
const MAX_SEC = 30;

// .m3u8 (HLS): jis browser me seedha nahi chalta, wahan hls.js (zaroorat par hi load hota hai).
// Pehle seedha link try hota hai; CORS / link block ho to HLS_PROXY_URL (Cloudflare Worker) se dobara.
const viaProxy = (url) => `${HLS_PROXY_URL.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`;

// Mobile ki memory bachane ke liye: chhota buffer, purana data turant hatao
const FEED_HLS = { startLevel: -1, capLevelToPlayerSize: true, maxBufferLength: 8, maxMaxBufferLength: 12, backBufferLength: 0, maxBufferSize: 10e6 };
const REC_HLS = { startLevel: -1, maxBufferLength: 10, maxMaxBufferLength: 15, backBufferLength: 0, maxBufferSize: 20e6 };

// p = player ka hisaab: p.h (hls), p.dead (hata diya gaya)
async function attach(p, v, url, config, onFail, useProxy = false) {
  const src = useProxy ? viaProxy(url) : url;
  let failed = false;
  const bad = () => {
    if (failed || p.dead) return;
    failed = true; v.onerror = null; p.h?.destroy(); p.h = null;
    if (useProxy || !HLS_PROXY_URL || !/^https?:/i.test(url)) return onFail?.();
    v.dataset.proxy = '1';
    attach(p, v, url, config, onFail, true).then(() => { if (v.dataset.visible) v.play().catch(() => {}); });
  };
  v.onerror = bad;
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    const { default: Hls } = await import('hls.js');
    if (p.dead) return;
    if (Hls.isSupported()) {
      p.h = new Hls(config);
      p.h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) bad(); });
      p.h.loadSource(src); p.h.attachMedia(v);
      return;
    }
  }
  v.src = src;
}
function release(p, v) {
  p.dead = true; v.onerror = null; p.h?.destroy(); p.h = null;
  v.pause(); v.removeAttribute('src'); v.load();
}
const BTN = 'class="w-10 h-10 flex items-center justify-center"';

export function videoCard(index, url, category, attr) {
  return `<div class="poster-card-wrapper ig relative">
    <div class="ig-head"><span class="ig-ring"><img src="/logo.png" alt=""></span><div><b>postbnao</b><small>${attr(category)}</small></div></div>
    <div id="print-area-${index}" class="poster-capture-area relative w-full" data-url="${attr(url)}">
      <video class="main-video" crossorigin="anonymous" muted loop playsinline preload="metadata" style="display:block;width:100%" onclick="this.muted=!this.muted"></video>
    </div>
    <div class="action-bar flex items-center justify-between p-3 bg-white">
      <div class="text-xs font-bold">🎬 Video (tap = awaaz)</div>
      <div class="flex gap-2">
        <button aria-label="WhatsApp par share" onclick="makeVideo('print-area-${index}', true)" class="bg-[#25D366] text-white rounded-full shadow-sm w-9 h-9 flex items-center justify-center" style="background:#25D366;color:#fff"><i class="fab fa-whatsapp"></i></button>
        <button ${BTN} aria-label="Video download" onclick="makeVideo('print-area-${index}')"><i class="fas fa-download"></i></button>
      </div>
    </div>
  </div>`;
}

// Sirf screen ke paas wali video load hoti hai, door jate hi memory khali (warna phone me "Aw, Snap")
const players = new Map();
let recording = false, nearIo;

function load(v) {
  if (recording || players.has(v) || !v.isConnected) return;
  const card = v.closest('.poster-capture-area'), p = {};
  players.set(v, p);
  attach(p, v, card.dataset.url, FEED_HLS, () => {
    if (!card.querySelector('.video-fail')) card.insertAdjacentHTML('afterbegin', '<p class="video-fail p-3 text-xs text-center">Ye video load nahi hui (link band ya site ne roka hai)</p>');
  }, v.dataset.proxy === '1');
}
function unload(v) {
  const p = players.get(v);
  if (p) { players.delete(v); release(p, v); }
}

// Screen par aaye tab chale; banner bhi tabhi lagta hai
const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) { e.target.dataset.visible = '1'; load(e.target); e.target.play().catch(() => {}); }
  else { delete e.target.dataset.visible; e.target.pause(); }
}), { threshold: 0.6 });
function setup() {
  players.forEach((_, v) => { if (!v.isConnected) unload(v); }); // category badalne par purani videos hatao
  document.querySelectorAll('video.main-video:not([data-on])').forEach((v) => {
    v.dataset.on = '1';
    v.style.aspectRatio = '4 / 5'; // load se pehle / hatane ke baad bhi jagah bani rahe
    v.addEventListener('loadedmetadata', () => { if (v.videoWidth) v.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`; });
    v.addEventListener('canplay', () => { if (v.dataset.visible) v.play().catch(() => {}); });
    nearIo ||= new IntersectionObserver((es) => es.forEach((e) => {
      const t = e.target;
      if (e.isIntersecting) { t.dataset.near = '1'; load(t); } else { delete t.dataset.near; unload(t); }
    }), { root: document.getElementById('mainContent'), rootMargin: '250px 0px' });
    nearIo.observe(v); io.observe(v);
    window.__addBanner?.(v.closest('.poster-capture-area'));
  });
}
new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
setTimeout(setup);

window.makeVideo = async (id, forShare = false) => {
  if (recording || window.blockProDesign?.(id)) return;
  const card = document.getElementById(id), shown = card.querySelector('video'), banner = card.querySelector('canvas.feed-banner');
  if (!banner || !window.MediaRecorder) return alert('Is phone/browser me video banana support nahi hai.');
  const audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  document.body.insertAdjacentHTML('beforeend', '<div id="upsell"><div><p id="vMsg">Video ban raha hai… screen band mat karein.</p><button class="no">Cancel</button></div></div>');
  const box = document.getElementById('upsell'), msg = document.getElementById('vMsg');
  let cancelled = false, restore = () => {}, abort = () => {}, stream, c;
  const v = document.createElement('video');
  const rp = {};
  box.querySelector('.no').onclick = () => { cancelled = true; v.pause(); abort(); box.remove(); };
  // banner video par kitna chadha hai, screen se naapo (feed video hatane se pehle)
  const a = shown.getBoundingClientRect(), b = banner.getBoundingClientRect(), viaP = shown.dataset.proxy === '1';
  recording = true;
  [...players.keys()].forEach(unload); // banate waqt feed ki saari videos band, memory sirf isko
  try {
    v.crossOrigin = 'anonymous'; v.playsInline = true;
    await new Promise((ok, no) => {
      const bad = () => no(new Error('video load nahi hua'));
      const timer = setTimeout(bad, 30000);
      abort = () => { clearTimeout(timer); no(new Error('cancel')); };
      v.onloadeddata = () => { clearTimeout(timer); ok(); };
      // feed me jo raasta chala (seedha ya proxy), wahi yahan bhi
      attach(rp, v, card.dataset.url, REC_HLS, bad, viaP).catch(bad);
    });
    // 720p tak ki sabse achhi quality (isse badi mobile me crash karati hai)
    const levels = rp.h?.levels || [];
    if (levels.length > 1) {
      const all = levels.map((l, i) => ({ i, p: Math.min(l.width, l.height) || 0, br: l.bitrate }));
      const fit = all.filter((l) => l.p <= 720).sort((x, y) => y.p - x.p || y.br - x.br)[0] || all.sort((x, y) => x.p - y.p)[0];
      rp.h.currentLevel = fit.i;
    }
    restore = window.__bannerHiRes?.(card) || restore;
    // output 720 chauda: phone par crash nahi, aur banner saaf
    const tall = v.videoHeight / v.videoWidth, extra = (b.height - (a.bottom - b.top)) / a.width;
    const W = Math.round(Math.min(720, Math.sqrt(1.2e6 / (tall + extra)))) & ~1, k = W / a.width;
    const vh = Math.round(W * tall), top = Math.round(vh - (a.bottom - b.top) * k), bh = Math.round(b.height * k);
    c = document.createElement('canvas'); c.width = W; c.height = (top + bh) & ~1;
    const x = c.getContext('2d', { alpha: false });
    x.imageSmoothingQuality = 'high';
    // banner ek hi baar sahi size me bana lo, har frame par chhota karne ka bojh nahi
    const art = document.createElement('canvas'); art.width = W; art.height = bh;
    const ax = art.getContext('2d'); ax.imageSmoothingQuality = 'high'; ax.drawImage(banner, 0, 0, W, bh);
    restore(); restore = () => {};
    const draw = () => { x.drawImage(v, 0, 0, W, vh); x.drawImage(art, 0, top); };
    draw();
    stream = c.captureStream(30);
    const dest = audio.createMediaStreamDestination();
    audio.createMediaElementSource(v).connect(dest);
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    // H.264 + AAC wali mp4 pehle: WhatsApp isi ko theek se chalata hai
    const type = ['video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 4e6, audioBitsPerSecond: 128e3 }), parts = [];
    rec.ondataavailable = (e) => parts.push(e.data);
    const done = new Promise((ok) => (rec.onstop = ok));
    rec.start(1000); await v.play();
    // live stream me currentTime 0 se shuru nahi hota, isliye shuruaat se ginte hain
    const start = v.currentTime, len = Math.min(v.duration - start || MAX_SEC, MAX_SEC);
    await new Promise((ok, no) => {
      let last = start, movedAt = performance.now();
      const timer = setInterval(() => {
        const t = v.currentTime, now = performance.now(), got = t - start, idle = now - movedAt;
        if (t !== last) { last = t; movedAt = now; }
        // kai HLS video aakhri frame par atak jati hain aur "ended" nahi aata: ant ke paas ruke to poora maan lo
        const done = cancelled || v.ended || got >= len - 0.1 || (idle > 2000 && got >= len * 0.85);
        if (!done && idle < 20000) { draw(); msg.textContent = `Video ban raha hai… ${Math.min(99, Math.round((got / len) * 100))}%`; return; }
        clearInterval(timer);
        done ? ok() : no(new Error('video beech me ruk gayi, internet check karke dobara try karein'));
      }, 33);
    });
    v.pause(); rec.stop(); await done;
    if (cancelled) return;
    const mime = type.split(';')[0];
    const file = new File(parts, `postbnao-${Date.now()}.${mime.split('/')[1]}`, { type: mime });
    msg.textContent = 'Video taiyaar hai!';
    const save = () => {
      const l = document.createElement('a'); l.href = URL.createObjectURL(file); l.download = file.name;
      document.body.appendChild(l); l.click(); l.remove();
      setTimeout(() => URL.revokeObjectURL(l.href), 60000);
    };
    // share button click par hi share khulta hai (browser ka niyam), isliye yahan button dete hain
    const share = () => {
      if (!navigator.canShare?.({ files: [file] })) { save(); return alert('Is browser par direct share nahi hai. Video download ho gayi hai, WhatsApp me wahan se bhejein.'); }
      navigator.share({ files: [file], title: 'Apne naam aur photo ke sath poster banayein!', text: 'Banayein apna poster: https://postbnao.com/' })
        .catch((e) => { if (e?.name !== 'AbortError') save(); });
    };
    const add = (label, fn, green) => { const el = document.createElement('button'); el.className = 'buy'; el.textContent = label; el.onclick = fn; if (green) el.style.background = '#25D366'; msg.parentElement.insertBefore(el, box.querySelector('.no')); };
    add('WhatsApp par Share karein', share, true);
    add('Download karein', save);
    if (!forShare) save(); // download button dabaya tha to apne aap download
    box.querySelector('.no').textContent = 'Band karein';
  } catch (e) {
    msg.textContent = 'Video nahi ban paya: ' + e.message;
  } finally {
    restore(); release(rp, v); audio.close();
    stream?.getTracks().forEach((t) => t.stop()); if (c) c.width = c.height = 0;
    recording = false;
    document.querySelectorAll('video.main-video[data-near]').forEach((el) => load(el));
  }
};
