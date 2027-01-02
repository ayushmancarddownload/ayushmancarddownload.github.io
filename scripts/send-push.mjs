import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

// Auto message yahan badlein. {name} = user ka naam
const AUTO = {
  morning: { title: '🌅 Good Morning {name}!', body: 'Aaj ka suvichar poster apni photo ke saath share karein.' },
  evening: { title: '🌇 Shubh Sandhya {name}', body: 'Shaam ka naya poster taiyar hai.' },
  night: { title: '🌙 Good Night {name}', body: 'Sone se pehle apno ko ek pyara poster bhejein.' },
};
// Streak tootne wali ho (kal aaye the, aaj nahi) to ye message jata hai
const REMIND = {
  afternoon: { title: '🔥 {name}, {streak} din ki streak bachayein', body: 'Aaj abhi tak aap nahi aaye. Ek minute me streak aage badhayein.' },
  evening: { title: '⏳ {streak} din ki streak tootne wali hai!', body: '{name}, jaldi aayein aur aaj ka poster dekhein.' },
  night: { title: '🚨 Aakhri mauka, {name}!', body: 'Raat 12 baje {streak} din ki streak toot jayegi. Abhi kholein.' },
};
const E = process.env;
// Kal ki tareekh, India ke samay se
const yesterday = new Date(Date.now() + 5.5 * 3600000 - 86400000).toISOString().slice(0, 10);
const payload = E.TITLE ? { title: E.TITLE, body: E.BODY, image: E.IMAGE } : AUTO[E.SLOT];
if (!payload && E.SLOT !== 'afternoon') throw new Error('Title ya slot nahi mila');

webpush.setVapidDetails('mailto:support@postbnao.com', E.VAPID_PUBLIC_KEY, E.VAPID_PRIVATE_KEY);
const db = createClient('https://kdctpbmwqfmfrmtfvzqq.supabase.co', E.SUPABASE_SERVICE_ROLE_KEY);
// null = is user ko is baar kuch nahi bhejna
function messageFor(s) {
  const risk = !E.TITLE && REMIND[E.SLOT] && s.day === yesterday && s.streak >= 2;
  const m = risk ? REMIND[E.SLOT] : payload;
  if (!m) return null;
  const put = (t) => String(t || '').replaceAll('{streak}', Number(s.streak) || 1);
  return JSON.stringify({ ...m, title: put(m.title), body: put(m.body), url: risk ? '/?from=streak' : '/' });
}
let last = '', sent = 0, failed = 0, removed = 0;

while (true) {
  const { data, error } = await db.from('push_subs').select('endpoint, sub').gt('endpoint', last).order('endpoint').limit(200);
  if (error) throw new Error(error.message);
  if (!data.length) break;
  last = data[data.length - 1].endpoint;
  await Promise.all(data.map(async (r) => {
    const body = messageFor(r.sub);
    if (!body) return;
    try {
      await webpush.sendNotification(r.sub, body, { TTL: 14400, timeout: 15000 });
      sent++;
    } catch (e) {
      // 404/410 = user ne notification band kar di, list se hata do
      if (e.statusCode === 404 || e.statusCode === 410) {
        await db.from('push_subs').delete().eq('endpoint', r.endpoint);
        removed++;
      } else failed++;
    }
  }));
}
console.log(`Bheje: ${sent}, fail: ${failed}, hataye: ${removed}`);
if (failed && !sent) process.exit(1);
