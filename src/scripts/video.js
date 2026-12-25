import { HLS_PROXY_URL } from '../config.js';

// Video poster: profile banner sirf video ke bottom par overlay hota hai (photos par nahi)
export const isVideo = (u) => /\.(mp4|webm|mov|m3u8)(\?|#|$)/i.test(u);
const MAX_SEC = 30;

const viaProxy = (url) => `${HLS_PROXY_URL.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`;

// Fast start: chhota initial buffer (4s) aur fast level se turant play, fir auto HD upgrade
const FEED_HLS = {
  startLevel: 0,
  capLevelToPlayerSize: true,
  maxBufferLength: 4,
  maxMaxBufferLength: 8,
  backBufferLength: 0,
  maxBufferSize: 8e6,
  abrEwmaDefaultEstimate: 500000,
};
const REC_HLS = { startLevel: -1, maxBufferLength: MAX_SEC + 2, maxMaxBufferLength: MAX_SEC + 5, backBufferLength: 0, maxBufferSize: 30e6 };

// hls.js ko ek hi baar import karke cache karein taaki har video par delay na ho
let hlsPromise = null;
const getHls = () => (hlsPromise ||= import('hls.js').then((m) => m.default));

// Sirf video cards par feed-banner ko video ke andar bottom par overlay karein (photo cards par nahi)
if (typeof document !== 'undefined' && !document.getElementById('videoBannerOverlayCss')) {
  document.head.insertAdjacentHTML(
    'beforeend',
    '<style id="videoBannerOverlayCss">.poster-capture-area:has(video.main-video) canvas.feed-banner{position:absolute!important;left:0;right:0;bottom:0;margin-top:0!important;}</style>'
  );
}

// Default awaaz ON (user tap karke mute kare to mute rahega)
let soundOn = true;

async function playSmart(v) {
  if (!v.dataset.visible || recording) return;
  v.muted = !soundOn;
  try {
    await v.play();
  } catch {
    // Agar browser ne bina interaction ke unmuted autoplay roka ho, to muted play chalao (video ruke nahi)
    if (!v.muted) {
      v.muted = true;
      await v.play().catch(() => {});
    }
  }
}

// User ke pehle kisi bhi tap par agar video browser-policy ki wajah se mute thi to awaaz chalu kar do
if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target.closest('video.main-video')) return;
      if (soundOn) {
        const vis = document.querySelector('video.main-video[data-visible="1"]');
        if (vis && vis.muted) {
          vis.muted = false;
          vis.play().catch(() => {});
        }
      }
    },
    { passive: true }
  );
}

async function attach(p, v, url, config, onFail, useProxy = false) {
  const alreadyProxied = HLS_PROXY_URL && url.startsWith(HLS_PROXY_URL.replace(/\/+$/, ''));
  const src = useProxy && !alreadyProxied ? viaProxy(url) : url;
  let failed = false;
  const bad = () => {
    if (failed || p.dead) return;
    failed = true; v.onerror = null; p.h?.destroy(); p.h = null;
    if (useProxy || alreadyProxied || !HLS_PROXY_URL || !/^https?:/i.test(url)) return onFail?.();
    v.dataset.proxy = '1';
    attach(p, v, url, config, onFail, true).then(() => playSmart(v));
  };
  v.onerror = bad;
  if (/\.m3u8(\?|#|$)/i.test(url)) {
    const Hls = await getHls();
    if (p.dead) return;
    if (Hls.isSupported()) {
      p.h = new Hls(config);
      p.h.on(Hls.Events.ERROR, (_, d) => { if (d.fatal) bad(); });
      p.h.loadSource(src);
      p.h.attachMedia(v);
      return;
    }
  }
  v.src = src;
}
function release(p, v) {
  p.dead = true; v.onerror = null; p.h?.destroy(); p.h = null;
  v.muted = true;
  v.pause(); v.removeAttribute('src'); v.load();
}
const BTN = 'class="w-10 h-10 flex items-center justify-center"';

export function videoCard(index, url, category, attr) {
  return `<div class="poster-card-wrapper ig relative">
    <div class="ig-head"><span class="ig-ring"><img src="/logo.png" alt=""></span><div><b>postbnao</b><small>${attr(category)}</small></div></div>
    <div id="print-area-${index}" class="poster-capture-area relative w-full bg-black" data-url="${attr(url)}">
      <div class="vid-loader img-loader"><div class="cute-emoji">🎬</div><div class="cute-dots"><span></span><span></span><span></span></div><div class="cute-text">Video load ho rahi hai...</div></div>
      <video class="main-video" crossorigin="anonymous" loop playsinline preload="auto" style="display:block;width:100%"></video>
    </div>
    <div class="action-bar flex items-center justify-between p-3 bg-white">
      <div class="text-xs font-bold">🔊 Video (tap = mute/unmute)</div>
      <div class="flex gap-2">
        <button aria-label="WhatsApp par share" onclick="makeVideo('print-area-${index}', true)" class="bg-[#25D366] text-white rounded-full shadow-sm w-9 h-9 flex items-center justify-center" style="background:#25D366;color:#fff"><i class="fab fa-whatsapp"></i></button>
        <button ${BTN} aria-label="Video download" onclick="makeVideo('print-area-${index}')"><i class="fas fa-download"></i></button>
      </div>
    </div>
  </div>`;
}

const players = new Map();
let recording = false, nearIo;

function load(v) {
  if (recording || players.has(v) || !v.isConnected) return;
  const card = v.closest('.poster-capture-area'), p = {};
  players.set(v, p);
  attach(p, v, card.dataset.url, FEED_HLS, () => {
    card.querySelector('.vid-loader')?.remove();
    if (!card.querySelector('.video-fail')) card.insertAdjacentHTML('afterbegin', '<p class="video-fail p-3 text-xs text-center text-white">Ye video load nahi hui (link band ya site ne roka hai)</p>');
  }, v.dataset.proxy === '1');
}
function unload(v) {
  const p = players.get(v);
  if (p) { players.delete(v); release(p, v); }
}

const io = new IntersectionObserver((es) => es.forEach((e) => {
  if (e.isIntersecting) {
    e.target.dataset.visible = '1';
    load(e.target);
    playSmart(e.target);
  } else {
    delete e.target.dataset.visible;
    e.target.muted = true;
    e.target.pause();
  }
}), { threshold: 0.45 });

function setup() {
  players.forEach((_, v) => { if (!v.isConnected) unload(v); });
  const list = document.querySelectorAll('video.main-video:not([data-on])');
  if (list.length) getHls().catch(() => {}); // hls.js turant preload kar lo
  list.forEach((v) => {
    v.dataset.on = '1';
    v.style.aspectRatio = '4 / 5';
    const card = v.closest('.poster-capture-area');
    const hideLoader = () => { const l = card?.querySelector('.vid-loader'); if (l) l.style.display = 'none'; };

    v.onclick = () => {
      v.muted = !v.muted;
      soundOn = !v.muted;
      if (v.paused) playSmart(v);
    };
    v.addEventListener('loadedmetadata', () => { if (v.videoWidth) v.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`; });
    v.addEventListener('loadeddata', hideLoader);
    v.addEventListener('playing', hideLoader);
    v.addEventListener('canplay', () => { hideLoader(); playSmart(v); });

    // Agle 1-2 videos pehle se background me ready rakho (1200px margin)
    nearIo ||= new IntersectionObserver((es) => es.forEach((e) => {
      const t = e.target;
      if (e.isIntersecting) { t.dataset.near = '1'; load(t); } else { delete t.dataset.near; unload(t); }
    }), { root: document.getElementById('mainContent'), rootMargin: '1200px 0px' });
    nearIo.observe(v); io.observe(v);

    window.__addBanner?.(card);
    const bn = card?.querySelector('canvas.feed-banner');
    if (bn) {
      bn.style.position = 'absolute';
      bn.style.left = '0';
      bn.style.right = '0';
      bn.style.bottom = '0';
      bn.style.marginTop = '0';
    }
  });
}
new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
setTimeout(setup);

function showResult(file, forShare, box, msg) {
  msg.textContent = 'Video taiyaar hai!';
  const save = () => {
    const l = document.createElement('a'); l.href = URL.createObjectURL(file); l.download = file.name;
    document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(l.href), 60000);
  };
  const share = () => {
    if (!navigator.canShare?.({ files: [file] })) { save(); return alert('Is browser par direct share nahi hai. Video download ho gayi hai, WhatsApp me wahan se bhejein.'); }
    navigator.share({ files: [file], title: 'Apne naam aur photo ke sath poster banayein!', text: 'Banayein apna poster: https://postbnao.com/' })
      .catch((e) => { if (e?.name !== 'AbortError') save(); });
  };
  const add = (label, fn, green) => { const el = document.createElement('button'); el.className = 'buy'; el.textContent = label; el.onclick = fn; if (green) el.style.background = '#25D366'; msg.parentElement.insertBefore(el, box.querySelector('.no')); };
  add('WhatsApp par Share karein', share, true);
  add('Download karein', save);
  if (!forShare) save();
  box.querySelector('.no').textContent = 'Band karein';
}

window.makeVideo = async (id, forShare = false) => {
  if (recording || window.blockProDesign?.(id)) return;
  const card = document.getElementById(id), shown = card.querySelector('video'), banner = card.querySelector('canvas.feed-banner');
  if (!banner || !window.MediaRecorder) return alert('Is phone/browser me video banana support nahi hai.');
  const audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  document.body.insertAdjacentHTML('beforeend', '<div id="upsell"><div><p id="vMsg">Video ban raha hai… screen band mat karein.</p><button class="no">Cancel</button></div></div>');
  const box = document.getElementById('upsell'), msg = document.getElementById('vMsg');
  let cancelled = false, restore = () => {}, abort = () => {}, stream, c, lock, rafId = 0, poll = 0;
  const v = document.createElement('video');
  const rp = {};
  box.querySelector('.no').onclick = () => { cancelled = true; v.pause(); abort(); box.remove(); };
  const viaP = shown.dataset.proxy === '1';

  // Video ka exact WhatsApp/Insta aspect ratio rakhein aur profile banner ko bottom par overlay karein
  const layout = (vw, vhSrc) => {
    const maxW = (navigator.deviceMemory || 8) <= 4 ? 600 : 720;
    const tall = vhSrc / vw;
    const W = Math.round(Math.min(maxW, Math.sqrt(1.2e6 / tall))) & ~1;
    const H = Math.round(W * tall) & ~1;
    const vh = H;

    const hi = window.__bannerHiRes?.(card);
    const rawBh = Math.round(W * (banner.height / banner.width));
    const bh = Math.min(rawBh, Math.round(H * 0.45));
    const bw = bh < rawBh ? Math.round(bh * (banner.width / banner.height)) : W;

    const art = document.createElement('canvas'); art.width = W; art.height = bh;
    const ax = art.getContext('2d');
    ax.imageSmoothingQuality = 'high';
    ax.drawImage(banner, (W - bw) / 2, 0, bw, bh);
    hi?.();

    const top = Math.max(0, H - bh);
    return { W, H, vh, top, art };
  };

  const finish = (file) => showResult(file, forShare, box, msg);
  recording = true;
  [...players.keys()].forEach(unload);
  try {
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    // 1) Fast WebCodecs + auto software-decoder fallback
    if (window.VideoEncoder) {
      try {
        const { renderVideo } = await import('./render.js');
        const url = card.dataset.url;
        const blob = await renderVideo({
          src: viaP ? viaProxy(url) : url, maxSec: MAX_SEC, layout,
          onProgress: (p) => (msg.textContent = `Video ban raha hai… ${Math.max(1, Math.min(99, Math.round(p * 100)))}%`),
          onCancel: (fn) => (abort = fn),
        });
        if (blob && !cancelled) {
          finish(new File([blob], `postbnao-${Date.now()}.mp4`, { type: 'video/mp4' }));
        }
        return;
      } catch (e) {
        console.warn('Fast video nahi bani, recording se bana rahe hain:', e.message || e);
        if (cancelled) return;
        abort = () => {};
      }
    }
    // 2) Fallback: Smooth MediaRecorder
    v.crossOrigin = 'anonymous'; v.playsInline = true; v.preload = 'auto';
    v.style.cssText = 'position:fixed;left:0;top:0;width:320px;height:320px;opacity:.01;pointer-events:none;z-index:990';
    document.body.appendChild(v);
    await new Promise((ok, no) => {
      const bad = () => no(new Error('video load nahi hua'));
      const timer = setTimeout(bad, 30000);
      abort = () => { clearTimeout(timer); no(new Error('cancel')); };
      v.onloadeddata = () => { clearTimeout(timer); ok(); };
      attach(rp, v, card.dataset.url, REC_HLS, bad, viaP).catch(bad);
    });
    const levels = rp.h?.levels || [];
    if (levels.length > 1) {
      const all = levels.map((l, i) => ({ i, p: Math.min(l.width, l.height) || 0, br: l.bitrate }));
      const fit = all.filter((l) => l.p <= 720).sort((x, y) => y.p - x.p || y.br - x.br)[0] || all.sort((x, y) => x.p - y.p)[0];
      rp.h.currentLevel = fit.i;
    }
    const { W, H, vh, top, art } = layout(v.videoWidth || 720, v.videoHeight || 1280);
    c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { alpha: false });
    x.imageSmoothingQuality = 'high';
    const draw = () => { x.drawImage(v, 0, 0, W, vh); x.drawImage(art, 0, top); };
    const start = v.currentTime, len = Math.min(v.duration - start || MAX_SEC, MAX_SEC);

    const t0 = performance.now(), live = !isFinite(v.duration);
    while (!live && !cancelled && performance.now() - t0 < 25000) {
      const got = v.buffered.length ? v.buffered.end(v.buffered.length - 1) - start : 0;
      if (got >= len - 0.5) break;
      msg.textContent = `Video download ho rahi hai… ${Math.max(0, Math.round((got / len) * 100))}%`;
      await new Promise((ok) => setTimeout(ok, 150));
    }
    if (cancelled) return;

    await v.play();
    await new Promise((ok) => {
      const tEnd = performance.now() + 250;
      const chk = () => (v.currentTime > start + 0.01 || performance.now() > tEnd ? ok() : requestAnimationFrame(chk));
      chk();
    });
    draw();

    stream = c.captureStream(30);
    const dest = audio.createMediaStreamDestination();
    audio.createMediaElementSource(v).connect(dest);
    dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
    const type = ['video/mp4;codecs=avc1.42E028,mp4a.40.2', 'video/mp4;codecs=avc1.4d0028,mp4a.40.2', 'video/mp4;codecs=avc1.640028,mp4a.40.2', 'video/mp4', 'video/webm'].find((t) => MediaRecorder.isTypeSupported(t));
    const rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: 3e6, audioBitsPerSecond: 128e3 }), parts = [];
    rec.ondataavailable = (e) => { if (e.data && e.data.size > 0) parts.push(e.data); };
    const done = new Promise((ok) => (rec.onstop = ok));

    const renderLoop = () => {
      if (cancelled || v.ended) return;
      draw();
      rafId = requestAnimationFrame(renderLoop);
    };
    rafId = requestAnimationFrame(renderLoop);
    rec.start(250);

    await new Promise((ok, no) => {
      let last = start, movedAt = performance.now(), settled = false;
      const endNow = (err) => {
        if (settled) return;
        settled = true;
        clearInterval(poll);
        v.onended = null;
        err ? no(err) : ok();
      };
      v.onended = () => endNow();
      poll = setInterval(() => {
        const t = v.currentTime, now = performance.now(), got = t - start, idle = now - movedAt;
        if (t !== last) { last = t; movedAt = now; }
        const finished = cancelled || v.ended || got >= len - 0.1 || (idle > 350 && got >= len * 0.90);
        if (finished) return endNow();
        if (idle >= 20000) return endNow(new Error('video beech me ruk gayi, internet check karke dobara try karein'));
        msg.textContent = `Video ban raha hai… ${Math.max(0, Math.min(99, Math.round((got / len) * 100)))}%`;
      }, 60);
    });

    cancelAnimationFrame(rafId);
    if (rec.state === 'recording') rec.stop();
    await done;
    v.pause();
    if (cancelled) return;
    const mime = (type || rec.mimeType || 'video/mp4').split(';')[0];
    const file = new File(parts, `postbnao-${Date.now()}.${mime.split('/')[1] || 'mp4'}`, { type: mime });
    finish(file);
  } catch (e) {
    msg.textContent = 'Video nahi ban paya: ' + e.message;
  } finally {
    clearInterval(poll); cancelAnimationFrame(rafId); v.onended = null;
    lock?.release().catch(() => {});
    restore(); release(rp, v); v.remove(); audio.close();
    stream?.getTracks().forEach((t) => t.stop()); if (c) c.width = c.height = 0;
    recording = false;
    document.querySelectorAll('video.main-video[data-near]').forEach((el) => load(el));
  }
};
