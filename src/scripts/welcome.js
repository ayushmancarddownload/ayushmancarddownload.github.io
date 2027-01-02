// Naye user ko 30 din free Pro ka popup + fireworks
export function showWelcome(days) {
  celebrate('🎉', 'Congratulations!', `Aapko <b>${days} din ka Pro Plan FREE</b> mila hai 👑`, 'Shuru Karein');
}

// Roz ki pehli visit par streak ka jashn
export function showStreak(n) {
  const goal = [3, 7, 15, 30, 90, 180, 365].find((g) => g > n);
  const done = [3, 7, 15, 30, 90, 180, 365].includes(n);
  celebrate(done ? '🏆' : '🔥', `${n} दिन पूरे!`, `${done ? 'नया बैज अनलॉक हो गया! ' : 'शानदार! आपकी स्ट्रीक जारी है। '}${goal ? `अगले बैज में सिर्फ <b>${goal - n} दिन</b> बाकी।` : ''}<br>कल फिर ज़रूर आएँ!`, 'आगे बढ़ें');
}

function celebrate(icon, title, text, action) {
  if (document.getElementById('welcomePop')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="welcomePop" role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:500;display:grid;place-items:center;padding:20px;background:rgba(0,0,0,.75)">
    <canvas style="position:absolute;inset:0;width:100%;height:100%;pointer-events:none"></canvas>
    <div style="position:relative;background:#fff;color:#111;border-radius:24px;padding:28px 20px;max-width:320px;text-align:center">
      <div style="font-size:48px">${icon}</div>
      <h2 style="font-size:22px;font-weight:800">${title}</h2>
      <p style="margin:10px 0 18px">${text}</p>
      <button style="width:100%;padding:12px;border-radius:12px;background:#f59e0b;color:#fff;font-weight:700">${action}</button>
    </div></div>`);
  const pop = document.getElementById('welcomePop');
  pop.querySelector('button').onclick = () => pop.remove();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const c = pop.querySelector('canvas'), x = c.getContext('2d');
  c.width = innerWidth; c.height = innerHeight;
  let parts = [], frame = 0;
  (function tick() {
    if (!pop.isConnected) return;
    if (frame < 240 && frame % 30 === 0) {
      const px = c.width * (.15 + Math.random() * .7), py = c.height * (.1 + Math.random() * .4), hue = Math.random() * 360;
      for (let i = 0; i < 50; i++) {
        const a = (i / 50) * 6.283, s = 1 + Math.random() * 4;
        parts.push({ x: px, y: py, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 70, hue });
      }
    }
    x.clearRect(0, 0, c.width, c.height);
    parts = parts.filter((p) => p.life-- > 0);
    for (const p of parts) {
      p.x += p.vx; p.y += p.vy; p.vy += .05; p.vx *= .98;
      x.fillStyle = `hsla(${p.hue},100%,60%,${p.life / 70})`;
      x.fillRect(p.x, p.y, 3, 3);
    }
    if (++frame < 320) requestAnimationFrame(tick);
  })();
}
