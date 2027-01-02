import { VAPID_PUBLIC_KEY } from '../config.js';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '../lib/backend.js';

const supported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

// Notification me dikhane ke liye naam/photo service worker tak pahunchao
async function saveUser() {
  try {
    const u = JSON.parse(localStorage.getItem('aestheticUser')) || {};
    const name = u.name === 'Aesthetic Creator' ? '' : u.name;
    await (await caches.open('posty-user')).put('/__user', new Response(JSON.stringify({ name, pic: u.pic })));
  } catch {}
}

function streakInfo() {
  try {
    const d = JSON.parse(localStorage.getItem('postyStreak'));
    return { day: d.lastActiveDate, streak: d.currentStreak };
  } catch { return {}; }
}

async function subscribe() {
  const reg = await navigator.serviceWorker.ready;
  const key = Uint8Array.from(atob(VAPID_PUBLIC_KEY.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
  const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }));
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/save_push`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
    body: JSON.stringify({ sub: { ...sub.toJSON(), ...streakInfo() } }),
  });
  if (!res.ok) throw new Error('save failed');
}

function ask() {
  if (location.pathname !== '/' || Notification.permission !== 'default' || localStorage.getItem('postyPushLater')) return;
  document.body.insertAdjacentHTML('beforeend', `<div id="pushAsk" role="dialog" aria-modal="true" style="position:fixed;inset:0;z-index:46;display:flex;align-items:center;justify-content:center;padding:20px;background:rgba(0,0,0,.25);-webkit-backdrop-filter:blur(4px);backdrop-filter:blur(4px)">
    <div style="width:100%;max-width:320px;background:#fff;color:#111;border-radius:20px;padding:20px;text-align:center;box-shadow:0 12px 40px rgba(0,0,0,.3)">
    <b>🔔 Roz subah-shaam naye poster ki yaad dilayein?</b>
    <div style="display:flex;gap:8px;margin-top:10px">
      <button data-y style="flex:1;padding:10px;border-radius:10px;background:#059669;color:#fff;font-weight:700">Haan</button>
      <button data-n style="flex:1;padding:10px;border-radius:10px;background:#f3f4f6;font-weight:700">Baad me</button>
    </div></div></div>`);
  const box = document.getElementById('pushAsk');
  box.querySelector('[data-n]').onclick = () => { localStorage.setItem('postyPushLater', '1'); box.remove(); };
  box.querySelector('[data-y]').onclick = async () => {
    box.remove();
    if ((await Notification.requestPermission()) === 'granted') subscribe().catch(() => {});
  };
}

if (supported && VAPID_PUBLIC_KEY) {
  saveUser();
  document.addEventListener('visibilitychange', saveUser);
  if (Notification.permission === 'granted') subscribe().catch(() => {});
  else setTimeout(ask, 8000);
}
// Test: https://postbnao.com/?pushtest=1
if (new URLSearchParams(location.search).has('pushtest')) (async () => {
  try {
    if (!supported) throw new Error('Is browser me push support nahi hai');
    if (!VAPID_PUBLIC_KEY) throw new Error('config.js me VAPID_PUBLIC_KEY khali hai');
    const p = await Notification.requestPermission();
    if (p !== 'granted') throw new Error('Permission: ' + p);
        await navigator.serviceWorker.ready;
    await fetch(`${SUPABASE_URL}/rest/v1/rpc/save_push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SUPABASE_ANON_KEY },
      body: '{}',
    }).then((r) => alert('Server jawab: ' + r.status))
      .catch((e) => alert('Fetch fail: ' + SUPABASE_URL + ' | ' + e.message));
    await subscribe();
    alert('✅ Phone save ho gaya');
  } catch (e) { alert('❌ ' + e.message); }
})();
