import { HLS_PROXY_URL } from '../config.js';
import { cycleFeedBanner, FEED_PRESETS } from './banner.js';

// Video poster: profile banner sirf video ke bottom par overlay hota hai (photos par nahi)
export const isVideo = (u) => /\.(mp4|webm|mov|m3u8)(\?|#|$)/i.test(u);
const MAX_SEC = 30;

// Floating branding watermark settings
const WATERMARK_TEXT = 'postbnao.in';
const HIDE_WATERMARK_FOR_PRO = false; // Pro users se hatana ho to true kar dein

const viaProxy = (url) => `${HLS_PROXY_URL.replace(/\/+$/, '')}/?url=${encodeURIComponent(url)}`;
const isPC = () => window.matchMedia('(min-width: 768px) and (hover: hover)').matches;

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

let hlsPromise = null;
const getHls = () => (hlsPromise ||= import('hls.js').then((m) => m.default));

// Video UI + Logo Loading + Overlay + Animations CSS
if (typeof document !== 'undefined' && !document.getElementById('videoBannerOverlayCss')) {
  document.head.insertAdjacentHTML(
    'beforeend',
    `<style id="videoBannerOverlayCss">
      .poster-capture-area:has(video.main-video) canvas.feed-banner{position:absolute!important;left:0;right:0;bottom:0;margin-top:0!important;z-index:25;animation:bnPopIn .55s cubic-bezier(.22,1,.36,1) both;}
      .poster-capture-area:has(video.main-video) canvas.feed-banner.bn-switch{animation:bnSwitch .38s cubic-bezier(.22,1,.36,1) both;}
      .vid-anim-cv{position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:26;}
      .vid-anim-toast{position:absolute;top:12px;left:50%;transform:translateX(-50%) scale(.9);z-index:34;background:rgba(0,0,0,.74);color:#fff;font-size:11px;font-weight:700;padding:5px 12px;border-radius:99px;pointer-events:none;opacity:0;transition:opacity .2s,transform .2s;white-space:nowrap;backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.2);}
      .vid-anim-toast.show{opacity:1;transform:translateX(-50%) scale(1);}
      .vid-loader{position:absolute;inset:0;z-index:15;display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;pointer-events:none;background:linear-gradient(110deg,#18181b 8%,#27272a 18%,#18181b 33%);background-size:200% 100%;animation:vidShim 1.3s linear infinite;}
      .is-vloading .vid-loader{display:flex;}
      .vid-logo-ring{position:relative;width:62px;height:62px;display:flex;align-items:center;justify-content:center;margin:0 auto;}
      .vid-logo-ring::before{content:'';position:absolute;inset:0;border-radius:50%;border:3px solid rgba(255,255,255,.2);border-top-color:#f43f5e;border-right-color:#f97316;animation:vidSpin .85s linear infinite;}
      .vid-logo-ring.light::before{border-color:#ffe4e6;border-top-color:#e11d48;border-right-color:#f97316;}
      .vid-logo-ring img{width:40px;height:40px;object-fit:contain;border-radius:10px;animation:vidBob 1.2s ease-in-out infinite;}
      .vid-pause-badge{position:absolute;inset:0;z-index:20;display:none;align-items:center;justify-content:center;pointer-events:none;background:rgba(0,0,0,.22);}
      .is-vpaused .vid-pause-badge{display:flex;}
      .vid-pause-circle{width:56px;height:56px;border-radius:50%;background:rgba(0,0,0,.62);color:#fff;display:flex;align-items:center;justify-content:center;font-size:20px;backdrop-filter:blur(4px);box-shadow:0 4px 16px rgba(0,0,0,.4);}
      .vid-mute-btn{position:absolute;top:10px;right:10px;z-index:30;width:36px;height:36px;border-radius:50%;background:rgba(0,0,0,.58);color:#fff;display:flex;align-items:center;justify-content:center;font-size:14px;backdrop-filter:blur(4px);border:1px solid rgba(255,255,255,.25);cursor:pointer;transition:transform .15s;}
      .vid-mute-btn:active{transform:scale(.9);}
      .vid-prog{position:absolute;left:0;right:0;bottom:0;height:3px;background:rgba(255,255,255,.22);z-index:28;pointer-events:none;}
      .vid-prog-fill{height:100%;width:0%;background:linear-gradient(90deg,#f97316,#ec4899);transition:width .12s linear;}
      .vid-heart-pop{position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) scale(0);z-index:35;font-size:74px;color:#f43f5e;pointer-events:none;filter:drop-shadow(0 6px 18px rgba(0,0,0,.45));opacity:0;}
      .vid-heart-pop.show{animation:vidHeart .75s cubic-bezier(.17,.89,.32,1.28) forwards;}
      .v-bar-wrap{width:100%;height:8px;background:#f3f4f6;border-radius:99px;overflow:hidden;margin:8px 0 4px;}
      .v-bar{height:100%;background:linear-gradient(90deg,#f59e0b,#e11d48);border-radius:99px;transition:width .25s ease;}
      @keyframes vidSpin{to{transform:rotate(360deg);}}
      @keyframes vidBob{0%,100%{transform:scale(1);}50%{transform:scale(1.1);}}
      @keyframes vidShim{to{background-position-x:-200%;}}
      @keyframes bnPopIn{from{opacity:0;transform:translateY(14px);}to{opacity:1;transform:none;}}
      @keyframes bnSwitch{0%{transform:scale(.96);opacity:.75;}60%{transform:scale(1.015);opacity:1;}100%{transform:scale(1);opacity:1;}}
      @keyframes vidHeart{0%{transform:translate(-50%,-50%) scale(.2);opacity:0;}28%{transform:translate(-50%,-50%) scale(1.15);opacity:1;}65%{transform:translate(-50%,-50%) scale(.95);opacity:1;}100%{transform:translate(-50%,-50%) scale(1.35);opacity:0;}}
    </style>`
  );
}

// ===== 10 Beautiful Profile Animations + Floating Branding Watermark =====
const ANIM_MODES = [
  ['auto', '✨ Auto Theme'],
  ['butterflies', '🦋 Butterflies'],
  ['fireworks', '🎆 Fireworks'],
  ['neon', '⚡ Neon Pulse'],
  ['hearts', '💖 Hearts'],
  ['sakura', '🌸 Sakura Petals'],
  ['galaxy', '🌠 Galaxy Meteor'],
  ['snow', '❄️ Snowfall'],
  ['bubbles', '🫧 Rainbow Bubbles'],
  ['rain', '🌧️ Monsoon Rain'],
  ['royal', '👑 Royal Gold'],
];

const STYLE_TO_ANIM = {
  sakura: 'sakura',
  sardi: 'snow',
  barish: 'rain',
  lehar: 'rain',
  galaxy: 'galaxy',
  holi: 'bubbles',
  tiranga: 'bubbles',
  diwali: 'fireworks',
  patang: 'fireworks',
  marble: 'royal',
  mor: 'butterflies',
  geo: 'neon',
  plain: 'hearts',
};

function resolveAnimMode(card, bannerStyle) {
  const chosen = card?.dataset.anim;
  if (chosen && chosen !== 'auto') return chosen;
  return STYLE_TO_ANIM[bannerStyle] || 'fireworks';
}

function getPhotoMetrics(card, banner, bw, bh, offsetX, top) {
  const idx = +(card?.dataset.bn || 0);
  const [L, S] = FEED_PRESETS[idx % FEED_PRESETS.length] || ['curve', 'diwali'];
  const sym = L.startsWith('c') && L !== 'curve';
  const right = L === 'slant' || L === 'hexagon';
  const pill = L === 'pill' || L === 'cpill';
  const mirror = !sym && L !== 'center' && card?.dataset.mirror === '1';
  const centred = sym || L === 'center';
  const pxBase = pill ? 142 : centred ? 600 : right ? 1025 : 175;
  const px = mirror ? 1200 - pxBase : pxBase;
  const Y = 170;
  const pyBase = pill ? Y + 150 : L === 'ribbon' ? Y + 135 : centred ? Y + 22 : right ? Y + 60 : Y + 65;
  const py = pyBase - 60;
  const pr = pill ? 112 : centred ? 118 : 135;

  const sx = bw / 1200;
  const sy = bh / (banner?.height || 400);
  return {
    cx: offsetX + px * sx,
    cy: top + py * sy,
    cr: pr * sx,
    mode: resolveAnimMode(card, S),
    bannerStyle: S,
    layout: L,
  };
}

function drawFloatingWatermark(ctx, t, W, top) {
  if (HIDE_WATERMARK_FOR_PRO && window.__postyIsPro?.()) return;
  const safeH = Math.max(80, top);
  const fs = Math.max(12, Math.round(W * 0.028));
  ctx.save();
  ctx.font = `700 ${fs}px Poppins, Quicksand, sans-serif`;
  const tw = ctx.measureText(WATERMARK_TEXT).width;
  const padX = Math.round(fs * 0.7);
  const pillW = tw + padX * 2;
  const pillH = Math.round(fs * 1.65);

  const minX = W * 0.05;
  const maxX = Math.max(minX, W - pillW - W * 0.05);
  const minY = safeH * 0.12;
  const maxY = Math.max(minY, safeH - pillH - safeH * 0.08);

  // Smooth lazy floating motion (idhar-udhar softly ghoomta rahega)
  const wx = minX + (maxX - minX) * (0.5 + 0.45 * Math.sin(t * 0.45));
  const wy = minY + (maxY - minY) * (0.5 + 0.42 * Math.cos(t * 0.33));

  ctx.globalAlpha = 0.72;
  ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
  ctx.beginPath();
  ctx.roundRect(wx, wy, pillW, pillH, pillH / 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.lineWidth = Math.max(1, W * 0.0018);
  ctx.stroke();

  ctx.globalAlpha = 0.94;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(WATERMARK_TEXT, wx + pillW / 2, wy + pillH / 2 + 0.5);
  ctx.restore();
}

function drawStar(ctx, x, y, r, color, alpha, rot = 0) {
  if (r <= 0.4 || alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, -r);
  ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.quadraticCurveTo(0, 0, 0, r);
  ctx.quadraticCurveTo(0, 0, -r, 0);
  ctx.quadraticCurveTo(0, 0, 0, -r);
  ctx.fill();
  ctx.restore();
}

function drawMiniHeart(ctx, x, y, s, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.moveTo(0, s * 0.35);
  ctx.bezierCurveTo(-s * 0.6, -s * 0.25, -s * 1.15, s * 0.35, 0, s * 1.05);
  ctx.bezierCurveTo(s * 1.15, s * 0.35, s * 0.6, -s * 0.25, 0, s * 0.35);
  ctx.fill();
  ctx.restore();
}

function drawPetal(ctx, x, y, r, rot, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(0, 0, r, r * 0.55, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSnowflake(ctx, x, y, r, rot, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.strokeStyle = color;
  ctx.lineWidth = Math.max(1.2, r * 0.18);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const a = (i * Math.PI) / 3;
    const dx = Math.cos(a) * r, dy = Math.sin(a) * r;
    ctx.moveTo(-dx, -dy);
    ctx.lineTo(dx, dy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawDiamond(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.72, y);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.72, y);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawButterfly(ctx, x, y, s, rot, flap, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(x, y);
  ctx.rotate(rot);
  const w = s * flap;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(-w * 0.55, -s * 0.35, w * 0.6, s * 0.5, -0.4, 0, Math.PI * 2);
  ctx.ellipse(-w * 0.4, s * 0.35, w * 0.42, s * 0.36, 0.4, 0, Math.PI * 2);
  ctx.ellipse(w * 0.55, -s * 0.35, w * 0.6, s * 0.5, 0.4, 0, Math.PI * 2);
  ctx.ellipse(w * 0.4, s * 0.35, w * 0.42, s * 0.36, -0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.fillRect(-1, -s * 0.5, 2, s);
  ctx.restore();
}

function drawBubble(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.02 || r < 1) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.75)';
  ctx.lineWidth = Math.max(1, r * 0.14);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(x - r * 0.32, y - r * 0.32, r * 0.22, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawFireworkBurst(ctx, cx, cy, maxR, prog, color) {
  const alpha = Math.sin(prog * Math.PI);
  if (alpha <= 0.02) return;
  const r = maxR * (0.2 + 0.8 * prog);
  ctx.save();
  ctx.globalAlpha = alpha * 0.85;
  ctx.strokeStyle = color;
  ctx.fillStyle = '#fff';
  ctx.lineWidth = Math.max(1.2, maxR * 0.06);
  ctx.lineCap = 'round';
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x1 = cx + Math.cos(a) * (r * 0.35);
    const y1 = cy + Math.sin(a) * (r * 0.35);
    const x2 = cx + Math.cos(a) * r;
    const y2 = cy + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x2, y2, Math.max(1.5, maxR * 0.07), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawOrb(ctx, x, y, r, color, alpha) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawRingArc(ctx, cx, cy, r, startAng, len, color, lw, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = color;
  ctx.lineWidth = lw;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, r, startAng, startAng + len);
  ctx.stroke();
  ctx.restore();
}

const PARTICLES = Array.from({ length: 12 }, (_, i) => ({
  x: ((i * 73 + 19) % 94) / 100 + 0.03,
  sp: 0.16 + ((i * 37) % 15) / 100,
  ph: (i * 0.83) % 1,
  sz: 0.75 + ((i * 29) % 50) / 100,
  rot: (i % 2 === 0 ? 1 : -1) * (1.2 + (i % 3) * 0.5),
}));

const HALO_BY_MODE = {
  sakura: '255, 166, 201',
  snow: '147, 210, 255',
  rain: '125, 211, 252',
  galaxy: '192, 132, 252',
  neon: '34, 211, 238',
  hearts: '251, 113, 133',
  butterflies: '244, 114, 182',
  bubbles: '251, 191, 36',
  fireworks: '255, 214, 112',
  royal: '255, 205, 86',
};

function drawCuteBannerAnim(ctx, t, { W, top, bh, cx, cy, cr, mode = 'fireworks', bannerStyle = 'diwali', layout = 'curve' }) {
  if (!ctx || !bh) return;

  // Floating postbnao.in branding watermark video area ke andar
  drawFloatingWatermark(ctx, t, W, top);

  ctx.save();

  const pulse = 0.5 + 0.5 * Math.sin(t * 3.1);
  const haloRGB = HALO_BY_MODE[mode] || '255, 214, 112';

  // 1. Breathing halo around profile photo
  const haloR = cr * (1.28 + 0.12 * pulse);
  const grad = ctx.createRadialGradient(cx, cy, cr * 0.82, cx, cy, haloR);
  grad.addColorStop(0, `rgba(${haloRGB}, ${0.34 + 0.24 * pulse})`);
  grad.addColorStop(1, `rgba(${haloRGB}, 0)`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, haloR, 0, Math.PI * 2);
  ctx.fill();

  // 2. Photo ring accents
  const isRound = layout !== 'square' && layout !== 'hexagon';
  if (isRound) {
    const arcLw = Math.max(2, cr * 0.048);
    if (mode === 'neon') {
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 2.4, 1.8, '#22d3ee', arcLw * 1.2, 0.9);
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 2.4 + Math.PI, 1.8, '#f43f5e', arcLw * 1.2, 0.9);
      drawRingArc(ctx, cx, cy, cr * 1.15, -t * 1.8, 1.2, '#facc15', arcLw * 0.7, 0.65);
    } else if (mode === 'royal') {
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 1.1, 2.2, '#ffd166', arcLw * 1.2, 0.85);
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 1.1 + Math.PI, 2.2, '#fff3b0', arcLw * 1.2, 0.75);
    } else {
      const arcColor1 = mode === 'sakura' ? '#ffb3d1' : mode === 'galaxy' ? '#c084fc' : mode === 'snow' || mode === 'rain' ? '#bae6fd' : mode === 'hearts' ? '#fda4af' : '#ffd166';
      const arcColor2 = bannerStyle === 'tiranga' ? '#22c55e' : mode === 'bubbles' ? '#38bdf8' : '#ffffff';
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 1.4, 1.4, arcColor1, arcLw, 0.75);
      drawRingArc(ctx, cx, cy, cr * 1.07, t * 1.4 + Math.PI, 1.4, arcColor2, arcLw, 0.62);
    }
  }

  if (mode === 'rain') {
    for (let k = 0; k < 2; k++) {
      const rp = (t * 0.55 + k * 0.5) % 1;
      ctx.save();
      ctx.globalAlpha = (1 - rp) * 0.48;
      ctx.strokeStyle = '#bae6fd';
      ctx.lineWidth = Math.max(1.5, cr * 0.03);
      ctx.beginPath();
      ctx.arc(cx, cy, cr * (1.02 + rp * 0.36), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  const orbitCount = mode === 'galaxy' ? 5 : 4;
  const starR = Math.max(4, cr * 0.14);
  for (let i = 0; i < orbitCount; i++) {
    const ang = t * (mode === 'neon' || mode === 'galaxy' ? 1.2 : 0.85) + (i * Math.PI * 2) / orbitCount;
    const dist = cr * (1.13 + 0.04 * Math.sin(t * 2.5 + i));
    const sx = cx + Math.cos(ang) * dist;
    const sy = cy + Math.sin(ang) * dist;
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 3.4 + i * 1.3));
    if (mode === 'sakura') {
      drawPetal(ctx, sx, sy, starR * 0.85, t * 2 + i, i % 2 ? '#ffc2d9' : '#fff0f6', 0.88 * tw);
    } else if (mode === 'snow') {
      drawSnowflake(ctx, sx, sy, starR * 0.82, t + i, '#e0f2fe', 0.9 * tw);
    } else if (mode === 'hearts') {
      drawMiniHeart(ctx, sx, sy - starR * 0.4, starR * 0.65, i % 2 ? '#fb7185' : '#fecdd3', 0.9 * tw);
    } else if (mode === 'butterflies') {
      drawButterfly(ctx, sx, sy, starR * 0.72, ang + 1.5, 0.35 + 0.65 * Math.abs(Math.sin(t * 10 + i)), i % 2 ? '#f9a8d4' : '#fde047', 0.9);
    } else if (mode === 'bubbles') {
      const cols = ['#ff5fa2', '#ffc45a', '#4fd1c5', '#a78bfa'];
      drawBubble(ctx, sx, sy, starR * 0.48 * (0.75 + 0.4 * tw), cols[i % 4], 0.85 * tw);
    } else {
      const c = mode === 'neon' ? (i % 2 ? '#22d3ee' : '#f43f5e') : mode === 'galaxy' ? (i % 2 ? '#a5f3fc' : '#f472b6') : (i % 2 ? '#fff4cc' : '#ffc45a');
      drawStar(ctx, sx, sy, starR * (0.65 + 0.55 * tw), c, 0.92 * tw, t * 0.6);
    }
  }

  // 3. Banner strip themed animations
  ctx.beginPath();
  ctx.rect(0, top, W, bh);
  ctx.clip();

  const unit = Math.max(4, W * 0.01);

  if (mode === 'fireworks') {
    const fwCols = ['#ffd166', '#ff5fa2', '#4fd1c5', '#fde047'];
    for (let k = 0; k < 3; k++) {
      const fp = (t * 0.58 + k * 0.33) % 1;
      const fx = W * (0.28 + k * 0.26);
      const fy = top + bh * (0.28 + (k % 2) * 0.34);
      drawFireworkBurst(ctx, fx, fy, unit * 4.2, fp, fwCols[k % fwCols.length]);
    }
  }

  for (let i = 0; i < PARTICLES.length; i++) {
    const p = PARTICLES[i];
    const prog = (t * p.sp + p.ph) % 1;
    const fade = Math.sin(prog * Math.PI);

    if (mode === 'butterflies') {
      const fx = ((p.x + prog * 0.2) % 1) * W;
      const fy = top + bh * (0.85 - prog * 0.65) + Math.sin(t * 3 + i) * (bh * 0.08);
      const flap = 0.28 + 0.72 * Math.abs(Math.sin(t * 11 + i * 1.4));
      const bCols = ['#fde047', '#f9a8d4', '#7dd3fc', '#c4b5fd'];
      if (i % 2 === 0) {
        drawButterfly(ctx, fx, fy, unit * 1.2 * p.sz, 0.35 + Math.sin(t * 2 + i) * 0.25, flap, bCols[i % 4], 0.85 * fade);
      } else {
        drawStar(ctx, fx, fy + unit, unit * 0.9 * p.sz, '#fff3b0', 0.7 * fade, t);
      }
    } else if (mode === 'sakura') {
      const fx = ((p.x + prog * 0.14) % 1) * W + Math.sin(t * 2.2 + i) * (W * 0.02);
      const fy = top + bh * (0.05 + prog * 0.9);
      drawPetal(ctx, fx, fy, unit * 1.15 * p.sz, t * p.rot + i, i % 2 ? '#ffb3d1' : '#ffe4ef', 0.75 * fade);
    } else if (mode === 'snow') {
      const fx = p.x * W + Math.sin(t * 1.8 + i * 1.5) * (W * 0.022);
      const fy = top + bh * (0.04 + prog * 0.92);
      drawSnowflake(ctx, fx, fy, unit * 1.1 * p.sz, t * p.rot, i % 2 ? '#ffffff' : '#bae6fd', 0.78 * fade);
    } else if (mode === 'rain') {
      const rp = (t * (p.sp * 2.6) + p.ph) % 1;
      const fx = (p.x - rp * 0.08) * W;
      const fy = top + bh * rp;
      ctx.save();
      ctx.globalAlpha = 0.48 * Math.sin(rp * Math.PI);
      ctx.strokeStyle = i % 2 ? '#e0f2fe' : '#7dd3fc';
      ctx.lineWidth = Math.max(1.2, W * 0.0022);
      ctx.beginPath();
      ctx.moveTo(fx, fy);
      ctx.lineTo(fx - unit * 0.9, fy + unit * 2.4);
      ctx.stroke();
      ctx.restore();
    } else if (mode === 'galaxy') {
      const tw = 0.25 + 0.75 * Math.abs(Math.sin(t * 2.8 + i * 1.7));
      const cols = ['#ffffff', '#93c5fd', '#f9a8d4', '#fde047'];
      drawStar(ctx, p.x * W, top + bh * (0.15 + ((i * 31) % 72) / 100), unit * 1.1 * p.sz * tw, cols[i % 4], 0.85 * tw, t * 0.5);
    } else if (mode === 'bubbles') {
      const fx = p.x * W + Math.sin(t * 2 + i) * (W * 0.018);
      const fy = top + bh * (0.95 - prog * 0.82);
      const cols = bannerStyle === 'tiranga' ? ['rgba(255,153,51,.48)', 'rgba(255,255,255,.45)', 'rgba(19,136,8,.48)'] : ['rgba(255,95,162,.45)', 'rgba(255,196,90,.45)', 'rgba(79,209,197,.45)', 'rgba(167,139,250,.45)'];
      drawBubble(ctx, fx, fy, unit * 0.9 * p.sz, cols[i % cols.length], 0.82 * fade);
    } else if (mode === 'neon') {
      const fx = p.x * W + Math.sin(t * 2.5 + i) * (W * 0.015);
      const fy = top + bh * (0.95 - prog * 0.82);
      const nCols = ['#22d3ee', '#f43f5e', '#facc15'];
      drawDiamond(ctx, fx, fy, unit * 1.05 * p.sz, nCols[i % 3], 0.78 * fade);
    } else if (mode === 'hearts') {
      const fx = p.x * W + Math.sin(t * 2 + i) * (W * 0.016);
      const fy = top + bh * (0.96 - prog * 0.8);
      drawMiniHeart(ctx, fx, fy, unit * 1.15 * p.sz, i % 3 === 0 ? '#f43f5e' : i % 2 ? '#ff8fab' : '#fecdd3', 0.72 * fade);
    } else if (mode === 'royal') {
      const fx = p.x * W + Math.sin(t * 1.7 + i) * (W * 0.015);
      const fy = top + bh * (0.95 - prog * 0.8);
      if (i % 2 === 0) {
        drawDiamond(ctx, fx, fy, unit * 1.1 * p.sz, i % 4 ? '#ffd166' : '#fff3b0', 0.75 * fade);
      } else {
        drawStar(ctx, fx, fy, unit * 1.2 * p.sz, '#ffd166', 0.8 * fade, t * 0.8);
      }
    } else {
      const fx = p.x * W + Math.sin(t * 2.1 + i) * (W * 0.016);
      const fy = top + bh * (0.96 - prog * 0.8);
      if (i % 2 === 0) {
        drawStar(ctx, fx, fy, unit * 1.1 * p.sz, i % 3 ? '#ffd166' : '#ffffff', 0.78 * fade, t * 0.7);
      } else {
        drawOrb(ctx, fx, fy, unit * 0.45 * p.sz, '#ffbe55', 0.7 * fade);
      }
    }
  }

  if (mode === 'galaxy') {
    const sh = (t % 2.6) / 0.65;
    if (sh <= 1) {
      const x1 = W * (0.1 + sh * 0.78);
      const y1 = top + bh * (0.1 + sh * 0.62);
      ctx.save();
      const sg = ctx.createLinearGradient(x1 - W * 0.12, y1 - bh * 0.2, x1, y1);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(1, 'rgba(255,255,255,0.92)');
      ctx.strokeStyle = sg;
      ctx.lineWidth = Math.max(2, W * 0.003);
      ctx.beginPath();
      ctx.moveTo(x1 - W * 0.12, y1 - bh * 0.2);
      ctx.lineTo(x1, y1);
      ctx.stroke();
      drawStar(ctx, x1, y1, unit * 1.35, '#ffffff', 0.95);
      ctx.restore();
    }
  }

  // 4. Glossy light sweep
  const sweepCycle = (t % 3.2) / 1.05;
  if (sweepCycle <= 1) {
    const sx = -W * 0.3 + sweepCycle * (W * 1.6);
    const sg = ctx.createLinearGradient(sx, top, sx + W * 0.22, top + bh);
    sg.addColorStop(0, 'rgba(255,255,255,0)');
    sg.addColorStop(0.5, mode === 'neon' ? 'rgba(34,211,238,0.2)' : 'rgba(255,255,255,0.18)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, top, W, bh);
  }

  ctx.restore();
}

// ===== Banner Switch + Animation Switch + Prepared Video Cache =====
const videoCache = new Map();

function getCacheKey(id, card) {
  const u = window.__postyUser?.();
  const userSig = u ? `${u.name}|${u.extra}|${u.contact}|${(u.pic || '').slice(0, 40)}` : '';
  return `${id}|${card.dataset.bn || ''}|${card.dataset.mirror || ''}|${card.dataset.anim || 'auto'}|${window.__postyIsPro?.() ? '1' : '0'}|${userSig}`;
}
function saveToCache(key, file) {
  videoCache.delete(key);
  videoCache.set(key, file);
  if (videoCache.size > 3) {
    const oldest = videoCache.keys().next().value;
    videoCache.delete(oldest);
  }
}

window.switchVideoBanner = (id, dir = 'next') => {
  const card = document.getElementById(id);
  if (!card) return;
  cycleFeedBanner(card, dir);
  const bn = card.querySelector('canvas.feed-banner');
  if (bn) {
    bn.classList.remove('bn-switch');
    void bn.offsetWidth;
    bn.classList.add('bn-switch');
  }
  card.__previewAnim?.();
};

window.switchVideoAnim = (id) => {
  const card = document.getElementById(id);
  if (!card) return;
  const cur = card.dataset.anim || 'auto';
  const curIdx = ANIM_MODES.findIndex(([k]) => k === cur);
  const [nextKey, nextLabel] = ANIM_MODES[(curIdx + 1) % ANIM_MODES.length];
  card.dataset.anim = nextKey;

  const toast = card.querySelector('.vid-anim-toast');
  if (toast) {
    toast.textContent = nextLabel;
    toast.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(() => toast.classList.remove('show'), 1400);
  }
  card.__previewAnim?.();
};

// ===== Save / Favorites Helpers =====
function getFavs() {
  try { return JSON.parse(localStorage.getItem('postyFavorites') || '[]'); } catch { return []; }
}
function isFav(url) {
  return getFavs().some((x) => (typeof x === 'string' ? x === url : x?.url === url));
}
window.toggleVideoFav = (btn, url, category) => {
  if (typeof window.toggleFavorite === 'function') {
    window.toggleFavorite(url, btn, category);
    return;
  }
  const list = getFavs();
  const idx = list.findIndex((x) => (typeof x === 'string' ? x === url : x?.url === url));
  let saved = false;
  if (idx >= 0) {
    list.splice(idx, 1);
  } else {
    const useObj = list.length > 0 && typeof list[0] === 'object' && list[0] !== null;
    list.unshift(useObj ? { url, category } : url);
    saved = true;
  }
  try { localStorage.setItem('postyFavorites', JSON.stringify(list)); } catch {}
  btn.classList.toggle('text-rose-500', saved);
  const icon = btn.querySelector('i');
  if (icon) icon.className = saved ? 'fas fa-heart' : 'far fa-heart';
};

// ===== Sound & Smart Playback =====
let soundOn = true;

function syncMuteIcons() {
  document.querySelectorAll('.vid-mute-btn i').forEach((icon) => {
    icon.className = soundOn ? 'fas fa-volume-up' : 'fas fa-volume-mute';
  });
}

async function playSmart(v) {
  if (!v.dataset.visible || v.dataset.manualPause === '1' || recording) return;
  if (isPC() && v.dataset.hovered !== '1') return;
  v.muted = !soundOn;
  try {
    await v.play();
    v.closest('.poster-capture-area')?.classList.remove('is-vpaused');
  } catch {
    if (!v.muted) {
      v.muted = true;
      try {
        await v.play();
        v.closest('.poster-capture-area')?.classList.remove('is-vpaused');
      } catch {}
    }
  }
}

if (typeof document !== 'undefined') {
  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.target.closest('video.main-video, .vid-mute-btn')) return;
      if (soundOn) {
        const vis = document.querySelector('video.main-video[data-visible="1"]');
        if (vis && vis.muted && vis.dataset.manualPause !== '1') {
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

export function videoCard(index, url, category, attr) {
  const saved = isFav(url);
  return `<div class="poster-card-wrapper ig relative">
    <div class="ig-head"><span class="ig-ring"><img src="/logo.png" alt=""></span><div><b>postbnao</b><small>${attr(category)}</small></div></div>
    <div id="print-area-${index}" class="poster-capture-area is-vloading relative w-full bg-black" data-url="${attr(url)}" data-cat="${attr(category)}">
      <div class="vid-loader">
        <div class="vid-logo-ring"><img src="/logo.png" alt="Posty"></div>
        <span style="color:#fff;font-size:12px;font-weight:700;letter-spacing:.4px;opacity:.92">postbnao.in • Load ho rahi hai…</span>
      </div>
      <div class="vid-pause-badge">
        <div class="vid-pause-circle"><i class="fas fa-play" style="margin-left:3px"></i></div>
      </div>
      <div class="vid-heart-pop"><i class="fas fa-heart"></i></div>
      <div class="vid-anim-toast">✨ Auto Theme</div>
      <button type="button" class="vid-mute-btn" aria-label="Mute / Unmute">
        <i class="${soundOn ? 'fas fa-volume-up' : 'fas fa-volume-mute'}"></i>
      </button>
      <button type="button" class="style-arrow left-2" aria-label="Previous style" onclick="event.stopPropagation();switchVideoBanner('print-area-${index}','prev')"><i class="fas fa-chevron-left text-xs"></i></button>
      <button type="button" class="style-arrow right-2" aria-label="Next style" onclick="event.stopPropagation();switchVideoBanner('print-area-${index}','next')"><i class="fas fa-chevron-right text-xs"></i></button>
      <video class="main-video" crossorigin="anonymous" loop playsinline preload="auto" style="display:block;width:100%;cursor:pointer"></video>
      <canvas class="vid-anim-cv"></canvas>
      <div class="vid-prog"><div class="vid-prog-fill"></div></div>
    </div>
    <div class="action-bar flex items-center justify-between p-3 bg-white">
      <div class="text-xs font-bold truncate">🎬 Video</div>
      <div class="flex items-center gap-1">
        <button type="button" class="w-8 h-8 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center" title="Animation Badlein" aria-label="Animation Badlein" onclick="switchVideoAnim('print-area-${index}')">
          <i class="fas fa-wand-sparkles text-xs"></i>
        </button>
        <button type="button" class="w-8 h-8 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center" title="Banner Design Badlein" aria-label="Banner Design Badlein" onclick="switchVideoBanner('print-area-${index}','next')">
          <i class="fas fa-palette text-xs"></i>
        </button>
        <button type="button" class="w-8 h-8 flex items-center justify-center save-vid-btn ${saved ? 'text-rose-500' : ''}" aria-label="Save video" onclick="toggleVideoFav(this, '${attr(url)}', '${attr(category)}')">
          <i class="${saved ? 'fas' : 'far'} fa-heart"></i>
        </button>
        <button aria-label="WhatsApp par share" onclick="makeVideo('print-area-${index}', true)" class="bg-[#25D366] text-white rounded-full shadow-sm w-8 h-8 flex items-center justify-center" style="background:#25D366;color:#fff"><i class="fab fa-whatsapp text-sm"></i></button>
        <button class="w-8 h-8 flex items-center justify-center" aria-label="Video download" onclick="makeVideo('print-area-${index}')"><i class="fas fa-download text-sm"></i></button>
      </div>
    </div>
  </div>`;
}

const players = new Map();
let recording = false, nearIo;

function load(v) {
  if (recording || players.has(v) || !v.isConnected) return;
  const card = v.closest('.poster-capture-area'), p = {};
  card?.classList.add('is-vloading');
  players.set(v, p);
  attach(p, v, card.dataset.url, FEED_HLS, () => {
    card?.classList.remove('is-vloading');
    if (!card.querySelector('.video-fail')) card.insertAdjacentHTML('afterbegin', '<p class="video-fail p-3 text-xs text-center text-white">Ye video load nahi hui (link band ya site ne roka hai)</p>');
  }, v.dataset.proxy === '1');
}
function unload(v) {
  const p = players.get(v);
  if (p) { players.delete(v); release(p, v); }
  const fill = v.closest('.poster-capture-area')?.querySelector('.vid-prog-fill');
  if (fill) fill.style.width = '0%';
}

const io = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target;
  const card = v.closest('.poster-capture-area');
  if (isPC()) {
    if (!e.isIntersecting) {
      delete v.dataset.visible;
      delete v.dataset.hovered;
      v.muted = true;
      v.pause();
    }
    return;
  }
  if (e.isIntersecting) {
    v.dataset.visible = '1';
    load(v);
    playSmart(v);
  } else {
    delete v.dataset.visible;
    delete v.dataset.manualPause;
    card?.classList.remove('is-vpaused');
    v.muted = true;
    v.pause();
  }
}), { threshold: 0.45 });

function setup() {
  players.forEach((_, v) => { if (!v.isConnected) unload(v); });
  const list = document.querySelectorAll('video.main-video:not([data-on])');
  if (list.length) getHls().catch(() => {});
  list.forEach((v) => {
    v.dataset.on = '1';
    v.style.aspectRatio = '4 / 5';
    const card = v.closest('.poster-capture-area');
    const wrap = v.closest('.poster-card-wrapper');
    const muteBtn = card?.querySelector('.vid-mute-btn');
    const progFill = card?.querySelector('.vid-prog-fill');
    const heartEl = card?.querySelector('.vid-heart-pop');
    const animCv = card?.querySelector('.vid-anim-cv');
    const setLoading = (on) => card?.classList.toggle('is-vloading', on);

    window.__addBanner?.(card);
    const bn = card?.querySelector('canvas.feed-banner');
    if (bn) {
      bn.style.position = 'absolute';
      bn.style.left = '0';
      bn.style.right = '0';
      bn.style.bottom = '0';
      bn.style.marginTop = '0';
    }

    // Live animation loop: poori video card par chalta hai (banner + floating postbnao.in)
    let animRaf = 0, previewUntil = 0;
    const animCtx = animCv?.getContext('2d');
    const stopAnim = () => {
      if (previewUntil > performance.now()) return;
      if (animRaf) { cancelAnimationFrame(animRaf); animRaf = 0; }
      if (animCtx && animCv) animCtx.clearRect(0, 0, animCv.width, animCv.height);
    };
    const startAnim = (ms = 0) => {
      if (!animCv || !animCtx || !bn) return;
      if (ms > 0) previewUntil = performance.now() + ms;
      if (animRaf) return;
      const tick = (now) => {
        const active = v.isConnected && !recording && (!v.paused || now < previewUntil);
        if (!active) {
          animRaf = 0;
          animCtx.clearRect(0, 0, animCv.width, animCv.height);
          return;
        }
        const cw = card.clientWidth || 360;
        const ch = card.clientHeight || 450;
        const AW = 600;
        const AH = Math.max(120, Math.round(AW * (ch / cw)));
        if (animCv.width !== AW || animCv.height !== AH) {
          animCv.width = AW;
          animCv.height = AH;
        }
        animCtx.clearRect(0, 0, AW, AH);
        const bh = Math.round(AW * (bn.height / (bn.width || 1200)));
        const bTop = Math.max(0, AH - bh);
        const m = getPhotoMetrics(card, bn, AW, bh, 0, bTop);
        drawCuteBannerAnim(animCtx, now / 1000, { W: AW, top: bTop, bh, ...m });
        animRaf = requestAnimationFrame(tick);
      };
      animRaf = requestAnimationFrame(tick);
    };
    if (card) card.__previewAnim = () => startAnim(3000);

    if (wrap) {
      wrap.addEventListener('mouseenter', () => {
        if (!isPC()) return;
        v.dataset.hovered = '1';
        v.dataset.visible = '1';
        delete v.dataset.manualPause;
        load(v);
        playSmart(v);
      });
      wrap.addEventListener('mouseleave', () => {
        if (!isPC()) return;
        delete v.dataset.hovered;
        delete v.dataset.visible;
        delete v.dataset.manualPause;
        previewUntil = 0;
        card?.classList.remove('is-vpaused');
        v.muted = true;
        v.pause();
      });
    }

    if (muteBtn) {
      muteBtn.onclick = (e) => {
        e.stopPropagation();
        soundOn = !soundOn;
        v.muted = !soundOn;
        syncMuteIcons();
        if (v.paused && v.dataset.manualPause !== '1') playSmart(v);
      };
    }

    let tapTimer = 0, lastTap = 0;
    v.onclick = () => {
      const now = performance.now();
      if (now - lastTap < 270) {
        clearTimeout(tapTimer);
        lastTap = 0;
        const favBtn = wrap?.querySelector('.save-vid-btn');
        if (favBtn && !isFav(card.dataset.url)) {
          window.toggleVideoFav(favBtn, card.dataset.url, card.dataset.cat || 'Video');
        }
        if (heartEl) {
          heartEl.classList.remove('show');
          void heartEl.offsetWidth;
          heartEl.classList.add('show');
        }
        return;
      }
      lastTap = now;
      tapTimer = setTimeout(() => {
        if (v.paused) {
          delete v.dataset.manualPause;
          v.dataset.visible = '1';
          if (isPC()) v.dataset.hovered = '1';
          card?.classList.remove('is-vpaused');
          playSmart(v);
        } else {
          v.dataset.manualPause = '1';
          previewUntil = 0;
          v.pause();
          card?.classList.add('is-vpaused');
        }
      }, 240);
    };

    v.addEventListener('loadedmetadata', () => { if (v.videoWidth) v.style.aspectRatio = `${v.videoWidth} / ${v.videoHeight}`; });
    v.addEventListener('loadstart', () => setLoading(true));
    v.addEventListener('waiting', () => { if (!v.paused) setLoading(true); });
    v.addEventListener('stalled', () => { if (!v.paused && v.readyState < 3) setLoading(true); });
    v.addEventListener('loadeddata', () => setLoading(false));
    v.addEventListener('playing', () => { setLoading(false); card?.classList.remove('is-vpaused'); startAnim(); });
    v.addEventListener('pause', stopAnim);
    v.addEventListener('canplay', () => {
      setLoading(false);
      if (!isPC() || v.dataset.hovered === '1') playSmart(v);
    });
    v.addEventListener('timeupdate', () => {
      if (progFill && v.duration) {
        progFill.style.width = `${Math.min(100, (v.currentTime / v.duration) * 100)}%`;
      }
    });

    nearIo ||= new IntersectionObserver((es) => es.forEach((e) => {
      const t = e.target;
      if (e.isIntersecting) { t.dataset.near = '1'; load(t); } else { delete t.dataset.near; unload(t); }
    }), { root: document.getElementById('mainContent'), rootMargin: '1200px 0px' });
    nearIo.observe(v); io.observe(v);
  });
}
new MutationObserver(setup).observe(document.body, { childList: true, subtree: true });
setTimeout(setup);

function showResult(file, forShare, box, msg, bar, sub) {
  if (bar) bar.style.width = '100%';
  if (sub) sub.textContent = '100% Complete!';
  box.querySelector('.vid-logo-ring')?.remove();
  msg.textContent = 'Video taiyaar hai!';
  const save = () => {
    const l = document.createElement('a'); l.href = URL.createObjectURL(file); l.download = file.name;
    document.body.appendChild(l); l.click(); l.remove();
    setTimeout(() => URL.revokeObjectURL(l.href), 60000);
  };
  const share = () => {
    if (!navigator.canShare?.({ files: [file] })) { save(); return alert('Is browser par direct share nahi hai. Video download ho gayi hai, WhatsApp me wahan se bhejein.'); }
    navigator.share({ files: [file], title: 'Apne naam aur photo ke sath poster banayein!', text: 'Banayein apna poster: https://postbnao.in/' })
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

  const cacheKey = getCacheKey(id, card);
  const cachedFile = videoCache.get(cacheKey);
  if (cachedFile) {
    document.body.insertAdjacentHTML('beforeend', `
      <div id="upsell">
        <div>
          <p id="vMsg" style="font-weight:700;margin:4px 0">Video taiyaar hai!</p>
          <div class="v-bar-wrap"><div id="vBar" class="v-bar" style="width:100%"></div></div>
          <p id="vSub" style="font-size:11px;color:#10b981;font-weight:700;margin:4px 0 10px">Instant Cache ⚡</p>
          <button class="no">Band karein</button>
        </div>
      </div>
    `);
    const box = document.getElementById('upsell');
    box.querySelector('.no').onclick = () => box.remove();
    showResult(cachedFile, forShare, box, document.getElementById('vMsg'), document.getElementById('vBar'), document.getElementById('vSub'));
    return;
  }

  const audio = new (window.AudioContext || window.webkitAudioContext)(); audio.resume();
  document.body.insertAdjacentHTML('beforeend', `
    <div id="upsell">
      <div>
        <div class="vid-logo-ring light"><img src="/logo.png" alt="Posty"></div>
        <p id="vMsg" style="font-weight:700;margin:8px 0 4px">Video taiyaar ho raha hai… 5%</p>
        <div class="v-bar-wrap"><div id="vBar" class="v-bar" style="width:5%"></div></div>
        <p id="vSub" style="font-size:11px;color:#666;margin:4px 0 10px">postbnao.in • Video file load ho rahi hai…</p>
        <button class="no">Cancel</button>
      </div>
    </div>
  `);
  const box = document.getElementById('upsell');
  const msg = document.getElementById('vMsg');
  const bar = document.getElementById('vBar');
  const sub = document.getElementById('vSub');

  let cancelled = false, restore = () => {}, abort = () => {}, stream, c, lock, rafId = 0, poll = 0, trickle = 0;
  let realPct = 5;
  const setProgress = (pct, label) => {
    realPct = Math.max(realPct, Math.min(99, Math.round(pct)));
    msg.textContent = `Video ban raha hai… ${realPct}%`;
    bar.style.width = `${realPct}%`;
    if (label) sub.textContent = label;
  };
  trickle = setInterval(() => {
    if (cancelled || realPct >= 18) return;
    realPct += 1;
    msg.textContent = `Video taiyaar ho raha hai… ${realPct}%`;
    bar.style.width = `${realPct}%`;
  }, 600);

  const v = document.createElement('video');
  const rp = {};
  box.querySelector('.no').onclick = () => { cancelled = true; v.pause(); abort(); box.remove(); };
  const viaP = shown.dataset.proxy === '1';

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
    const offsetX = (W - bw) / 2;
    ax.drawImage(banner, offsetX, 0, bw, bh);
    const metrics = getPhotoMetrics(card, banner, bw, bh, offsetX, Math.max(0, H - bh));
    hi?.();

    const top = Math.max(0, H - bh);
    const animate = (ctx, t) => drawCuteBannerAnim(ctx, t, { W, top, bh, ...metrics });
    return { W, H, vh, top, art, animate };
  };

  const finish = (file) => {
    clearInterval(trickle);
    saveToCache(cacheKey, file);
    showResult(file, forShare, box, msg, bar, sub);
  };

  recording = true;
  [...players.keys()].forEach(unload);
  try {
    navigator.wakeLock?.request('screen').then((l) => (lock = l)).catch(() => {});
    if (window.VideoEncoder) {
      try {
        const { renderVideo } = await import('./render.js');
        const url = card.dataset.url;
        const blob = await renderVideo({
          src: viaP ? viaProxy(url) : url, maxSec: MAX_SEC, layout,
          onProgress: (p) => {
            const pct = Math.max(5, Math.min(99, Math.round(p * 100)));
            setProgress(pct, pct < 15 ? 'Video stream load ho raha hai…' : 'Frames process ho rahe hain…');
          },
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
        realPct = 5;
        setProgress(5, 'Video download karke record kiya ja raha hai…');
      }
    }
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
    const { W, H, vh, top, art, animate } = layout(v.videoWidth || 720, v.videoHeight || 1280);
    c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d', { alpha: false });
    x.imageSmoothingQuality = 'high';
    const draw = () => {
      x.drawImage(v, 0, 0, W, vh);
      x.drawImage(art, 0, top);
      animate?.(x, v.currentTime || 0);
    };
    const start = v.currentTime, len = Math.min(v.duration - start || MAX_SEC, MAX_SEC);

    const t0 = performance.now(), live = !isFinite(v.duration);
    while (!live && !cancelled && performance.now() - t0 < 25000) {
      const got = v.buffered.length ? v.buffered.end(v.buffered.length - 1) - start : 0;
      if (got >= len - 0.5) break;
      setProgress(Math.round((got / len) * 35), 'Video download ho rahi hai…');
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
        setProgress(35 + Math.round((got / len) * 64), 'Banner ke saath video ban rahi hai…');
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
    clearInterval(trickle);
    box.querySelector('.vid-logo-ring')?.remove();
    msg.textContent = 'Video nahi ban paya: ' + e.message;
    sub.textContent = '';
  } finally {
    clearInterval(trickle); clearInterval(poll); cancelAnimationFrame(rafId); v.onended = null;
    lock?.release().catch(() => {});
    restore(); release(rp, v); v.remove(); audio.close();
    stream?.getTracks().forEach((t) => t.stop()); if (c) c.width = c.height = 0;
    recording = false;
    document.querySelectorAll('video.main-video[data-near]').forEach((el) => load(el));
  }
};
